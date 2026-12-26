<script lang="ts">
  import { invio } from '../forms';
  import { leggiElenco } from '../elenco';
  let { ambito, corsi }: { ambito: string; corsi: { codice: string; nome: string }[] } = $props();
  let testo = $state('');
  const letto = $derived(leggiElenco(testo, corsi));
  const quanti = $derived(letto.persone.length);
</script>

<details class="panel">
  <summary>Incolla un elenco dal foglio · {ambito}</summary>
  <form class="form" method="post" use:invio data-fatto="Nomi aggiunti">
    <p class="note">
      Nel foglio dei possibili Capi Corso apri la pagina «{ambito}», seleziona tutto, copia e incolla qui
      sotto. Ogni nome va nel suo corso. Chi c’è già non viene aggiunto una seconda volta.
    </p>
    <input type="hidden" name="ambito" value={ambito} />
    <label>
      Le righe copiate dal foglio<textarea name="elenco" rows="6" bind:value={testo}></textarea>
    </label>
    {#if testo.trim()}
      <p><b>{quanti === 1 ? 'Ho letto una persona.' : `Ho letto ${quanti} persone.`}</b></p>
      <ul>
        {#each corsi as c (c.codice)}
          {@const nomi = letto.persone.filter((p) => p.corso === c.codice).map((p) => p.nome)}
          {#if nomi.length}<li>{c.codice} · {c.nome}: {nomi.join(', ')}</li>{/if}
        {/each}
      </ul>
      {#if letto.saltate.length}<p class="warning">
          Queste righe non le ho capite e non le aggiungo. Se sono i titoli del foglio, va bene così.
        </p>
        <ul class="note">
          {#each letto.saltate as s}<li>{s}</li>{/each}
        </ul>{/if}
    {/if}
    <div class="row">
      <button class="btn sm" name="action" value="elenco" disabled={!quanti}>
        {quanti > 1 ? `Aggiungi ${quanti} persone` : 'Aggiungi'}
      </button>
    </div>
  </form>
</details>

<style>
  form p,
  form ul {
    margin: 0;
  }
</style>
