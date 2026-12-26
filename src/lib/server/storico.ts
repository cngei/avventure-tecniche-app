import { and, eq, inArray, like, ne, sql } from 'drizzle-orm';
import { error } from '@sveltejs/kit';
import { createHash, randomUUID } from 'node:crypto';
import { setImmediate as respira } from 'node:timers/promises';
import { z } from 'zod';
import { delivered, PERSO, scope, type Abstract, type Course, type Delivery } from '../domain';
import { defaults, LIVELLI, MODI, SDG } from '../planning';
import { cercaPerdite, sfoltisci } from '../perdite';
import {
  capi,
  consegne,
  corsi,
  domande,
  materiali,
  momenti,
  profili,
  quadro,
  schede,
  storico,
  versioniModuli,
} from './schema';
import { db, type Tx } from './db';
import type { Profile } from './auth';

const TIPI = {
  schede: 'Abstract',
  corso_quadro: 'Piano del corso',
  momenti: 'Momento',
  materiali: 'Materiale',
  capi_corso: 'Capo Corso',
} as const;
type Tabella = keyof typeof TIPI;
type Dati = Record<string, unknown>;

// Solo ciò che una persona ha scritto, con il nome che ha nella pagina. Ogni campo si rimette da solo.
const CAMPI: Record<Tabella, [string, string][]> = {
  schede: [
    ['titolo', 'Titolo'],
    ['cosa', 'Cosa si fa'],
    ['output', 'Cosa si porta a casa'],
    ['prova', 'Prova di PO'],
    ['prova_note', 'Nota sulla prova'],
    ['specialita_collegate', 'Specialità collegate'],
    ['fisico', 'Impegno fisico'],
    ['capacita', 'Per partecipare dovete'],
    ['portate', 'Cosa mettere nello zaino'],
    ['etichette', 'Etichette'],
    ['domande_livello.0', 'Domanda 1'],
    ['domande_livello.1', 'Domanda 2'],
    ['domande_livello.2', 'Domanda 3'],
  ],
  corso_quadro: [
    ['requisiti.output_concreto', 'Cosa resta in mano alla pattuglia'],
    ['requisiti.livello', 'Livello di partecipazione'],
    ['requisiti.scelta.cosa', 'Che cosa sceglie la pattuglia'],
    ['requisiti.scelta.esiti', 'I possibili esiti della scelta'],
    ['requisiti.modi', 'Modi di partecipare'],
    ['requisiti.modi_dove', 'Dove si partecipa così'],
    ['requisiti.sdg', 'Obiettivi di sviluppo sostenibile'],
    ['requisiti.sdg_come', 'Come si lavora sugli obiettivi'],
    ['requisiti.att.titolo', 'Attività da proporre al Reparto · titolo'],
    ['requisiti.att.obiettivi', 'Attività da proporre al Reparto · obiettivi'],
    ['requisiti.att.cosa', 'Attività da proporre al Reparto · cosa si fa'],
    ['requisiti.att.scaletta', 'Attività da proporre al Reparto · scaletta'],
    ['requisiti.att.materiali', 'Attività da proporre al Reparto · materiali'],
    ['requisiti.att.utilita', 'Attività da proporre al Reparto · utilità'],
    ['piano_b', 'Piano B'],
    ['sicurezza_rischi', 'Sicurezza'],
    ['benessere_note', 'Benessere'],
  ],
  momenti: [
    ['titolo', 'Titolo'],
    ['blocco', 'Parte della giornata'],
    ['ora_fissa', 'Ora fissa'],
    ['durata_min', 'Minuti'],
    ['affidato_a', 'Affidato a'],
    ['cosa_si_fa', 'Cosa si fa'],
    ['scaletta', 'Scaletta'],
  ],
  materiali: [
    ['nome', 'Nome'],
    ['quantita', 'Quantità'],
    ['costo_unitario', 'Euro a pezzo'],
    ['link', 'Link'],
  ],
  capi_corso: [
    ['nome', 'Nome'],
    ['sezione', 'Sezione'],
    ['telefono', 'Telefono'],
    ['email', 'Email'],
    ['profilo', 'Profilo'],
    ['stato', 'Stato'],
    ['note', 'Note'],
  ],
};
const etichette = new Map([...MODI, ...LIVELLI].map(([k, nome]) => [k, nome]));
function parole(v: unknown): string {
  if (v == null || typeof v === 'boolean') return '';
  if (typeof v === 'number') return v.toLocaleString('it-IT');
  if (typeof v === 'string') return v.trim();
  if (Array.isArray(v)) return v.map(parole).filter(Boolean).join('\n');
  return Object.values(v).map(parole).filter(Boolean).join(' · ');
}
const contenuto = (t: Tabella, riga: Dati) => (t === 'schede' ? (riga.dati as Dati) : riga) ?? {};
const prendi = (d: Dati, campo: string): unknown =>
  campo.split('.').reduce<unknown>((v, k) => (v as Dati | null | undefined)?.[k], d);
