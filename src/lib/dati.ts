import './compat';
import { tick } from 'svelte';
import { writable } from 'svelte/store';
import { deserialize } from '$app/forms';
import type { PageData } from '../routes/$types';

type Dati = Pick<PageData, 'app' | 'pending'>;
/**
 * I dati della pagina dopo un salvataggio. Non si usa refreshAll di SvelteKit: se la rete cade
 * proprio in quel momento sostituisce la pagina con un errore, e con lei i moduli aperti.
 */
export const freschi = writable<{ pagina: string; dati: Dati } | null>(null);
/** La pagina senza l'ancora: toccare una voce dell'indice (#section-1) non cambia i dati da mostrare. */
export const paginaDi = (url: { pathname: string; search: string }) => url.pathname + url.search;

/** Di chi è questa pagina. Ogni invio lo dice: se nello stesso browser è entrato un altro account il server si ferma. */
export const persona = { id: '' };

let ultimo = 0;
let attese: (() => void)[] = [];
/** Da fare appena la pagina mostra dati nuovi. */
export const poiFresco = (fai: () => void) => void attese.push(fai);

let riprova: ReturnType<typeof setTimeout> | undefined;
// Se un modulo cambia posto nella pagina il browser gli toglie il cursore, e chi sta scrivendo
// continuerebbe a vuoto.
async function senzaPerdereIlCursore(cambia: () => void) {
  const campo = document.activeElement;
  const testo = campo instanceof HTMLInputElement || campo instanceof HTMLTextAreaElement ? campo : null;
  const [da, a] = [testo?.selectionStart, testo?.selectionEnd];
  cambia();
  await tick();
  if (!(campo instanceof HTMLElement) || !campo.isConnected || document.activeElement === campo) return;
  if (document.activeElement !== document.body) return;
  campo.focus({ preventScroll: true });
  if (testo && da != null && a != null) testo.setSelectionRange(da, a);
}
/** Perché l'ultimo aggiornamento non è riuscito: 401 se la sessione è scaduta, 0 se manca la rete. */
export let motivo = 0;
/** Vero se la pagina ora mostra i dati nuovi. Altrimenti resta com'è e si riprova da soli. */
export async function aggiorna(): Promise<boolean> {
  clearTimeout(riprova);
  const pagina = paginaDi(location);
  motivo = 0;
  try {
    const body = new FormData();
    body.set('action', 'aggiorna');
    body.set('chi', persona.id);
    const risposta = await fetch(pagina, {
      method: 'POST',
      body,
      cache: 'no-store',
      headers: { accept: 'application/json', 'x-sveltekit-action': 'true' },
      signal: AbortSignal.timeout(10_000),
    });
    const esito = deserialize<{ quando: number; dati: Dati }, never>(await risposta.text());
    // Un errore del server porta il suo numero dentro «error», non accanto a «type».
    if (esito.type !== 'success')
      motivo = ('error' in esito && (esito.error as { status?: number })?.status) || risposta.status;
    if (esito.type !== 'success' || !esito.data) throw Error('Dati non disponibili');
    if (pagina !== paginaDi(location)) return false;
    // Due aggiornamenti possono arrivare in ordine inverso: vale il più recente.
    if (esito.data.quando >= ultimo) {
      ultimo = esito.data.quando;
      await senzaPerdereIlCursore(() => freschi.set({ pagina, dati: esito.data!.dati }));
    }
    const pronte = attese;
    attese = [];
    for (const fai of pronte) fai();
    return true;
  } catch {
    clearTimeout(riprova);
    riprova = setTimeout(() => pagina === paginaDi(location) && void aggiorna(), 5000);
    return false;
  }
}
