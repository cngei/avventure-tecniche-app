import { and, eq, sql, asc } from 'drizzle-orm';
import { error } from '@sveltejs/kit';
import { z } from 'zod';
import {
  checks,
  delivered,
  type Course,
  type Delivery,
  labels,
  ETICHETTE_PER_CORSO,
  ZAINO_MAX,
  states,
  scope,
  norm,
  today,
  type Abstract,
} from '../domain';
import { elencoSbagliato, leggiElenco, tuttoAltrove } from '../elenco';
import {
  budget,
  corsi,
  schede,
  versioni,
  versioniModuli,
  materiali,
  momenti,
  capi,
  quadro,
  prove,
  suggerite,
  consegne,
} from './schema';
import { db, type Tx } from './db';
import { approved, type Profile } from './auth';

import { submit, review } from './deliveries';
import { enroll } from './enrollment';
import { rimetti } from './storico';
import { MODI, LIVELLI } from '../planning';
const text = z.string().trim().max(8000);
const amount = z
  .string()
  .trim()
  .min(1)
  // «1.200» in italiano è milleduecento, non uno e venti.
  .transform((s) =>
    Number((/^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(s) ? s.replaceAll('.', '') : s).replace(',', '.')),
  )
  .pipe(z.number().min(0).max(1e7));
const uuid = z.uuid();
const step = z.object({ titolo: text, cosa: text, dur: z.number().int().min(1).max(1440) });
const block = z.enum(['mattino', 'pomeriggio']);
const requirements = z.object({
  output_concreto: text,
  livello: z.enum(['', ...LIVELLI.map((l) => l[0])]),
  scelta: z.object({ cosa: text, esiti: z.array(text).max(20) }),
  modi: z.array(z.enum(MODI.map((m) => m[0]))).max(5),
  modi_dove: text,
  sdg: z
    .array(z.union([z.literal(''), z.coerce.number().int().min(1).max(17).transform(String)]))
    .max(2),
  sdg_come: text,
  att: z.object({
    titolo: text,
    obiettivi: text,
    cosa: text,
    materiali: text,
    utilita: text,
    scaletta: z
      .array(z.object({ min: z.coerce.number().int().min(0).max(1440).default(0), cosa: text }))
      .max(100),
  }),
});
const json = <T>(s: z.ZodType<T>) =>
  z
    .string()
    .transform((value, ctx) => {
      try {
        return JSON.parse(value, (_, v: unknown) =>
          typeof v === 'string' ? v.replaceAll('\0', '') : v,
        ) as unknown;
      } catch {
        ctx.addIssue({ code: 'custom', message: 'JSON non valido' });
        return z.NEVER;
      }
    })
    .pipe(s);

const scriveCapi = (p: Profile) => ['maestro', 'ambito', 'admin'].includes(p.ruolo ?? '');
// Contenuti e versioni si leggono dalla stessa fotografia: mai un testo vecchio con la versione nuova.
export const readCourse = (p: Profile, code: string, view: string) =>
  db.transaction((tx) => leggiCorso(tx, p, code, view), {
    isolationLevel: 'repeatable read',
    accessMode: 'read only',
  });
async function leggiCorso(db: Tx, p: Profile, code: string, view: string) {
  const [c] = await db.select().from(corsi).where(eq(corsi.codice, code));
  if (!c) error(404, 'Corso non trovato');
  const canRead = scope(p, c);
  // Maestri can consult each other's abstracts, never plans, costs or staff.
  if (!canRead && !(p.approvato && !p.revocato && p.ruolo === 'maestro' && view === 'scheda'))
    error(403, 'Corso non assegnato');
  const rows = canRead ? await db.select().from(consegne).where(eq(consegne.corso, code)) : [];
  const suggestions =
    view === 'scheda'
      ? await db.select().from(suggerite).where(eq(suggerite.corso, code)).orderBy(suggerite.ordine)
      : [];
  const sheet = await db.select({ dati: schede.dati }).from(schede).where(eq(schede.corso, code));
  const people = ['capi', 'word'].includes(view)
    ? await db.select().from(capi).where(eq(capi.corso, code)).orderBy(capi.id)
    : [];
  const items = ['corso', 'budget', 'word'].includes(view)
    ? await db.select().from(materiali).where(eq(materiali.corso, code)).orderBy(materiali.nome)
    : [];
  const agenda = ['corso', 'word'].includes(view)
    ? await db.select().from(momenti).where(eq(momenti.corso, code)).orderBy(momenti.ordine, momenti.id)
    : [];
  const plans = ['corso', 'word'].includes(view)
    ? await db.select().from(quadro).where(eq(quadro.corso, code))
    : [];
  const limits = ['budget', 'word'].includes(view)
    ? await db.select().from(budget).where(eq(budget.corso, code))
    : [];
  const versions = canRead
    ? await db.select().from(versioniModuli).where(eq(versioniModuli.corso, code))
    : [];
  return {
    c: canRead ? c : { ...c, ragazzi_iscritti: null, principale_candidate: null },
    rows,
    suggestions: suggestions.map((s) => s.specialita).filter((s) => s !== c.specialita[0]),
    editable:
      canRead &&
      p.ruolo === 'maestro' &&
      !delivered(rows, 'congelato') &&
      !(view === 'scheda' && delivered(rows, 'abstract')),
    // I nomi dei Capi Corso li scrivono anche i Responsabili: di Contesto e di Area.
    capiEditable: canRead && scriveCapi(p) && !delivered(rows, 'congelato'),
    sheet: sheet[0]?.dati ?? {},
    people,
    items,
    agenda,
    plan: plans.at(0),
    limit: limits.at(0),
    versions: Object.fromEntries(versions.map((v) => [v.modulo, v.versione])) as Record<
      string,
      string | undefined
    >,
  };
}

