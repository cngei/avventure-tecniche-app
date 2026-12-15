<script lang="ts">
  import type { ErrorProps } from './$types';
  import './ui.css';
  let { error }: ErrorProps = $props();
</script>

<main class="authwrap">
  <div class="auth">
    <span class="kicker">AVVENTURE TECNICHE · CN27</span>
    <h1 class="display">Operazione non riuscita</h1>
    <p>{error.message}</p>
    <a class="btn" href="/">Torna all’inizio</a>
  </div>
</main>
