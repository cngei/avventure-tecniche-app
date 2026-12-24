import { SvelteMap } from 'svelte/reactivity';
import { writable } from 'svelte/store';

/** L'ultimo invio riuscito: la pagina ne mostra il testo a ognuno, anche se è uguale a quello di prima. */
export const riuscito = writable({ testo: '' });
export const fatto = (testo = 'Salvato') => riuscito.set({ testo });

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
