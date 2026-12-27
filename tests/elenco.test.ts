import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { leggiElenco } from '../src/lib/elenco';
import { messaggioPronto } from '../src/lib/messaggio';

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
  expect(leggiElenco('', corsi)).toEqual({
    persone: [],
    incerte: [],
    saltate: [],
    doppie: [],
    altrove: [],
  });
});
test('ostile 8, punto 1: l’elenco di un altro contesto si riconosce, anche se i corsi hanno lo stesso nome', () => {
  const qui = corsi.map((c) => ({ ...c, ambito: 'Avamposto' }));
  const tutti = [
    ...qui,
    { codice: 'ER5', nome: 'Pionierismo', ambito: 'Erranti' },
    { codice: 'ER1', nome: 'Animazione', ambito: 'Erranti' },
  ];
  const altro = (testo: string) => {
    const { persone, altrove } = leggiElenco(testo, qui, 'Avamposto', tutti);
    return persone.length ? '' : (altrove[0]?.ambito ?? '');
  };
  const riga = 'Pionierismo\tM\tAnna Finta\t000 1\t';
  expect(altro('Erranti: i possibili Capi Corso\n' + riga)).toBe('Erranti');
  expect(altro('\tERRANTI\n' + riga)).toBe('Erranti');
  expect(altro(riga + '\nAnimazione\tM\tBea Finta\t000 2\t')).toBe('Erranti');
  // Quello giusto passa, anche con un corso scritto male o una nota che nomina un altro contesto.
  expect(altro(foglio)).toBe('');
  expect(altro('Pionierismo\tM\tAnna Finta\t000 1\tL’ha proposta Erranti')).toBe('');
});
test('ostile 8, punto 5: celle con un «a capo», colonne con altri nomi, due persone con lo stesso nome', () => {
  const righe = [
    'Corso\tNome e cognome\tCellulare\tNote',
    'Pionierismo\t"Anna\nFinta"\t000 1\t"Dice ""forse"""',
    'Pionierismo\t"Baloo" Finto\t000 2',
    'Pionierismo\tMarco Finto\t000 3',
    'Pionierismo\tMarco Finto\t000 4',
  ].join('\r\n');
  const { persone, doppie, saltate } = leggiElenco(righe, corsi);
  expect(persone.map((p) => [p.nome, p.telefono, p.note])).toEqual([
    ['Anna Finta', '000 1', 'Dice "forse"'],
    ['"Baloo" Finto', '000 2', ''],
    ['Marco Finto', '000 3', ''],
  ]);
  expect(doppie).toEqual(['Marco Finto (AV1)']);
  expect(saltate).toEqual([]);
  const [eva] = leggiElenco('Corso\tNome\tCognome\tTel.\nAV8\tEva\tFinta\t000 5', corsi).persone;
  expect(eva).toMatchObject({ nome: 'Eva Finta', telefono: '000 5' });
});
test('ostile 8, punto 11: il messaggio pronto ha solo le parti del suo contesto', () => {
  // Il testo vero della guida, com'è nella migrazione.
  const sql = readFileSync('drizzle/0024_testi_semplici.sql', 'utf8');
  const guida = sql.slice(sql.lastIndexOf('Ciao [Nome]!'));
  const chi = { corso: 'Corso $& di prova', nome: 'Marta', cognome: 'Finta' };
  for (const ambito of ['Crocevia', 'Avamposto', 'Erranti']) {
    const m = messaggioPronto(guida, { ambito, ...chi }).messaggio;
    expect(m).toContain('Sono Marta Finta. Sto preparando il corso di Corso $& di prova per');
    // Restano da scrivere solo le due cose che sa chi scrive.
    const resta = ['[Nome]', '[Ci siamo conosciuti a… / Il tuo nome me l’ha dato…]'];
    expect(m.replace('[link al documento del tuo contesto]', '').match(/\[[^\]]*\]/g)).toEqual(resta);
    expect(m).not.toContain('**');
    expect(m.includes('più il viaggio')).toBe(ambito === 'Crocevia');
    expect(m.includes('Cerchiamo due persone per ogni gruppo')).toBe(ambito !== 'Erranti');
    expect(m.includes('Cerchiamo persone che conoscano bene la tecnica')).toBe(ambito === 'Erranti');
    expect(m.endsWith('Grazie!\nMarta')).toBe(true);
  }
  const vuota = messaggioPronto('Una guida senza messaggio', { ambito: 'Erranti', corso: 'x' });
  expect(vuota).toEqual({ guida: 'Una guida senza messaggio', messaggio: '' });
});
test('ostile 9, punti 3, 4 e 5: una riga estranea, una virgoletta spaiata, la colonna del Maestro', () => {
  const qui = [
    { codice: 'AV1', nome: 'Pionierismo', ambito: 'Avamposto' },
    { codice: 'AV2', nome: 'Sfide Globali', ambito: 'Avamposto' },
  ];
  const tutti = [
    ...qui,
    { codice: 'ER5', nome: 'Pionierismo', ambito: 'Erranti' },
    { codice: 'CR3', nome: 'Vela', ambito: 'Crocevia' },
  ];
  const leggi = (testo: string) => leggiElenco(testo, qui, 'Avamposto', tutti);
  const nomi = (testo: string) => leggi(testo).persone.map((p) => p.nome);
  const tutte = (testo: string) => [...leggi(testo).persone, ...leggi(testo).incerte];
  const giusto =
    'Pionierismo\tM\tAda Finta\t000 1\nSfide Globali\tM\tBea Finta\t000 2\nSfide Globali\tM\tEva Finta\t000 3';
  // Una riga di «Vela» si mostra e non ferma le altre. Nemmeno un appunto in fondo.
  const misto = leggi(giusto + '\nVela\tM\tUgo Finto\t000 4\nCrocevia e Erranti hanno la loro pagina');
  expect(misto.persone.map((p) => p.nome)).toEqual(['Bea Finta', 'Eva Finta']);
  expect(misto.incerte.map((p) => p.nome)).toEqual(['Ada Finta']);
  expect(misto.altrove).toEqual([{ ambito: 'Crocevia', riga: 'Vela · M · Ugo Finto · 000 4' }]);
  // Due pagine incollate insieme: ogni titolo vale per le sue righe.
  const insieme = `Erranti: i possibili Capi Corso\nPionierismo\tM\tIvo Finto\t000 5\nAvamposto: i possibili Capi Corso\n${giusto}`;
  expect(nomi(insieme)).toEqual(['Bea Finta', 'Eva Finta']);
  expect(leggi(insieme).incerte.map((p) => p.nome)).toEqual(['Ada Finta']);
  expect(leggi(insieme).altrove.map((x) => x.ambito)).toEqual(['Erranti']);
  // Una virgoletta aperta per sbaglio non si mangia le righe dopo.
  const spaiata =
    'Pionierismo\tM\tAda Finta\t000 1\t"forse\nPionierismo\tM\tBea Finta\t000 2\t\nSfide Globali\tM\tEva Finta\t000 3\tdice "sì"\nSfide Globali\tM\tIda Finta\t000 4\t';
  expect(tutte(spaiata).map((p) => [p.nome, p.telefono])).toEqual([
    ['Eva Finta', '000 3'],
    ['Ida Finta', '000 4'],
    ['Ada Finta', '000 1'],
    ['Bea Finta', '000 2'],
  ]);
  const colonne =
    'Corso\tNome del Maestro\tTelefono del Maestro\tPossibile Capo Corso\tTelefono\nPionierismo\tMara Maestra\t000 9\tAda Finta\t000 1';
  expect(tutte(colonne)).toEqual([{ corso: 'AV1', nome: 'Ada Finta', telefono: '000 1', note: '' }]);
});
test('ostile 9: il messaggio si trova anche se la guida viene ritoccata', () => {
  const guida = 'Prima.\n\nCiao [Nome],\n\nSono [Nome e cognome].\n\nGrazie.\n[Nome]\n\nDopo [Nome].';
  const { messaggio } = messaggioPronto(guida, {
    ambito: 'Erranti',
    corso: 'x',
    nome: 'Ada',
    cognome: 'F',
  });
  expect(messaggio).toBe('Ciao [Nome],\n\nSono Ada F.\n\nGrazie.\nAda');
});
test('ostile 10, punto 2: i corsi che ci sono in due contesti non entrano da soli', () => {
  const qui = [
    { codice: 'AV1', nome: 'Pionierismo', ambito: 'Avamposto' },
    { codice: 'AV2', nome: 'Sfide Globali', ambito: 'Avamposto' },
    { codice: 'AV3', nome: 'Cucina', ambito: 'Avamposto' },
  ];
  const tutti = [
    ...qui,
    { codice: 'ER5', nome: 'Pionierismo', ambito: 'Erranti' },
    { codice: 'ER6', nome: 'Cucina', ambito: 'Erranti' },
    { codice: 'ER1', nome: 'Animazione', ambito: 'Erranti' },
    { codice: 'CR3', nome: 'Vela', ambito: 'Crocevia' },
  ];
  const leggi = (testo: string) => {
    const { persone, incerte, altrove } = leggiElenco(testo, qui, 'Avamposto', tutti);
    return [persone, incerte].map((x) => x.map((p) => p.nome).join()).concat(String(altrove.length));
  };
  const pio = 'Pionierismo\tM\tAda Finta\t000 1\t',
    pioAltrui = 'Pionierismo\tM\tUgo Finto\t000 5\t',
    sfide = 'Sfide Globali\tM\tBea Finta\t000 2\t',
    anima = 'Animazione\tM\tIvo Finto\t000 6\t',
    testata = 'Corso\tMaestro\tPossibile Capo Corso\tTelefono\tDa sapere',
    nostro = `Avamposto: i possibili Capi Corso\n\n${testata}\n${pio}\n${sfide}`;
  // Il foglio giusto, copiato intero, entra senza domande.
  expect(leggi(nostro)).toEqual(['Ada Finta,Bea Finta', '', '0']);
  expect(leggi(nostro.replace(':', ' —'))).toEqual(['Ada Finta,Bea Finta', '', '0']);
  // Senza un titolo si chiede.
  expect(leggi(pio)).toEqual(['', 'Ada Finta', '0']);
  expect(leggi(`${testata}\n${pio}\n${sfide}`)).toEqual(['Bea Finta', 'Ada Finta', '0']);
  // Basta una riga di un altro contesto, dovunque sia.
  expect(leggi(`${nostro}\n${anima}`)).toEqual(['Bea Finta', 'Ada Finta', '1']);
  expect(leggi(`${anima}\n${nostro}`)).toEqual(['Bea Finta', 'Ada Finta', '1']);
  expect(leggi(`${nostro}\n${pioAltrui}\n${anima}`)).toEqual(['Bea Finta', 'Ada Finta,Ugo Finto', '1']);
  // Sotto il titolo di un altro contesto non si chiede nemmeno.
  expect(leggi(`${nostro}\nErranti: i possibili Capi Corso\n${pioAltrui}`)).toEqual([
    'Bea Finta',
    'Ada Finta',
    '1',
  ]);
  // Un titolo scritto in un altro modo, o nessun titolo ma un'altra tabella.
  for (const titolo of [
    'Erranti 2027',
    'Gli Erranti',
    'ERRANTI (Valeria)',
    'Contesto Erranti',
    'Avamposto e Erranti',
    testata,
  ])
    expect([titolo, ...leggi(`${nostro}\n${titolo}\n${pioAltrui}`)]).toEqual([
      titolo,
      'Bea Finta',
      'Ada Finta,Ugo Finto',
      '0',
    ]);
  // Lo stesso corso che ricompare più in basso: forse sono due elenchi.
  expect(leggi(`${nostro}\n${pioAltrui}`)).toEqual(['Bea Finta', 'Ada Finta,Ugo Finto', '0']);
  // Una colonna che dice il contesto, o il codice del corso, valgono riga per riga.
  const colonna = 'Contesto\tCorso\tPossibile Capo Corso\tTelefono\tNote';
  expect(
    leggi(
      `${colonna}\nAvamposto\tPionierismo\tAda Finta\t000 1\t\nErranti\tPionierismo\tUgo Finto\t000 5\t\nAvamposto\tCucina\tEva Finta\t000 3\tErranti`,
    ),
  ).toEqual(['Ada Finta,Eva Finta', '', '1']);
  expect(leggi(`AV1\tM\tAda Finta\t000 1\nER5\tM\tUgo Finto\t000 5`)).toEqual(['Ada Finta', '', '1']);
});
test('ostile 10, punto 2: due elenchi mescolati a caso non passano mai un telefono a chi non deve vederlo', () => {
  let seme = 31;
  const caso = (n: number) => (seme = (seme * 48271) % 2147483647) % n;
  const uno = <T>(x: T[]) => x[caso(x.length)];
  const nomi = {
    Avamposto: ['Pionierismo', 'Cucina', 'Sfide Globali', 'Mappe'],
    Erranti: ['Pionierismo', 'Cucina', 'Animazione', 'Bivacco'],
  };
  const tutti = Object.entries(nomi).flatMap(([ambito, x]) =>
    x.map((nome, i) => ({ codice: ambito.slice(0, 2).toUpperCase() + i, nome, ambito })),
  );
  const qui = tutti.filter((c) => c.ambito === 'Avamposto');
  let entrate = 0;
  for (let i = 0; i < 5000; i++) {
    const pezzi = Array.from({ length: 1 + caso(3) }, () => {
      const di = uno(['Avamposto', 'Erranti'] as const);
      const righe = nomi[di]
        .filter(() => caso(3))
        .flatMap((c) =>
          Array.from({ length: 1 + caso(2) }, () => `${c}\tM\t${di} ${caso(9999)}\t000 1\t`),
        );
      const testa = uno([
        `${di}: i possibili Capi Corso`,
        `${di} 2027`,
        `Quelli di ${di}`,
        'Corso\tMaestro\tPossibile Capo Corso\tTelefono\tDa sapere',
      ]);
      return [testa, ...righe].join('\n');
    });
    // Un titolo giusto non può coprire righe altrui senza che niente lo dica: qui ogni pezzo ha la sua testata.
    const { persone } = leggiElenco(pezzi.join('\n\n'), qui, 'Avamposto', tutti);
    entrate += persone.length;
    const intruse = persone.filter((p) => p.nome.startsWith('Erranti'));
    // Un confronto per ogni elenco costa più dell'elenco: si ferma solo quando trova un errore.
    if (intruse.length) expect.fail(pezzi.join('\n\n'));
  }
  expect(entrate).toBeGreaterThan(2500);
});
