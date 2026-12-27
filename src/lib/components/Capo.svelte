<script lang="ts">
  import { untrack } from 'svelte';
  import { editor } from '../forms';
  import { numeriDi } from '../telefoni';
  import { giorniFra, gruppi, norm, states } from '../domain';
  import type { Dashboard } from '../server/dashboard';
  type Corso = NonNullable<Dashboard['course']>;
  // Senza persona è il modulo per aggiungerne una.
  let {
    person,
    r,
    oggi,
    tieni,
    lascia,
    mostra,
  }: {
    person: Corso['people'][number] | null;
    r: Corso;
    oggi: string;
    /** Si sta lavorando in questa scheda aperta: non cambi posto. */
    tieni?: () => void;
    /** La scheda si è chiusa. */
    lascia?: () => void;
    /** C'è un errore da far vedere, anche se il suo gruppo è chiuso. */
    mostra?: () => void;
  } = $props();
  const server = () => ({
    nome: person?.nome ?? '',
    sezione: person?.sezione ?? '',
    telefono: person?.telefono ?? '',
    email: person?.email ?? '',
    profilo: person?.profilo ?? '',
    stato: person?.stato ?? states[0],
    note: person?.note ?? '',
  });
  let v = $state(untrack(server));
  const CAMPI: Record<string, string> = {
    nome: 'Nome e cognome',
    sezione: 'Sezione',
    telefono: 'Telefono',
    email: 'Email',
    profilo: 'Profilo',
    stato: 'Stato',
    note: 'Note',
  };
  let aperta = $state(false);
  const corpo = $derived('capo-' + (person?.id ?? 'nuovo'));
  const attesa = $derived.by(() => {
    if (v.stato !== 'Contattato' || person?.stato !== 'Contattato' || !person.contattato_il) return '';
    const n = giorniFra(person.contattato_il, oggi);
    return n < 1 ? 'Contattato oggi' : n === 1 ? 'In attesa da ieri' : `In attesa da ${n} giorni`;
  });
  // Due numeri nella stessa casella diventano due pulsanti.
  const numeri = $derived(numeriDi(v.telefono));
  const gemelle = $derived(
    person || !v.nome.trim()
      ? 0
      : r.people.filter((p) => norm(p.nome ?? '').trim() === norm(v.nome).trim()).length,
  );
  const riga = $derived([v.sezione, v.profilo && 'Profilo ' + v.profilo.toLowerCase()].filter(Boolean));
</script>

