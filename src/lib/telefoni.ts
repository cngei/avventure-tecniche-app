type Gruppo = { piu: boolean; cifre: string; prima: string; inizio: number };

/** Un numero italiano completo: un cellulare di 10 cifre o un fisso da 9 a 11. */
const italiano = (n: string) => /^3\d{9}$/.test(n) || /^0(?!0[1-9])\d{8,10}$/.test(n);

/** Il numero da chiamare se questi gruppi di cifre, insieme, ne fanno uno sicuro. Altrimenti niente. */
function sicuro(gruppi: Gruppo[]): string {
  const [primo, ...altri] = gruppi;
  if (altri.some((g) => g.piu || g.cifre === '0039')) return '';
  // Il prefisso si mette da parte: le regole qui sotto guardano il numero.
  const estero = primo.piu ? '' : (/^00(?=[1-9])/.exec(primo.cifre)?.[0] ?? null);
  const dopo = primo.cifre.slice(estero?.length ?? 0);
  const italia = estero !== null ? dopo.startsWith('39') : dopo === '39' || /^393\d{9}$/.test(dopo);
  const blocchi = altri.map((g) => ({ cifre: g.cifre, prima: g.prima }));
  const inizio = italia ? dopo.slice(2) : dopo;
  if (inizio) blocchi.unshift({ cifre: inizio, prima: '' });
  if (!blocchi.length) return '';
  const lungo = (b: { cifre: string }[]) => b.reduce((n, x) => n + x.cifre.length, 0);
  // Una cifra da sola è un interno, un giorno o un'ora.
  if (blocchi.some((b) => b.cifre.length === 1)) return '';
  // Dopo un blocco lungo il numero è finito: «0721 123456/7» e «0721 123456 12» hanno in coda un interno,
  // un orario o un secondo numero, non altre cifre.
  if (blocchi.slice(0, -1).some((b, i) => b.cifre.length >= (i ? 5 : 7))) return '';
  // Una barra o una virgola stanno dentro un numero solo dopo il prefisso.
  for (let i = 1; i < blocchi.length; i++)
    if (
      /[/,;]/.test(blocchi[i].prima) &&
      (lungo(blocchi.slice(0, i)) > 4 || lungo(blocchi.slice(i)) < 5)
    )
      return '';
  const n = blocchi.map((b) => b.cifre).join('');
  if (italia) return italiano(n) ? '+39' + n : '';
  if (estero !== null) return n.length >= 8 && n.length <= 13 ? '+' + n : '';
  return italiano(n) ? n : '';
}

/** Tutti i modi di dividere i gruppi in numeri sicuri. Ne bastano due per dire che non è chiaro. */
function divisioni(gruppi: Gruppo[]): { tel: string; inizio: number }[][] {
  if (!gruppi.length) return [[]];
  const trovate: { tel: string; inizio: number }[][] = [];
  for (let i = 1; i <= gruppi.length && trovate.length < 2; i++) {
    const tel = sicuro(gruppi.slice(0, i));
    if (tel)
      for (const resto of divisioni(gruppi.slice(i)))
        trovate.push([{ tel, inizio: gruppi[0].inizio }, ...resto]);
  }
  return trovate;
}

/**
 * I numeri scritti in una casella, ognuno con ciò che si legge e ciò che si chiama. Un pulsante che chiama
 * la persona sbagliata è peggio di nessun pulsante: se c'è un dubbio non si restituisce niente e la scheda
 * mostra il testo com'è scritto.
 */
export function numeriDi(scritto: string): { testo: string; tel: string }[] {
  const testo = scritto
    // Segni che non si vedono: arrivano copiando un contatto dal telefono.
    .replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '')
    .replace(/[\u2010-\u2015\u2212\ufe58\uff0d]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
  if (testo.length > 200) return [];
  const trovati: { tel: string; inizio: number }[] = [];
  // Le lettere e gli altri segni separano: un'ora o un interno non fanno parte del numero.
  for (const pezzo of testo.matchAll(/[\d\s+().\/,;-]+/g)) {
    const gruppi: Gruppo[] = [];
    let prima = '';
    for (const [, segni, cifre, posto] of [...pezzo[0].matchAll(/([^\d]*)(\d+)/g)].map(
      (m) => [m[0], m[1], m[2], m.index + m[1].length] as const,
    )) {
      prima = segni;
      const piu = segni.lastIndexOf('+');
      gruppi.push({
        piu: piu >= 0,
        cifre,
        prima,
        inizio: pezzo.index + posto - (piu >= 0 ? segni.length - piu : 0),
      });
    }
    if (gruppi.reduce((n, g) => n + g.cifre.length, 0) <= 4) continue;
    const modi = gruppi.length > 16 ? [] : divisioni(gruppi);
    if (modi.length !== 1) return [];
    trovati.push(...modi[0]);
  }
  if (trovati.length < 2) return trovati.map(({ tel }) => ({ testo, tel }));
  return trovati.map(({ tel, inizio }, i) => ({
    tel,
    testo: testo
      .slice(i ? inizio : 0, trovati[i + 1]?.inizio)
      .replace(/(?:[\s\/,;(-]|\s(?:o|e|oppure))+$/i, '')
      .trim(),
  }));
}
