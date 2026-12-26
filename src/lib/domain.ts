import type { corsi, materiali, momenti } from './server/schema';
import type { Profile } from './server/auth';
export type Course = typeof corsi.$inferSelect;
export type Material = typeof materiali.$inferSelect;
export type Moment = typeof momenti.$inferSelect;
export type Step = { dur: number; titolo: string; cosa: string; fase?: string; testo?: string };
export type Plan = { s: string; a: string; c?: boolean };
export type Choice = { spec: string; n: number; testo: string; nota: string };
export type Abstract = Partial<{
  titolo: string;
  cosa: string;
  output: string;
  prova: string;
  prova_note: string;
  po_spec: string;
  po_n: number | null;
  po_list: Choice[];
  fisico: string;
  etichette: string[];
  capacita: string;
  portate: string;
  prova_n: number | null;
  domande_livello: string[];
  specialita_collegate: string[];
  timbri: Record<string, boolean>;
}>;
// «Cosa mettere nello zaino»: solo ciò che è specifico del corso.
export const ZAINO_MAX = 80;
// «Cosa si fa»: lunghezza consigliata, non un blocco. Oltre, sulla carta stampata il testo si rimpicciolisce.
export const COSA_CONSIGLIATI = 130;
// Limiti che bloccano la consegna, non il salvataggio: oltre, il testo non starebbe nel catalogo o sulla carta.
export const TITOLO_MAX = 80;
export const TESTO_MAX = 1500;
export const CAPACITA_RIGHE = 6;
export const CAPACITA_RIGA = 140;
export const righe = (s?: string) =>
  (s ?? '')
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);
export const capacitaTroppe = (s?: string) =>
  righe(s).length > CAPACITA_RIGHE || righe(s).some((x) => x.length > CAPACITA_RIGA);
// Etichette del corso: tre per ogni carta. I nomi compaiono identici sul catalogo pubblico e sulle carte
// stampate: se cambiano qui, vanno cambiati anche in index.html del repo del catalogo.
export const ETICHETTE_PER_CORSO = 3;
export const labels = [
  'Costruire',
  'Raccontare',
  'Prendersi cura',
  'Esplorare',
  'Mettersi alla prova',
  'Cavarsela con poco',
  'Guidare gli altri',
  'Fare qualcosa di utile',
] as const;
export type Label = (typeof labels)[number];
export const labelHelp: Record<Label, string> = {
  Costruire: 'fabbrica o ripara qualcosa con le proprie mani',
  Raccontare: 'prepara una storia, uno spettacolo, un video o un diario per qualcuno',
  'Prendersi cura': 'si occupa del benessere o della sicurezza di persone, oppure dell’ambiente',
  Esplorare: 'scopre un luogo o un ambiente che non conosce',
  'Mettersi alla prova':
    'affronta una difficoltà del corpo o una paura, oppure una sfida che può anche non riuscire',
  'Cavarsela con poco': 'risolve un problema con pochi mezzi o con materiali di fortuna',
  'Guidare gli altri': 'impara a condurre un gruppo, un gioco o un’attività',
  'Fare qualcosa di utile': 'lascia qualcosa che altri useranno davvero',
};
export const validLabels = (list?: string[]) =>
  [...new Set(list ?? [])].filter((x): x is Label => (labels as readonly string[]).includes(x));
