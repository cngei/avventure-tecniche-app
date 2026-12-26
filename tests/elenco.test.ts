import { expect, test } from 'vitest';
import { leggiElenco } from '../src/lib/elenco';

const corsi = [
  { codice: 'AV1', nome: 'Pionierismo' },
  { codice: 'AV8', nome: 'Giochi di Squadra' },
];
const foglio = [
  'Avamposto: i possibili Capi Corso',
  '',
  'Vademecum\thttps://example.org',
  'Corso\tMaestro\tPossibile Capo Corso\tTelefono\tDa sapere\tRiga del messaggio',
  'Pionierismo\tUn Maestro\tAnna  Finta\t000 1111111\t\tAnna Finta 000 1111111',
  'Pionierismo\tUn Maestro\tBruno Inventato\t\tVicenza. Numero da trovare\tBruno Inventato (numero da trovare)',
  'pionierismo\tUn Maestro\tANNA FINTA\t000 9999999\t\t',
  'Giochi di squadra\tUna Maestra\t\t\tNessun nome per ora',
  'Cucito\tNessuno\tCarla Esempio\t000 2222222\t\t',
].join('\r\n');

test('le righe copiate dal foglio diventano persone, ognuna nel suo corso', () => {
  const { persone, saltate } = leggiElenco(foglio, corsi);
  expect(persone).toEqual([
    { corso: 'AV1', nome: 'Anna Finta', telefono: '000 1111111', note: '' },
    { corso: 'AV1', nome: 'Bruno Inventato', telefono: '', note: 'Vicenza' },
  ]);
  expect(saltate).toHaveLength(3);
  expect(saltate[2]).toContain('Carla Esempio');
});
test('senza titoli valgono le colonne del foglio, con i titoli conta il loro nome', () => {
  expect(leggiElenco('AV8\tMaestra\tDario Finto\t000 3', corsi).persone[0]).toMatchObject({
    corso: 'AV8',
    nome: 'Dario Finto',
    telefono: '000 3',
  });
  expect(leggiElenco('Nome\tNumero\tCorso\nElena Finta\t000 4\tPionierismo', corsi).persone).toEqual([
    { corso: 'AV1', nome: 'Elena Finta', telefono: '000 4', note: '' },
  ]);
  expect(leggiElenco('', corsi)).toEqual({ persone: [], saltate: [] });
});
