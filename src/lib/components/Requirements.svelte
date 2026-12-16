<script lang="ts">
  import { untrack } from 'svelte';
  import { defaults, INFO, LIVELLI, MODI, SDG } from '../planning';
  import type { Dashboard } from '../server/dashboard';
  import { editor } from '../forms';
  import Spunti from './Spunti.svelte';
  let {
    a,
    r,
    reflection = $bindable(),
  }: { a: Dashboard; r: NonNullable<Dashboard['course']>; reflection: number | undefined } = $props();
  let q = $state(untrack(() => defaults(r.plan?.requisiti)));
  const backup = $derived(
    r.plan?.piano_b
      .filter((p) => p.a)
      .map((p) => [p.s, p.a].filter(Boolean).join(' · '))
      .join('\n') ||
      r.plan?.piano_b_note ||
      '',
  );
</script>

{#snippet help(key: keyof typeof INFO)}
  <details class="guidance">
    <summary>ⓘ {INFO[key][0]}</summary>
    {#each INFO[key][1] as paragraph}<p>{paragraph}</p>{/each}
  </details>
{/snippet}
<form method="post" use:editor={r.editable} class="form">
  <input type="hidden" name="action" value="plan" /><input
    type="hidden"
    name="corso"
    value={r.c.codice}
  />
  <input type="hidden" name="requisiti" value={JSON.stringify(q)} />
  <fieldset class="form" disabled={!r.editable}>
    <section class="panel form">
      <h2 class="h2">Scelta e partecipazione</h2>
      <label>
        Rielaborazione finale (minuti)<input
          type="number"
          min="0"
          max={r.c.ambito === 'Crocevia' ? 230 : r.c.ambito === 'Avamposto' ? 140 : 170}
          name="rielaborazione_min"
          bind:value={reflection}
        />
      </label>
      {@render help('output')}
      <label>
        Cosa resta in mano alla pattuglia<textarea bind:value={q.output_concreto}></textarea>
      </label>
      {@render help('livello')}
      <Spunti {a} ids={['protagonismo']} mini label="Protagonismo" />
      {#each LIVELLI as [key, label, desc]}<label class="pick">
          <input type="radio" value={key} bind:group={q.livello} />
          {label} · {desc}
        </label>{/each}
      {@render help('scelta')}
      <label>Quando decide la pattuglia?<textarea bind:value={q.scelta.cosa}></textarea></label>
      {#each q.scelta.esiti.keys() as i}<div class="row">
          <label>Esito {i + 1}<textarea bind:value={q.scelta.esiti[i]}></textarea></label>
          {#if i >= 2}<button
              class="btn sm alt"
              type="button"
              onclick={() => q.scelta.esiti.splice(i, 1)}
            >
              Togli
            </button>{/if}
        </div>{/each}
      {#if q.scelta.esiti.length < 5}<button
          class="btn sm alt"
          type="button"
          onclick={() => q.scelta.esiti.push('')}
        >
          + Esito
        </button>{/if}
      {@render help('partecip')}
      <p>Scegli almeno due modi per partecipare.</p>
      {#each MODI as [key, label, desc]}<label class="pick">
          <input type="checkbox" bind:group={q.modi} value={key} />
          {label} · {desc}
        </label>{/each}
      <label>Un esempio di chi fa cosa<textarea bind:value={q.modi_dove}></textarea></label>
      {@render help('sdg')}
      <div class="row">
        {#each [0, 1] as i}<label>
            Obiettivo {i + 1}<select bind:value={q.sdg[i]}>
              <option value="">Nessuno</option>{#each SDG as goal, j}<option
                  value={String(j + 1)}
                  disabled={q.sdg[1 - i] === String(j + 1)}
                >
                  {j + 1} · {goal}
                </option>{/each}
            </select>
          </label>{/each}
      </div>
      <label>Come ci lavorate?<textarea bind:value={q.sdg_come}></textarea></label>
    </section>
    <section class="panel form">
      <h2 class="h2">Piano B, sicurezza e benessere</h2>
      {@render help('pianob')}
      <label>Piano B<textarea name="piano_b">{backup}</textarea></label>
      {@render help('sicurezza')}
      <label>
        Rischi e gestione<textarea name="sicurezza_rischi">{r.plan?.sicurezza_rischi ?? ''}</textarea>
      </label>
      {@render help('benessere')}
      <label>Benessere<textarea name="benessere_note">{r.plan?.benessere_note ?? ''}</textarea></label>
    </section>
    <section class="panel form">
      <h2 class="h2">Scheda attività per il Reparto</h2>
      {@render help('attivita')}
      <label>Titolo dell’attività<input bind:value={q.att.titolo} /></label>
      <label>Obiettivi<textarea bind:value={q.att.obiettivi}></textarea></label>
      <label>Cosa fa il Reparto<textarea bind:value={q.att.cosa}></textarea></label>
      <h3>Scaletta · {q.att.scaletta.reduce((n, x) => n + (Number(x.min) || 0), 0)} min</h3>
      {#each q.att.scaletta as step, i (step)}
        <div class="row">
          <label>Minuti<input type="number" min="0" max="1440" bind:value={step.min} /></label>
          <label>Passo {i + 1}<textarea bind:value={step.cosa}></textarea></label>
          {#if q.att.scaletta.length > 3}<button
              class="btn alt sm"
              type="button"
              onclick={() => q.att.scaletta.splice(i, 1)}
            >
              Togli
            </button>{/if}
        </div>
      {/each}
      <button
        class="btn alt sm"
        type="button"
        onclick={() => q.att.scaletta.push({ min: '', cosa: '' })}
      >
        + Passo dell’attività
      </button>
      <label>Materiali necessari<textarea bind:value={q.att.materiali}></textarea></label>
      <label>Quanto può essere utile al Reparto?<textarea bind:value={q.att.utilita}></textarea></label>
      {#if r.editable}<button class="btn">Salva piano</button>{/if}
    </section>
  </fieldset>
</form>
