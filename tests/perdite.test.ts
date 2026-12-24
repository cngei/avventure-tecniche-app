import { expect, test } from 'vitest';
import { cercaPerdite, persi, sfoltisci } from '../src/lib/perdite';

function storia(versioni: string[], ripristini: number[] = []) {
  const c = cercaPerdite<number>();
  versioni.forEach((v, i) => c.leggi(v, i, i - 1, ripristini.includes(i)));
  return sfoltisci(c.trovati, versioni.at(-1)!).map((x) => x.testo);
}
test('scrivere, a pause, non è una perdita', () => {
  expect(storia(['La', 'La pattuglia acc', 'La pattuglia accende un fuoco'])).toEqual([]);
  expect(storia(['La patuglia accende un fuoco', 'La pattuglia accende un fuoco'])).toEqual([]);
  expect(persi('un due tre', 'tre due un')).toBe(0);
});
test('ogni cancellazione mostra il testo di prima, anche se quello dopo è più lungo', () => {
  const buono = 'La pattuglia accende un fuoco';
  expect(storia([buono, ''])).toEqual([buono]);
  expect(storia([buono, '', 'Tutta un’altra cosa, molto più lunga di quella che c’era prima'])).toEqual([
    buono,
  ]);
  expect(storia([buono, '', 'Ops', ''])).toEqual(['Ops', buono]);
});
test('cancellare poco per volta è una perdita sola, con il testo intero', () => {
  const parole = 'uno due tre quattro cinque sei sette otto nove dieci'.split(' ');
  const passi = parole.map((_, i) => parole.slice(0, parole.length - i).join(' '));
  expect(storia([...passi, ''])).toEqual([parole.join(' ')]);
  // Una lettera alla volta.
  const t = 'Legna esca e tanta pazienza';
  expect(storia([...t].map((_, i) => t.slice(0, t.length - i)).concat(''))).toEqual([t]);
});
test('si perde anche ciò che era stato aggiunto da poco', () => {
  const a = 'Prima frase che resta sempre qui',
    b = a + '. Seconda frase importante';
  expect(storia([a, b, a])).toEqual([b]);
});
test('riscrivere piano piano non fa sparire l’originale', () => {
  const v = ['aaaa bbbb cccc dddd eeee ffff gggg hhhh'];
  for (const w of ['aaaa', 'bbbb', 'cccc', 'dddd', 'eeee', 'ffff'])
    v.push(v.at(-1)!.replace(w, w[0].toUpperCase() + 'zzz'));
  expect(storia(v).some((x) => x.includes('aaaa bbbb'))).toBe(true);
});
test('un testo rimesso o riscritto non resta in elenco; quello sostituito da un ripristino sì', () => {
  const t = 'Legna, esca e pazienza';
  expect(storia([t, '', t])).toEqual([]);
  expect(storia([t, 'Legna,', t], [2])).toEqual(['Legna,']);
});

test('settimo giro 1: una riscrittura parola per parola, in un campo nato vuoto, lascia l’originale', () => {
  const prima = 'Si va nel bosco, si fa un fuoco e si canta fino a tardi con la luna'.split(' ');
  const dopo =
    'Tutti vanno dentro caverne, ognuno porta una lampada poi si ascolta senza mai parlare nella notte buia'.split(
      ' ',
    );
  const v = ['', prima.join(' ')];
  for (let i = 0; i < dopo.length; i++)
    v.push([...dopo.slice(0, i + 1), ...prima.slice(i + 1)].join(' '));
  expect(storia(v)).toContain(prima.join(' '));
});
test('settimo giro 5: le stesse parole in un altro ordine non sono lo stesso testo', () => {
  const a = 'Prima si accende il fuoco poi si canta';
  expect(storia([a, '', 'Prima si canta poi si accende il fuoco'])).toEqual([a]);
  expect(storia([a, '', 'Sapete ' + a + ' tutti insieme'])).toEqual([]);
});
test('settimo giro 2: tremila versioni si leggono in fretta', () => {
  const parole = 'la pattuglia costruisce un ponte di corde e legno sopra il torrente'.split(' ');
  const frase = (n: number) =>
    Array.from({ length: 200 }, (_, i) => parole[(i * n) % parole.length] + ((i * 7 + n) % 90)).join(
      ' ',
    );
  const v = Array.from({ length: 3000 }, (_, n) => frase(n + 1));
  const da = performance.now();
  expect(storia(v).length).toBeGreaterThan(100);
  expect(performance.now() - da).toBeLessThan(6000);
});
