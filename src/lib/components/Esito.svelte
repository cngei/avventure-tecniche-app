<script lang="ts">
  import { enhance } from '$app/forms';
  import type { Delivery } from '../domain';
  let { d, ruolo }: { d: Delivery; ruolo: string | null } = $props();
</script>

{#if ruolo !== 'settore' && ruolo !== 'maestro' && d.stato !== 'revisione'}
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
    {#if d.stato === 'ok'}
      {#if ruolo === 'admin'}<button name="esito" value="riapri" class="btn alt sm">Riapri</button>{/if}
    {:else}
      <button name="esito" value="ok" class="btn sm" formnovalidate>Approva</button>
      <button name="esito" value="revisione" class="btn alt sm">Chiedi revisione</button>
    {/if}
  </form>
{/if}
