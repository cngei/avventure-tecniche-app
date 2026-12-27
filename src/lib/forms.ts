import './compat';
import { tick, untrack } from 'svelte';
import { enhance } from '$app/forms';
import { aggiorna, motivo, persona, poiFresco } from './dati';
import { avvisi, fatto } from './avvisi';
import { unisci } from './unisci';
import { daParte, mia, mostrate, salvaBozza, testo, togliBozza, trovaBozze } from './bozze';

type SubmitFunction = NonNullable<Parameters<typeof enhance>[1]>;
type Input = Parameters<SubmitFunction>[0];
type Esito = Parameters<Exclude<Awaited<ReturnType<SubmitFunction>>, void>>[0];

const LOGIN = { nome: 'Rientra (si apre un’altra finestra)', href: '/auth/login' };
const SCADUTA =
  'È passato molto tempo e l’app ti ha fatto uscire. Rientra con il pulsante qui accanto, poi torna su questa pagina: il testo si salva da solo.';
const ALTRO =
  'in questo browser adesso è entrato un altro account. Rientra con il tuo, poi torna qui: quello che hai scritto c’è ancora.';
// Oltre, una rete ferma vale come una rete assente.
const ATTESA = 25_000;
// Una foto su una rete lenta ha bisogno di più tempo.
const ATTESA_FOTO = 300_000;

/** Vero mentre si cambia pagina: allora i moduli spariscono perché l'ha deciso chi scrive. */
export const navigazione = { attiva: false };

// I moduli che non si salvano da soli: domande, note, persone nuove, carta d'imbarco.
const scritti = new Set<() => boolean>();
/** Vero se uscendo dalla pagina si perderebbe qualcosa. */
export const daSalvare = () =>
  !!document.querySelector('form[data-unsaved]') || [...scritti].some((f) => f());

// I moduli che si salvano da soli: ognuno sa salvare subito, senza aspettare che si smetta di scrivere.
const automatici = new Set<() => void>();
/**
 * Prima di ricaricare la pagina: salva subito quello che si salva da solo e aspetta la risposta. Falso se
 * resta qualcosa che ricaricando si perderebbe.
 */
export async function tuttoSalvato(attesa = 10_000) {
  const fine = Date.now() + attesa;
  do {
    // L'ultima lettera scritta segna il modulo solo dopo un istante.
    await new Promise((r) => setTimeout(r, 50));
    for (const salva of automatici) salva();
    await new Promise((r) => setTimeout(r, 150));
  } while (document.querySelector('form[data-unsaved], form[aria-busy=true]') && Date.now() < fine);
  return !daSalvare() && !document.querySelector('form[aria-busy=true]');
}

// Se la risposta si perde non si sa se l'invio è arrivato. Ogni invio porta una ricevuta e,
// finché resta il dubbio, si riusa la stessa: il server non lo esegue due volte.
function ricevuta() {
  let codice = '';
  return {
    metti(f: FormData) {
      f.set('invio', (codice ||= crypto.randomUUID()));
    },
    chiusa: () => (codice = ''),
    inDubbio: () => !!codice,
  };
}
const dubbio = (submitter: HTMLElement | null, status?: number) =>
  status === ALTRO_ACCOUNT
    ? { testo: 'Non inviato: ' + ALTRO, azioni: [LOGIN] }
    : status === 401
      ? { testo: 'Non inviato: la sessione è scaduta. Rientra e poi riprova.', azioni: [LOGIN] }
      : {
          testo: `La rete non ha risposto e non sappiamo se il testo è arrivato. Aspetta un momento e premi di nuovo «${submitter?.textContent?.trim() || 'Invia'}». Non preoccuparti: non si salva due volte.`,
        };
const GIA_ARRIVATO =
  'Il primo invio era già arrivato, con il testo che c’era allora: lo trovi in elenco. Quello che hai cambiato dopo è ancora qui e non è stato inviato.';

const INVIO = 'Sto inviando: la rete è lenta. Aspetta, non serve premere di nuovo.';
const FERMA =
  'Salvato. La rete si è fermata subito dopo: la pagina si aggiorna da sola appena torna, non serve ripetere.';
const rimasto = (submitter: HTMLElement | null) =>
  `Salvato com’era quando hai premuto «${submitter?.textContent?.trim() || 'Invia'}». Quello che hai scritto dopo è ancora qui.`;
const giaAggiunto =
  'Aggiunto com’era quando hai premuto: è già in elenco. Quello che hai scritto dopo è ancora qui, riportalo nella sua voce.';
