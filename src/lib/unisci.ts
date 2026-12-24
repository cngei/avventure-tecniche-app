const oggetto = (x: unknown): x is Record<string, unknown> =>
  !!x && typeof x === 'object' && !Array.isArray(x);
// Il server toglie gli spazi in fondo e riscrive i numeri: «2,50» e «2,5» sono la stessa cosa.
const pulito = (_: string, x: unknown) => {
  if (typeof x === 'number') return String(x);
  if (typeof x !== 'string') return x;
  const t = x.trim();
  return /^\d+[.,]\d+$/.test(t) ? String(Number(t.replace(',', '.'))) : t;
};
const uguali = (a: unknown, b: unknown) => JSON.stringify(a, pulito) === JSON.stringify(b, pulito);

/**
 * Mette insieme due modifiche partite dallo stesso testo, campo per campo. Dove tutte e due hanno
 * cambiato lo stesso campo vale la loro, e la mia finisce in «contesi» per poterla copiare.
 */
export function unisci(
  prima: unknown,
  mio: unknown,
  loro: unknown,
  contesi: unknown[],
  nome = '',
): unknown {
  if (uguali(mio, prima) || uguali(mio, loro)) return loro;
  if (uguali(loro, prima)) return mio;
  // Le tre domande stanno ferme al loro posto. Le altre liste sono una scelta sola: mescolarne le
  // righe creerebbe doppioni.
  if (nome === 'questions' && Array.isArray(prima) && Array.isArray(mio) && Array.isArray(loro))
    return loro.map((x, i) => unisci(prima[i], mio[i], x, contesi));
  if (oggetto(prima) && oggetto(mio) && oggetto(loro)) {
    const insieme: Record<string, unknown> = {};
    for (const k of new Set([...Object.keys(prima), ...Object.keys(mio), ...Object.keys(loro)]))
      insieme[k] = unisci(prima[k], mio[k], loro[k], contesi, k);
    return insieme;
  }
  contesi.push(mio);
  return loro;
}
