import { SvelteMap } from 'svelte/reactivity';

export type Azione = { nome: string; fai: () => void } | { nome: string; href: string };
export type Avviso = { testo: string; azioni?: Azione[]; copia?: string };

// Avvisi che restano visibili finché il problema c'è. Uno per chiave (modulo o bozza).
export const avvisi = new SvelteMap<object, Avviso>();