export const states = ['Da contattare', 'Contattato', 'Ci sta', 'Non può'] as const;
// La pagina dei Capi Corso: un gruppo per ogni risposta, nell'ordine in cui si lavora.
export const gruppi: { stato: (typeof states)[number]; titolo: string; scelta: string }[] = [
  { stato: 'Da contattare', titolo: 'Da contattare', scelta: 'Da contattare' },
  { stato: 'Contattato', titolo: 'In attesa di risposta', scelta: 'In attesa' },
  { stato: 'Ci sta', titolo: 'Ci stanno', scelta: 'Ci sta' },
  { stato: 'Non può', titolo: 'Non possono', scelta: 'Non può' },
];
// Le pagine da mandare a un possibile Capo Corso: un documento per contesto, sul Drive.
export const VADEMECUM_CAPI: Record<string, { di: string; url: string }> = {
  Crocevia: {
    di: 'di Crocevia',
    url: 'https://docs.google.com/document/d/12LT4zeSo5Q0kv00BFNz98JQzgmAaCHmJ6g5MRQGN0L4/edit?usp=sharing',
  },
  Avamposto: {
    di: 'dell’Avamposto',
    url: 'https://docs.google.com/document/d/11bgyt4wZmj71fUgmbYeJkiFB6HBtI2kthdrbujNkNQk/edit?usp=sharing',
  },
  Erranti: {
    di: 'degli Erranti',
    url: 'https://docs.google.com/document/d/1iinSnGSjvY_pkGavVlTDE86kQh1O8lH7qPpK8TeIyfM/edit?usp=sharing',
  },
};
/** I segnaposto della guida: chi ha un contesto vede solo il suo documento, gli altri li vedono tutti. */
export function documentoCapi(ambito?: string | null) {
  const suo = VADEMECUM_CAPI[ambito ?? ''];
  return {
    link_capi: suo ? `[${suo.url}](${suo.url})` : '[link al documento del tuo contesto]',
    documento_capi: suo
      ? `[Vademecum per i Capi Corso ${suo.di}](${suo.url}).`
      : 'Ce n’è uno per contesto: ' +
        Object.entries(VADEMECUM_CAPI)
          .map(([nome, v]) => `[${nome}](${v.url})`)
          .join(', ') +
        '.',
  };
}
/** I giorni passati fra due date scritte come 2026-12-28. */
export const giorniFra = (da: string, a: string) =>
  Math.round((Date.parse(a + 'T12:00:00Z') - Date.parse(da + 'T12:00:00Z')) / 86_400_000);
export function choices(d: Abstract) {
  return (
    d.po_list ??
    (d.prova
      ? [{ spec: d.po_spec ?? '', n: d.po_n ?? 4, testo: d.prova, nota: d.prova_note ?? '' }]
      : [])
  );
}
export function checks(d: Abstract, advisory = true) {
  const len = (s?: string) => s?.trim().length ?? 0;
  return {
    Titolo: len(d.titolo) >= (advisory ? 3 : 1) && len(d.titolo) <= TITOLO_MAX,
    'Cosa si fa': len(d.cosa) >= (advisory ? 60 : 1) && len(d.cosa) <= TESTO_MAX,
    Output: len(d.output) >= (advisory ? 30 : 1) && len(d.output) <= TESTO_MAX,
    'Prova di PO': [1, 2, 3].includes(Number(d.prova_n)) && len(d.prova) >= 15,
    Impegno: !!d.fisico,
    'Tre etichette': validLabels(d.etichette).length === ETICHETTE_PER_CORSO,
    'Per partecipare dovete': len(d.capacita) >= (advisory ? 3 : 1) && !capacitaTroppe(d.capacita),
    'Cosa mettere nello zaino': len(d.portate) >= (advisory ? 3 : 1),
    'Tre domande del livello': [0, 1, 2].every((i) => len(d.domande_livello?.[i]) >= 8),
  };
}
export function scope(
  p: Pick<Profile, 'approvato' | 'ruolo' | 'corso' | 'ambito' | 'revocato'>,
  c: Pick<Course, 'codice' | 'ambito'>,
) {
  return (
    p.approvato &&
    !p.revocato &&
    (p.ruolo === 'admin' ||
      p.ruolo === 'settore' ||
      (p.ruolo === 'ambito' && p.ambito === c.ambito) ||
      (p.ruolo === 'maestro' && p.corso === c.codice))
  );
}
export function cost(
  m: Pick<Material, 'base' | 'quantita' | 'riutilizzabile' | 'costo_unitario'> & { da_casa?: boolean },
  c: Pick<Course, 'ragazzi_per_istanza' | 'pattuglie_per_istanza' | 'istanze' | 'giorni'>,
) {
  const per =
    m.quantita *
    (m.base === 'per_persona'
      ? Math.ceil(c.ragazzi_per_istanza)
      : m.base === 'per_pattuglia'
        ? Math.ceil(c.pattuglie_per_istanza)
        : 1);
  const total = per * c.istanze * (m.riutilizzabile ? 1 : c.giorni);
  return {
    per,
    total,
    euro: m.da_casa ? 0 : m.costo_unitario == null ? null : total * m.costo_unitario,
  };
}
export const euro = (v: number | null | undefined) =>
  v == null ? '—' : v.toLocaleString('it-IT', { style: 'currency', currency: 'EUR' });
