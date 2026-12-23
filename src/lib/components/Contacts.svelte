<script lang="ts">
  import { untrack } from 'svelte';
  import type { Dashboard } from '../server/dashboard';
  let { p }: { p: Dashboard['p'] } = $props();
  // I campi appartengono a chi scrive: un aggiornamento della pagina non li tocca.
  let v = $state(
    untrack(() => ({
      nome: p.nome ?? '',
      cognome: p.cognome ?? '',
      sezione: p.sezione ?? '',
      telefono: p.telefono ?? '',
    })),
  );
</script>

<div class="row">
  <label>Nome<input name="nome" required bind:value={v.nome} /></label>
  <label>Cognome<input name="cognome" required bind:value={v.cognome} /></label>
  <label>Sezione di provenienza<input name="sezione" required bind:value={v.sezione} /></label>
  <label>
    Telefono<input name="telefono" type="tel" required minlength="6" bind:value={v.telefono} />
  </label>
</div>
