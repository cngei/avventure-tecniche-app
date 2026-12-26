type Chi = { ambito: string; corso: string; nome?: string | null; cognome?: string | null };

/**
 * Il messaggio da mandare a un possibile Capo Corso sta nella guida, con le parti da scegliere fra
 * parentesi quadre. Quelle che l'app conosce le scrive lei: il corso, il contesto, chi scrive. Così
 * il testo resta in un posto solo, e chi lo copia deve cambiare soltanto ciò che sa lui.
 */
export function messaggioPronto(guida: string, { ambito, corso, nome, cognome }: Chi) {
  const [grezzo] = guida.match(/^Ciao \[Nome\][\s\S]*?^\[Nome\]$/m) ?? [];
  if (!grezzo) return { guida, messaggio: '' };
  const messaggio = grezzo
    .replace(/ \[solo Crocevia: ([^\]]*)\]/, (_, viaggio) =>
      ambito === 'Crocevia' ? ', ' + viaggio : '',
    )
    .replace(
      /\*\*\[Se il corso è ([^\]]*)\]\*\* ([\s\S]*?)\n\n(?=\*\*\[Se |(?!-)\S)/g,
      (_, dove: string, testo: string) => (dove.includes(ambito) ? testo + '\n\n' : ''),
    )
    .replace('[nome del corso]', () => corso)
    .replace('[Nome e cognome]', (x) => [nome, cognome].filter(Boolean).join(' ') || x)
    .replace(/\[Nome\]$/, (x) => nome || x);
  return { guida: guida.replace(grezzo, () => messaggio), messaggio };
}
