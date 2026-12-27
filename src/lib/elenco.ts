import { norm, VADEMECUM_CAPI } from './domain';

type Corso = { codice: string; nome: string; ambito?: string };
export type Persona = { corso: string; nome: string; telefono: string; note: string };

/**
 * Le celle di ogni riga. Google Fogli mette fra virgolette le celle che contengono un «a capo». Dentro non
 * c'è mai una tabulazione: se c'è, la virgoletta era spaiata e non deve mangiarsi le righe dopo.
 */
function celleDi(testo: string) {
  const righe: string[][] = [[]];
  const cella = /"((?:[^"\t]|"")*)"(?=\t|\r?\n|$)|[^\t\r\n]*/y;
  for (let i = 0; i <= testo.length;) {
    cella.lastIndex = i;
    const [tutta, virgolette] = cella.exec(testo)!;
    righe[righe.length - 1].push(
      (virgolette?.replaceAll('""', '"') ?? tutta).replace(/\s+/g, ' ').trim(),
    );
    i += tutta.length;
    if (testo[i] === '\r' && testo[i + 1] === '\n') i++;
    if (testo[i] !== '\t') righe.push([]);
    i++;
  }
  return righe.filter((r) => r.some(Boolean));
}
const semplice = (s: string) => norm(s).replace(/\s+/g, ' ').trim();
// Lo dice già la scheda quando il telefono è vuoto.
const senzaNumero = (s: string) => s.replace(/(^|[.,;]?\s+)numero da trovare\.?$/i, '').trim();

/** I contesti nominati in una riga, e quello di cui la riga è il titolo: «Erranti: i possibili Capi Corso». */
function contestiIn(celle: string[]) {
  const nomi = Object.keys(VADEMECUM_CAPI);
  const inizio = semplice(celle.find(Boolean) ?? '');
  return {
    titolo: nomi.find((a) => new RegExp(`^${norm(a)}\\s*($|[:·–—-]|i possibili)`).test(inizio)),
    nominati: nomi.filter((a) => celle.some((c) => new RegExp(`\\b${norm(a)}\\b`).test(semplice(c)))),
  };
}

/**
 * Le righe copiate da un foglio di calcolo: una persona per riga, una colonna per ogni tabulazione.
 * Le colonne si riconoscono dai titoli, se ci sono. Altrimenti valgono quelle del foglio
 * «Possibili Capi Corso»: corso, Maestro, nome, telefono, da sapere.
 *
 * Pionierismo, Fuochismo e Cucina ci sono in due contesti: l'elenco dell'altro sembrerebbe giusto e i
 * telefoni finirebbero al Maestro sbagliato. Per questi corsi una riga entra da sola solo se il contesto è
 * scritto: nel titolo sopra, quando tutto l'elenco è di un contesto solo, o nella riga stessa. Le altre
 * sono «incerte»: la pagina le mostra e chiede. Le righe di un altro contesto non entrano e si mostrano in
 * «altrove».
 */
