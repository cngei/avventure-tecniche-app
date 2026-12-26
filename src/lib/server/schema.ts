import { sql } from 'drizzle-orm';
import {
  pgTable as table,
  integer,
  text,
  uuid,
  boolean,
  numeric,
  timestamp,
  time,
  date,
  serial,
  bigserial,
  jsonb,
  primaryKey,
  uniqueIndex,
  unique,
  check,
} from 'drizzle-orm/pg-core';
import type { Requirements } from '../planning';
import type { Abstract, Step, Plan } from '../domain';

const now = () => timestamp({ withTimezone: true, mode: 'string' }).notNull().defaultNow();
const dateTime = () => timestamp({ withTimezone: true, mode: 'string' });
const id = () => uuid().primaryKey().defaultRandom();
const list = () => text().array().notNull().default([]);
const number = () => numeric({ mode: 'number' });
const zero = () => integer().notNull().default(0);
const flag = () => boolean().notNull().default(false);

export const corsi = table('corsi', {
  codice: text().primaryKey(),
  ambito: text().notNull(),
  nome: text().notNull(),
  specialita: list(),
  principale_candidate: text().array(),
  ragazzi_iscritti: number(),
  ordine: integer().notNull(),
  istanze: integer().notNull().default(3),
  giorni: integer().notNull().default(6),
  ragazzi_per_istanza: number().notNull().default(35),
  pattuglie_per_istanza: number().notNull().default(5),
  istanze_base: integer(),
  jolly: flag(),
  adulti_per_istanza: integer(),
  cr_in_staff: flag(),
  capi_corso: integer(),
  posti_cr_turno: integer(),
  esterni_necessari: integer(),
});
const course = () =>
  text()
    .notNull()
    .references(() => corsi.codice);