export const norm = (v: string) => v.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
export const dateLabel = (v?: string | null) =>
  v
    ? new Date(v + 'T12:00:00Z').toLocaleDateString('it-IT', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'Europe/Rome',
      })
    : 'Da definire';
export const today = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' }).format(new Date());
const minutes = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
export const clock = (n: number) =>
  String(Math.floor(n / 60) % 24).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');

export const FEEDBACK_MIN = 5;
export const dayBounds = (ambito: string) =>
  ambito === 'Crocevia' ? { start: 600, end: 1050 } : { start: 540, end: 990 };
export function timeline(
  rows: Pick<Moment, 'blocco' | 'ora_fissa' | 'durata_min'>[],
  ambito: string,
  begin = '',
) {
  const day = dayBounds(ambito);
  const cursor = { mattino: (begin ? minutes(begin) : day.start) + 10, pomeriggio: 810 };
  return rows.map((m) => {
    const block = m.blocco === 'pomeriggio' ? 'pomeriggio' : 'mattino';
    const start = m.ora_fissa ? minutes(m.ora_fissa) : cursor[block],
      end = start + m.durata_min;
    const warning =
      start < cursor[block]
        ? 'Sovrapposizione'
        : block === 'mattino'
          ? end > 720
            ? 'Pausa pranzo'
            : ''
          : end > day.end - 10 - FEEDBACK_MIN
            ? 'Raccolta feedback o chiusura'
            : '';
    cursor[block] = end;
    return { start, end, warning };
  });
}
export function timetable(rows: Moment[], ambito: string, begin = '') {
  const day = dayBounds(ambito),
    start = begin ? minutes(begin) : day.start;
  const fixed = (start: number, end: number, title: string) => ({
    start,
    end,
    title,
    leader: '',
    warning: '',
  });
  return [
    ...timeline(rows, ambito, begin).map((t, i) => ({
      ...t,
      title: rows[i].titolo,
      leader: rows[i].affidato_a ?? '',
    })),
    ...(ambito === 'Crocevia'
      ? [fixed(540, 600, 'Viaggio di andata'), fixed(1050, 1110, 'Viaggio di rientro')]
      : []),
    fixed(start, start + 10, 'Quadrato di apertura'),
    fixed(720, 810, 'Pausa pranzo'),
    fixed(day.end - 10 - FEEDBACK_MIN, day.end - 10, 'Raccolta feedback · 5 minuti fissi'),
    fixed(
      day.end - 10,
      day.end,
      'Quadrato di chiusura' +
        (ambito === 'Avamposto'
          ? ' · fine vincolante, non si sfora: serve per spostarsi verso l’Agorà'
          : ''),
    ),
  ].sort((a, b) => a.start - b.start);
}
export const stages = [
  {
    key: 'abstract',
    label: 'Abstract',
    date: '2027-01-24',
    view: 'scheda',
    button: 'Consegno l’abstract',
  },
  {
    key: 'scheda',
    label: 'Scheda di Corso',
    date: '2027-02-20',
    view: 'corso',
    button: 'Consegno la Scheda di Corso',
  },
  {
    key: 'completa',
    label: 'Scheda completa',
    date: '2027-03-21',
    view: 'corso',
    button: 'Consegno la scheda completa',
  },
  { key: 'squadra', label: 'Squadra', date: '2027-03-31', view: 'capi', button: '' },
  {
    key: 'odp',
    label: 'Prova alle OdP',
    date: '2027-04-11',
    view: 'corso',
    button: 'Ho fatto la prova alle OdP',
  },
  {
    key: 'congelato',
    label: 'Corso congelato',
    date: '2027-04-30',
    view: 'corso',
    button: 'Congelo il corso',
  },
] as const;
export type Delivery = typeof import('./server/schema').consegne.$inferSelect;
export function delivered(rows: Pick<Delivery, 'tipo' | 'stato'>[], key: string) {
  return rows.some((x) => x.tipo === key && ['ok', 'consegnata'].includes(x.stato));
}
export function nextStage(rows: Delivery[]) {
  return stages.find((s) => s.key !== 'squadra' && !delivered(rows, s.key));
}
export function missing(
  key: string,
  rows: Delivery[],
  agenda: Moment[],
  items: Material[],
  plan?: typeof import('./server/schema').quadro.$inferSelect,
  now = today(),
) {
  const needs: string[] = [];
  if (!delivered(rows, 'abstract')) needs.push('l’abstract');
  if (key === 'odp') {
    if (!rows.some((x) => x.tipo === 'completa' && x.stato === 'ok'))
      needs.push('l’OK dei Responsabili sulla scheda completa');
    if (now < '2027-04-09') needs.push('la data del 9 aprile 2027');
    return needs;
  }
  if (key === 'congelato') {
    if (!delivered(rows, 'completa')) needs.push('la scheda completa');
    if (!delivered(rows, 'odp')) needs.push('la prova alle OdP');
    return needs;
  }
  const len = (x?: string | null) => x?.trim().length ?? 0;
  if (!agenda.length) needs.push('i momenti');
  if (!items.length) needs.push('i materiali');
  if (!plan?.piano_b.some((p) => len(p.a))) needs.push('il Piano B');
  if (len(plan?.sicurezza_rischi) < 10) needs.push('i rischi');
  const r = plan?.requisiti;
  if (len(r?.scelta?.cosa) < 5 || (r?.scelta?.esiti?.filter((x) => len(x) >= 3).length ?? 0) < 2)
    needs.push('una scelta reale con almeno due esiti');
  if (len(r?.output_concreto) < 20) needs.push('l’output concreto');
  if (!r?.livello) needs.push('quanto guida la pattuglia');
  if (new Set(r?.modi).size < 2) needs.push('almeno due modi di partecipare');
  if (key === 'completa') {
    if (!delivered(rows, 'scheda')) needs.push('la prima Scheda di Corso');
    if (items.some((m) => len(m.nome) && !m.da_casa && m.costo_unitario == null))
      needs.push('i costi di tutti i materiali');
    if (len(plan?.benessere_note) < 10) needs.push('il benessere');
    const a = r?.att;
    if (
      len(a?.titolo) < 3 ||
      len(a?.obiettivi) < 10 ||
      len(a?.cosa) < 30 ||
      (a?.scaletta?.filter((x) => Number(x.min) > 0 && len(x.cosa) >= 3).length ?? 0) < 3 ||
      len(a?.materiali) < 5 ||
      len(a?.utilita) < 10
    )
      needs.push('la scheda attività del Reparto completa');
  }
  return needs;
}