const ARRIVATA =
  'La consegna era arrivata. Quello che hai scritto dopo non è stato salvato: copialo da qui.';

/** Chiama una volta sola: con la risposta, oppure con null se non arriva in tempo. */
function attendi(
  controller: AbortController,
  attesa: number,
  fine: (esito: Esito | null) => Promise<void> | void,
) {
  let chiuso = false;
  const guardia = setTimeout(() => {
    if (chiuso) return;
    chiuso = true;
    controller.abort();
    void fine(null);
  }, attesa);
  return async (esito: Esito) => {
    if (chiuso) return;
    chiuso = true;
    clearTimeout(guardia);
    await fine(esito);
  };
}
const perso = (esito: Esito | null) =>
  !esito ||
  esito.result.type === 'error' ||
  (esito.result.type === 'failure' && esito.result.status === 401);
const ALTRO_ACCOUNT = -1;
const stato = (esito: Esito | null) => {
  if (!esito || !('status' in esito.result)) return undefined;
  if (dati(esito)?.altro) return ALTRO_ACCOUNT;
  return esito.result.status as number | undefined;
};
const dati = (esito: Esito) =>
  (esito.result.type === 'success' || esito.result.type === 'failure' ? esito.result.data : null) as {
    message?: string;
    versione?: string;
    ripetuto?: boolean;
    uguale?: boolean;
    altro?: boolean;
    /** Che cosa è successo, quando lo sa solo il server. */
    detto?: string;
  } | null;
const campiTesto = (form: HTMLFormElement) =>
  [...form.elements].filter(
    (el): el is HTMLInputElement | HTMLTextAreaElement =>
      el instanceof HTMLTextAreaElement ||
      (el instanceof HTMLInputElement && !['hidden', 'file', 'checkbox', 'radio'].includes(el.type)),
  );

/**
 * Invio semplice. Se non riesce il modulo resta dov'è, con il testo dentro. Dopo si svuota, ma solo
 * quando la pagina mostra il risultato e se nel frattempo non si è scritto altro.
 * Con `data-tieni` non si svuota: è un modulo che si aggiorna, non uno che aggiunge.
 */