/** Il campo come lo legge una persona, non come sta nel database. */
function leggibile(d: Dati, campo: string): string {
  const v = prendi(d, campo);
  if (campo === 'requisiti.livello') return etichette.get(String(v ?? '')) ?? parole(v);
  if (campo === 'requisiti.modi')
    return ((v as string[] | undefined) ?? []).map((x) => etichette.get(x) ?? x).join('\n');
  if (campo === 'requisiti.sdg')
    return ((v as unknown[] | undefined) ?? [])
      .map((x) => (Number(x) ? `${x} · ${SDG[Number(x) - 1] ?? ''}` : parole(x)))
      .filter(Boolean)
      .join('\n');
  if (campo === 'scaletta' || campo.endsWith('.scaletta'))
    return ((v as { titolo?: string; cosa?: string; dur?: number; min?: number | string }[]) ?? [])
      .map((x) => {
        const minuti = x.dur ?? x.min;
        return [x.titolo, x.cosa, minuti ? `${minuti} minuti` : ''].filter(Boolean).join(' · ');
      })
      .filter(Boolean)
      .join('\n');
  if (campo === 'piano_b')
    return ((v as { s?: string; a?: string }[]) ?? [])
      .map((x) => [x.s, x.a].filter(Boolean).join(' · '))
      .filter(Boolean)
      .join('\n');
  return parole(v);
}
const minuti = (scaletta: unknown) =>
  ((scaletta as { dur: number }[] | null) ?? []).reduce((n, x) => n + (x.dur || 0), 0);
const impronta = (d: Dati, campo: string) =>
  createHash('sha256').update(leggibile(d, campo)).digest('hex').slice(0, 20);
const conNome = (t: Tabella) => ['momenti', 'materiali', 'capi_corso'].includes(t);
const campoNome = (t: Tabella) => (t === 'momenti' ? 'titolo' : 'nome');

// Rimettono a posto solo i Responsabili di Area: il Maestro chiede, con «Ho perso un testo».
const puoRitrovare = (p: Profile) => p.ruolo === 'admin';

/** Le richieste «Ho perso un testo» a cui nessuno ha ancora risposto. */
export async function richiesteAperte(p: Profile, code?: string) {
  if (p.ruolo !== 'maestro' && p.ruolo !== 'admin') return [];
  const mie = p.ruolo === 'maestro' ? eq(domande.autore, p.user_id) : eq(domande.corso, code ?? '');
  const rows = await db
    .select({ id: domande.id, testo: domande.testo, quando: domande.creata_il })
    .from(domande)
    .where(and(mie, ne(domande.stato, 'risposta'), like(domande.testo, PERSO + '%')))
    .orderBy(domande.creata_il);
  return rows.map((r) => ({ ...r, testo: r.testo.slice(PERSO.length) }));
}

