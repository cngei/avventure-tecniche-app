<script lang="ts">
  import Esito from './Esito.svelte';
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
    <Esito {d} ruolo={a.p.ruolo} />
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
      Solo i Responsabili di Area. La consegna torna al Maestro come revisione, con la tua nota, e lui
      riceve una mail. Se riapri un abstract approvato, nel catalogo resta l’ultimo testo approvato
      finché non approvi quello nuovo.
    </p>
    {#each approved as d (d.id)}{@render card(d)}{/each}
  </details>{/if}