export function invio(form: HTMLFormElement, prima?: SubmitFunction) {
  const codice = ricevuta();
  let busy = false,
    attivo = true,
    giro = 0,
    // Contenuto già salvato che la pagina non mostra ancora: ripremere non lo ripete.
    inAttesa = '',
    // L'ultimo rifiuto del server: se il modulo sparisce, il motivo deve restare.
    errore = '';
  const testi = () => JSON.stringify(campiTesto(form).map((el) => [el.name, el.value]));
  // Conta solo ciò che ha scritto la persona, non ciò che arriva dal server.
  let toccato = false,
    noto = testi();
  const tocca = () => (toccato = true);
  const scelte = () =>
    [...form.querySelectorAll<HTMLInputElement>('input[type=file]')]
      .flatMap((f) => [...(f.files ?? [])].map((x) => [x.name, x.size, x.lastModified].join('/')))
      .join();
  let fotoNota = '';
  const scritto = () => toccato && (testi() !== noto || (!!scelte() && scelte() !== fotoNota));
  form.addEventListener('input', tocca);
  scritti.add(scritto);
  const enhanced = enhance(form, async (input) => {
    if (busy) return input.cancel();
    // Il contenuto è quello di adesso: mentre la foto si rimpicciolisce si può continuare a scrivere.
    const inviato = testi(),
      foto_inviata = scelte();
    let annullato = false;
    busy = true;
    const dopo = await prima?.({
      ...input,
      cancel() {
        annullato = true;
        input.cancel();
      },
    });
    busy = false;
    if (annullato) return;
    const { submitter } = input,
      questo = ++giro,
      firma = inviato + (submitter?.getAttribute('value') ?? '');
    if (inAttesa && inAttesa !== firma) codice.chiusa();
    inAttesa = '';
    codice.metti(input.formData);
    input.formData.set('chi', persona.id);
    const foto = [...input.formData.values()].some((v) => typeof v !== 'string' && v.size > 0);
    busy = true;
    errore = '';
    const lento = setTimeout(() => attivo && avvisi.set(form, { testo: INVIO }), 1500);
    const concludi = () => {
      if (!attivo || questo !== giro) return;
      codice.chiusa();
      inAttesa = '';
      avvisi.delete(form);
      // Un'altra foto scelta mentre la prima partiva resta da salvare.
      const altraFoto = !!scelte() && scelte() !== foto_inviata,
        cambiato = testi() !== inviato || altraFoto;
      if (form.hasAttribute('data-tieni')) {
        if (cambiato) avvisi.set(form, { testo: rimasto(submitter) });
      } else if (cambiato) {
        // Ciò che è già in elenco si toglie: ripremendo non se ne crea un secondo uguale.
        const mandati = JSON.parse(inviato) as [string, string][];
        campiTesto(form).forEach((el, i) => {
          if (mandati[i]?.[0] === el.name && mandati[i][1] === el.value) el.value = el.defaultValue;
        });
        avvisi.set(form, { testo: giaAggiunto });
      } else HTMLFormElement.prototype.reset.call(form);
      if (foto && !altraFoto)
        form.querySelectorAll<HTMLInputElement>('input[type=file]').forEach((f) => (f.value = ''));
      noto = form.hasAttribute('data-tieni') ? inviato : testi();
      toccato = cambiato;
    };
    return attendi(input.controller, foto ? ATTESA_FOTO : ATTESA, async (esito) => {
      clearTimeout(lento);
      try {
        if (!esito || perso(esito)) {
          if (attivo) avvisi.set(form, dubbio(submitter, stato(esito)));
          return;
        }
        avvisi.delete(form);
        const d = dati(esito);
        if (d?.ripetuto && !d.uguale) {
          codice.chiusa();
          avvisi.set(form, { testo: GIA_ARRIVATO });
          await aggiorna();
        } else if (dopo) {
          codice.chiusa();
          await dopo(esito);
          if (esito.result.type === 'success') noto = testi();
        } else if (esito.result.type === 'success') {
          fatto(
            submitter?.getAttribute('value')?.startsWith('delete')
              ? 'Eliminato'
              : (d?.detto ?? form.dataset.fatto),
          );
          // È salvato anche se la pagina non si aggiorna: uscendo non si avvisa per niente.
          noto = inviato;
          fotoNota = foto_inviata;
          if (await aggiorna()) return concludi();
          if (!attivo) return;
          inAttesa = firma;
          avvisi.set(form, { testo: FERMA });
          poiFresco(concludi);
        } else {
          codice.chiusa();
          // Resta finché non si riprova: un messaggio che sparisce dopo pochi secondi non si legge.
          errore = d?.message ?? 'Non inviato: controlla i campi.';
          avvisi.set(form, { testo: errore });
          await aggiorna();
        }
      } finally {
        busy = false;
      }
    });
  });
  return {
    destroy() {
      // Sparito sotto le mani di chi scriveva, perché intanto un'altra persona ha già risposto.
      if (!navigazione.attiva && (errore || scritto())) {
        const chiave = {},
          copia = campiTesto(form)
            .map((el) => el.value.trim())
            .filter(Boolean)
            .join('\n');
        avvisi.set(chiave, {
          testo:
            (errore ? errore.replace(/\.?$/, '. ') : 'Questa parte è cambiata mentre scrivevi. ') +
            (copia ? 'Il tuo testo non è stato inviato: copialo da qui, se ti serve.' : ''),
          copia: copia || undefined,
          azioni: [{ nome: 'Fatto, chiudi', fai: () => avvisi.delete(chiave) }],
        });
      }
      attivo = false;
      scritti.delete(scritto);
      form.removeEventListener('input', tocca);
      avvisi.delete(form);
      enhanced.destroy();
    },
  };
}

type Opzioni<T> = {
  /** Salva da solo mentre si scrive. */
  auto: boolean;
  /** Versione sul server del contenuto mostrato. */
  base?: string;
  /** Il contenuto com'è sul server. */
  server: () => T;
  /** Il contenuto com'è nei campi, che appartengono a chi scrive: il server non li tocca. */
  leggi: () => T;
  scrivi: (stato: T) => void;
  /** Come si chiama questa parte negli avvisi. */
  nome?: string;
  /** Chiave della copia locale. Senza chiave non si tiene nessuna copia. */
  bozza?: string;
  /** Qui scrivono anche altre persone: due modifiche insieme si uniscono, campo per campo. */
  insieme?: boolean;
  /** Come si chiama un campo sulla pagina e che cosa ci si legge, per dire dove si è scritto in due. */
  leggibile?: (campo: string, valore: unknown) => { campo: string; valore: string };
};

