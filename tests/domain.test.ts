import { expect, test } from 'vitest';
import { checks, cost, timeline, scope, timetable, missing, type Delivery } from '../src/lib/domain';

test('a per-patrol consumable scales across instances and days, reusable stock only once', () => {
  const c = { ragazzi_per_istanza: 35.5, pattuglie_per_istanza: 5.2, istanze: 3, giorni: 6 };
  const m = { quantita: 2, base: 'per_pattuglia', riutilizzabile: false, costo_unitario: 1.5 };
  expect(cost(m, c)).toEqual({ per: 12, total: 216, euro: 324 });
  expect(cost({ ...m, base: 'per_persona', riutilizzabile: true }, c).total).toBe(216);
  expect(cost({ ...m, costo_unitario: null }, c).euro).toBeNull();
});
test('the timetable skips lunch and flags conflicting fixed times', () => {
  const [a, b, c] = timeline(
    [
      { blocco: 'mattino', ora_fissa: null, durata_min: 170 },
      { blocco: 'pomeriggio', ora_fissa: null, durata_min: 180 },
      { blocco: 'pomeriggio', ora_fissa: '14:00', durata_min: 20 },
    ],
    'Erranti',
  );
  expect(a.end).toBe(720);
  expect(b.start).toBe(810);
  expect(c.warning).toBe('Sovrapposizione');
});
test('all nine checks must pass', () => {
  expect(Object.values(checks({})).filter(Boolean)).toHaveLength(0);
  expect(
    Object.values(
      checks({
        titolo: 'abc',
        cosa: 'a'.repeat(60),
        output: 'b'.repeat(30),
        prova: 'c'.repeat(15),
        fisico: 'Medio',
        etichette: ['Costruire', 'Raccontare', 'Esplorare'],
        capacita: 'Niente',
        portate: 'Niente',
        prova_n: 1,
        domande_livello: ['Domanda uno', 'Domanda due', 'Domanda tre'],
      }),
    ).every(Boolean),
  ).toBe(true);
});
test('course access is scoped and revocation overrides an assignment', () => {
  const p = { approvato: true, revocato: false, corso: 'ER1', ambito: null, ruolo: 'maestro' as const };
  const c = { codice: 'ER1', ambito: 'Erranti' };
  expect(scope(p, c)).toBe(true);
  expect(scope({ ...p, corso: 'ER2' }, c)).toBe(false);
  expect(scope({ ...p, ruolo: 'ambito', ambito: 'Avamposto' }, c)).toBe(false);
  expect(scope({ ...p, revocato: true }, c)).toBe(false);
  expect(scope({ ...p, approvato: false, ruolo: 'admin' }, c)).toBe(false);
});

test('advisory lengths never bypass mandatory level questions or the principal PO', () => {
  const sheet = {
    titolo: 'A',
    cosa: 'B',
    output: 'C',
    capacita: 'D',
    portate: 'E',
    prova_n: 2,
    prova: 'Lavorare in pattuglia',
    domande_livello: ['Domanda 1', 'Domanda 2', 'Domanda 3'],
    fisico: 'Basso',
    etichette: ['Prendersi cura', 'Raccontare', 'Esplorare'],
  };
  expect(Object.values(checks(sheet)).every(Boolean)).toBe(false);
  expect(Object.values(checks(sheet, false)).every(Boolean)).toBe(true);
  for (const etichette of [[], ['Raccontare', 'Esplorare'], ['acqua', 'Raccontare', 'Esplorare']])
    expect(Object.values(checks({ ...sheet, etichette }, false)).every(Boolean)).toBe(false);
  // Ciò che non starebbe nel catalogo blocca la consegna: niente condizioni tagliate a metà.
  for (const troppo of [
    { titolo: 'a'.repeat(81) },
    { cosa: 'a'.repeat(1501) },
    { output: 'a'.repeat(1501) },
    { capacita: Array(7).fill('nuotare').join('\n') },
    { capacita: 'nuotare\n' + 'a'.repeat(141) },
  ])
    expect(Object.values(checks({ ...sheet, ...troppo }, false)).every(Boolean)).toBe(false);
  expect(
    Object.values(
      checks({ ...sheet, capacita: Array(6).fill('b'.repeat(140)).join('\r\n') }, false),
    ).every(Boolean),
  ).toBe(true);
  // I bisogni si chiedono solo agli Erranti.
  const tre = ['Accendere il fuoco quando piove', 'Consumare meno legna', 'Organizzare i turni'];
  for (const [bisogni, ok] of [
    [undefined, false],
    [[tre[0], tre[0], ' '], false],
    [tre, true],
  ] as const)
    expect(
      Object.values(checks({ ...sheet, bisogni: bisogni && [...bisogni] }, false, true)).every(Boolean),
    ).toBe(ok);
  expect(Object.values(checks({ ...sheet, prova_n: 4 }, false)).every(Boolean)).toBe(false);
  expect(Object.values(checks({ ...sheet, portate: ' ' }, false)).every(Boolean)).toBe(false);
  expect(
    Object.values(checks({ ...sheet, domande_livello: ['Domanda 1', 'Domanda 2', '?'] }, false)).every(
      Boolean,
    ),
  ).toBe(false);
});
test('OdP needs both approval and the April opening date', () => {
  const done = [
    { tipo: 'abstract', stato: 'ok' },
    { tipo: 'completa', stato: 'ok' },
  ] as Delivery[];
  expect(missing('odp', done, [], [], undefined, '2027-04-08')).toHaveLength(1);
  expect(missing('odp', done, [], [], undefined, '2027-04-09')).toHaveLength(0);
  done[1].stato = 'consegnata';
  expect(missing('odp', done, [], [], undefined, '2027-04-09')).toHaveLength(1);
});
test('the camp timetable reserves travel, opening, lunch, feedback and closing', () => {
  const [morning, afternoon] = timeline(
    [
      { blocco: 'mattino', ora_fissa: null, durata_min: 170 },
      { blocco: 'pomeriggio', ora_fissa: null, durata_min: 170 },
    ],
    'Avamposto',
  );
  expect(morning).toEqual({ start: 550, end: 720, warning: '' });
  expect(afternoon.warning).toContain('feedback');
  expect(timetable([], 'Crocevia').map((x) => [x.start, x.end])).toEqual([
    [540, 600],
    [600, 610],
    [720, 810],
    [1035, 1040],
    [1040, 1050],
    [1050, 1110],
  ]);
});
