import { eq, desc, inArray, sql, getTableColumns } from 'drizzle-orm';
import { error } from '@sveltejs/kit';
import { marked } from 'marked';
import sanitize from 'sanitize-html';
import {
  scope,
  cost,
  choices,
  today,
  stages,
  delivered,
  documentoCapi,
  VADEMECUM_CAPI,
} from '../domain';
import { messaggioPronto } from '../messaggio';
import { db } from './db';
import {
  corsi,
  consegne,
  schede,
  profili,
  approvedProfile,
  milestones,
  riunioni,
  attivita,
  numeri,
  numeri_storico,
  documenti,
  prove,
  specialita,
  budget,
  materiali,
  equipaggio,
  capi,
} from './schema';
import { type Profile, approved, effectiveProfile } from './auth';
import { taken } from './profiles';
import { textVars } from './numeri';
import { fill } from '../numeri';
import { questions } from './questions';
import { readCourse } from './course';
import { leggiStorico, richiesteAperte } from './storico';

export function available() {
  return db
    .select({ codice: corsi.codice, nome: corsi.nome, ambito: corsi.ambito, taken })
    .from(corsi)
    .orderBy(corsi.ordine);
}
export const publicProfile = (p: Profile) => ({
  user_id: p.user_id,
  email: p.email,
  nome: p.nome,
  cognome: p.cognome,
  sezione: p.sezione,
  telefono: p.telefono,
  ruolo: p.ruolo,
  ambito: p.ambito,
  titolo: p.titolo,
  corso: p.corso,
  approvato: p.approvato,
  revocato: p.revocato,
});