// I moduli che si salvano da soli dichiarano da quale versione sono partiti. Se intanto il
// contenuto è cambiato altrove si rifiuta (412), e sceglie chi scrive. La riga del corso è
// già bloccata, quindi due salvataggi non si incrociano.
async function claimVersion(tx: Tx, code: string, action: string, id: string, f: FormData) {
  const modulo = ['sheet', 'plan'].includes(action) ? action : action + ':' + id;
  const [current] = await tx
    .select()
    .from(versioniModuli)
    .where(and(eq(versioniModuli.corso, code), eq(versioniModuli.modulo, modulo)));
  const ora = current?.versione ?? '';
  // Una finestra aperta da prima di questo controllo non dichiara nulla: può salvare solo
  // finché quella parte non è passata per una finestra aggiornata.
  const dichiara = f.has('versione_nuova');
  if (!dichiara && ora && !ora.startsWith('prima:'))
    error(409, 'L’app è stata aggiornata: copia il tuo testo e ricarica la pagina.');
  const versione = dichiara
    ? z
        .string()
        .regex(/^[0-9a-f-]{36}:\d{1,6}$/)
        .parse(f.get('versione_nuova'))
    : 'prima:' + Date.now();
  const [ramo, colpo] = ora.split(':');
  const [serie, questo] = versione.split(':');
  const nostra = ramo === serie;
  // Un invio rimasto in viaggio non passa sopra a quello dopo, già salvato.
  if (nostra && Number(questo) <= Number(colpo)) error(409, 'Invio superato da uno più recente.');
  if (dichiara && ora !== f.get('versione_base') && !nostra)
    error(412, { message: 'Modificato in un’altra finestra', versione: ora });
  await tx
    .insert(versioniModuli)
    .values({ corso: code, modulo, versione })
    .onConflictDoUpdate({
      target: [versioniModuli.corso, versioniModuli.modulo],
      set: { versione },
    });
}
/** Si elimina solo quello che si è visto: se intanto un'altra persona l'ha cambiato, prima si guarda. */
async function ancoraUguale(tx: Tx, code: string, modulo: string, f: FormData) {
  // Una finestra aperta da prima di questo controllo non dichiara nulla.
  if (!f.has('versione_nuova')) return;
  const [current] = await tx
    .select()
    .from(versioniModuli)
    .where(and(eq(versioniModuli.corso, code), eq(versioniModuli.modulo, modulo)));
  const ora = current?.versione ?? '';
  const nostra = ora.split(':')[0] === String(f.get('versione_nuova')).split(':')[0];
  if (ora !== f.get('versione_base') && !nostra)
    error(412, { message: 'Modificato in un’altra finestra', versione: ora });
}
const gone = () => error(410, 'Questa voce è stata eliminata in un’altra finestra.');

