<script lang="ts">
  import { invio } from '../forms';
  import { salvati } from '../avvisi';
  import { aggiorna } from '../dati';
  import type { Dashboard } from '../server/dashboard';
  import { INPUTS, RULES, derive, type InputKey } from '../numeri';
  let { a }: { a: Dashboard } = $props();
  const current = $derived(Object.fromEntries(a.figures.map((f) => [f.chiave, f.valore])));
  let draft = $state<Record<string, string>>({});
  const value = (k: InputKey) => (draft[k] !== undefined ? Number(draft[k]) : (current[k] ?? 0));
  const rule = (k: InputKey) => current[k] ?? 0;
  const contesti = $derived(new Set(a.arc.map((c) => c.ambito)).size || 1);
  const valid = $derived(
    INPUTS.every((i) => {
      const v = value(i.key);
      return Number.isInteger(v) && v >= i.min && v <= i.max && (draft[i.key] ?? '') !== '-';
    }),
  );
  const next = $derived(
    valid
      ? derive(
          Object.fromEntries([
            ...INPUTS.map((i) => [i.key, value(i.key)]),
            ...RULES.map((k) => [k, rule(k)]),
          ]) as Record<InputKey, number>,
          contesti,
        )
      : null,
  );
  const changed = $derived(INPUTS.filter((i) => value(i.key) !== current[i.key]));
  const label = (k: string) => a.figures.find((f) => f.chiave === k)?.etichetta ?? k;
  const frozen = $derived(a.courses.filter((c) => c.stamps.congelato).length);
  const fmt = (v: number | null | undefined) => v?.toLocaleString('it-IT') ?? '';
</script>

{#if a.p.ruolo === 'admin'}
  <details class="panel form">
    <summary><b>Aggiorna i numeri del campo</b> · solo amministratore</summary>
    <p class="note">
      Cambi solo i dati di partenza. Tutto il resto si ricalcola: ragazzi e pattuglie al giorno, adulti
      minimi, ragazzi per istanza, budget e tetti di ogni corso. I corsi congelati restano fermi.
    </p>
    <form
      method="post"
      class="form"
      use:invio={() =>
        async ({ update, result }) => {
          if (result.type !== 'success') return update({ reset: false });
          salvati.update((n) => n + 1);
          await aggiorna();
          draft = {};
        }}
    >
      <input type="hidden" name="action" value="numeri" />
      <div class="row">
        {#each INPUTS as i}
          <label>
            {i.label}
            <input
              type="number"
              required
              min={i.min}
              max={i.max}
              name={i.key}
              value={draft[i.key] ?? current[i.key] ?? ''}
              oninput={(e) => (draft[i.key] = e.currentTarget.value)}
            />
          </label>
        {/each}
      </div>
      {#if next}
        <table>
          <thead><tr><th>Calcolato</th><th>Ora</th><th>Dopo</th></tr></thead>
          <tbody>
            {#each Object.entries(next) as [k, v]}
              <tr class:positive={current[k] !== v}>
                <td>{label(k)}</td><td>{fmt(current[k])}</td><td>{fmt(v)}</td>
              </tr>{/each}
          </tbody>
        </table>
      {:else}
        <p class="warning">Controlla i numeri: valori interi, nei limiti.</p>
      {/if}
      <button
        class="btn"
        disabled={!valid || !changed.length}
        onclick={(e) => {
          const n = a.courses.length - frozen;
          if (
            !confirm(
              `Cambi ${changed.length} dati di partenza (${changed.map((i) => i.label).join(', ')}).\nL'app ricalcola ${n} corsi${frozen ? ` (${frozen} congelati restano fermi)` : ''}: ragazzi per istanza, budget e tetti cambiano per tutti i Maestri. Continuare?`,
            )
          )
            e.preventDefault();
        }}
      >
        Applica a tutta l’app
      </button>
    </form>
    {#if a.storico.length}
      <h3>Ultime modifiche</h3>
      {#each a.storico as s (s.id)}
        <p class="note">
          {new Date(s.quando).toLocaleString('it-IT', { timeZone: 'Europe/Rome' })} ·
          {INPUTS.filter((i) => s.prima[i.key] !== s.dopo[i.key])
            .map((i) => `${i.label} ${fmt(s.prima[i.key])} → ${fmt(s.dopo[i.key])}`)
            .join(' · ') || 'nessun dato di partenza cambiato'}
          · {s.corsi_aggiornati} corsi ricalcolati
        </p>
      {/each}
    {/if}
  </details>
{/if}
