<script lang="ts">
  import { untrack } from 'svelte';
  import { editor, invio } from '../forms';
  import type { Moment } from '../domain';
  import { clock } from '../domain';
  let {
    m,
    base,
    uscito,
    editable,
    first,
    last,
    start,
  }: {
    m: Moment;
    base?: string;
    uscito: () => void;
    editable: boolean;
    first: boolean;
    last: boolean;
    start: number;
  } = $props();
  const server = () => ({
    blocco: m.blocco,
    titolo: m.titolo,
    durata_min: m.durata_min as number | null,
    ora_fissa: m.ora_fissa?.slice(0, 5) ?? '',
    affidato_a: m.affidato_a ?? '',
    cosa_si_fa: m.cosa_si_fa ?? '',
    steps: m.scaletta.map((s) => ({
      dur: s.dur,
      titolo: s.titolo ?? s.fase ?? '',
      cosa: s.cosa ?? s.testo ?? '',
    })),
  });
  // I campi appartengono a chi scrive: dal server arrivano solo passando da scrivi().
  let v = $state(untrack(server));
  const steps = $derived(v.steps);
  let sum = $derived(steps.reduce((t, s) => t + (s.dur || 0), 0));
  function move(index: number, direction: number) {
    const [step] = steps.splice(index, 1);
    steps.splice(index + direction, 0, step);
  }
</script>

<div class="moment" id={'momento-' + m.id} onfocusout={() => setTimeout(uscito)}>
  {#if editable}<form
      class="quick"
      method="post"
      use:invio={({ cancel }) => {
        if (!confirm('Eliminare questa voce?')) cancel();
      }}
    >
      <input type="hidden" name="corso" value={m.corso} /><input
        type="hidden"
        name="id"
        value={m.id}
      /><button class="btn alt sm" aria-label={'Elimina ' + m.titolo} name="action" value="deleteMoment">
        ×
      </button>
    </form>{/if}
  <details class="panel">
    <summary>{clock(start)} · {m.titolo} · {m.durata_min} min</summary>
    {#if editable}<form class="row" method="post" use:invio>
        <input type="hidden" name="corso" value={m.corso} /><input
          type="hidden"
          name="id"
          value={m.id}
        />
        <button class="btn alt sm" name="action" value="up" disabled={first}>↑ Anticipa</button>
        <button class="btn alt sm" name="action" value="down" disabled={last}>↓ Posticipa</button>
      </form>{/if}
    <form
      method="post"
      use:editor={{
        auto: editable,
        base,
        server,
        leggi: () => $state.snapshot(v),
        scrivi: (x) => (v = x),
        nome: 'Il momento «' + m.titolo + '»',
        bozza: m.corso + ':moment:' + m.id,
      }}
    >
      <input type="hidden" name="corso" value={m.corso} /><input type="hidden" name="id" value={m.id} />
      <input type="hidden" name="action" value="moment" />
      <input type="hidden" name="scaletta" value={JSON.stringify(steps)} />
      <fieldset disabled={!editable} class="form">
        <div class="row">
          <label>
            Mattino o pomeriggio<select name="blocco" bind:value={v.blocco}>
              <option value="mattino">Mattino</option><option value="pomeriggio">Pomeriggio</option>
            </select>
          </label>
          <label>Titolo del momento<input name="titolo" bind:value={v.titolo} /></label>
          <label>
            Durata (minuti)<input
              name="durata_min"
              type="number"
              min="1"
              max="1440"
              readonly={sum > 0}
              bind:value={() => sum || v.durata_min, (x) => (v.durata_min = x)}
            />
          </label>
          <label>
            Ora fissa<input type="time" name="ora_fissa" bind:value={v.ora_fissa} />
          </label>
          <label>Chi lo conduce<input name="affidato_a" bind:value={v.affidato_a} /></label>
        </div>
        <label>Cosa si fa<textarea name="cosa_si_fa" bind:value={v.cosa_si_fa}></textarea></label>
        <h3>Che cosa si fa, un passo alla volta</h3>
        {#each steps as step, i (step)}
          <div class="item">
            <b>{clock(start + steps.slice(0, i).reduce((n, s) => n + s.dur, 0))}</b>
            <label>Minuti<input type="number" min="1" required bind:value={step.dur} /></label>
            <label>Titolo del passo<input bind:value={step.titolo} /></label>
            <label class="grow">Cosa si fa<textarea bind:value={step.cosa}></textarea></label>
            <div class="row">
              <button class="btn sm alt" type="button" disabled={!i} onclick={() => move(i, -1)}>
                ↑
              </button>
              <button
                class="btn sm alt"
                type="button"
                disabled={i === steps.length - 1}
                onclick={() => move(i, 1)}
              >
                ↓
              </button>
              <button class="btn sm alt" type="button" onclick={() => steps.splice(i, 1)}>Togli</button>
            </div>
          </div>
        {/each}
        <div class="row">
          <button
            class="btn alt sm"
            type="button"
            onclick={() => steps.push({ dur: 10, titolo: '', cosa: '' })}
          >
            + Passo
          </button>
          <button class="btn sm">Salva momento</button>
          <button class="btn alt sm danger" name="action" value="deleteMoment" formnovalidate>
            Elimina momento
          </button>
        </div>
      </fieldset>
    </form>
  </details>
</div>
