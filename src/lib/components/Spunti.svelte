<script lang="ts">
  import type { Dashboard } from '../server/dashboard';
  let {
    a,
    ids,
    titolo = 'Spunti',
    nota = '',
    mini = false,
    label = 'Spunti',
  }: {
    a: Dashboard;
    ids: string[];
    titolo?: string;
    nota?: string;
    mini?: boolean;
    label?: string;
  } = $props();
  // Le schede seguono l'ordine del documento «spunti».
  const CARDS = [
    ['protagonismo', 'Protagonismo', 'req'],
    ['brave', 'Brave Space', 'req'],
    ['ruoli', 'Ruoli per annate', 'req'],
    ['po', 'Aggancio PO', 'req'],
    ['restituzione', 'Rielaborazione', 'req'],
    ['costruire', 'Costruire un’attività', 'mestiere'],
    ['tecnica', 'Perché la tecnica educa', 'mestiere'],
    ['postura', 'Postura del capo', 'mestiere'],
    ['erranti', 'Spunti per gli Erranti', 'erranti'],
  ];
  const cards = $derived.by(() => {
    const sections = (a.spunti?.sections ?? []).filter((s) => s.title !== 'Introduzione');
    return CARDS.map(([id, pill, group], i) => ({ id, pill, group, section: sections[i] })).filter(
      (c) => c.section,
    );
  });
  let dialog = $state<HTMLDialogElement>();
  let current = $state('');
  const card = $derived(cards.find((c) => c.id === current));
  function open(id: string) {
    current = id;
    if (!dialog || dialog.open || dialog.hasAttribute('open')) return;
    if (dialog.showModal) dialog.showModal();
    else {
      dialog.setAttribute('open', '');
      dialog.classList.add('amano');
    }
  }
  // Safari fino al 15.3 non conosce le finestre di dialogo: si aprono e si chiudono a mano.
  function chiudi() {
    if (dialog?.close) dialog.close();
    else {
      dialog?.removeAttribute('open');
      dialog?.classList.remove('amano');
    }
  }
</script>

{#if cards.length}
  {#if mini}
    <button type="button" class="spmini" onclick={() => open(ids[0])}>💡 {label}</button>
  {:else}
    <div class="spbar">
      <span class="spt">{titolo}</span>
      {#if nota}<span class="note">{nota}</span>{/if}
      <div class="row">
        {#each cards.filter((c) => ids.includes(c.id)) as c}
          <button type="button" class="btn sm alt" onclick={() => open(c.id)}>{c.pill}</button>
        {/each}
      </div>
    </div>
  {/if}
  <dialog
    bind:this={dialog}
    class="spdlg"
    onclick={(e) => {
      if (e.target === dialog) chiudi();
    }}
  >
    {#if card}
      <div class="spin">
        <div class="sphead">
          <h3>{card.section.title}</h3>
          <button type="button" class="spx" aria-label="Chiudi" onclick={chiudi}> ✕ </button>
        </div>
        <div class="spbody">{@html card.section.body}</div>
        <div class="spfoot">
          <div class="row">
            {#each cards.filter((c) => c.group === card.group && c.id !== card.id) as c}
              <button type="button" class="btn sm alt" onclick={() => open(c.id)}>{c.pill}</button>
            {/each}
          </div>
          <a href="/?v=spunti" target="_blank" rel="noreferrer">Tutti gli spunti ↗</a>
        </div>
      </div>
    {/if}
  </dialog>
{/if}

<style>
  .spdlg:not([open]) {
    display: none;
  }
  .spdlg:global(.amano) {
    position: fixed;
    inset: 5vh 4vw auto;
    z-index: 100;
    max-height: 90vh;
    overflow: auto;
    background: #fff;
    box-shadow: 0 0 0 100vmax rgb(0 0 0 / 45%);
  }
  .spbar {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 1rem;
    align-items: center;
    background: var(--panel2);
    border: 1px dashed var(--line2);
    border-radius: 1.2rem;
    padding: 0.75rem 1rem;
  }
  .spt {
    font-weight: 800;
    font-size: 0.85rem;
    color: var(--green);
  }
  .spmini {
    margin-left: 0.5rem;
    padding: 0.1rem 0.65rem;
    border-radius: 99px;
    border: 1px solid var(--line2);
    background: transparent;
    color: var(--green);
    font: inherit;
    font-size: 0.8rem;
    font-weight: 800;
    cursor: pointer;
  }
  .spmini:hover {
    background: var(--panel2);
  }
  dialog.spdlg {
    border: 1px solid var(--line2);
    border-radius: 1.5rem;
    background: var(--panel);
    color: var(--ink);
    padding: 0;
    width: min(40rem, calc(100vw - 1.5rem));
    max-height: 88vh;
  }
  dialog.spdlg::backdrop {
    background: rgba(9, 40, 30, 0.6);
  }
  .spin {
    padding: 1.25rem 1.4rem 1.4rem;
    max-height: 88vh;
    overflow: auto;
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
  }
  .sphead {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 0.75rem;
  }
  .sphead h3 {
    margin: 0;
    font-size: 1.25rem;
    line-height: 1.25;
  }
  .spx {
    border: 1px solid var(--line2);
    background: transparent;
    color: var(--ink);
    border-radius: 99px;
    width: 2.1rem;
    height: 2.1rem;
    flex: none;
    cursor: pointer;
  }
  .spbody :global(h2) {
    display: none;
  }
  .spbody :global(h3) {
    margin: 1rem 0 0.3rem;
    font-size: 0.78rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--green);
  }
  .spbody :global(p),
  .spbody :global(li) {
    line-height: 1.55;
    margin: 0 0 0.4rem;
  }
  .spbody :global(ul),
  .spbody :global(ol) {
    margin: 0;
    padding-left: 1.3rem;
  }
  .spfoot {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    border-top: 1px dashed var(--line2);
    padding-top: 0.9rem;
  }
  @media print {
    dialog.spdlg {
      display: none;
    }
  }
</style>