async function arcipelago(p: Profile) {
  const deliveries = await db.select().from(consegne).orderBy(consegne.consegnata_il);
  const rows = await db
    .select({
      ...getTableColumns(corsi),
      taken,
      dati: schede.dati,
      stato: schede.stato,
      staff: sql<number>`(select count(*)::int from capi_corso where corso=corsi.codice and stato='Ci sta')`,
      moments: sql<number>`(select count(*)::int from momenti where corso=corsi.codice)`,
      maestro: sql<
        string | null
      >`(select concat_ws(' ',nome,cognome) from profili where approvato and corso=corsi.codice and ruolo='maestro' limit 1)`,
      items: sql<boolean>`exists(select from materiali where corso=corsi.codice)`,
      plan: sql<boolean>`exists(select from corso_quadro q,jsonb_array_elements(q.piano_b) r where q.corso=corsi.codice and trim(r->>'a')<>'')`,
    })
    .from(corsi)
    .leftJoin(schede, eq(schede.corso, corsi.codice))
    .orderBy(corsi.ordine);
  const visible = deliveries.filter((d) => rows.some((c) => c.codice === d.corso && scope(p, c)));
  const arc = rows.map(({ dati, staff, maestro, items, plan, moments, ...c }) => {
    const own = deliveries.filter((r) => r.corso === c.codice);
    const stamps = Object.fromEntries(
      stages.map((s) => [
        s.key,
        s.key === 'squadra' ? staff >= (c.capi_corso ?? 2 * c.istanze) : delivered(own, s.key),
      ]),
    );
    const details = scope(p, c) ? { maestro, items, plan, moments, staff } : null;
    const collisions =
      p.ruolo !== 'maestro' && details && c.specialita[0] && dati?.prova_n
        ? rows
            .filter(
              (x) =>
                x.ambito !== c.ambito &&
                x.specialita[0] === c.specialita[0] &&
                x.dati?.prova_n === dati.prova_n,
            )
            .map((x) => x.codice)
        : [];
    return {
      ...c,
      ragazzi_iscritti: details ? c.ragazzi_iscritti : null,
      details,
      collisions,
      stamps,
      total: Object.values(stamps).filter(Boolean).length,
      links: [...choices(dati ?? {}).map((x) => x.spec), ...(dati?.specialita_collegate ?? [])],
    };
  });
  return { arc, deliveries: visible };
}
export async function report(courses: (typeof corsi.$inferSelect)[]) {
  const codes = courses.map((c) => c.codice);
  const limits = await db.select().from(budget).where(inArray(budget.corso, codes));
  const items = await db.select().from(materiali).where(inArray(materiali.corso, codes));
  const staff = await db
    .select({ stato: capi.stato, corso: capi.corso })
    .from(capi)
    .where(inArray(capi.corso, codes));
  return courses.map((c) => ({
    code: c.codice,
    limit: limits.find((r) => r.corso === c.codice)?.tetto,
    staff: staff.filter((r) => r.corso === c.codice).map((r) => r.stato),
    sum: items
      .filter((r) => r.corso === c.codice && r.nome.trim())
      .reduce((s, m) => s + (cost(m, c).euro ?? 0), 0),
  }));
}
async function document(slug: string, chi?: Parameters<typeof messaggioPronto>[1]) {
  const [doc] = await db.select().from(documenti).where(eq(documenti.slug, slug));
  if (!doc) return null;
  const { guida, messaggio } = chi ? messaggioPronto(doc.md, chi) : { guida: doc.md, messaggio: '' };
  const valori = { ...(await textVars(db)), ...documentoCapi(chi?.ambito) };
  const text = fill(guida, valori);
  const markdown =
    slug === 'spunti' ? text.replace(/^## (.*)restituzione/gim, '## $1Rielaborazione') : text;
  const sections = markdown.split(/(?=^## )/m).map((block, i) => ({
    id: 'section-' + i,
    title: block.match(/^## (.*)/)?.[1] ?? 'Introduzione',
    body: sanitize(marked.parse(block.replace(/\]\(#\/([a-z-]+)\)/g, '](?v=$1)'), { async: false })),
  }));
  // Da incollare in WhatsApp: l'indirizzo e basta, senza le parentesi del markdown.
  const daCopiare = fill(messaggio, {
    ...valori,
    link_capi: VADEMECUM_CAPI[chi?.ambito ?? '']?.url ?? '',
  });
  return { slug, title: doc.titolo, sections, messaggio: daCopiare };
}
export async function dashboard(p: Profile, url: URL) {
  approved(p);
  const view = url.searchParams.get('v') || 'isola';
  if (
    (view === 'persone' && !['admin', 'settore'].includes(p.ruolo!)) ||
    (['cruscotto', 'istanze'].includes(view) && p.ruolo === 'maestro')
  )
    error(403);
  const { arc, deliveries } = await arcipelago(p);
  const courses = arc.filter((c) => scope(p, c));
  const code = url.searchParams.get('c') || courses[0]?.codice;
  const planning = ['scheda', 'corso', 'budget', 'capi'].includes(view);
  const po = ['po', 'scheda'].includes(view);
  const calendar = ['isola', 'riunioni', 'calendario'].includes(view);
  const crew = ['equipaggio', 'rubrica', 'carta'].includes(view);
  const guide = ['scheda', 'corso', 'capi', 'riunioni', 'calendario', 'numeri'].includes(view);
  const slug = guide ? 'guida-' + view : view;
  const corso = courses.find((c) => c.codice === code);
  // Il messaggio lo firma il Maestro. Gli altri lo vedono con il posto per il nome.
  const firma = p.ruolo === 'maestro' ? { nome: p.nome, cognome: p.cognome } : {};
  const destinatario = corso && { ambito: corso.ambito, corso: corso.nome, ...firma };
  const [
    course,
    docs,
    people,
    directory,
    stats,
    questionsList,
    meetings,
    activities,
    dates,
    figures,
    specs,
    proofs,
    spunti,
  ] = await Promise.all([
    planning && code ? readCourse(p, code, view) : null,
    guide || ['ambiti', 'vademecum', 'spunti', 'vademecum-archivio'].includes(view)
      ? document(slug, view === 'capi' ? destinatario : undefined)
      : null,
    view === 'persone'
      ? db
          .select()
          .from(profili)
          .orderBy(desc(profili.creato_il))
          .then((rows) => rows.map((p) => publicProfile(effectiveProfile(p))))
      : [],
    crew
      ? db
          .select({ p: profili, bio: equipaggio })
          .from(profili)
          .leftJoin(equipaggio, eq(profili.user_id, equipaggio.user_id))
          .where(approvedProfile)
          .orderBy(profili.cognome)
          .then((rows) =>
            rows.map(({ p, bio }) => ({
              ...publicProfile(effectiveProfile(p)),
              perche: bio?.perche,
              posso: bio?.posso,
              cerco: bio?.cerco,
              photo: !!bio?.foto_path,
            })),
          )
      : [],
    ['cruscotto', 'istanze'].includes(view) ? report(courses) : [],
    view === 'domande'
      ? questions(
          p,
          courses.map((c) => c.codice),
        )
      : [],
    calendar ? db.select().from(riunioni).orderBy(riunioni.ordine) : [],
    view === 'riunioni' ? db.select().from(attivita).orderBy(attivita.ordine) : [],
    calendar ? db.select().from(milestones).orderBy(milestones.data) : [],
    ['numeri', 'istanze'].includes(view)
      ? db.select().from(numeri).orderBy(numeri.gruppo, numeri.chiave)
      : [],
    po ? db.select().from(specialita).orderBy(specialita.area, specialita.ordine) : [],
    po ? db.select().from(prove).orderBy(prove.n) : [],
    ['scheda', 'corso'].includes(view) ? document('spunti') : null,
  ]);
  const storico =
    p.ruolo === 'admin' && view === 'numeri'
      ? await db.select().from(numeri_storico).orderBy(desc(numeri_storico.id)).limit(8)
      : [];
  const ritrova =
    view === 'ritrova' && p.ruolo === 'admin' && code
      ? await leggiStorico(p, code, url.searchParams.has('tutto'))
      : null;
  const richieste = view === 'ritrova' ? await richiesteAperte(p, code) : [];
  return {
    p: publicProfile(p),
    view,
    storico,
    ritrova,
    richieste,
    deliveries,
    arc,
    courses,
    course,
    docs,
    guide,
    people,
    directory,
    stats,
    questionsList,
    meetings,
    activities,
    dates: dates.length ? dates : defaultCalendar,
    figures,
    specs,
    proofs,
    spunti,
    today: today(),
  };
}
export type Dashboard = Awaited<ReturnType<typeof dashboard>>;

const defaultCalendar: (typeof milestones.$inferSelect)[] = [
  ['2026-12-28', 'Plenaria · prima data', undefined, 'evento'],
  ['2027-01-07', 'Plenaria · seconda data', undefined, 'evento'],
  ['2027-01-18', 'Leggiamo le bozze dell’abstract', '2027-01-23', 'fase'],
  ['2027-01-24', 'Consegna dell’abstract'],
  ['2027-01-31', 'Abstract definitivo'],
  ['2027-02-20', 'Prima Scheda di Corso'],
  ['2027-03-07', 'Revisione'],
  ['2027-03-21', 'Scheda completa'],
  ['2027-03-31', 'Squadra'],
  ['2027-04-09', 'Prova alle OdP', '2027-04-11', 'evento'],
  ['2027-04-12', 'Affinamento', '2027-04-30', 'fase'],
  ['2027-04-30', 'Congelamento'],
  ['2027-08-04', 'Campo Nazionale', '2027-08-11', 'evento'],
].map(([start, titolo, end, tipo], id) => ({
  id,
  titolo: titolo!,
  data: start!,
  data_fine: end ?? null,
  tipo: tipo ?? 'scadenza',
  confermata: false,
  riunione_id: null,
  per_ambito: null,
  descrizione: null,
}));