// Nomi e sezioni: iniziale maiuscola per tutti, anche se scritti TUTTO MAIUSCOLO o tutto minuscolo.
// Un testo già in maiuscolo/minuscolo misto (Di Cataldo, D’Angelo) resta com’è.
export function properCase(value?: string | null) {
  const t = (value ?? '').trim();
  if (!t) return '';
  if (t !== t.toUpperCase() && t !== t.toLowerCase()) return t;
  return t
    .toLowerCase()
    .replace(/(^|[\s'’-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());
}

// Il ruolo come lo leggono le persone: «ambito» è il nome interno del Responsabile di Contesto.
export function roleLabel(
  ruolo?: string | null,
  contesto?: string | null,
  corso?: string | null,
  nomeCorso?: string | null,
  titolo?: string | null,
) {
  if (ruolo === 'admin') return titolo || 'Responsabile di Area';
  if (ruolo === 'ambito')
    return [titolo || 'Responsabile di Contesto', contesto].filter(Boolean).join(' · ');
  if (ruolo === 'maestro')
    return [titolo || 'Maestro delle Tecniche', [corso, nomeCorso].filter(Boolean).join(' ')]
      .filter((x) => x)
      .join(' · ');
  if (ruolo === 'settore') return titolo || 'Responsabile di Settore';
  return '';
}
/** Così comincia la richiesta di un Maestro che ha perso un testo. */
export const PERSO = 'Ho perso un testo. ';
