import { untrack } from 'svelte';
import { enhance } from '$app/forms';
import { refreshAll } from '$app/navigation';
import { avvisi, salvati } from './avvisi';
import { daParte, mia, salvaBozza, testo, togliBozza, trovaBozze } from './bozze';

type SubmitFunction = NonNullable<Parameters<typeof enhance>[1]>;
type Input = Parameters<SubmitFunction>[0];
type Esito = Parameters<Exclude<Awaited<ReturnType<SubmitFunction>>, void>>[0];

const LOGIN = { nome: 'Rientra (si apre un’altra finestra)', href: '/auth/login' };
const SCADUTA =
  'Non salvato: la sessione è scaduta. Rientra, poi torna qui: il salvataggio riparte da solo.';
// Oltre, una rete ferma vale come una rete assente.
const ATTESA = 25_000;

/** Vero mentre si cambia pagina: allora i moduli spariscono perché l'ha deciso chi scrive. */
export const navigazione = { attiva: false };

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
  status === 401
    ? { testo: 'Non inviato: la sessione è scaduta. Rientra e poi riprova.', azioni: [LOGIN] }
    : {
        testo: `Nessuna risposta: non sappiamo se è arrivato. Premi di nuovo «${submitter?.textContent?.trim() || 'Invia'}» tra poco: se era già arrivato non si crea un doppione.`,
      };
const GIA_ARRIVATO =
  'Il primo invio era già arrivato, con il testo che c’era allora. Controlla qui sopra e correggi lì.';

const ARRIVATA =
  'La consegna era arrivata. Quello che hai scritto dopo non è stato salvato: copialo da qui.';

