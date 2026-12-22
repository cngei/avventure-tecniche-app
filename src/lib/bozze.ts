// Copia locale di ciò che si sta scrivendo, per quando il salvataggio non riesce.
// Solo nel browser, solo finché il server non conferma. Mai per i dati dei Capi Corso.
type Campo = { tipo: string; valore: string };
type Bozza = { finestra: string; quando: number; campi: Campo[] };
const PREFISSO = 'at_bozza:';
const DURATA = 30 * 24 * 3600 * 1000;
let finestra = '';

const campi = (form: HTMLFormElement) => [
  ...form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
    'input:not([type=hidden],[type=file]),textarea,select',
  ),
];
const spunta = (el: Element): el is HTMLInputElement =>
  el instanceof HTMLInputElement && ['checkbox', 'radio'].includes(el.type);
const leggi = (form: HTMLFormElement): Campo[] =>
  campi(form).map((el) => ({
    tipo: el.type + '|' + el.name,
    valore: spunta(el) ? String(el.checked) : el.value,
  }));

export function salvaBozza(chiave: string, form: HTMLFormElement) {
  finestra ||= Math.random().toString(36).slice(2);
  try {
    const bozza: Bozza = { finestra, quando: Date.now(), campi: leggi(form) };
    localStorage.setItem(PREFISSO + chiave, JSON.stringify(bozza));
  } catch {
    /* browser senza memoria locale: resta il modulo aperto */
  }
}
export function togliBozza(chiave: string, soloMia = false) {
  try {
    if (soloMia && trovaGrezza(chiave)?.finestra !== finestra) return;
    localStorage.removeItem(PREFISSO + chiave);
  } catch {
    /* come sopra */
  }
}
function trovaGrezza(chiave: string): Bozza | null {
  try {
    return JSON.parse(localStorage.getItem(PREFISSO + chiave) ?? 'null') as Bozza | null;
  } catch {
    return null;
  }
}
/** La bozza rimasta da prima, se dice qualcosa di diverso da ciò che è già nel modulo. */
export function trovaBozza(chiave: string, form: HTMLFormElement): Bozza | null {
  const bozza = trovaGrezza(chiave);
  if (!bozza) return null;
  const uguale = JSON.stringify(bozza.campi) === JSON.stringify(leggi(form));
  if (uguale || Date.now() - bozza.quando > DURATA) {
    togliBozza(chiave);
    return null;
  }
  return bozza;
}
/** Rimette la bozza nei campi. Falso se il modulo nel frattempo ha cambiato forma. */
export function rimettiBozza(bozza: Bozza, form: HTMLFormElement) {
  const ora = campi(form);
  if (
    ora.length !== bozza.campi.length ||
    ora.some((el, i) => el.type + '|' + el.name !== bozza.campi[i].tipo)
  )
    return false;
  ora.forEach((el, i) => {
    const { valore } = bozza.campi[i];
    if (spunta(el)) {
      // Nelle scelte singole conta solo quella accesa: le altre si spengono da sole.
      if (String(el.checked) === valore || (el.type === 'radio' && valore !== 'true')) return;
      el.checked = valore === 'true';
    } else {
      if (el.value === valore) return;
      el.value = valore;
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
  return true;
}
export const testoBozza = (bozza: Bozza) =>
  bozza.campi
    .filter((c) => /^(text|textarea|url)\b/.test(c.tipo) && c.valore.trim())
    .map((c) => c.valore)
    .join('\n\n');
