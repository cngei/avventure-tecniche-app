import { norm } from './domain';

type Corso = { codice: string; nome: string };
export type Persona = { corso: string; nome: string; telefono: string; note: string };

const semplice = (s: string) => norm(s).replace(/\s+/g, ' ').trim();
// Lo dice già la scheda quando il telefono è vuoto.
const senzaNumero = (s: string) => s.replace(/(^|[.,;]?\s+)numero da trovare\.?$/i, '').trim();

/**
 * Le righe copiate da un foglio di calcolo: una persona per riga, una colonna per ogni tabulazione.
 * Le colonne si riconoscono dai titoli, se ci sono. Altrimenti valgono quelle del foglio
 * «Possibili Capi Corso»: corso, Maestro, nome, telefono, da sapere.
 */
export function leggiElenco(testo: string, corsi: Corso[]) {
  let colonne = { corso: 0, nome: 2, telefono: 3, note: 4 };
  const persone: Persona[] = [];
  const saltate: string[] = [];
  const viste = new Set<string>();
  for (const riga of testo.split(/\r?\n/)) {
    if (!riga.trim()) continue;
    const celle = riga.split('\t').map((c) => c.trim());
    const titoli = celle.map(semplice);
    const trova = (prova: (t: string) => boolean) => titoli.findIndex(prova);
    const nomeIn = trova((t) => t.includes('capo corso') || t === 'nome');
    if (titoli.includes('corso') && nomeIn >= 0) {
      colonne = {
        corso: titoli.indexOf('corso'),
        nome: nomeIn,
        telefono: trova((t) => t.startsWith('telefono') || t === 'numero'),
        note: trova((t) => t === 'da sapere' || t === 'note'),
      };
      continue;
    }
    const cella = (i: number) => celle[i] ?? '';
    const corso = corsi.find((c) =>
      [c.nome, c.codice].some((x) => semplice(x) === semplice(cella(colonne.corso))),
    );
    const nome = cella(colonne.nome).replace(/\s+/g, ' ');
    // Un corso ancora senza nomi non è un errore.
    if (corso && !nome) continue;
    if (!corso) {
      saltate.push(celle.filter(Boolean).join(' · '));
      continue;
    }
    const chiave = corso.codice + ' ' + semplice(nome);
    if (viste.has(chiave)) continue;
    viste.add(chiave);
    persone.push({
      corso: corso.codice,
      nome,
      telefono: cella(colonne.telefono),
      note: senzaNumero(cella(colonne.note)),
    });
  }
  return { persone, saltate };
}
