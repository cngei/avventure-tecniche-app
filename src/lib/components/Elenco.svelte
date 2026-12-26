<script lang="ts">
  import { invio } from '../forms';
  import { VADEMECUM_CAPI } from '../domain';
  import { elencoSbagliato, leggiElenco } from '../elenco';
  type Corso = { codice: string; nome: string; ambito: string };
  let { ambito, tutti }: { ambito: string; tutti: Corso[] } = $props();
  const corsi = $derived(tutti.filter((c) => c.ambito === ambito));
  let testo = $state('');
  const letto = $derived(leggiElenco(testo, corsi, ambito, tutti));
  const quanti = $derived(letto.persone.length);
  const muti = $derived(letto.persone.filter((p) => !p.telefono).length);
</script>

<details class="panel">
  <summary>Incolla un elenco dal foglio · {ambito}</summary>
  <form class="form" method="post" use:invio>
    <p class="note">
      Nel foglio dei possibili Capi Corso apri la pagina «{ambito}», seleziona tutto, copia e incolla qui
      sotto. Ogni nome va nel suo corso. Chi c’è già non viene aggiunto una seconda volta.
    </p>
    <input type="hidden" name="ambito" value={ambito} />
    <label>
      Le righe copiate dal foglio<textarea name="elenco" rows="6" bind:value={testo}></textarea>
    </label>
    {#if !quanti && letto.altrove.length}
      <p class="warning" role="alert">{elencoSbagliato(letto.altrove[0].ambito, ambito)}</p>
    {:else if testo.trim()}
      <p>
        <b>{quanti === 1 ? 'Ho letto una persona.' : `Ho letto ${quanti} persone.`}</b>
        {#if quanti}Vanno nei corsi {VADEMECUM_CAPI[ambito]?.di ?? 'di ' + ambito}.{/if}
        {#if muti}Senza telefono: {muti}.{/if}
      </p>
      <ul>
        {#each corsi as c (c.codice)}
          {@const nomi = letto.persone
            .filter((p) => p.corso === c.codice)
            .map((p) => `${p.nome} (${p.telefono || 'senza telefono'})`)}
          {#if nomi.length}<li>{c.codice} · {c.nome}: {nomi.join(', ')}</li>{/if}
        {/each}
      </ul>
      {#if letto.doppie.length}<p class="warning">
          {letto.doppie.join(', ')}: c’è due volte e ne aggiungo una sola. Se sono due persone diverse,
          l’altra aggiungila a mano.
        </p>{/if}
      {#if letto.altrove.length}<p class="warning">
          Queste righe sono di un altro contesto e non le aggiungo:
        </p>
        <ul class="note">
          {#each letto.altrove as x}<li>{x.ambito} · {x.riga}</li>{/each}
        </ul>{/if}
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