async function saveSheet(tx: Tx, p: Profile, c: Course, rows: Delivery[], f: FormData) {
  const code = c.codice;
  if (delivered(rows, 'abstract')) error(409, 'Abstract già consegnato');
  const [old] = await tx.select().from(schede).where(eq(schede.corso, code));
  const principal = c.specialita[0] ?? '';
  if (f.get('action') === 'principal') {
    const choice = text.parse(f.get('principal'));
    if (!c.principale_candidate?.includes(choice)) error(409, 'Scelta non disponibile');
    await tx
      .update(corsi)
      .set({
        principale_candidate: null,
        specialita: [choice, ...c.specialita.filter((s) => s !== choice && s !== principal)],
      })
      .where(eq(corsi.codice, code));
    if (old && choice !== principal) {
      await tx.insert(versioni).values({ corso: code, dati: old.dati, autore: old.aggiornata_da });
      await tx
        .update(schede)
        .set({
          dati: {
            ...old.dati,
            prova: '',
            prova_n: null,
            po_n: null,
            po_list: [],
            po_spec: choice,
            prova_note: '',
            specialita_collegate: [],
          },
          aggiornata_da: p.user_id,
          aggiornata_il: new Date().toISOString(),
        })
        .where(eq(schede.corso, code));
    }
    return;
  }
  if (f.get('principal') !== principal) error(409, 'La specialità è cambiata. Ricarica la pagina.');
  const fields = z
    .object({
      titolo: text,
      cosa: text,
      output: text,
      capacita: text,
      portate: text.max(ZAINO_MAX).default(''),
      prova_note: text,
      fisico: z.enum(['', 'Basso', 'Medio', 'Alto']),
    })
    .parse(Object.fromEntries(f));
  const etichette = z.array(z.enum(labels)).max(ETICHETTE_PER_CORSO).parse(f.getAll('etichette'));
  const linked = z.array(text).max(2).parse(f.getAll('linked'));
  const suggestions = await tx.select().from(suggerite).where(eq(suggerite.corso, code));
  if (
    new Set(etichette).size !== etichette.length ||
    new Set(linked).size !== linked.length ||
    linked.some((s) => s === principal || !suggestions.some((x) => x.specialita === s))
  )
    error(400, 'Selezione non valida');
  const questions = z.array(text.max(220)).length(3).parse(f.getAll('domanda'));
  const n = f.get('prova_n') ? z.coerce.number().int().min(1).max(3).parse(f.get('prova_n')) : null;
  const [proof] = n
    ? await tx
        .select()
        .from(prove)
        .where(and(eq(prove.specialita, principal), eq(prove.n, n)))
    : [];
  if (n && !proof) error(400, 'Prova non valida');
  const dati: Abstract = {
    ...old?.dati,
    ...fields,
    etichette,
    domande_livello: questions,
    specialita_collegate: linked,
    prova_n: n,
    prova: proof?.testo ?? '',
    po_n: n,
    po_spec: principal,
    po_list: proof ? [{ spec: principal, n: proof.n, testo: proof.testo, nota: fields.prova_note }] : [],
  };
  const send = f.get('stamp') === 'yes';
  if (send) {
    if (c.principale_candidate?.length || !Object.values(checks(dati, false)).every(Boolean))
      error(400, 'Completa prima tutti i campi e conferma la specialità');
    await submit(tx, p, c, rows, 'abstract');
  }
  const values = {
    dati,
    stato: send ? 'consegnata_app' : 'in_corso',
    aggiornata_da: p.user_id,
    aggiornata_il: new Date().toISOString(),
  };
  if (old) await tx.insert(versioni).values({ corso: code, dati: old.dati, autore: old.aggiornata_da });
  await tx
    .insert(schede)
    .values({ ...values, corso: code })
    .onConflictDoUpdate({ target: schede.corso, set: values });
}
/** Un elenco copiato dal foglio: tanti nomi, in tutti i corsi di un contesto. Chi c'è già non si ripete. */
export async function caricaCapi(tx: Tx, p: Profile, f: FormData) {
  approved(p);
  if (p.ruolo !== 'admin' && p.ruolo !== 'ambito') error(403, 'Sola lettura');
  const ambito = text.parse(f.get('ambito'));
  const tutti = await tx
    .select()
    .from(corsi)
    .where(eq(corsi.ambito, ambito))
    .orderBy(corsi.codice)
    .for('update');
  if (!tutti.length || !tutti.every((c) => scope(p, c))) error(403, 'Contesto non assegnato');
  const ovunque = await tx
    .select({ codice: corsi.codice, nome: corsi.nome, ambito: corsi.ambito })
    .from(corsi);
  const testo = z.string().parse(f.get('elenco'));
  if (testo.length > 100_000)
    error(400, 'L’elenco è troppo lungo per una volta sola: incollane metà, poi l’altra metà.');
  const letto = leggiElenco(testo, tutti, ambito, ovunque);
  if (tuttoAltrove(letto)) error(400, elencoSbagliato(letto.altrove[0].ambito, ambito));
  // I corsi che ci sono in due contesti entrano solo se chi incolla ha detto che sono di questo.
  const confermate = f.get('conferma') === 'si';
  const persone = confermate ? [...letto.persone, ...letto.incerte] : letto.persone;
  const fuori = letto.incerte.length + letto.persone.length - persone.length;
  if (!persone.length && fuori)
    error(400, 'Prima guarda i nomi e di’ se sono di questo contesto. Poi li aggiungo.');
  if (!persone.length)
    error(400, 'Non ho trovato nessun nome. Copia le righe dal foglio e incollale qui.');
  let aggiunte = 0;
  for (const c of tutti) {
    const nuove = persone.filter((x) => x.corso === c.codice);
    if (!nuove.length) continue;
    const rows = await tx.select().from(consegne).where(eq(consegne.corso, c.codice));
    if (delivered(rows, 'congelato')) error(409, c.codice + ' · ' + c.nome + ' è congelato.');
    const gia = new Set(
      (await tx.select({ nome: capi.nome }).from(capi).where(eq(capi.corso, c.codice))).map((x) =>
        norm(x.nome ?? ''),
      ),
    );
    const mancano = nuove.filter((x) => !gia.has(norm(x.nome)));
    aggiunte += mancano.length;
    if (mancano.length)
      await tx.insert(capi).values(
        mancano.map((x) => ({
          corso: x.corso,
          nome: text.parse(x.nome),
          telefono: text.parse(x.telefono),
          note: text.parse(x.note),
          sezione: '',
          email: '',
          profilo: '',
        })),
      );
  }
  const cera = persone.length - aggiunte;
  return [
    aggiunte
      ? aggiunte === 1
        ? 'Aggiunta una persona'
        : `Aggiunte ${aggiunte} persone`
      : 'Nessun nome nuovo',
    cera ? (cera === 1 ? 'una c’era già' : `${cera} c’erano già`) : '',
    fuori ? (fuori === 1 ? 'una è rimasta fuori' : `${fuori} sono rimaste fuori`) : '',
  ]
    .filter(Boolean)
    .join(', ');
}
export async function changeCourse(tx: Tx, p: Profile, action: string, f: FormData) {
  approved(p);
  const code = text.parse(f.get('corso'));
  const [c] = await tx.select().from(corsi).where(eq(corsi.codice, code)).for('update');
  if (!c || !scope(p, c)) error(403, 'Corso non assegnato');
  const rows = await tx.select().from(consegne).where(eq(consegne.corso, code));
  if (action === 'review') return review(tx, p, c, rows, f);
  if (delivered(rows, 'congelato')) error(409, 'Corso congelato');
  if (action === 'instances' && p.ruolo === 'admin') return enroll(tx, c, f);
  if (action === 'rimetti') return rimetti(tx, p, c, rows, f);
  if (p.ruolo !== 'maestro' && !(['staff', 'deleteStaff'].includes(action) && scriveCapi(p)))
    error(403, 'Sola lettura');
  const values = Object.fromEntries(f);
  const updated = { aggiornato_il: new Date().toISOString() };
  const id = f.get('id');
  if (['sheet', 'plan'].includes(action) || (id && ['moment', 'material', 'staff'].includes(action)))
    await claimVersion(tx, code, action, String(id), f);
  switch (action) {
    case 'deliver':
      return submit(
        tx,
        p,
        c,
        rows,
        z.enum(['scheda', 'completa', 'odp', 'congelato']).parse(f.get('tipo')),
      );
    case 'principal':
    case 'sheet':
      return saveSheet(tx, p, c, rows, f);
    case 'staff':
    case 'deleteStaff': {
      const where = id
        ? and(eq(capi.corso, code), eq(capi.id, z.coerce.number().int().positive().parse(id)))
        : undefined;
      if (action === 'deleteStaff') {
        if (!where) error(400);
        await ancoraUguale(tx, code, 'staff:' + id, f);
        await tx.delete(capi).where(where);
        return;
      }
      const data = z
        .object({
          nome: text,
          sezione: text,
          telefono: text,
          email: z.union([z.literal(''), z.email()]),
          profilo: z.enum(['', 'Tecnico', 'Educativo', 'Misto']),
          stato: z.enum(states),
          note: text,
        })
        .parse(values);
      if (where) {
        const { rowCount } = await tx
          .update(capi)
          .set({
            ...data,
            ...updated,
            // Si conta da quando si è chiamato, non da quando si è corretto un numero. Chi sbaglia tasto
            // e torna indietro entro un'ora ritrova i giorni che c'erano. Dopo, è un'attesa nuova.
            contattato_il: sql`case when ${data.stato}='Contattato' and ${capi.stato}<>'Contattato'
              and (${capi.contattato_il} is null or ${capi.aggiornato_il}<now()-interval '1 hour')
              then ${today()}::date
              when ${data.stato}<>'Contattato' and ${capi.stato}<>'Contattato'
              and ${capi.aggiornato_il}<now()-interval '1 hour' then null
              else ${capi.contattato_il} end`,
          })
          .where(where);
        if (!rowCount) gone();
      } else
        await tx.insert(capi).values({
          ...data,
          corso: code,
          contattato_il: data.stato === 'Contattato' ? today() : null,
        });
      return;
    }
    case 'material':
    case 'deleteMaterial': {
      const where = id ? and(eq(materiali.corso, code), eq(materiali.id, uuid.parse(id))) : undefined;
      if (action === 'deleteMaterial') {
        if (!where) error(400);
        await tx.delete(materiali).where(where);
        return;
      }
      const { natura, ...data } = z
        .object({
          nome: text,
          quantita: amount.refine((n) => n > 0),
          base: z.enum(['in_tutto', 'per_persona', 'per_pattuglia']),
          natura: z.enum(['riutilizzabile', 'monouso', 'di_recupero']),
          link: z.union([z.literal(''), z.url({ protocol: /^https?$/ })]),
          costo_unitario: z.union([z.literal('').transform(() => null), amount]),
        })
        .parse(f.has('da_casa') ? { ...values, costo_unitario: '' } : values);
      const row = {
        ...data,
        da_casa: f.has('da_casa'),
        costo_unitario: f.has('da_casa') ? null : data.costo_unitario,
        riutilizzabile: natura === 'riutilizzabile',
        monouso: natura === 'monouso',
        di_recupero: natura === 'di_recupero',
      };
      if (where) {
        const { rowCount } = await tx.update(materiali).set(row).where(where);
        if (!rowCount) gone();
      } else await tx.insert(materiali).values({ ...row, corso: code });
      return;
    }
    case 'plan': {
      const data = z
        .object({
          piano_b: text.transform((a) => [{ s: '', a }]),
          requisiti: json(requirements),
          sicurezza_rischi: text,
          benessere_note: text,
        })
        .parse(values);
      await tx
        .insert(quadro)
        .values({ ...data, corso: code })
        .onConflictDoUpdate({ target: quadro.corso, set: { ...data, ...updated } });
      return;
    }
    case 'addMoment': {
      const [last] = await tx
        .select({ n: sql<number>`coalesce(max(ordine),-1)+1` })
        .from(momenti)
        .where(eq(momenti.corso, code));
      await tx
        .insert(momenti)
        .values({ corso: code, ordine: last.n, blocco: block.parse(f.get('blocco')) });
      return;
    }
    case 'moment':
    case 'up':
    case 'down':
    case 'deleteMoment': {
      const where = and(eq(momenti.corso, code), eq(momenti.id, uuid.parse(id)));
      if (action === 'deleteMoment') {
        await tx.delete(momenti).where(where);
        return;
      }
      if (action === 'moment') {
        const data = z
          .object({
            titolo: text,
            blocco: block,
            durata_min: z.coerce.number().int().min(1).max(1440),
            ora_fissa: z.union([z.literal('').transform(() => null), z.iso.time()]),
            affidato_a: text,
            cosa_si_fa: text,
            scaletta: json(z.array(step).max(200)),
          })
          .parse(values);
        const sum = data.scaletta.reduce((n, r) => n + r.dur, 0);
        if (sum > 1440) error(400, 'Durata eccessiva');
        const { rowCount } = await tx
          .update(momenti)
          .set({
            ...data,
            ...updated,
            durata_min: sum || data.durata_min,
            versione: sql`versione+1`,
            aggiornato_da: p.user_id,
          })
          .where(where);
        if (!rowCount) gone();
        return;
      }
      const all = await tx
        .select()
        .from(momenti)
        .where(eq(momenti.corso, code))
        .orderBy(asc(momenti.ordine), momenti.id);
      const rows = all.filter((r) => r.blocco === all.find((x) => x.id === id)?.blocco);
      const i = rows.findIndex((r) => r.id === id),
        j = i + (action === 'up' ? -1 : 1);
      if (i < 0 || !rows[j]) error(400, 'Posizione non valida');
      [rows[i], rows[j]] = [rows[j], rows[i]];
      for (const [ordine, r] of rows.entries())
        if (r.ordine !== ordine) await tx.update(momenti).set({ ordine }).where(eq(momenti.id, r.id));
      return;
    }
    default:
      error(400, 'Azione sconosciuta');
  }
}