export const profili = table(
  'profili',
  {
    user_id: id(),
    issuer: text(),
    subject: text(),
    email: text(),
    nome: text(),
    cognome: text(),
    telefono: text(),
    sezione: text(),
    ruolo_richiesto: text(),
    ambito_richiesto: text(),
    corso_richiesto: text(),
    ruolo: text({ enum: ['settore', 'ambito', 'maestro'] }),
    keycloak_admin: flag(),
    ambito: text(),
    titolo: text(),
    corso: text().references(() => corsi.codice),
    approvato: flag(),
    creato_il: now(),
    approvato_il: dateTime(),
    revocato: flag(),
  },
  (t) => [
    unique().on(t.issuer, t.subject),
    uniqueIndex('profile_email').on(sql`lower(trim(${t.email}))`),
    uniqueIndex('one_maestro')
      .on(t.corso)
      .where(sql`approvato and ruolo='maestro'`),
    check('local_role', sql`ruolo <> 'admin'`),
    check('identity_pair', sql`(issuer is null) = (subject is null)`),
    check(
      'valid_role',
      sql`not approvato or (not revocato and ruolo is not null and (ruolo in ('admin','settore') or (ruolo='maestro' and corso is not null) or (ruolo='ambito' and ambito is not null)))`,
    ),
  ],
);
export const approvedProfile = sql<boolean>`(${profili.approvato} or ${profili.keycloak_admin})`;
const user = () => uuid().references(() => profili.user_id);
export const sessions = table('sessions', {
  hash: text().primaryKey(),
  user_id: user().notNull(),
  expires: timestamp({ withTimezone: true }).notNull(),
});
export const email_ammesse = table('email_ammesse', {
  email: text().primaryKey(),
  ruolo: text().notNull(),
  ambito: text(),
  corso: text(),
  nome: text(),
});
export const equipaggio = table('equipaggio_profilo', {
  user_id: user().primaryKey(),
  perche: text(),
  posso: text(),
  cerco: text(),
  foto_path: text(),
  aggiornato_il: now(),
});
export const schede = table('schede', {
  corso: course().primaryKey(),
  dati: jsonb().$type<Abstract>().notNull().default({}),
  // Ultimo testo approvato: è quello che legge il catalogo, anche mentre il Maestro ne corregge un altro.
  pubblicata: jsonb().$type<Abstract>(),
  stato: text().notNull().default('da_iniziare'),
  aggiornata_il: now(),
  aggiornata_da: text(),
});
export const versioni = table('schede_versioni', {
  id: bigserial({ mode: 'number' }).primaryKey(),
  corso: course(),
  dati: jsonb().notNull(),
  creata_il: now(),
  autore: text(),
});
// Lo riempie il database da solo (trigger «ricorda», migrazione 0023) a ogni testo cambiato o voce eliminata.
export const storico = table('storico_corsi', {
  id: bigserial({ mode: 'number' }).primaryKey(),
  corso: text().notNull(),
  tabella: text().notNull(),
  riga: text().notNull(),
  eliminata: boolean().notNull(),
  dati: jsonb().notNull(),
  autore: text(),
  quando: now(),
});
// Versione corrente di ogni modulo che si salva da solo: serve ad accorgersi di due finestre aperte.
export const versioniModuli = table(
  'versioni_moduli',
  {
    corso: course().notNull(),
    modulo: text().notNull(),
    versione: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.corso, t.modulo] })],
);
// Ricevute degli invii già eseguiti: ripetere un invio rimasto senza risposta non crea doppioni.
export const invii = table(
  'invii',
  {
    user_id: uuid().notNull(),
    codice: uuid().notNull(),
    impronta: text().notNull(),
    quando: now(),
  },
  (t) => [primaryKey({ columns: [t.user_id, t.codice] })],
);
export const capi = table('capi_corso', {
  id: bigserial({ mode: 'number' }).primaryKey(),
  corso: course(),
  profilo: text(),
  nome: text(),
  contatto: text(),
  chi_contatta: text(),
  stato: text().notNull().default('Da contattare'),
  note: text(),
  aggiornato_il: now(),
  sezione: text(),
  telefono: text(),
  email: text(),
  /** Da quando si aspetta una risposta. */
  contattato_il: date(),
});
const safety = () => ({
  piano_b_situazioni: list(),
  piano_b_note: text(),
  piano_b_referente: text(),
  sicurezza_rischi: text(),
  sicurezza_referente: text(),
  benessere_note: text(),
  benessere_referente: text(),
  aggiornato_il: now(),
});
export const quadro = table('corso_quadro', {
  id: id(),
  corso: course().unique(),
  ...safety(),
  rielaborazione_min: integer(),
  requisiti: jsonb().$type<Requirements>(),
  piano_b: jsonb().$type<Plan[]>().notNull().default([]),
});
export const momenti = table('momenti', {
  id: id(),
  corso: course(),
  ordine: zero(),
  titolo: text().notNull().default('Nuovo momento'),
  durata_min: integer().notNull().default(60),
  blocco: text().notNull().default('mattino'),
  ora_fissa: time(),
  colore: text(),
  tipo_momento: text(),
  affidato_a: text(),
  strumenti_metodo: list(),
  tipo_attivita: text(),
  cosa_si_fa: text(),
  scaletta: jsonb().$type<Step[]>().notNull().default([]),
  ...safety(),
  links: jsonb().notNull().default([]),
  versione: integer().notNull().default(1),
  aggiornato_da: text(),
});
export const materiali = table('materiali', {
  id: id(),
  momento_id: uuid().references(() => momenti.id, { onDelete: 'set null' }),
  corso: course(),
  nome: text().notNull().default(''),
  quantita: number().notNull().default(1),
  base: text().notNull().default('in_tutto'),
  provenienza: text(),
  chi_procura: text(),
  riutilizzabile: flag(),
  monouso: flag(),
  di_recupero: flag(),
  pronto: flag(),
  nota: text(),
  link: text(),
  costo_unitario: number(),
  da_casa: flag(),
});
export const budget = table('budget_corso', {
  corso: course().primaryKey(),
  tetto: number(),
  per_ragazzo: number(),
  per_istanza: number(),
  incluso: list(),
  escluso: list(),
  classe: text(),
});
export const spese = table('spese', {
  id: id(),
  corso: course(),
  voce: text().notNull(),
  importo: number().notNull(),
  stato: text().notNull().default('prevista'),
  creato_da: user(),
  creato_il: now(),
});
export const numeri = table('numeri_campo', {
  chiave: text().primaryKey(),
  gruppo: text().notNull(),
  etichetta: text().notNull(),
  valore: number(),
  nota: text(),
  aggiornato_il: now(),
});
export const numeri_storico = table('numeri_storico', {
  id: serial().primaryKey(),
  quando: now(),
  autore: user(),
  prima: jsonb().$type<Record<string, number | null>>().notNull(),
  dopo: jsonb().$type<Record<string, number | null>>().notNull(),
  corsi_aggiornati: zero(),
  corsi_congelati: zero(),
});
export const documenti = table('documenti', {
  slug: text().primaryKey(),
  titolo: text().notNull(),
  categoria: text().notNull().default('guida'),
  ordine: zero(),
  md: text().notNull().default(''),
  aggiornato_il: now(),
});
export const specialita = table('specialita', {
  nome: text().primaryKey(),
  area: text().notNull(),
  tipo: text().notNull(),
  jolly: flag(),
  ordine: zero(),
  obiettivo: text(),
});
export const suggerite = table(
  'specialita_suggerite',
  {
    corso: course(),
    specialita: text()
      .notNull()
      .references(() => specialita.nome),
    ordine: zero(),
  },
  (t) => [primaryKey({ columns: [t.corso, t.specialita] })],
);
export const prove = table(
  'prove_po',
  {
    specialita: text()
      .notNull()
      .references(() => specialita.nome),
    n: integer().notNull(),
    testo: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.specialita, t.n] })],
);
export const domande = table('domande', {
  id: id(),
  corso: course(),
  autore: user().notNull(),
  testo: text().notNull(),
  motivo: text(),
  entro: date(),
  stato: text().notNull().default('aperta'),
  risposta: text(),
  risposta_da: user(),
  creata_il: now(),
  salita_il: dateTime(),
  risposta_il: dateTime(),
});
export const consegne = table(
  'consegne',
  {
    id: id(),
    corso: course(),
    tipo: text().notNull(),
    stato: text().notNull().default('consegnata'),
    giri: integer().notNull().default(1),
    reminder_sent: flag(),
    consegnata_il: now(),
    consegnata_da: user(),
    esito_il: dateTime(),
    esito_da: user(),
    nota: text(),
  },
  (t) => [unique().on(t.corso, t.tipo)],
);
export const riunioni = table('riunioni', {
  id: serial().primaryKey(),
  titolo: text().notNull(),
  data: date(),
  luogo: text(),
  note: text(),
  ordine: zero(),
  obiettivo: text(),
  attesi: text(),
  se_non_succede: text(),
  entro: date(),
  durata_min: integer().default(120),
  verso: text(),
  prima: text(),
  dopo: text(),
  chiedi: text(),
});
export const attivita = table('riunione_attivita', {
  id: serial().primaryKey(),
  riunione_id: integer()
    .notNull()
    .references(() => riunioni.id),
  testo: text().notNull(),
  ordine: zero(),
  tipo: text(),
  titolo: text(),
  durata_min: integer(),
  come: text(),
  esce: text(),
});
export const milestones = table('milestones', {
  id: serial().primaryKey(),
  data: date().notNull(),
  titolo: text().notNull(),
  descrizione: text(),
  riunione_id: integer().references(() => riunioni.id),
  per_ambito: text(),
  data_fine: date(),
  tipo: text().notNull().default('scadenza'),
  confermata: boolean().notNull().default(true),
});
export const mail = table('mail_queue', {
  id: id(),
  recipient: user().notNull(),
  subject: text().notNull(),
  destination: text().notNull().default('domande'),
  attempts: zero(),
  next_attempt: now(),
});
export const votes = table(
  'voti',
  {
    domanda: uuid()
      .notNull()
      .references(() => domande.id, { onDelete: 'cascade' }),
    user_id: user().notNull(),
  },
  (t) => [primaryKey({ columns: [t.domanda, t.user_id] })],
);
