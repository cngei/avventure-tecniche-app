import { enhance } from '$app/forms';
import { avvisi } from './avvisi';
import { rimettiBozza, salvaBozza, testoBozza, togliBozza, trovaBozza } from './bozze';

type SubmitFunction = NonNullable<Parameters<typeof enhance>[1]>;
const LOGIN = { nome: 'Rientra (si apre un’altra finestra)', href: '/auth/login' };

/** Invio semplice. Se non riesce il modulo resta dov'è, con il testo dentro. */
export function invio(form: HTMLFormElement, prima?: SubmitFunction) {
  const enhanced = enhance(form, async (input) => {
    const dopo = await prima?.(input);
    return async (esito) => {
      if (esito.result.type === 'error') {
        avvisi.set(
          form,
          esito.result.status === 401
            ? { testo: 'Non inviato: la sessione è scaduta. Rientra e poi riprova.', azioni: [LOGIN] }
            : { testo: 'Non inviato: l’app non risponde. Il testo è ancora qui, riprova tra poco.' },
        );
        return;
      }
      avvisi.delete(form);
      if (dopo) await dopo(esito);
      else await esito.update();
    };
  });
  return {
    destroy() {
      avvisi.delete(form);
      enhanced.destroy();
    },
  };
}

type Opzioni = {
  auto?: boolean;
  /** Versione del contenuto con cui il modulo è stato riempito. */
  base?: string;
  /** I campi seguono da soli i dati del server: allora li segue anche la versione. */
  segue?: boolean;
  /** Chiave della copia locale. Senza chiave non si tiene nessuna copia. */
  bozza?: string;
};

