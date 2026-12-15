<script lang="ts">
  import type { Dashboard } from '../server/dashboard';
  let { p }: { p: Dashboard['p'] } = $props();
</script>

<div class="row">
  <label>Nome<input name="nome" required value={p.nome ?? ''} /></label>
  <label>Cognome<input name="cognome" required value={p.cognome ?? ''} /></label>
  <label>Sezione di provenienza<input name="sezione" required value={p.sezione ?? ''} /></label>
  <label>
    Telefono<input name="telefono" type="tel" required minlength="6" value={p.telefono ?? ''} />
  </label>
</div>
