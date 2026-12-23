// Copia locale di ciò che si sta scrivendo, per quando il salvataggio non riesce.
// Una per finestra: nessuna finestra tocca quella di un'altra. Legata all'utente, si cancella
// quando il server conferma, con «Esci», se entra un altro utente e comunque dopo una settimana.
// Mai per i dati dei Capi Corso.
import './compat';
export type Bozza = { chiave: string; quando: number; stato: unknown };
const PREFISSO = 'at_bozza:';
const ENTRATO = 'at_entrato';
const DURATA = 7 * 24 * 3600 * 1000;
let utente = '';
let finestra = '';

const memoria = <T>(fai: (m: Storage) => T, senza: T) => {
  try {
    return fai(localStorage);
  } catch {
    return senza;
  }
};
const chiavi = () => memoria((m) => Object.keys(m).filter((k) => k.startsWith(PREFISSO)), []);
const leggi = (chiave: string) =>
  memoria((m) => {
    const { quando, stato } = JSON.parse(m.getItem(chiave) ?? '{}') as Bozza;
    return quando ? { chiave, quando, stato } : null;
  }, null);

/** All'apertura della pagina. Senza utente (pagina di accesso) toglie solo le bozze scadute. */
export function apriBozze(id: string | undefined) {
  if (!finestra) {
    finestra = crypto.randomUUID();
    // Finché la finestra è aperta tiene un segnaposto: così le altre non offrono la sua bozza.
    void navigator.locks?.request(PREFISSO + finestra, () => new Promise(() => {}));
  }
  utente = id ?? '';
  if (id) memoria((m) => m.setItem(ENTRATO, id), undefined);
  for (const chiave of chiavi()) {
    const scaduta = Date.now() - (leggi(chiave)?.quando ?? 0) > DURATA;
    if (scaduta || (id && !chiave.startsWith(PREFISSO + id + ':'))) togliBozza(chiave);
  }
}
/** Con «Esci». Da qui nessuna finestra, nemmeno quelle rimaste aperte, tiene più copie. */
export function togliTutte() {
  memoria((m) => m.removeItem(ENTRATO), undefined);
  chiavi().forEach((chiave) => togliBozza(chiave));
}
export const togliBozza = (chiave: string) => memoria((m) => m.removeItem(chiave), undefined);

/** Dove questa finestra tiene la bozza del modulo. */
export const mia = (modulo: string) => PREFISSO + utente + ':' + modulo + ':' + finestra;
/** Un posto a sé, per un testo messo da parte. */
export const daParte = (modulo: string) => PREFISSO + utente + ':' + modulo + ':' + crypto.randomUUID();
/** Vero solo se la copia c'è davvero. */
export const salvaBozza = (chiave: string, stato: unknown) => salva(chiave, stato, Date.now());
const salva = (chiave: string, stato: unknown, quando: number) =>
  memoria((m) => {
    if (!utente || m.getItem(ENTRATO) !== utente) return false;
    m.setItem(chiave, JSON.stringify({ quando, stato }));
    return true;
  }, false);

/** Bozze già sotto gli occhi di chi scrive: non si propongono due volte. */
export const mostrate = new Set<string>();
/** Le bozze rimaste da finestre ormai chiuse, dalla più recente. */
export async function trovaBozze(modulo: string) {
  const inizio = PREFISSO + utente + ':' + modulo + ':';
  // Il modulo si riapre nella stessa finestra: ciò che ci era rimasto si mette da parte subito,
  // prima che chi scrive ricominci.
  const rimasta = leggi(mia(modulo));
  if (rimasta && salva(daParte(modulo), rimasta.stato, rimasta.quando)) togliBozza(mia(modulo));
  const cerca = async () => {
    const aperte = new Set((await navigator.locks?.query())?.held?.map((l) => l.name));
    const tutte = chiavi().filter((k) => k.startsWith(inizio) && k !== mia(modulo) && !mostrate.has(k));
    const chiuse = tutte.filter((k) => !aperte.has(PREFISSO + k.slice(inizio.length)));
    return { chiuse, resta: tutte.length > chiuse.length };
  };
  let { chiuse, resta } = await cerca();
  if (resta) {
    // Ricaricando, la pagina di prima può risultare aperta ancora per un attimo.
    await new Promise((r) => setTimeout(r, 1200));
    ({ chiuse, resta } = await cerca());
  }
  return chiuse
    .map(leggi)
    .filter((b) => b !== null)
    .sort((a, b) => b.quando - a.quando);
}
/** Bozze di voci che non esistono più, per esempio un momento eliminato altrove. */
export const orfane = (inizio: string, vive: string[]) =>
  chiavi()
    .filter((k) => k.startsWith(PREFISSO + utente + ':' + inizio) && !mostrate.has(k))
    .filter((k) => !vive.includes(k.slice((PREFISSO + utente + ':' + inizio).length).split(':')[0]))
    .map(leggi)
    .filter((b) => b !== null);

/** Tutto il testo scritto in un modulo, da copiare a mano. */
export function testo(stato: unknown): string {
  if (typeof stato === 'string') return stato.trim();
  if (!stato || typeof stato !== 'object') return '';
  return Object.values(stato).map(testo).filter(Boolean).join('\n');
}
