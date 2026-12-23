// Funzioni che mancano ai browser vecchi (per esempio Safari 15 su iPad e iPhone). Senza, l'abstract non
// si apre o non si salva da solo, le voci aggiunte non compaiono e i pulsanti non dicono quale si è premuto.
if (typeof crypto !== 'undefined' && !crypto.randomUUID)
  crypto.randomUUID = () => {
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 15) | 64;
    b[8] = (b[8] & 63) | 128;
    const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  };
if (typeof AbortSignal !== 'undefined' && !AbortSignal.timeout)
  AbortSignal.timeout = (ms) => {
    const c = new AbortController();
    setTimeout(() => c.abort(), ms);
    return c.signal;
  };
if (typeof HTMLFormElement !== 'undefined') {
  let premuto: HTMLElement | null = null;
  if (typeof SubmitEvent === 'undefined' || !('submitter' in SubmitEvent.prototype)) {
    document.addEventListener(
      'click',
      (e) => {
        premuto = (e.target as Element).closest<HTMLElement>(
          'button:not([type=button]),input[type=submit]',
        );
        // L'invio parte subito dopo il clic: più tardi quel pulsante non c'entra più.
        setTimeout(() => (premuto = null));
      },
      true,
    );
    document.addEventListener(
      'submit',
      (e) => {
        if (!('submitter' in e)) Object.defineProperty(e, 'submitter', { value: premuto });
      },
      true,
    );
  }
  if (!HTMLFormElement.prototype.requestSubmit)
    HTMLFormElement.prototype.requestSubmit = function (pulsante) {
      if (!this.reportValidity()) return;
      const evento = new Event('submit', { bubbles: true, cancelable: true });
      Object.defineProperty(evento, 'submitter', { value: pulsante ?? null });
      if (this.dispatchEvent(evento)) this.submit();
    };
  // new FormData(modulo, pulsante): i browser vecchi ignorano il pulsante e con lui l'azione da fare.
  const prova = document.createElement('form'),
    tasto = document.createElement('button');
  tasto.name = 'x';
  prova.append(tasto);
  const Nativa = window.FormData;
  if (!new Nativa(prova, tasto).has('x'))
    window.FormData = class extends Nativa {
      constructor(modulo?: HTMLFormElement, pulsante?: HTMLElement | null) {
        super(modulo);
        const nome = pulsante?.getAttribute('name');
        if (nome) this.append(nome, pulsante?.getAttribute('value') ?? '');
      }
    };
}
