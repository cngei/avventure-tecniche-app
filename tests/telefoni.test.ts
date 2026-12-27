import { expect, test } from 'vitest';
import { numeriDi } from '../src/lib/telefoni';

const tel = (s: string) => numeriDi(s).map((x) => x.tel);
// Numeri inventati: il cellulare 333 000 0001 e il fisso 0721 000001.
const C = '3330000001',
  D = '3340000002',
  F = '0721000001';
const casi: [string, string[]][] = [
  // Un numero solo, scritto in tanti modi.
  ['3330000001', [C]],
  ['333 0000001', [C]],
  ['333 000 0001', [C]],
  ['333 00 00 001', [C]],
  ['333.000.0001', [C]],
  ['333-0000001', [C]],
  ['333 - 0000001', [C]],
  ['333/0000001', [C]],
  ['333 / 0000001', [C]],
  ['333,0000001', [C]],
  ['(333) 0000001', [C]],
  ['333\u20110000001', [C]],
  ['333\u20130000001', [C]],
  ['333\u2212000\u22120001', [C]],
  ['333\u00a00000001', [C]],
  ['\u202a333 0000001\u202c', [C]],
  ['\u200e+39 333 0000001', ['+39' + C]],
  ['+39 333 0000001', ['+39' + C]],
  ['+39333/0000001', ['+39' + C]],
  ['+39 333/0000001', ['+39' + C]],
  ['(+39) 333 0000001', ['+39' + C]],
  ['+ 39 333 0000001', ['+39' + C]],
  ['0039 333 0000001', ['+39' + C]],
  ['0039 333/0000001', ['+39' + C]],
  ['0039333 0000001', ['+39' + C]],
  ['0041 79 000 00 01', ['+41790000001']],
  ['39 333 0000001', ['+39' + C]],
  ['0721 000001', [F]],
  ['0721/000001', [F]],
  ['0721-000001', [F]],
  ['(0721) 000001', [F]],
  ['0721 00 00 01', [F]],
  ['+39 0721 000001', ['+39' + F]],
  ['06 0000 0001', ['0600000001']],
  ['+41 79 000 00 01', ['+41790000001']],
  // Le parole intorno non diventano numeri.
  ['cell. 333 0000001', [C]],
  ['cell.3330000001', [C]],
  ['333 0000001 (Marta)', [C]],
  ['333 0000001 (ore 18/20)', [C]],
  ['333 0000001 ore 18-20', [C]],
  ['dopo le 18: 333 0000001', [C]],
  ['0721 000001, int. 5', [F]],
  // Due numeri veri restano due.
  ['333 0000001 / 334 0000002', [C, D]],
  ['3330000001/3340000002', [C, D]],
  ['333 0000001, 334 0000002', [C, D]],
  ['333 0000001; 334 0000002', [C, D]],
  ['333 0000001 o 334 0000002', [C, D]],
  ['333 0000001 e 334 0000002', [C, D]],
  ['333 0000001 - 334 0000002', [C, D]],
  ['333 0000001 334 0000002', [C, D]],
  ['3330000001 3340000002', [C, D]],
  ['333 - 0000001 / 334 - 0000002', [C, D]],
  ['333/0000001 / 334/0000002', [C, D]],
  ['333/0000001 334/0000002', [C, D]],
  ['+39 333 0000001 +39 334 0000002', ['+39' + C, '+39' + D]],
  ['0721 000001 / 333 0000001', [F, C]],
  ['0721 000001 333 0000001', [F, C]],
  ['333 0000001 (casa) e 334 0000002 (mamma)', [C, D]],
  // Nel dubbio nessun pulsante.
  ['0721 000001/2', []],
  ['0721 000001 / 2', []],
  ['0721 000001/02', []],
  ['0721 000001 2', []],
  ['0721 000001 12', []],
  ['333 0000001 18-20', []],
  ['dopo le 18 333 0000001', []],
  ['333 000001', []],
  ['333 00000012', []],
  ['0000001', []],
  ['333 0000001 / 334 000002', []],
  ['333', []],
  ['+44 (0)20 0000 0001', []],
  ['333 o 0000001', []],
  // Appunti.
  ['chiedere a Rita 2 volte', []],
  ['da chiedere', []],
  ['?', []],
  ['+', []],
  ['', []],
];
test('ostile 10, punto 1: il pulsante c’è solo se il numero è sicuro', () => {
  for (const [scritto, atteso] of casi) expect([scritto, tel(scritto)]).toEqual([scritto, atteso]);
});
test('ostile 10: si legge quello che è stato scritto, si chiama il numero', () => {
  expect(numeriDi(' 333/0000001 ')).toEqual([{ testo: '333/0000001', tel: C }]);
  expect(numeriDi('dopo le 18: 333 0000001')[0].testo).toBe('dopo le 18: 333 0000001');
  expect(numeriDi('casa 333 0000001 (sera) e +39 334 0000002 (mamma)').map((x) => x.testo)).toEqual([
    'casa 333 0000001 (sera)',
    '+39 334 0000002 (mamma)',
  ]);
  expect(numeriDi('333 0000001 / 334 0000002').map((x) => x.testo)).toEqual([
    '333 0000001',
    '334 0000002',
  ]);
});
test('ostile 10: con numeri a caso non si chiama mai qualcosa che non è stato scritto', () => {
  // Generatore fisso, così una prova che fallisce si può rifare.
  let seme = 20261227;
  const caso = (n: number) => (seme = (seme * 48271) % 2147483647) % n;
  const uno = <T>(x: T[]) => x[caso(x.length)];
  const cifre = (n: number) => Array.from({ length: n }, () => caso(10)).join('');
  const vero = () => (caso(3) ? '3' + cifre(9) : '0' + (1 + caso(9)) + cifre(7 + caso(3)));
  const spezza = (n: string) => {
    const p = n.startsWith('3') ? 3 : 2 + caso(3);
    const segno = uno([' ', '', '-', '.', '/', ' - ', ' / ', '\u2011']);
    return uno(['', '', '+39 ', '0039 ']) + n.slice(0, p) + segno + n.slice(p);
  };
  const nudo = (t: string) => t.replace(/^\+39/, '');
  let muti = 0;
  for (let i = 0; i < 20000; i++) {
    const veri = Array.from({ length: 1 + caso(3) }, vero);
    const scritto =
      uno(['', '', 'cell. ', 'dopo le 18: ']) +
      veri.map(spezza).join(uno([' / ', ', ', ' o ', ' ', '; ', ' - ', '/'])) +
      uno(['', '', ' (sera)', ' ore 18/20', '/7', ' 18-20']);
    const chiamati = tel(scritto).map(nudo);
    // O tutti e giusti, o nessun pulsante.
    if (chiamati.length) expect([scritto, chiamati]).toEqual([scritto, veri]);
    else muti++;
  }
  expect(muti).toBeLessThan(20000 * 0.45);
});
