<script lang="ts">
  import { untrack } from 'svelte';
  import { editor } from '../forms';
  import { giorniFra, gruppi, states } from '../domain';
  import type { Dashboard } from '../server/dashboard';
  type Corso = NonNullable<Dashboard['course']>;
  // Senza persona è il modulo per aggiungerne una.
  let {
    person,
    r,
    oggi,
    scrive,
  }: {
    person: Corso['people'][number] | null;
    r: Corso;
    oggi: string;
    /** Vero mentre il cursore è dentro la scheda aperta. */
    scrive?: (si: boolean) => void;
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
  let aperta = $state(false);
  const corpo = $derived('capo-' + (person?.id ?? 'nuovo'));
  const attesa = $derived.by(() => {
    if (v.stato !== 'Contattato' || person?.stato !== 'Contattato' || !person.contattato_il) return '';
    const n = giorniFra(person.contattato_il, oggi);
    return n < 1 ? 'Contattato oggi' : n === 1 ? 'In attesa da ieri' : `In attesa da ${n} giorni`;
  });
  const riga = $derived([v.sezione, v.profilo && 'Profilo ' + v.profilo.toLowerCase()].filter(Boolean));
</script>

{#snippet campi()}
  <div class="row">
    <label>Nome e cognome<input name="nome" required={!person} bind:value={v.nome} /></label>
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
  oninvalidcapture={() => (aperta = true)}
  use:editor={{
    auto: !!person && r.capiEditable,
    base: r.versions['staff:' + person?.id],
    server,
    leggi: () => $state.snapshot(v),
    scrivi: (x) => (v = x),
    nome: person ? 'Il Capo Corso «' + person.nome + '»' : 'Il Capo Corso nuovo',
    insieme: true,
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
        onclick={() => (aperta = !aperta)}
      >
        <span class="freccia" aria-hidden="true">▸</span>
        <span class="chi">
          <b>{v.nome || 'Senza nome'}</b>
          {#if attesa}<span class="attesa">{attesa}</span>{/if}
          {#if riga.length}<span>{riga.join(' · ')}</span>{/if}
          {#if v.note}<span class="nota">{v.note}</span>{/if}
        </span>
      </button>
      {#if v.telefono}<a class="tel" href={'tel:' + v.telefono.replace(/[^\d+]/g, '')}>
          <span aria-hidden="true">✆</span>
          {v.telefono}
        </a>{:else}<span class="tel vuoto">Numero da trovare</span>{/if}
      <select
        name="stato"
        aria-label={'Stato di ' + (v.nome || 'questa persona')}
        disabled={!r.capiEditable}
        bind:value={v.stato}
      >
        {#each gruppi as g}<option value={g.stato}>{g.scelta}</option>{/each}
      </select>
    </div>
    <fieldset
      disabled={!r.capiEditable}
      id={corpo}
      class="form corpo"
      hidden={!aperta}
      onfocusin={() => scrive?.(true)}
      onfocusout={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) scrive?.(false);
      }}
    >
      {@render campi()}
      <div class="row">
        <button class="btn sm">Salva</button>
        <button class="btn alt sm danger" name="action" value="deleteStaff">Elimina</button>
      </div>
    </fieldset>
  {:else}
    <fieldset disabled={!r.capiEditable} class="form">
      {@render campi()}
      <div class="row"><button class="btn sm">+ Aggiungi un Capo Corso</button></div>
    </fieldset>
  {/if}
</form>

<style>
  .capo {
    --tinta: var(--panel);
    --bordo: var(--line2);
    background: var(--tinta);
    border: 1px solid color-mix(in srgb, var(--bordo) 55%, white);
    border-left: 7px solid var(--bordo);
    border-radius: 16px;
    transition:
      background 0.2s,
      border-color 0.2s;
  }
  .capo[data-stato='Contattato'] {
    --tinta: #fff5cf;
    --bordo: #d99a00;
  }
  .capo[data-stato='Ci sta'] {
    --tinta: #dcf5e7;
    --bordo: #00915f;
  }
  .capo[data-stato='Non può'] {
    --tinta: #fbe3df;
    --bordo: #b8392e;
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
  .tel {
    padding: 10px 14px;
    border-radius: 99px;
    border: 1px solid var(--line2);
    background: #fff;
    font-weight: 800;
    font-size: 14px;
    text-decoration: none;
    white-space: nowrap;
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
    border-top: 1px solid color-mix(in srgb, var(--bordo) 40%, white);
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
    .tel {
      margin-left: 8px;
      width: calc(100% - 8px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .capo,
    .freccia {
      transition: none;
    }
  }
</style>
