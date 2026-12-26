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

/**
 * Le righe copiate da un foglio di calcolo: una persona per riga, una colonna per ogni tabulazione.
 * Le colonne si riconoscono dai titoli, se ci sono. Altrimenti valgono quelle del foglio
 * «Possibili Capi Corso»: corso, Maestro, nome, telefono, da sapere.
 *
 * Pionierismo, Fuochismo e Cucina ci sono in due contesti: l'elenco dell'altro sembrerebbe giusto e i
 * telefoni finirebbero al Maestro sbagliato. Un titolo come «Erranti: i possibili Capi Corso» dice di chi
 * sono le righe che seguono. Senza titolo lo dicono i corsi che ci sono in un contesto solo. Le righe di un
 * altro contesto non entrano e si mostrano in «altrove».
 */
export function leggiElenco(testo: string, corsi: Corso[], ambito = '', tutti: Corso[] = corsi) {
  let colonne = { corso: 0, nome: 2, cognome: -1, telefono: 3, note: 4 };
  let sezione = '';
  const righe: (Persona & { incerta: boolean; riga: string })[] = [];
  const altrove: { ambito: string; riga: string }[] = [];
  const saltate: string[] = [];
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
      continue;
    }
    const cella = (i: number) => celle[i] ?? '';
    const suo = (c: Corso) =>
      [c.nome, c.codice].some((x) => semplice(x) === semplice(cella(colonne.corso)));
    const corso = corsi.find(suo);
    const altrui = tutti.filter((c) => c.ambito !== ambito && suo(c));
    const nome = [cella(colonne.nome), cella(colonne.cognome)].filter(Boolean).join(' ');
    if (!corso && !altrui.length) {
      const titolo = semplice(celle.find(Boolean) ?? '');
      const detto = Object.keys(VADEMECUM_CAPI).find((a) =>
        new RegExp(`^${norm(a)}\\s*($|[:·–-]|i possibili)`).test(titolo),
      );
      if (ambito && detto) sezione = detto;
      saltate.push(riga);
      continue;
    }
    // Un corso ancora senza nomi non è un errore.
    if (!nome) continue;
    const fuori = sezione && sezione !== ambito ? sezione : corso ? '' : (altrui[0].ambito ?? '');
    if (fuori) altrove.push({ ambito: fuori, riga });
    else if (corso)
      righe.push({
        corso: corso.codice,
        nome,
        telefono: cella(colonne.telefono),
        note: senzaNumero(cella(colonne.note)),
        incerta: !sezione && altrui.length > 0,
        riga,
      });
  }
  // Senza titolo un «Pionierismo» può essere di tutti e due: si guarda di chi sono gli altri corsi.
  const nostri = righe.filter((x) => !x.incerta).length;
  const incerte = altrove.length > nostri;
  const persone: Persona[] = [];
  const doppie: string[] = [];
  const viste = new Set<string>();
  for (const { incerta, riga, ...persona } of righe) {
    if (incerta && incerte) {
      altrove.push({ ambito: altrove[0].ambito, riga });
      continue;
    }
    const chiave = persona.corso + ' ' + semplice(persona.nome);
    if (viste.has(chiave)) {
      doppie.push(`${persona.nome} (${persona.corso})`);
      continue;
    }
    viste.add(chiave);
    persone.push(persona);
  }
  return { persone, saltate, doppie, altrove };
}
export const elencoSbagliato = (altro: string, ambito: string) =>
  `Questo elenco è ${VADEMECUM_CAPI[altro]?.di ?? 'di ' + altro}, ma questa pagina è ${VADEMECUM_CAPI[ambito]?.di ?? 'di ' + ambito}. Non aggiungo niente, perché i nomi finirebbero nei corsi sbagliati. Apri la pagina di un corso ${VADEMECUM_CAPI[altro]?.di ?? 'di ' + altro} e incollalo lì.`;
