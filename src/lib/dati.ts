import { writable } from 'svelte/store';
import { deserialize } from '$app/forms';
import type { PageData } from '../routes/$types';

type Dati = Pick<PageData, 'app' | 'pending'>;
/**
 * I dati della pagina dopo un salvataggio. Non si usa refreshAll di SvelteKit: se la rete cade
 * proprio in quel momento sostituisce la pagina con un errore, e con lei i moduli aperti.
 */
export const freschi = writable<{ href: string; dati: Dati } | null>(null);

let ultimo = 0;
let riprova: ReturnType<typeof setTimeout> | undefined;
/** Vero se la pagina ora mostra i dati nuovi. Altrimenti resta com'è e si riprova da soli. */
export async function aggiorna(): Promise<boolean> {
  clearTimeout(riprova);
  const { href } = location;
  try {
    const body = new FormData();
    body.set('action', 'aggiorna');
    const risposta = await fetch(href, {
      method: 'POST',
      body,
      cache: 'no-store',
      headers: { accept: 'application/json', 'x-sveltekit-action': 'true' },
      signal: AbortSignal.timeout(10_000),
    });
    const esito = deserialize<{ quando: number; dati: Dati }, never>(await risposta.text());
    if (esito.type !== 'success' || !esito.data) throw Error('Dati non disponibili');
    if (href !== location.href) return false;
    // Due aggiornamenti possono arrivare in ordine inverso: vale il più recente.
    if (esito.data.quando >= ultimo) {
      ultimo = esito.data.quando;
      freschi.set({ href, dati: esito.data.dati });
    }
    return true;
  } catch {
    clearTimeout(riprova);
    riprova = setTimeout(() => href === location.href && void aggiorna(), 5000);
    return false;
  }
}
