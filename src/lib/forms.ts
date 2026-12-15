import { enhance } from '$app/forms';

// Serialize saves for each editor. Keep the submit button for explicit actions
// (such as delivery) that arrive while an automatic save is in flight.
export function editor(form: HTMLFormElement, auto = true) {
  let timer: ReturnType<typeof setTimeout>,
    busy = false,
    active = true,
    revision = 0;
  let pending: HTMLElement | null | undefined;
  function schedule() {
    if (!auto) return;
    revision++;
    form.dataset.unsaved = 'true';
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (active && form.checkValidity()) form.requestSubmit();
    }, 900);
  }
  function structural(event: MouseEvent) {
    if ((event.target as Element).closest('button[type="button"]')) schedule();
  }
  form.addEventListener('input', schedule);
  form.addEventListener('change', schedule);
  form.addEventListener('click', structural);
  const enhanced = enhance(form, ({ cancel, submitter }) => {
    clearTimeout(timer);
    if (busy) {
      if (auto) pending = submitter ?? pending ?? null;
      cancel();
      return;
    }
    if (submitter?.getAttribute('value')?.startsWith('delete') && !confirm('Eliminare questa voce?')) {
      cancel();
      return;
    }
    const saved = revision;
    busy = true;
    form.setAttribute('aria-busy', 'true');
    return async ({ update, result }) => {
      try {
        if (saved === revision && result.type === 'success') delete form.dataset.unsaved;
        if (active) await update({ reset: !auto });
      } finally {
        busy = false;
        form.removeAttribute('aria-busy');
        if (active && pending !== undefined) {
          const next = pending;
          pending = undefined;
          form.requestSubmit(next);
        }
      }
    };
  });
  return {
    destroy() {
      active = false;
      clearTimeout(timer);
      enhanced.destroy();
      form.removeEventListener('input', schedule);
      form.removeEventListener('change', schedule);
      form.removeEventListener('click', structural);
    },
  };
}