type Riga = {
  id: string;
  tabella: Tabella;
  riga: string;
  eliminata: boolean;
  dati: Dati;
  autore: string | null;
  quando: string;
};
type Voce = {
  id: string;
  campo: string;
  /** Che cosa è: «Momento · Accendiamo il fuoco». */
  nome: string;
  eliminata: boolean;
  abstract: boolean;
  quando: string;
  ripristino: boolean;
  autore: string | null;
  campi: { nome: string; prima: string; adesso: string | null }[];
  visto: string;
  /** Il campo appartiene a una voce eliminata: prima si rimette quella. */
  dentro: string | null;
};
const MAX = 300;

/** Le voci eliminate e i testi persi di un corso, dal più recente. */
export async function leggiStorico(p: Profile, code: string, tutto = false) {
  const [c] = await db.select().from(corsi).where(eq(corsi.codice, code));
  if (!c || !scope(p, c) || !puoRitrovare(p)) error(403);
  const rows = await db.select().from(consegne).where(eq(consegne.corso, code));
  const { voci, persone } = await db.transaction(
    async (tx) => {
      const { rows: ora } = await tx.execute<{ tabella: Tabella; riga: string; dati: Dati }>(sql`
    select 'schede' as tabella, corso as riga, to_jsonb(t) - 'pubblicata' as dati from schede t where corso=${code}
    union all select 'corso_quadro', corso, to_jsonb(t) from corso_quadro t where corso=${code}
    union all select 'momenti', id::text, to_jsonb(t) from momenti t where corso=${code}
    union all select 'materiali', id::text, to_jsonb(t) from materiali t where corso=${code}
    union all select 'capi_corso', id::text, to_jsonb(t) from capi_corso t where corso=${code}`);
      const vive = new Map(ora.map((r) => [r.tabella + r.riga, contenuto(r.tabella, r.dati)]));
      const { rows: capiArea } = await tx.execute<{ user_id: string }>(
        sql`select user_id::text from profili where keycloak_admin`,
      );
      const admin = new Set(capiArea.map((r) => r.user_id));
      const voci: Voce[] = [];
      let blocco: Riga[] = [];
      // Si legge un pezzo per volta: la storia di un corso può essere lunga.
      let da = { tabella: '', riga: '', id: '0' };
      let elemento: ReturnType<typeof storia> | null = null,
        letti = 0;
      do {
        ({ rows: blocco } = await tx.execute<Riga>(sql`
      select id::text, tabella, riga, eliminata, dati, autore,
        to_char(quando at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"') as quando
      from storico_corsi
      where corso=${code} and (tabella, riga, id) > (${da.tabella}, ${da.riga}, ${da.id}::bigint)
      order by storico_corsi.tabella, storico_corsi.riga, storico_corsi.id limit 500`));
        for (const r of blocco) {
          if (elemento?.chiave !== r.tabella + r.riga) {
            if (elemento) voci.push(...(await elemento.fine()));
            elemento = storia(r, vive.get(r.tabella + r.riga), admin);
          }
          elemento.leggi(r);
          // Il server serve tutti: ogni tanto si lascia passare chi sta salvando.
          if (++letti % 25 === 0) await respira();
        }
        if (blocco.length) da = blocco[blocco.length - 1];
      } while (blocco.length);
      if (elemento) voci.push(...(await elemento.fine()));
      const ids = [...new Set(voci.map((v) => v.autore).filter((x): x is string => !!x))];
      const persone = ids.length
        ? await tx
            .select({ id: profili.user_id, nome: profili.nome, cognome: profili.cognome })
            .from(profili)
            .where(inArray(profili.user_id, ids))
        : [];
      return { voci, persone };
    },
    { isolationLevel: 'repeatable read', accessMode: 'read only' },
  );
  const nomi = new Map(persone.map((x) => [x.id, [x.nome, x.cognome].filter(Boolean).join(' ')]));
  const firmate = voci
    .map(({ autore, ...v }) => ({ ...v, da: (autore && nomi.get(autore)) || null }))
    .sort((a, b) => Number(b.id) - Number(a.id))
    .sort((a, b) => b.quando.localeCompare(a.quando));
  const testi = firmate.filter((v) => !v.eliminata && !v.dentro);
  return {
    corso: { codice: c.codice, nome: c.nome },
    eliminate: firmate.filter((v) => v.eliminata),
    dentro: firmate.filter((v) => v.dentro),
    testi: tutto ? testi : testi.slice(0, MAX),
    altri: tutto ? 0 : Math.max(0, testi.length - MAX),
    congelato: delivered(rows, 'congelato'),
    consegnato: delivered(rows, 'abstract'),
  };
}
/** La storia di una voce sola: le sue righe arrivano dalla più vecchia. */
function storia(prima: Riga, viva: Dati | undefined, admin: Set<string>) {
  const { tabella } = prima;
  const campi = CAMPI[tabella].map(([k, nome]) => ({ k, nome, c: cercaPerdite<Riga>() }));
  const scritto = new Map<string, string | null>();
  let ultima: Riga | null = null,
    nome = '';
  function passo(d: Dati, dove: Riga) {
    // Chi ha sostituito la versione «ultima» è scritto accanto a lei.
    const rimesso = !!ultima?.autore && admin.has(ultima.autore);
    scritto.set(dove.id, ultima?.autore ?? null);
    for (const x of campi) x.c.leggi(leggibile(d, x.k), dove, ultima ?? dove, rimesso);
    if (conNome(tabella)) nome = leggibile(d, campoNome(tabella)) || nome;
  }
  return {
    chiave: tabella + prima.riga,
    leggi(r: Riga) {
      passo(contenuto(tabella, r.dati), r);
      ultima = r;
    },
    async fine(): Promise<Voce[]> {
      const coda = ultima!;
      const adesso = viva ?? contenuto(tabella, coda.dati);
      if (viva) passo(viva, { ...coda, id: 'adesso' });
      const attuale = conNome(tabella) ? leggibile(adesso, campoNome(tabella)) : '';
      // Il Maestro ricorda il nome di prima, non «Ops».
      const vecchi = conNome(tabella)
        ? sfoltisci(campi.find((x) => x.k === campoNome(tabella))!.c.trovati, attuale).map(
            (x) => x.testo,
          )
        : [];
      const titolo = conNome(tabella)
        ? `${TIPI[tabella]} · ${attuale || nome || 'senza nome'}` +
          (vecchi[0] && vecchi[0] !== (attuale || nome) ? ` (prima: ${vecchi[0]})` : '')
        : TIPI[tabella];
      const comune = { nome: titolo, abstract: tabella === 'schede' };
      const voci: Voce[] = [];
      for (const { k, nome, c } of campi) {
        await respira();
        // Con una scaletta i minuti sono la sua somma: si rimette quella.
        if (k === 'durata_min' && minuti(adesso.scaletta)) continue;
        const ora = leggibile(adesso, k);
        for (const t of sfoltisci(c.trovati, ora))
          voci.push({
            ...comune,
            id: t.dove.id,
            campo: k,
            eliminata: false,
            quando: t.quando.quando,
            ripristino: t.ripristino,
            autore: scritto.get(t.dove.id) ?? null,
            campi: [{ nome, prima: t.testo, adesso: ora }],
            visto: impronta(adesso, k),
            dentro: viva ? null : coda.id,
          });
      }
      if (!viva)
        voci.push({
          ...comune,
          id: coda.id,
          campo: '',
          eliminata: true,
          quando: coda.quando,
          ripristino: false,
          autore: scritto.get(coda.id) ?? null,
          campi: campi
            .map(({ k, nome }) => ({ nome, prima: leggibile(adesso, k), adesso: null }))
            .filter((x) => x.prima),
          visto: '',
          dentro: null,
        });
      return voci;
    },
  };
}

