<script lang="ts">
  import { invio } from '../forms';
  import { VADEMECUM_CAPI } from '../domain';
  import { elencoSbagliato, leggiElenco, tuttoAltrove } from '../elenco';
  type Corso = { codice: string; nome: string; ambito: string };
  let { ambito, tutti }: { ambito: string; tutti: Corso[] } = $props();
  const corsi = $derived(tutti.filter((c) => c.ambito === ambito));
  let testo = $state('');
  const letto = $derived(leggiElenco(testo, corsi, ambito, tutti));
  let conferma = $state(false);
  const nostre = $derived(conferma ? [...letto.persone, ...letto.incerte] : letto.persone);
  const quanti = $derived(nostre.length);
  const muti = $derived(nostre.filter((p) => !p.telefono).length);
  const di = $derived(VADEMECUM_CAPI[ambito]?.di ?? 'di ' + ambito);
  const nomeDi = (codice: string) => corsi.find((c) => c.codice === codice)?.nome ?? codice;
  const dubbi = $derived(
    [...new Set(letto.incerte.map((p) => nomeDi(p.corso)))].map((corso) => ({
      corso,
      altri: [
        ...new Set(tutti.filter((c) => c.nome === corso && c.ambito !== ambito).map((c) => c.ambito)),
      ],
      nomi: letto.incerte.filter((p) => nomeDi(p.corso) === corso),
    })),
  );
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
      Le righe copiate dal foglio<textarea
        name="elenco"
        rows="6"
        bind:value={testo}
        oninput={() => (conferma = false)}></textarea>
    </label>
    {#if tuttoAltrove(letto)}
      <p class="warning" role="alert">{elencoSbagliato(letto.altrove[0].ambito, ambito)}</p>
    {:else if testo.trim()}
      {#if quanti || !dubbi.length}<p>
          <b>{quanti === 1 ? 'Ho letto una persona.' : `Ho letto ${quanti} persone.`}</b>
          {#if quanti}{quanti === 1 ? 'Va in un corso' : 'Vanno nei corsi'} {di}.{/if}
          {#if muti}Senza telefono: {muti}.{/if}
        </p>{/if}
      <ul>
        {#each corsi as c (c.codice)}
          {@const nomi = nostre
            .filter((p) => p.corso === c.codice)
            .map((p) => `${p.nome} (${p.telefono || 'senza telefono'})`)}
          {#if nomi.length}<li>{c.codice} · {c.nome}: {nomi.join(', ')}</li>{/if}
        {/each}
      </ul>
      {#if dubbi.length}
        <p class="warning">
          Fermati un momento su questi nomi. Il loro corso c’è anche in un altro contesto e dall’elenco
          non capisco di chi sono. Se li metti nel posto sbagliato, il loro telefono lo vede il Maestro
          sbagliato.
        </p>
        <ul>
          {#each dubbi as d (d.corso)}<li>
              {d.corso} (è anche un corso {d.altri
                .map((a) => VADEMECUM_CAPI[a]?.di ?? 'di ' + a)
                .join(' e ')}): {d.nomi
                .map((p) => `${p.nome} (${p.telefono || 'senza telefono'})`)
                .join(', ')}
            </li>{/each}
        </ul>
        <label class="pick">
          <input type="checkbox" name="conferma" value="si" bind:checked={conferma} />
          Li ho guardati: sono tutti {di}. Aggiungi anche loro.
        </label>
        <p class="note">
          Se qualcuno non è {di}, cancella la sua riga dalla casella qui sopra. Se non metti la spunta,
          questi nomi restano fuori.
        </p>
      {/if}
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
