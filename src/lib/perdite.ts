// Trova i testi persi nella storia di un campo. Chi scrive salva a ogni pausa: quasi tutte le versioni
// sono l'inizio di quella dopo e non servono. Serve quella che viene prima di una cancellazione.

type Parole = { lista: string[]; conta: Map<string, number>; peso: number };
function parole(t: string): Parole {
  const lista = t.split(/\s+/).filter(Boolean),
    conta = new Map<string, number>();
  let peso = 0;
  for (const w of lista) {
    conta.set(w, (conta.get(w) ?? 0) + 1);
    peso += w.length;
  }
  return { lista, conta, peso };
}
function mancano(prima: Parole, dopo: Parole) {
  let n = 0;
  for (const [w, c] of prima.conta) {
    const d = dopo.conta.get(w) ?? 0;
    if (c > d) n += (c - d) * w.length;
  }
  return n;
}
/** Quanti caratteri di «prima», contati a parole intere, non ci sono più in «dopo». */
export const persi = (prima: string, dopo: string) =>
  !prima || dopo.startsWith(prima) ? 0 : mancano(parole(prima), parole(dopo));

// Un errore di battitura corretto non è una perdita. Dieci caratteri, o quattro su dieci, sì.
const tanti = (n: number, peso: number) => n >= 10 || (n > 0 && n * 5 >= peso * 2);

/** Come «mancano», ma le parole devono essere anche nello stesso ordine. */
function mancanoInOrdine(prima: Parole, dopo: Parole) {
  let a = prima.lista,
    b = dopo.lista;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  let j = 0;
  while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  a = a.slice(i, a.length - j);
  b = b.slice(i, b.length - j);
  let riga = new Array<number>(b.length + 1).fill(0);
  for (const w of a) {
    const nuova = [0];
    for (let k = 0; k < b.length; k++)
      nuova.push(w === b[k] ? riga[k] + w.length : Math.max(riga[k + 1], nuova[k]));
    riga = nuova;
  }
  return a.reduce((n, w) => n + w.length, 0) - riga[b.length];
}

/** «a» è «b» con un pezzo solo in meno: anche mezza parola, come capita a chi cancella piano. */
function pezzoDi(a: string, b: string) {
  if (a.length > b.length) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  let j = 0;
  while (j < a.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return i + j === a.length;
}

export type Stato<T> = { testo: string; dove: T };
export type Perso<T> = Stato<T> & {
  /** Dove si trova la versione che ne ha preso il posto. */
  quando: T;
  /** Lo ha sostituito un ripristino: si mostra sempre. */
  ripristino: boolean;
};
type Tenuto<T> = Stato<T> & { p: Parole };
const APPIGLI = 12;

/** Legge le versioni di un campo una alla volta, dalla più vecchia. */
export function cercaPerdite<T>() {
  let ultimo: Tenuto<T> | null = null;
  // Le versioni che la successiva non contiene del tutto. Ogni testo già letto sta in una di queste,
  // in quella attuale o fra i trovati: così anche una riscrittura lentissima non fa sparire niente.
  let appigli: Tenuto<T>[] = [];
  const trovati: Perso<T>[] = [];
  const perdi = ({ testo, dove }: Tenuto<T>, quando: T, ripristino = false) =>
    trovati.push({ testo, dove, quando, ripristino });
  return {
    trovati,
    /** «cambio» è la versione in cui il testo di prima è stato sostituito. */
    leggi(testo: string, dove: T, cambio: T, ripristino = false) {
      if (testo === ultimo?.testo) return;
      const nuovo = { testo, dove, p: parole(testo) };
      const prima = ultimo;
      ultimo = nuovo;
      if (!prima) return void (appigli = [nuovo]);
      const perse: Tenuto<T>[] = [],
        restano: Tenuto<T>[] = [];
      for (const x of appigli) {
        if (pezzoDi(x.testo, testo)) continue;
        const n = mancano(x.p, nuovo.p);
        if (tanti(n, x.p.peso)) perse.push(x);
        // Con le stesse parole, conta anche l'ordine: una frase girata non è la stessa frase.
        else if (n || mancanoInOrdine(x.p, nuovo.p)) restano.push(x);
      }
      if (restano.length >= APPIGLI) perse.push(restano.shift()!);
      // Mentre si cancella un po' per volta, ogni passo è già dentro il testo intero.
      const intero = (x: Tenuto<T>) =>
        perse.some(
          (y) =>
            y !== x &&
            (pezzoDi(x.testo, y.testo) || (y.p.peso > x.p.peso && !mancanoInOrdine(x.p, y.p))),
        );
      for (const x of perse) if (!intero(x) && !(ripristino && x === prima)) perdi(x, cambio);
      if (ripristino && prima.testo) perdi(prima, cambio, true);
      appigli = restano.filter((x) => !intero(x));
      appigli.push(nuovo);
    },
  };
}

/** Quante voci già tenute si confrontano con ognuna: i doppioni nascono vicini. */
const VICINI = 12;
/**
 * Toglie i doppioni: ciò che si legge già nel testo di adesso o in una versione più completa.
 * Restituisce i testi dal più recente. Una voce sparisce solo se un'altra la contiene, a meno di poche lettere.
 */
export function sfoltisci<T>(trovati: Perso<T>[], adesso: string): Perso<T>[] {
  const tenuti: { t: Perso<T>; p: Parole }[] = [],
    uguali = new Map<string, Perso<T>>(),
    ora = parole(adesso);
  const quasi = (p: Parole, q: Parole) =>
    !tanti(mancano(p, q), p.peso) && !tanti(mancanoInOrdine(p, q), p.peso);
  // Dal più vecchio: di tante versioni quasi uguali resta la prima, cioè l'originale.
  for (const trovato of trovati) {
    if (!trovato.testo || trovato.testo === adesso) continue;
    const gia = uguali.get(trovato.testo);
    if (gia) {
      // Lo stesso testo perso due volte: conta l'ultima.
      gia.quando = trovato.quando;
      gia.ripristino ||= trovato.ripristino;
      continue;
    }
    const t = { ...trovato },
      p = parole(t.testo);
    if (!t.ripristino && (pezzoDi(t.testo, adesso) || quasi(p, ora))) continue;
    const da = Math.max(0, tenuti.length - VICINI);
    let completa = false;
    for (let k = tenuti.length - 1; k >= da; k--) {
      const x = tenuti[k];
      if (x.t.ripristino || x.p.peso > p.peso) continue;
      if (!pezzoDi(x.t.testo, t.testo) && (mancano(x.p, p) || mancanoInOrdine(x.p, p))) continue;
      uguali.delete(x.t.testo);
      tenuti.splice(k, 1);
      completa = true;
    }
    if (
      !completa &&
      !t.ripristino &&
      tenuti.slice(da).some((x) => pezzoDi(t.testo, x.t.testo) || quasi(p, x.p))
    )
      continue;
    uguali.set(t.testo, t);
    tenuti.push({ t, p });
  }
  return tenuti.map((x) => x.t).reverse();
}