{#snippet campi()}
  <div class="row">
    <label>
      Nome e cognome<input
        name="nome"
        required={!person || !!person.nome}
        pattern=".*\S.*"
        title="Scrivi il nome"
        bind:value={v.nome}
      />
    </label>
    <label>Sezione<input name="sezione" bind:value={v.sezione} /></label>
    <label>Telefono<input name="telefono" type="tel" bind:value={v.telefono} /></label>
    <label>Email<input name="email" type="email" bind:value={v.email} /></label>
  </div>
  <div class="row">
    <label>
      Profilo<select name="profilo" bind:value={v.profilo}>
        {#each ['', 'Tecnico', 'Educativo', 'Misto'] as x}<option>{x}</option>{/each}
      </select>
    </label>
    {#if !person}<label>
        Stato<select name="stato" bind:value={v.stato}>
          {#each gruppi as g}<option value={g.stato}>{g.scelta}</option>{/each}
        </select>
      </label>{/if}
    <label>Note<input name="note" bind:value={v.note} /></label>
  </div>
{/snippet}

<!-- Nessuna copia nel browser: qui ci sono telefoni ed email. -->
<form
  method="post"
  class={person ? 'capo' : ''}
  data-stato={person ? v.stato : undefined}
  oninvalidcapture={() => {
    aperta = true;
    mostra?.();
  }}
  onfocusin={() => aperta && tieni?.()}
  use:editor={{
    auto: !!person && r.capiEditable,
    base: r.versions['staff:' + person?.id],
    server,
    leggi: () => $state.snapshot(v),
    scrivi: (x) => (v = x),
    nome: person ? 'Il Capo Corso «' + person.nome + '»' : 'Il Capo Corso nuovo',
    insieme: true,
    leggibile: (campo, valore) => ({
      campo: CAMPI[campo] ?? campo,
      // Nel menu «Contattato» si legge «In attesa».
      valore:
        gruppi.find((g) => campo === 'stato' && g.stato === valore)?.scelta ?? String(valore ?? ''),
    }),
  }}
>
  <input type="hidden" name="corso" value={r.c.codice} />
  <input type="hidden" name="id" value={person?.id ?? ''} />
  <input type="hidden" name="action" value="staff" />
  {#if person}
    <div class="testa">
      <button
        type="button"
        class="apri"
        aria-expanded={aperta}
        aria-controls={corpo}
        onclick={() => {
          aperta = !aperta;
          if (aperta) tieni?.();
          else lascia?.();
        }}
      >
        <span class="freccia" aria-hidden="true">▸</span>
        <span class="chi">
          <b>{v.nome || 'Senza nome'}</b>
          {#if attesa}<span class="attesa">{attesa}</span>{/if}
          {#if riga.length}<span>{riga.join(' · ')}</span>{/if}
          {#if v.note}<span class="nota">{v.note}</span>{/if}
        </span>
      </button>
      <div class="numeri">
        {#each numeri as numero}<a class="tel" href={'tel:' + numero.tel}>
            <span aria-hidden="true">✆</span>
            {numero.testo}
          </a>{:else}<span class="tel vuoto">{v.telefono || 'Numero da trovare'}</span>{/each}
      </div>
      <select
        name="stato"
        aria-label={'Stato di ' + (v.nome || 'questa persona')}
        disabled={!r.capiEditable}
        bind:value={v.stato}
      >
        {#each gruppi as g}<option value={g.stato}>{g.scelta}</option>{/each}
      </select>
    </div>
    <fieldset disabled={!r.capiEditable} id={corpo} class="form corpo" hidden={!aperta}>
      {@render campi()}
      <div class="row">
        <button class="btn sm">Salva</button>
        <button class="btn alt sm danger" name="action" value="deleteStaff">Elimina</button>
      </div>
    </fieldset>
  {:else}
    <fieldset disabled={!r.capiEditable} class="form">
      {@render campi()}
      {#if gemelle}<p class="warning" role="status">
          In questo corso c’è già una scheda con questo nome. Se è la stessa persona, apri quella.
        </p>{/if}
      <div class="row"><button class="btn sm">+ Aggiungi un Capo Corso</button></div>
    </fieldset>
  {/if}
</form>

<style>
  .capo {
    --tinta: var(--panel);
    --bordo: var(--line2);
    --filo: #b7c9c0;
    background: var(--tinta);
    border: 1px solid var(--filo);
    border-left: 7px solid var(--bordo);
    border-radius: 16px;
    transition:
      background 0.2s,
      border-color 0.2s;
  }
  .capo[data-stato='Contattato'] {
    --tinta: #fff5cf;
    --bordo: #d99a00;
    --filo: #ebc873;
  }
  .capo[data-stato='Ci sta'] {
    --tinta: #dcf5e7;
    --bordo: #00915f;
    --filo: #73c4a7;
  }
  .capo[data-stato='Non può'] {
    --tinta: #fbe3df;
    --bordo: #b8392e;
    --filo: #d89a94;
  }
  .testa {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto 220px;
    gap: 8px 16px;
    align-items: center;
    padding: 8px 12px 8px 4px;
  }
  .apri {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 48px;
    padding: 6px 10px;
    border: 0;
    border-radius: 12px;
    background: none;
    color: var(--ink);
    text-align: left;
    font-size: 13px;
    line-height: 1.4;
  }
  .apri:hover b {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .freccia {
    flex: none;
    color: var(--green);
    transition: transform 0.15s;
  }
  .apri[aria-expanded='true'] .freccia {
    transform: rotate(90deg);
  }
  .chi {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 12px;
    min-width: 0;
  }
  .chi b {
    font-size: 16px;
    overflow-wrap: anywhere;
  }
  .attesa {
    font-weight: 700;
  }
  .nota {
    flex-basis: 100%;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    color: var(--soft);
  }
  .numeri {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }
  .tel {
    padding: 10px 14px;
    border-radius: 99px;
    border: 1px solid var(--line2);
    background: #fff;
    font-weight: 800;
    font-size: 14px;
    text-align: center;
    text-decoration: none;
    overflow-wrap: anywhere;
  }
  .tel.vuoto {
    border-style: dashed;
    background: none;
    font-weight: 600;
    font-size: 13px;
    color: var(--soft);
  }
  .testa select {
    padding: 10px 12px;
    border-radius: 99px;
    border: 2px solid var(--bordo);
    background-color: #fff;
    font-weight: 800;
    font-size: 13px;
  }
  .corpo {
    border: 0;
    border-top: 1px solid var(--filo);
    margin: 0 16px;
    padding: 16px 0;
  }
  .corpo[hidden] {
    display: none;
  }
  @media (max-width: 720px) {
    .testa {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      padding: 8px 12px 12px 4px;
    }
    .apri {
      grid-column: 1 / -1;
    }
    .tel,
    .testa select {
      width: 100%;
      text-align: center;
      font-size: 13px;
      padding: 11px 8px;
    }
    .numeri {
      margin-left: 8px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .capo,
    .freccia {
      transition: none;
    }
  }
</style>
