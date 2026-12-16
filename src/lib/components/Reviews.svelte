<script lang="ts">
  import { enhance } from '$app/forms';
  import { stages, type Delivery } from '../domain';
  import type { Dashboard } from '../server/dashboard';
  let { a }: { a: Dashboard } = $props();
  const pending = $derived(a.deliveries.filter((d) => d.tipo !== 'odp' && d.stato === 'consegnata'));
  const approved = $derived(a.deliveries.filter((d) => d.tipo !== 'odp' && d.stato === 'ok'));
  const revisions = $derived(a.deliveries.filter((d) => d.stato === 'revisione'));
</script>

{#snippet card(d: Delivery)}
  {@const stage = stages.find((s) => s.key === d.tipo)}
  <article class="panel form">
    <div class="row">
      <a href={'/?v=' + stage?.view + '&c=' + d.corso}><b>{d.corso} · {stage?.label}</b></a>
      <span class="note">
        {new Date(d.consegnata_il).toLocaleDateString('it-IT', { timeZone: 'Europe/Rome' })} · giro {d.giri}
      </span>
      <a href={'/scheda/' + d.corso} download>Scarica Word</a>
    </div>
    {#if d.nota}<p>{d.nota}</p>{/if}
    {#if a.p.ruolo !== 'settore' && d.stato !== 'revisione'}
      <form method="post" class="row" use:enhance>
        <input type="hidden" name="action" value="review" />
        <input type="hidden" name="corso" value={d.corso} />
        <input type="hidden" name="id" value={d.id} />
        <input type="hidden" name="giri" value={d.giri} />
        <label>
          Nota per il Maestro<textarea
            name="nota"
            required
            maxlength="3000"
            placeholder="Obbligatoria per chiedere modifiche"></textarea>
        </label>
        {#if d.stato === 'ok'}<button name="esito" value="riapri" class="btn alt sm">Riapri</button>
        {:else}
          <button name="esito" value="ok" class="btn sm" formnovalidate>Approva</button>
          <button name="esito" value="revisione" class="btn alt sm">Chiedi revisione</button>
        {/if}
      </form>
    {/if}
  </article>
{/snippet}
<h2 class="h2">Consegne da leggere · {pending.length}</h2>
{#each pending as d (d.id)}{@render card(d)}{/each}
<details class="panel">
  <summary>In revisione · {revisions.length}</summary>{#each revisions as d (d.id)}{@render card(
      d,
    )}{/each}
</details>
{#if approved.length && a.p.ruolo === 'admin'}<details class="panel">
    <summary>
      Riaprire una consegna approvata · {approved.length}
    </summary>
    <p class="note">
      Solo i Responsabili AT. La consegna torna al Maestro come revisione, con la tua nota, e lui riceve
      una mail. Se riapri un abstract approvato, esce dal catalogo finché non viene riletto.
    </p>
    {#each approved as d (d.id)}{@render card(d)}{/each}
  </details>{/if}
