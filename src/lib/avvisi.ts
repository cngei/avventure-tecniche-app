import { SvelteMap } from 'svelte/reactivity';
import { writable } from 'svelte/store';

/** Quanti salvataggi riusciti: la pagina mostra «Salvato» a ognuno. */
export const salvati = writable(0);

export type Azione = { nome: string; fai: () => void } | { nome: string; href: string };
export type Avviso = {
  testo: string;
  /** A quale modulo si riferisce. Avvisi con lo stesso testo si mostrano una volta sola. */
  nome?: string;
  azioni?: Azione[];
  /** Testo da copiare a mano, quando il suo modulo non esiste più. */
  copia?: string;
};

// Avvisi che restano visibili finché il problema c'è. Uno per chiave (modulo, bozza, invio).
export const avvisi = new SvelteMap<object, Avviso>();