// Serialize saves for each editor. Keep the submit button for explicit actions
// (such as delivery) that arrive while an automatic save is in flight.
export function editor(form: HTMLFormElement, opzioni: Opzioni = {}) {
  const auto = opzioni.auto ?? true,
    { bozza } = opzioni;
  let timer: ReturnType<typeof setTimeout>,
    retry: ReturnType<typeof setTimeout>,
    busy = false,
    active = true,
    revision = 0,
    attempts = 0,
    failed = false,
    conflict = false,
    force = false;
  // Le versioni che questa finestra riconosce come proprie. Dopo una risposta persa
  // non si sa se il server ha salvato: vale sia la vecchia sia quella appena inviata.
  let bases = [opzioni.base ?? ''];
  let pending: HTMLElement | null | undefined;
  const offerta = {};

  function save() {
    if (!active || conflict) return;
    if (form.checkValidity()) form.requestSubmit();
    else
      avvisi.set(form, {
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
    if (!auto) return;
    revision++;
    form.dataset.unsaved = 'true';
    if (bozza) {
      avvisi.delete(offerta);
      // Dopo che Svelte ha aggiornato i campi legati.
      queueMicrotask(() => salvaBozza(bozza, form));
    }
    clearTimeout(timer);
    timer = setTimeout(save, 900);
  }
  function structural(event: MouseEvent) {
    if ((event.target as Element).closest('button[type="button"]')) schedule();
  }
  function now() {
    if (!failed || busy || document.visibilityState === 'hidden') return;
    clearTimeout(retry);
    save();
  }
  function lost(status: number | undefined, automatic: boolean) {
    failed = automatic;
    const dove = bozza ? ' Una copia è al sicuro in questo browser.' : ' Non chiudere questa pagina.';
    if (automatic) retry = setTimeout(now, Math.min(30, 3 * 2 ** attempts++) * 1000);
    avvisi.set(
      form,
      status === 401
        ? {
            testo:
              'Non salvato: la sessione è scaduta. Rientra, poi torna qui: il salvataggio riparte da solo.' +
              dove,
            azioni: [LOGIN],
          }
        : {
            testo: automatic
              ? 'Non salvato, riprovo da solo: l’app o la rete non rispondono.' + dove
              : 'Non inviato: l’app o la rete non rispondono. Il testo è ancora qui, riprova tra poco.',
            azioni: automatic ? [{ nome: 'Riprova ora', fai: now }] : undefined,
          },
    );
  }
  function clash() {
    conflict = true;
    avvisi.set(form, {
      testo:
        'Non salvato: questa parte è stata modificata in un’altra finestra o su un altro dispositivo. Quale versione vale?',
      azioni: [
        {
          nome: 'Tengo quella che vedo qui',
          fai() {
            conflict = false;
            force = true;
            save();
          },
        },
        {
          nome: 'Carico l’altra e lascio questa',
          fai() {
            if (bozza) togliBozza(bozza);
            document.querySelectorAll('form[data-unsaved]').forEach((f) => {
              if (f === form) delete (f as HTMLFormElement).dataset.unsaved;
            });
            location.reload();
          },
        },
      ],
    });
  }
  const online = () => now();
  form.addEventListener('input', schedule);
  form.addEventListener('change', schedule);
  form.addEventListener('click', structural);
  window.addEventListener('online', online);
  document.addEventListener('visibilitychange', online);

  const enhanced = enhance(form, ({ cancel, submitter, formData }) => {
    clearTimeout(timer);
    clearTimeout(retry);
    if (busy) {
      if (auto) pending = submitter ?? pending ?? null;
      cancel();
      return;
    }
    const deleting = submitter?.getAttribute('value')?.startsWith('delete');
    if (deleting && !confirm('Eliminare questa voce?')) {
      cancel();
      return;
    }
    if (conflict && !deleting) {
      cancel();
      return;
    }
    // Consegne, eliminazioni e aggiunte non si ripetono mai da sole.
    const automatic = auto && !submitter?.getAttribute('name');
    const next = crypto.randomUUID();
    if (auto) {
      for (const base of force ? ['*'] : bases) formData.append('versione_base', base);
      formData.set('versione_nuova', next);
    }
    const saved = revision;
    busy = true;
    form.setAttribute('aria-busy', 'true');
    return async ({ update, result }) => {
      try {
        if (result.type === 'error') {
          if (auto) bases = [...bases.slice(-8), next];
          if (active) lost(result.status, automatic);
          return;
        }
        if (result.type === 'failure') {
          if (!active) return;
          if (result.status === 412) clash();
          else
            avvisi.set(form, {
              testo: 'Non salvato: ' + String(result.data?.message ?? 'controlla i campi.'),
            });
          return;
        }
        if (auto) bases = [next];
        attempts = 0;
        failed = force = false;
        avvisi.delete(form);
        if (saved === revision) {
          delete form.dataset.unsaved;
          if (bozza) togliBozza(bozza, true);
        }
        if (active) await update({ reset: !auto });
      } finally {
        busy = false;
        form.removeAttribute('aria-busy');
        if (active && pending !== undefined) {
          const queued = pending;
          pending = undefined;
          // Se il salvataggio non è riuscito, una consegna in coda non parte da sola.
          if (!queued || result.type === 'success') form.requestSubmit(queued);
        }
      }
    };
  });

  const rimasta = auto && bozza ? trovaBozza(bozza, form) : null;
  if (rimasta && bozza) {
    const quando = new Date(rimasta.quando).toLocaleString('it-IT', {
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
    });
    const scarta = {
      nome: 'Scarta',
      fai() {
        togliBozza(bozza);
        avvisi.delete(offerta);
      },
    };
    avvisi.set(offerta, {
      testo: `Abbiamo ritrovato un testo non salvato del ${quando}. Rimetterlo sostituisce quello che vedi ora.`,
      azioni: [
        {
          nome: 'Rimetti il testo',
          fai() {
            if (rimettiBozza(rimasta, form)) avvisi.delete(offerta);
            else
              avvisi.set(offerta, {
                testo: 'Il modulo nel frattempo è cambiato: copia da qui quello che ti serve.',
                copia: testoBozza(rimasta),
                azioni: [scarta],
              });
          },
        },
        scarta,
      ],
    });
  }
  return {
    update(nuove: Opzioni) {
      if (nuove.segue && !busy && !form.dataset.unsaved) bases = [nuove.base ?? ''];
    },
    destroy() {
      active = false;
      clearTimeout(timer);
      clearTimeout(retry);
      avvisi.delete(form);
      avvisi.delete(offerta);
      enhanced.destroy();
      form.removeEventListener('input', schedule);
      form.removeEventListener('change', schedule);
      form.removeEventListener('click', structural);
      window.removeEventListener('online', online);
      document.removeEventListener('visibilitychange', online);
    },
  };
}
