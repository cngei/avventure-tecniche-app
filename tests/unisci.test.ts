import { expect, test } from 'vitest';
import { unisci } from '../src/lib/unisci';

const prova = (a: unknown, b: unknown, c: unknown) => {
  const contesi: unknown[] = [];
  return { insieme: unisci(a, b, c, contesi), contesi };
};
test('campi diversi si uniscono; se il campo è lo stesso vale il loro e il mio si copia', () => {
  const prima = { d: { titolo: 'A', cosa: 'B' }, n: null, questions: ['', '', ''] };
  expect(
    prova(
      prima,
      { d: { titolo: 'A', cosa: 'mio' }, n: 2, questions: ['x', '', ''] },
      { d: { titolo: 'loro', cosa: 'B' }, n: null, questions: ['', '', 'y'] },
    ),
  ).toEqual({
    insieme: { d: { titolo: 'loro', cosa: 'mio' }, n: 2, questions: ['x', '', 'y'] },
    contesi: [],
  });
  expect(
    prova(
      prima,
      { ...prima, d: { titolo: 'mio', cosa: 'mia' } },
      { ...prima, d: { titolo: 'loro', cosa: 'B' } },
    ),
  ).toEqual({ insieme: { ...prima, d: { titolo: 'loro', cosa: 'mia' } }, contesi: ['mio'] });
});
test('settimo giro bis A, B ed E: niente doppioni nelle liste, spazi e numeri non sono modifiche', () => {
  expect(
    prova({ linked: ['Altra', 'Fuoco'] }, { linked: ['Altra', 'Mare'] }, { linked: ['Mare', 'Fuoco'] }),
  ).toEqual({ insieme: { linked: ['Mare', 'Fuoco'] }, contesi: [['Altra', 'Mare']] });
  expect(
    prova(
      { a: 'Un canzoniere ', q: '2,50' },
      { a: 'Un canzoniere scritto', q: '3' },
      { a: 'Un canzoniere', q: 2.5 },
    ),
  ).toEqual({ insieme: { a: 'Un canzoniere scritto', q: '3' }, contesi: [] });
});