// Serialize saves for each editor. Keep the submit button for explicit actions
// (such as delivery) that arrive while an automatic save is in flight.
export function editor<T>(form: HTMLFormElement, opzioni: Opzioni<T>) {
  let o = opzioni;
  let timer: ReturnType<typeof setTimeout>,
    retry: ReturnType<typeof setTimeout>,
    busy = false,
    active = true,
    attempts = 0,
    failed = false,
    conflict = false,
    gone = false,
    copia = false;
  // La versione da cui si è partiti. I tentativi da allora hanno tutti la stessa serie: se uno
  // era arrivato e si è persa solo la risposta, il server la riconosce come nostra.
  let base = o.base ?? '',
    serie = crypto.randomUUID(),
    colpo = 0;
  let pending: HTMLElement | null | undefined;
  const codice = ricevuta();
  // Aggiunta già salvata che la pagina non mostra ancora: ripremere non la ripete.
  let inAttesa = '';
  const esplicito = {},
    offerta = {};
  // Quello che un'altra persona ha scritto negli stessi punti, finché non si sceglie.
  let sospese: Partial<T> = {};
  const dirty = () => form.dataset.unsaved === 'true';
  // Conta il contenuto, non l'evento: uscire da un campo già salvato non è una modifica.
  const foto = () => JSON.stringify(o.leggi());
  let noto = foto();
  // I moduli per aggiungere una voce non si salvano da soli: uscendo si avvisa.
  let toccato = false;
  const scritto = () => !o.auto && toccato && foto() !== JSON.stringify(o.server());
  scritti.add(scritto);
  const subito = () => {
    if (!o.auto || !dirty() || busy || failed) return;
    clearTimeout(timer);
    save();
  };
  automatici.add(subito);

  // Le serie già superate: un aggiornamento in ritardo non riporta indietro i campi.
  const superate = new Set<string>();
  const ramo = (v: string) => v.split(':')[0];
  const nuovaAltrove = () => {
    const v = o.base ?? '';
    return v !== base && !superate.has(ramo(v));
  };

  function riparti(da: string) {
    superate.add(ramo(base)).add(serie).delete(ramo(da));
    base = da;
    serie = crypto.randomUUID();
    colpo = 0;
  }
  function pulito() {
    clearTimeout(timer);
    clearTimeout(retry);
    delete form.dataset.unsaved;
    failed = false;
    if (o.bozza) togliBozza(mia(o.bozza));
  }
  function dalServer() {
    untrack(() => {
      riparti(o.base ?? '');
      o.scrivi(o.server());
      noto = foto();
    });
  }
  function tieni() {
    copia = !!o.bozza && active && dirty() && salvaBozza(mia(o.bozza), o.leggi());
  }
  function save() {
    if (!active || conflict || gone || !dirty()) return;
    if (form.checkValidity()) form.requestSubmit();
    else
      avvisi.set(form, {
        nome: o.nome,
        testo: [...form.querySelectorAll<HTMLInputElement>(':invalid:not(fieldset)')].some(
          (x) => x.validity.valueMissing,
        )
          ? 'Non riesco a salvare perché in un campo manca qualcosa. Te lo mostro.'
          : 'Non riesco a salvare perché un campo non è scritto bene. Te lo mostro.',
        azioni: [{ nome: 'Mostra il campo', fai: mostra }],
      });
  }
  function mostra() {
    const campo = form.querySelector<HTMLElement>(':invalid:not(fieldset)');
    for (let el = campo?.parentElement; el; el = el.parentElement)
      if (el instanceof HTMLDetailsElement) el.open = true;
    form.reportValidity();
  }
  function schedule() {
    toccato = true;
    // Dopo che i campi e i pulsanti hanno aggiornato il contenuto.
    setTimeout(() => {
      if (!o.auto || !active || gone || (!dirty() && foto() === noto)) return;
      form.dataset.unsaved = 'true';
      tieni();
      clearTimeout(timer);
      timer = setTimeout(save, 900);
    });
  }
  function structural(event: MouseEvent) {
    if ((event.target as Element).closest('button[type="button"]')) schedule();
  }
  function now() {
    if (document.visibilityState === 'hidden') {
      // Chi cambia app o chiude subito dopo aver scritto: si salva adesso, senza aspettare.
      // Senza checkValidity: farebbe aprire le schede con un errore mentre nessuno guarda.
      if (o.auto && dirty() && !busy && !failed && !form.querySelector(':invalid')) {
        clearTimeout(timer);
        save();
      }
      return;
    }
    if (!failed || busy) return;
    clearTimeout(retry);
    save();
  }
  function lost(submitter: HTMLElement | null, esplicita: boolean, deleting: boolean, status?: number) {
    if (esplicita) avvisi.set(esplicito, { nome: o.nome, ...dubbio(submitter, status) });
    // Anche dopo una consegna non riuscita il testo si salva da solo appena si può.
    if (!o.auto || deleting || !dirty()) return;
    failed = true;
    retry = setTimeout(now, Math.min(30, 3 * 2 ** attempts++) * 1000);
    if (esplicita) return;
    const dove = copia
      ? ' Intanto una copia è al sicuro su questo dispositivo.'
      : ' Intanto non chiudere questa pagina.';
    avvisi.set(form, {
      nome: o.nome,
      ...(status === ALTRO_ACCOUNT
        ? { testo: 'Non salvato: ' + ALTRO, azioni: [LOGIN] }
        : status === 401
          ? { testo: SCADUTA + dove, azioni: [LOGIN] }
          : {
              testo:
                'La rete non risponde e il testo non è ancora salvato. Ci riprovo io, tu puoi continuare a scrivere.' +
                dove,
              azioni: [{ nome: 'Riprova ora', fai: now }],
            }),
    });
  }
  /** Il modulo non può più salvare: il testo si copia a mano, e l'avviso gli sopravvive. */
  function consegnaCopia(motivo: string) {
    const chiave = {},
      mio = testo(o.leggi()),
      parte = o.bozza ? daParte(o.bozza) : '';
    if (parte && salvaBozza(parte, o.leggi())) mostrate.add(parte);
    pulito();
    avvisi.delete(form);
    avvisi.set(chiave, {
      nome: o.nome,
      testo: motivo,
      copia: mio,
      azioni: [
        {
          nome: 'Fatto, chiudi',
          fai() {
            if (parte) togliBozza(parte);
            mostrate.delete(parte);
            avvisi.delete(chiave);
          },
        },
      ],
    });
  }
  /**
   * Due persone sulla stessa scheda. Dove ha scritto solo l'altra vale il suo testo. Dove hanno scritto
   * tutte e due resta quello di chi sta scrivendo adesso, che non deve vederselo cambiare sotto le dita:
   * il testo dell'altra persona glielo si mostra, e con un pulsante torna.
   */
  function accosta(mio: T) {
    const prima = JSON.parse(noto) as T,
      loro = untrack(o.server);
    for (const k in loro) {
      const contesi: unknown[] = [];
      unisci(prima[k], loro[k], mio[k], contesi);
      if (contesi.length) sospese[k] = loro[k];
      // Dove l'altra persona ha cambiato idea vale l'ultima. Il resto aspetta ancora una scelta.
      else if (JSON.stringify(prima[k]) !== JSON.stringify(loro[k])) delete sospese[k];
    }
    const insieme = unisci(prima, loro, mio, []) as T;
    conflict = false;
    avvisi.delete(form);
    dalServer();
    o.scrivi(insieme);
    schedule();
    const punti = Object.entries(sospese as object).map(
      ([k, valore]) => o.leggibile?.(k, valore) ?? { campo: k, valore: testo(valore) },
    );
    if (!punti.length) return void avvisi.delete(offerta);
    const sue = sospese,
      scritti = punti.filter((p) => p.valore),
      vuoti = punti.filter((p) => !p.valore),
      elenca = (x: typeof punti) => x.map((p) => `«${p.campo}»`).join(' e ');
    const chiudi = () => {
      sospese = {};
      avvisi.delete(offerta);
    };
    avvisi.set(offerta, {
      nome: o.nome,
      testo: [
        `Mentre scrivevi, un’altra persona ha scritto nello stesso punto di questa scheda: ${elenca(punti)}. Resta quello che hai messo tu.`,
        vuoti.length ? `Lei aveva svuotato ${elenca(vuoti)}.` : '',
        scritti.length
          ? 'Quello che ha messo lei è qui sotto: se vale il suo, rimettilo; se servono tutti e due, copialo e aggiungilo al tuo.'
          : 'Se vale la sua scelta, rimettila.',
      ]
        .filter(Boolean)
        .join(' '),
      copia:
        scritti.length > 1
          ? scritti.map((p) => `${p.campo}: ${p.valore}`).join('\n')
          : scritti[0]?.valore,
      azioni: [
        {
          nome: 'Rimetti il suo',
          fai() {
            chiudi();
            o.scrivi({ ...o.leggi(), ...sue });
            schedule();
          },
        },
        { nome: 'Va bene il mio', fai: chiudi },
      ],
    });
  }
  function clash(loro: string) {
    conflict = true;
    // Ha cambiato il testo un Responsabile di Area, con «Rimetti questo»: di solito vale il suo.
    const rimesso = loro.startsWith('rimesso-');
    const chiedi = (testo: string) => {
      const azioni = [
        {
          nome: 'Tengo quella che vedo qui',
          fai() {
            // Vale solo contro la versione segnalata: se cambia ancora, si torna a chiedere.
            conflict = false;
            riparti(loro);
            avvisi.delete(form);
            form.dataset.unsaved = 'true';
            save();
          },
        },
        { nome: rimesso ? 'Vedo il testo rimesso' : 'Carico l’altra', fai: () => void carica() },
      ];
      avvisi.set(form, { nome: o.nome, testo, azioni: rimesso ? azioni.reverse() : azioni });
    };
    async function carica() {
      const fresca = await aggiorna();
      if (!active) return;
      if (!fresca && !rimesso && o.insieme) {
        // Qui non si sceglie al buio: appena i dati arrivano si uniscono.
        avvisi.set(form, {
          nome: o.nome,
          testo:
            motivo === 401
              ? SCADUTA + ' Intanto non chiudere questa pagina.'
              : 'Non ancora salvato: un’altra persona ha cambiato questa scheda e la rete non risponde. Appena torna metto insieme le due modifiche. Intanto non chiudere questa pagina.',
          azioni: motivo === 401 ? [LOGIN] : [{ nome: 'Riprova ora', fai: () => void carica() }],
        });
        return poiFresco(() => active && conflict && void carica());
      }
      if (!fresca)
        return void chiedi('L’app o la rete non rispondono: l’altra versione non si può caricare ora.');
      await tick();
      const mio = o.leggi();
      if (!active || !conflict) return;
      if (o.insieme && !rimesso) return void accosta(mio);
      if (rimesso) {
        // Il testo rimesso e quello che si stava scrivendo valgono tutti e due, se i campi sono diversi.
        const contesi: unknown[] = [];
        const insieme = unisci(JSON.parse(noto), mio, untrack(o.server), contesi);
        conflict = false;
        avvisi.delete(form);
        dalServer();
        o.scrivi(insieme as T);
        schedule();
        if (!contesi.length) return;
        const chiave = o.bozza ? daParte(o.bozza) : '';
        if (chiave) salvaBozza(chiave, mio);
        avvisi.set(offerta, {
          nome: o.nome,
          testo:
            'Ora vedi il testo rimesso. Anche tu stavi scrivendo nello stesso punto: il tuo testo è qui sotto, copialo se ti serve.',
          copia: testo(contesi),
          azioni: [
            {
              nome: 'Fatto, chiudi',
              fai() {
                if (chiave) togliBozza(chiave);
                avvisi.delete(offerta);
              },
            },
          ],
        });
        return;
      }
      pulito();
      conflict = false;
      avvisi.delete(form);
      dalServer();
      const chiave = o.bozza ? daParte(o.bozza) : '';
      if (chiave) salvaBozza(chiave, mio);
      offri([{ chiave, quando: Date.now(), stato: mio }], 'Il tuo testo di prima è da parte.');
    }
    if (o.insieme && !rimesso) return void carica();
    chiedi(
      rimesso
        ? 'Non salvato: un Responsabile di Area ha appena rimesso qui un testo che era andato perso. Guardalo prima di continuare: quello che hai appena scritto non si perde. Se invece tieni la versione che vedi qui, il testo rimesso sparisce di nuovo.'
        : 'Hai aperto questa pagina due volte e i due testi sono diversi. Puoi tenerne uno solo e l’altro si perde. Quale tieni?',
    );
  }
  function offri(bozze: Awaited<ReturnType<typeof trovaBozze>>, motivo?: string) {
    const ora = JSON.stringify(o.leggi());
    const [bozza, ...altre] = bozze.filter((b) => {
      if (JSON.stringify(b.stato) !== ora) return true;
      if (b.chiave) togliBozza(b.chiave);
      return false;
    });
    if (!bozza) return void avvisi.delete(offerta);
    const quando = new Date(bozza.quando).toLocaleString('it-IT', {
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
    });
    const chiudi = () => {
      if (bozza.chiave) togliBozza(bozza.chiave);
      offri(altre);
    };
    if (!o.auto) {
      // Il modulo intanto si è chiuso, per esempio dopo una consegna: il testo si può solo copiare.
      avvisi.set(offerta, {
        nome: o.nome,
        testo: `Qui non si può più scrivere, ma c’era un testo non salvato del ${quando}: copialo, se ti serve.`,
        copia: testo(bozza.stato),
        azioni: [{ nome: 'Fatto, chiudi', fai: chiudi }],
      });
      return;
    }
    avvisi.set(offerta, {
      nome: o.nome,
      testo:
        (motivo ?? `Abbiamo ritrovato un testo non salvato del ${quando}.`) +
        ' Rimetterlo sostituisce quello che vedi ora.',
      azioni: [
        {
          nome: 'Rimetti il testo',
          fai() {
            o.scrivi(bozza.stato as T);
            schedule();
            // La copia vecchia si toglie solo quando ce n'è una nuova.
            if (!o.bozza || salvaBozza(mia(o.bozza), bozza.stato)) chiudi();
            else avvisi.delete(offerta);
          },
        },
        { nome: 'Scarta', fai: chiudi },
      ],
    });
  }

  form.addEventListener('input', schedule);
  form.addEventListener('change', schedule);
  form.addEventListener('click', structural);
  window.addEventListener('online', now);
  document.addEventListener('visibilitychange', now);

  const enhanced = enhance(form, ({ cancel, submitter, formData, controller }: Input) => {
    if (busy) {
      if (o.auto) pending = submitter ?? pending ?? null;
      cancel();
      return;
    }
    const deleting = !!submitter?.getAttribute('value')?.startsWith('delete');
    if ((deleting && !confirm('Eliminare questa voce?')) || (!deleting && (conflict || gone))) {
      cancel();
      return;
    }
    // Solo ora: annullando un'eliminazione il salvataggio in programma deve restare.
    clearTimeout(timer);
    clearTimeout(retry);
    // Consegne, eliminazioni e aggiunte non si ripetono mai da sole.
    const esplicita = !o.auto || !!submitter?.getAttribute('name');
    const versione = `${serie}:${++colpo}`;
    formData.set('chi', persona.id);
    if (o.auto && (!deleting || o.insieme)) {
      formData.set('versione_base', base);
      formData.set('versione_nuova', versione);
    }
    const inviato = foto();
    if (inAttesa && inAttesa !== inviato) codice.chiusa();
    inAttesa = '';
    if (esplicita) {
      codice.metti(formData);
      avvisi.delete(esplicito);
    }
    busy = true;
    form.setAttribute('aria-busy', 'true');
    const lento = setTimeout(
      () => active && esplicita && avvisi.set(esplicito, { nome: o.nome, testo: INVIO }),
      1500,
    );
    const fine = async (esito: Esito | null) => {
      if (!esito || perso(esito)) {
        if (active) lost(submitter, esplicita, deleting, stato(esito));
        return;
      }
      const d = dati(esito),
        incerto = !esplicita && codice.inDubbio();
      if (esplicita) avvisi.delete(esplicito);
      if (esplicita && (o.auto || esito.result.type === 'failure')) codice.chiusa();
      if (esito.result.type === 'failure') {
        failed = false;
        if (!active) return;
        const message = d?.message ?? 'controlla i campi.';
        if (esito.result.status === 412 && d?.versione) {
          if (deleting)
            avvisi.set(esplicito, {
              nome: o.nome,
              testo:
                'Non l’ho eliminato: un’altra persona ha appena cambiato questa scheda. Guarda com’è adesso. Se vuoi eliminarla lo stesso, premi di nuovo «Elimina».',
              azioni: [{ nome: 'Ho capito', fai: () => avvisi.delete(esplicito) }],
            });
          clash(d.versione);
        } else if (esito.result.status === 410) {
          gone = true;
          consegnaCopia(
            'Questa voce è stata eliminata in un’altra finestra. Quello che avevi scritto è qui: copialo.',
          );
          await aggiorna();
        } else if (esito.result.status === 409 && o.auto && dirty()) {
          // Non si scrive più: consegnato da un'altra finestra, oppure la consegna rimasta senza
          // risposta era arrivata. Ritentare non serve, il testo si copia.
          codice.chiusa();
          avvisi.delete(esplicito);
          consegnaCopia(
            incerto ? ARRIVATA : `Non salvato. ${message} Quello che avevi scritto è qui: copialo.`,
          );
          if ((await aggiorna()) && active) dalServer();
        } else avvisi.set(form, { nome: o.nome, testo: 'Non salvato: ' + message });
        return;
      }
      attempts = 0;
      failed = false;
      avvisi.delete(form);
      if (deleting) {
        gone = true;
        pulito();
      } else if (o.auto && d?.ripetuto) {
        if (d.uguale) pulito();
        else consegnaCopia(ARRIVATA);
      } else if (o.auto) {
        riparti(versione);
        noto = inviato;
        // Chi ha scritto nel frattempo resta «non salvato», e i suoi campi non si toccano.
        if (foto() === inviato) pulito();
        else if (esplicita) consegnaCopia(ARRIVATA);
        else form.dataset.unsaved = 'true';
      } else if (d?.ripetuto && !d.uguale) {
        codice.chiusa();
        avvisi.set(form, { nome: o.nome, testo: GIA_ARRIVATO });
      }
      fatto(deleting ? 'Eliminato' : undefined);
      // È salvato: mentre la pagina si aggiorna si può già consegnare.
      form.removeAttribute('aria-busy');
      // Non update(): sposterebbe il cursore, e chi sta scrivendo continuerebbe a vuoto.
      const fresca = await aggiorna();
      if (!active) return;
      if (o.auto) {
        if (esplicita && !deleting && fresca) dalServer();
        return;
      }
      if (foto() === inviato) toccato = false;
      if (d?.ripetuto && !d.uguale) return;
      // Il modulo per aggiungere si svuota quando la voce nuova si vede, e solo se non si è scritto altro.
      const concludi = () => {
        if (!active || (inAttesa && inAttesa !== inviato)) return;
        inAttesa = '';
        codice.chiusa();
        avvisi.delete(form);
        if (foto() === inviato) return o.scrivi(o.server());
        // Come sopra: resta solo ciò che è stato scritto dopo.
        const mandato = JSON.parse(inviato) as T,
          vuoto = o.server(),
          ora = { ...o.leggi() };
        for (const k in ora)
          if (JSON.stringify(ora[k]) === JSON.stringify(mandato[k])) ora[k] = vuoto[k];
        o.scrivi(ora);
        avvisi.set(form, { nome: o.nome, testo: giaAggiunto });
      };
      if (fresca) return concludi();
      inAttesa = inviato;
      avvisi.set(form, { nome: o.nome, testo: FERMA });
      poiFresco(() => inAttesa === inviato && concludi());
    };
    return attendi(controller, ATTESA, async (esito) => {
      clearTimeout(lento);
      try {
        await fine(esito);
      } finally {
        busy = false;
        form.removeAttribute('aria-busy');
        if (active && !conflict && !dirty() && nuovaAltrove()) dalServer();
        const queued = pending;
        pending = undefined;
        if (active && !gone && !conflict) {
          if (queued && esito?.result.type === 'success') form.requestSubmit(queued);
          else {
            // Una consegna in coda non parte da sola se prima di lei il testo non si è salvato.
            if (queued)
              avvisi.set(esplicito, {
                nome: o.nome,
                testo: `«${queued.textContent?.trim()}» non è partito, perché il testo non era ancora salvato. Premilo di nuovo quando è salvato.`,
              });
            // Scritto durante un invio andato male: è un testo nuovo, va provato anche lui.
            // Lo stesso se intanto la pagina è stata nascosta: può non esserci un secondo da aspettare.
            const nascosta = document.visibilityState === 'hidden';
            if ((queued !== undefined || nascosta) && !failed && foto() !== inviato) save();
          }
        }
      }
    });
  });

  if (o.bozza) void trovaBozze(o.bozza).then((trovate) => active && offri(trovate));
  return {
    update(nuove: Opzioni<T>) {
      o = nuove;
      // Se qui non c'è niente di non salvato, si mostra quello che è cambiato altrove.
      if (nuovaAltrove() && !busy && !conflict && !dirty()) dalServer();
    },
    destroy() {
      // Sparito sotto le mani di chi scriveva, senza che abbia cambiato pagina.
      if (dirty() && !gone && !navigazione.attiva)
        consegnaCopia('Questa parte non c’è più. Quello che avevi scritto è qui: copialo.');
      active = false;
      scritti.delete(scritto);
      automatici.delete(subito);
      clearTimeout(timer);
      clearTimeout(retry);
      for (const chiave of [form, esplicito, offerta]) avvisi.delete(chiave);
      enhanced.destroy();
      form.removeEventListener('input', schedule);
      form.removeEventListener('change', schedule);
      form.removeEventListener('click', structural);
      window.removeEventListener('online', now);
      document.removeEventListener('visibilitychange', now);
    },
  };
}