const MODULO: Record<Tabella, (riga: string) => string> = {
  schede: () => 'sheet',
  corso_quadro: () => 'plan',
  momenti: (id) => 'moment:' + id,
  materiali: (id) => 'material:' + id,
  capi_corso: (id) => 'staff:' + id,
};
const CAMBIATO =
  'Intanto qualcuno ha cambiato questo testo. Ora vedi quello nuovo: rileggilo e, se serve ancora, ripremi.';

/** Rimette a posto una voce eliminata, oppure un campo solo. Il resto di ciò che c'è adesso non si tocca. */
export async function rimetti(tx: Tx, p: Profile, c: Course, rows: Delivery[], f: FormData) {
  if (!puoRitrovare(p)) error(403, 'Sola lettura');
  const code = c.codice;
  const { id, campo, visto } = z
    .object({
      id: z.coerce.number().int().positive(),
      campo: z.string().max(60).default(''),
      visto: z.string().max(40).default(''),
    })
    .parse(Object.fromEntries(f));
  const [v] = await tx
    .select()
    .from(storico)
    .where(and(eq(storico.id, id), eq(storico.corso, code)));
  if (!v) error(410, 'Questa versione non c’è più.');
  const tabella = v.tabella as Tabella;
  if (tabella === 'schede' && delivered(rows, 'abstract'))
    error(409, 'L’abstract è consegnato: prima chiedi al Maestro una correzione dal cruscotto.');
  const d = contenuto(tabella, v.dati as Dati);
  if (campo) await rimettiCampo(tx, p, c, tabella, v.riga, d, campo, visto);
  else if (v.eliminata) await rimettiVoce(tx, tabella, v.dati as Dati);
  else error(400, 'Scegli quale testo rimettere.');
  // Una finestra rimasta aperta sul testo di prima se ne accorge, invece di salvarci sopra.
  const versione = 'rimesso-' + randomUUID() + ':1';
  const modulo = MODULO[tabella](v.riga);
  await tx
    .insert(versioniModuli)
    .values({ corso: code, modulo, versione })
    .onConflictDoUpdate({ target: [versioniModuli.corso, versioniModuli.modulo], set: { versione } });
}
async function rimettiVoce(tx: Tx, tabella: Tabella, d: Dati) {
  const quando = { aggiornato_il: new Date().toISOString() };
  let messe: number | null = 0;
  if (tabella === 'momenti')
    ({ rowCount: messe } = await tx
      .insert(momenti)
      .values({ ...d, ...quando } as typeof momenti.$inferInsert)
      .onConflictDoNothing());
  else if (tabella === 'materiali') {
    const riga = { ...d } as typeof materiali.$inferInsert;
    if (riga.momento_id) {
      const [m] = await tx
        .select({ id: momenti.id })
        .from(momenti)
        .where(eq(momenti.id, riga.momento_id));
      if (!m) riga.momento_id = null;
    }
    ({ rowCount: messe } = await tx.insert(materiali).values(riga).onConflictDoNothing());
  } else if (tabella === 'capi_corso')
    ({ rowCount: messe } = await tx
      .insert(capi)
      .values({ ...d, ...quando } as typeof capi.$inferInsert)
      .onConflictDoNothing());
  else error(400);
  if (!messe) error(409, 'Questa voce è già tornata al suo posto.');
}
async function rimettiCampo(
  tx: Tx,
  p: Profile,
  c: Course,
  tabella: Tabella,
  riga: string,
  d: Dati,
  campo: string,
  visto: string,
) {
  if (!CAMPI[tabella]?.some(([k]) => k === campo)) error(400);
  const code = c.codice;
  const quando = { aggiornato_il: new Date().toISOString() };
  const tavola = { schede, corso_quadro: quadro, momenti, materiali, capi_corso: capi }[tabella];
  const dove = {
    schede: eq(schede.corso, code),
    corso_quadro: eq(quadro.corso, code),
    momenti: and(eq(momenti.corso, code), sql`${momenti.id}::text=${riga}`),
    materiali: and(eq(materiali.corso, code), sql`${materiali.id}::text=${riga}`),
    capi_corso: and(eq(capi.corso, code), sql`${capi.id}::text=${riga}`),
  }[tabella];
  const [viva] = (await tx.select().from(tavola).where(dove).for('update')) as Dati[];
  if (!viva) error(409, 'Questa voce è stata eliminata: prima rimetti la voce, poi il testo.');
  const adesso = contenuto(tabella, viva);
  if (impronta(adesso, campo) !== visto) error(409, CAMBIATO);
  const valore = prendi(d, campo);
  if (tabella === 'schede') {
    const dati = campoAbstract(c, adesso as Abstract, d as Abstract, campo);
    await tx
      .update(schede)
      .set({ dati, aggiornata_da: p.user_id, aggiornata_il: quando.aggiornato_il })
      .where(eq(schede.corso, code));
  } else if (campo.startsWith('requisiti.')) {
    const requisiti = defaults(adesso.requisiti as Parameters<typeof defaults>[0]);
    const passi = campo.split('.').slice(1);
    const ultimo = passi.pop()!;
    const dentro = passi.reduce<Dati>((v, k) => v[k] as Dati, requisiti as unknown as Dati);
    dentro[ultimo] = valore ?? '';
    await tx
      .update(quadro)
      .set({ requisiti, ...quando })
      .where(dove);
  } else {
    const set: Dati = { [campo]: valore, ...(tabella === 'materiali' ? {} : quando) };
    if (campo === 'durata_min' && minuti(adesso.scaletta))
      error(409, 'I minuti di questo momento sono la somma della scaletta: rimetti la scaletta.');
    // Un materiale portato da casa non ha prezzo: se torna il prezzo, si compra.
    if (campo === 'costo_unitario') set.da_casa = false;
    // Con «In attesa» tornano anche i giorni passati ad aspettare.
    if (tabella === 'capi_corso' && campo === 'stato') set.contattato_il = d.contattato_il ?? null;
    // I minuti di un momento sono la somma della sua scaletta.
    if (campo === 'scaletta' && minuti(valore)) set.durata_min = minuti(valore);
    await tx.update(tavola).set(set).where(dove);
  }
}
function campoAbstract(c: Course, adesso: Abstract, d: Abstract, campo: string): Abstract {
  const principale = c.specialita[0] ?? '';
  if (campo.startsWith('domande_livello.')) {
    const i = Number(campo.split('.')[1]);
    const tre = [0, 1, 2].map((n) => adesso.domande_livello?.[n] ?? '');
    tre[i] = d.domande_livello?.[i] ?? '';
    return { ...adesso, domande_livello: tre };
  }
  if (campo === 'prova') {
    if (d.po_spec && d.po_spec !== principale)
      error(409, 'Questa prova era di un’altra specialità: ora la prova la deve scegliere il Maestro.');
    return {
      ...adesso,
      prova: d.prova,
      prova_n: d.prova_n,
      po_n: d.po_n,
      po_spec: principale,
      po_list: d.po_list?.map((x) => ({ ...x, nota: adesso.prova_note ?? '' })),
    };
  }
  if (campo === 'prova_note')
    return {
      ...adesso,
      prova_note: d.prova_note,
      po_list: adesso.po_list?.map((x) => ({ ...x, nota: d.prova_note ?? '' })),
    };
  if (campo === 'specialita_collegate') {
    const collegate = d.specialita_collegate?.filter((s) => s !== principale) ?? [];
    if (!collegate.length)
      error(409, 'Questa specialità adesso è la principale del corso: non può essere anche collegata.');
    return { ...adesso, specialita_collegate: collegate };
  }
  return { ...adesso, [campo]: d[campo as keyof Abstract] };
}
