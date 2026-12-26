const cifre = (s: string) => s.replace(/\D/g, '').length;
const intero = (s: string) => cifre(s) >= 8 && cifre(s) <= 15;
const chiama = (s: string) => s.replace(/[^\d+]/g, '');

/**
 * I numeri scritti in una casella, ognuno con ciò che si vede e ciò che si chiama. Molti scrivono il
 * prefisso con la barra, «0721/123456»: si divide solo quando ogni pezzo è un numero intero.
 */
export function numeriDi(testo: string): { testo: string; tel: string }[] {
  const pezzi = testo
    .split(/\s*[;,]\s*|\s+[/–-]\s+|\s+[oe]\s+/i)
    .flatMap((p) => (p.split('/').every(intero) ? p.split('/') : [p]))
    .map((p) => p.trim())
    .filter(Boolean);
  const primo = (s: string) =>
    s.replace(/\([^)]*[^\d\s)][^)]*\)/g, ' ').match(/\+?\d(?:[\d\s().\/–-]*\d)?/)?.[0];
  if (pezzi.length > 1 && pezzi.every((p) => intero(primo(p) ?? '')))
    return pezzi.map((p) => ({ testo: p, tel: chiama(primo(p)!) }));
  const uno = primo(testo);
  if (!uno) return [];
  // Due numeri separati solo da uno spazio.
  const vicini = uno.split(/\s+/);
  if (cifre(uno) > 15 && vicini.every(intero)) return vicini.map((x) => ({ testo: x, tel: chiama(x) }));
  return [{ testo: testo.trim(), tel: chiama(uno) }];
}