/** Chiama una volta sola: con la risposta, oppure con null se non arriva in tempo. */
function attendi(controller: AbortController, fine: (esito: Esito | null) => Promise<void> | void) {
  let chiuso = false;
  const guardia = setTimeout(() => {
    if (chiuso) return;
    chiuso = true;
    controller.abort();
    void fine(null);
  }, ATTESA);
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
const stato = (esito: Esito | null) =>
  esito && 'status' in esito.result ? (esito.result.status as number | undefined) : undefined;
const dati = (esito: Esito) =>
  (esito.result.type === 'success' || esito.result.type === 'failure' ? esito.result.data : null) as {
    message?: string;
    versione?: string;
    ripetuto?: boolean;
    uguale?: boolean;
  } | null;
/** Senza rete, aggiornare la pagina la sostituirebbe con un errore: meglio lasciarla com'è. */
const raggiungibile = () =>
  fetch('/health/live', { cache: 'no-store', signal: AbortSignal.timeout(8000) }).then(
    (r) => r.ok,
    () => false,
  );

/** Invio semplice. Se non riesce il modulo resta dov'è, con il testo dentro. */
export function invio(form: HTMLFormElement, prima?: SubmitFunction) {
  const codice = ricevuta();
  let busy = false;
  const enhanced = enhance(form, async (input) => {
    if (busy) return input.cancel();
    let annullato = false;
    const dopo = await prima?.({
      ...input,
      cancel() {
        annullato = true;
        input.cancel();
      },
    });
    if (annullato) return;
    codice.metti(input.formData);
    busy = true;
    return attendi(input.controller, async (esito) => {
      try {
        if (!esito || perso(esito)) {
          avvisi.set(form, dubbio(input.submitter, stato(esito)));
          return;
        }
        codice.chiusa();
        avvisi.delete(form);
        const d = dati(esito);
        if (d?.ripetuto && !d.uguale) {
          avvisi.set(form, { testo: GIA_ARRIVATO });
          await esito.update({ reset: false });
        } else if (dopo) await dopo(esito);
        else await esito.update();
      } finally {
        busy = false;
      }
    });
  });
  return {
    destroy() {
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
  const esplicito = {},
    offerta = {};
  const dirty = () => form.dataset.unsaved === 'true';
  // Conta il contenuto, non l'evento: uscire da un campo già salvato non è una modifica.
  const foto = () => JSON.stringify(o.leggi());
  let noto = foto();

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
        testo: 'Non ancora salvato: c’è un campo da completare o da correggere.',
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
    if (!failed || busy || document.visibilityState === 'hidden') return;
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
    const dove = copia ? ' Una copia è al sicuro in questo browser.' : ' Non chiudere questa pagina.';
    avvisi.set(form, {
      nome: o.nome,
      ...(status === 401
        ? { testo: SCADUTA + dove, azioni: [LOGIN] }
        : {
            testo: 'Non salvato, riprovo da solo: l’app o la rete non rispondono.' + dove,
            azioni: [{ nome: 'Riprova ora', fai: now }],
          }),
    });
  }
  /** Il modulo non può più salvare: il testo si copia a mano, e l'avviso gli sopravvive. */
  function consegnaCopia(motivo: string) {
    const chiave = {},
      mio = testo(o.leggi()),
      parte = o.bozza ? daParte(o.bozza) : '';
    if (parte) salvaBozza(parte, o.leggi());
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
            avvisi.delete(chiave);
          },
        },
      ],
    });
  }
  function clash(loro: string) {
    conflict = true;
    const chiedi = (testo: string) =>
      avvisi.set(form, {
        nome: o.nome,
        testo,
        azioni: [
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
          { nome: 'Carico l’altra', fai: () => void carica() },
        ],
      });
    async function carica() {
      if (!(await raggiungibile()))
        return void chiedi('L’app o la rete non rispondono: l’altra versione non si può caricare ora.');
      const mio = o.leggi();
      await refreshAll();
      if (!active) return;
      pulito();
      conflict = false;
      avvisi.delete(form);
      dalServer();
      const chiave = o.bozza ? daParte(o.bozza) : '';
      if (chiave) salvaBozza(chiave, mio);
      offri([{ chiave, quando: Date.now(), stato: mio }], 'Il tuo testo di prima è da parte.');
    }
    chiedi(
      'Non salvato: questa parte è stata modificata in un’altra finestra o su un altro dispositivo. Quale versione vale?',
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
    clearTimeout(timer);
    clearTimeout(retry);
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
    // Consegne, eliminazioni e aggiunte non si ripetono mai da sole.
    const esplicita = !o.auto || !!submitter?.getAttribute('name');
    const versione = `${serie}:${++colpo}`;
    if (o.auto && !deleting) {
      formData.set('versione_base', base);
      formData.set('versione_nuova', versione);
    }
    if (esplicita) codice.metti(formData);
    const inviato = foto();
    busy = true;
    form.setAttribute('aria-busy', 'true');
    const fine = async (esito: Esito | null) => {
      if (!esito || perso(esito)) {
        if (active) lost(submitter, esplicita, deleting, stato(esito));
        return;
      }
      const d = dati(esito),
        incerto = !esplicita && codice.inDubbio();
      if (esplicita) {
        codice.chiusa();
        avvisi.delete(esplicito);
      }
      if (esito.result.type === 'failure') {
        failed = false;
        if (!active) return;
        const message = d?.message ?? 'controlla i campi.';
        if (esito.result.status === 412 && d?.versione) clash(d.versione);
        else if (esito.result.status === 410) {
          gone = true;
          consegnaCopia(
            'Questa voce è stata eliminata in un’altra finestra. Quello che avevi scritto è qui: copialo.',
          );
          if (await raggiungibile()) await refreshAll();
        } else if (esito.result.status === 409 && incerto) {
          // La consegna rimasta senza risposta era arrivata: da allora non si scrive più.
          codice.chiusa();
          avvisi.delete(esplicito);
          consegnaCopia(ARRIVATA);
          if (await raggiungibile()) await refreshAll();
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
        else form.dataset.unsaved = 'true';
      } else if (d?.ripetuto && !d.uguale) avvisi.set(form, { nome: o.nome, testo: GIA_ARRIVATO });
      else o.scrivi(o.server());
      salvati.update((n) => n + 1);
      // È salvato: mentre la pagina si aggiorna si può già consegnare.
      form.removeAttribute('aria-busy');
      // Non update(): sposterebbe il cursore, e chi sta scrivendo continuerebbe a vuoto.
      if (await raggiungibile()) await refreshAll();
    };
    return attendi(controller, async (esito) => {
      try {
        await fine(esito);
      } finally {
        busy = false;
        form.removeAttribute('aria-busy');
        if (active && o.auto && !conflict && !dirty() && nuovaAltrove()) dalServer();
        if (active && pending !== undefined) {
          const queued = pending;
          pending = undefined;
          // Se il salvataggio non è riuscito, una consegna in coda non parte da sola.
          if (esito?.result.type === 'success' && !gone) form.requestSubmit(queued);
        }
      }
    });
  });

  if (o.auto && o.bozza) void trovaBozze(o.bozza).then((trovate) => active && offri(trovate));
  return {
    update(nuove: Opzioni<T>) {
      o = nuove;
      // Se qui non c'è niente di non salvato, si mostra quello che è cambiato altrove.
      if (o.auto && nuovaAltrove() && !busy && !conflict && !dirty()) dalServer();
    },
    destroy() {
      // Sparito sotto le mani di chi scriveva, senza che abbia cambiato pagina.
      if (dirty() && !gone && !navigazione.attiva)
        consegnaCopia('Questa parte non c’è più. Quello che avevi scritto è qui: copialo.');
      active = false;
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