export function leggiElenco(testo: string, corsi: Corso[], ambito = '', tutti: Corso[] = corsi) {
  let colonne = { corso: 0, nome: 2, cognome: -1, telefono: 3, note: 4 };
  // Il contesto detto dall'ultimo titolo. Il punto di domanda: un titolo c'è, ma non si capisce di chi.
  let sezione = '';
  let sottoIlTitolo = 0;
  const righe: (Persona & { sicura: 'riga' | 'titolo' | '' })[] = [];
  const altrove: { ambito: string; riga: string }[] = [];
  const saltate: string[] = [];
  // Lo stesso corso in due punti staccati: forse sono due elenchi incollati uno sotto l'altro.
  let ultimo = '';
  let staccati = false;
  const visti = new Set<string>();
  for (const celle of celleDi(testo)) {
    const riga = celle.filter(Boolean).join(' · ');
    // «Nome del Maestro» e «Telefono del Maestro» non parlano dei candidati.
    const titoli = celle.map(semplice).map((t) => (t.includes('maestro') ? '' : t));
    const trova = (prova: (t: string) => boolean) => titoli.findIndex(prova);
    const candidato = trova((t) => /\bcap[oi] corso\b/.test(t));
    const nomeIn = candidato >= 0 ? candidato : trova((t) => /^nome\b/.test(t));
    if (titoli.includes('corso') && nomeIn >= 0) {
      colonne = {
        corso: titoli.indexOf('corso'),
        nome: nomeIn,
        cognome: titoli.indexOf('cognome'),
        telefono: trova((t) => /^(telefono|tel|cell|cellulare|numero)\b/.test(t)),
        note: trova((t) => /^(da sapere|nota|note)\b/.test(t)),
      };
      // Comincia un'altra tabella e nessuno dice di chi è.
      if (sottoIlTitolo) sezione = '?';
      continue;
    }
    const cella = (i: number) => celle[i] ?? '';
    const suo = (c: Corso) =>
      [c.nome, c.codice].some((x) => semplice(x) === semplice(cella(colonne.corso)));
    const corso = corsi.find(suo);
    const altrui = ambito ? tutti.filter((c) => c.ambito !== ambito && suo(c)) : [];
    const nome = [cella(colonne.nome), cella(colonne.cognome)].filter(Boolean).join(' ');
    if (!corso && !altrui.length) {
      const { titolo, nominati } = contestiIn(celle);
      if (ambito && nominati.length) {
        sezione = titolo && nominati.length === 1 ? titolo : '?';
        sottoIlTitolo = 0;
      }
      saltate.push(riga);
      continue;
    }
    // Un corso ancora senza nomi non è un errore.
    if (!nome) continue;
    sottoIlTitolo++;
    // Una colonna «Contesto» vale più del titolo. Un appunto su una persona no.
    const scritti = Object.keys(VADEMECUM_CAPI).filter((a) =>
      celle.some((c, i) => semplice(c) === norm(a) && i !== colonne.note && i !== colonne.nome),
    );
    const scritto = ambito && scritti.length === 1 ? scritti[0] : '';
    const detto = scritto || (sezione === '?' ? '' : sezione);
    const fuori = detto && detto !== ambito ? detto : corso ? '' : (altrui[0].ambito ?? '');
    if (fuori) altrove.push({ ambito: fuori, riga });
    else if (corso) {
      const doppio = altrui.length > 0;
      // Il codice, «AV1», dice già di che contesto è il corso.
      const codice = semplice(cella(colonne.corso)) === semplice(corso.codice);
      if (corso.codice !== ultimo && visti.has(corso.codice) && doppio) staccati = true;
      visti.add((ultimo = corso.codice));
      righe.push({
        corso: corso.codice,
        nome,
        telefono: cella(colonne.telefono),
        note: senzaNumero(cella(colonne.note)),
        sicura: !doppio || codice || scritto ? 'riga' : detto ? 'titolo' : '',
      });
    }
  }
  // Se nell'elenco c'è anche altro, il titolo in cima non basta più.
  const misto = altrove.length > 0 || staccati;
  const doppie: string[] = [];
  const viste = new Set<string>();
  const una = ({ corso, nome, telefono, note }: Persona): Persona[] => {
    const chiave = corso + ' ' + semplice(nome);
    if (viste.has(chiave)) {
      doppie.push(`${nome} (${corso})`);
      return [];
    }
    viste.add(chiave);
    return [{ corso, nome, telefono, note }];
  };
  const certa = (x: (typeof righe)[number]) => x.sicura === 'riga' || (x.sicura === 'titolo' && !misto);
  const persone = righe.filter(certa).flatMap(una);
  const incerte = righe.filter((x) => !certa(x)).flatMap(una);
  return { persone, incerte, saltate, doppie, altrove };
}
/** Tutto l'elenco è di un altro contesto: non c'è nemmeno una riga che sia di sicuro di questo. */
export const tuttoAltrove = (x: ReturnType<typeof leggiElenco>) =>
  !x.persone.length && x.altrove.length > 0;
export const elencoSbagliato = (altro: string, ambito: string) =>
  `Questo elenco è ${VADEMECUM_CAPI[altro]?.di ?? 'di ' + altro}, ma questa pagina è ${VADEMECUM_CAPI[ambito]?.di ?? 'di ' + ambito}. Non aggiungo niente, perché i nomi finirebbero nei corsi sbagliati. Apri la pagina di un corso ${VADEMECUM_CAPI[altro]?.di ?? 'di ' + altro} e incollalo lì.`;
