<script lang="ts">
  import { untrack } from 'svelte';
  import { enhance } from '$app/forms';
  import { editor } from '../forms';
  import { labels, checks, type Abstract } from '../domain';
  import type { Dashboard } from '../server/dashboard';
  let { a, r }: { a: Dashboard; r: NonNullable<Dashboard['course']> } = $props();
  const c = $derived(r.c),
    principal = $derived(c.specialita[0] ?? '');
  const row = $derived(r.rows.find((x) => x.tipo === 'abstract'));
  const proofList = $derived(a.proofs.filter((x) => x.specialita === principal && x.n >= 1 && x.n <= 3));
  let d = $state<Abstract>(untrack(() => ({ ...r.sheet })));
  let n = $state(
    untrack(() => r.sheet.prova_n ?? (r.sheet.po_spec === principal ? r.sheet.po_n : null) ?? 0),
  );
  let tags = $state(untrack(() => [...(r.sheet.etichette ?? [])]));
  let linked = $state(
    untrack(() => [...(r.sheet.specialita_collegate ?? [])].filter((x) => r.suggestions.includes(x))),
  );
  let questions = $state(untrack(() => [0, 1, 2].map((i) => r.sheet.domande_livello?.[i] ?? '')));
  const proof = $derived(proofList.find((x) => x.n === n)?.testo ?? '');
  const draft = $derived({
    ...d,
    prova_n: n,
    prova: proof,
    etichette: tags,
    domande_livello: questions,
  });
  const criteria = $derived(checks(draft)),
    ready = $derived(Object.values(checks(draft, false)).every(Boolean));
  const conflicts = $derived(a.courses.find((x) => x.codice === c.codice)?.collisions ?? []);
  const examples = [
    'Avete già provato a salire su una canoa?',
    'Sapete far avanzare la canoa in linea retta?',
    'Sapete recuperare un compagno in acqua dalla canoa?',
  ];
  function toggle(values: string[], key: string, max: number) {
    const i = values.indexOf(key);
    if (i >= 0) values.splice(i, 1);
    else if (values.length < max) values.push(key);
  }
</script>

{#if row}<section class="panel" class:highlight={row.stato === 'ok'}>
    <h2>
      {row.stato === 'ok'
        ? 'Abstract approvato e congelato'
        : row.stato === 'revisione'
          ? 'Revisione richiesta'
          : 'Abstract consegnato, in lettura'}
    </h2>
    {#if row.nota}<p>{row.nota}</p>{/if}
  </section>{/if}
{#if conflicts.length}<p class="panel warning">
    La stessa prova è già stata scelta in un altro contesto · {conflicts.join(', ')}
  </p>{/if}
{#if c.principale_candidate?.length && r.editable}
  <form
    class="panel form"
    method="post"
    use:enhance={({ cancel, formElement }) => {
      if (document.querySelector('form[data-unsaved],form[aria-busy]')) {
        cancel();
        formElement.querySelector('output')!.textContent = 'Attendi il salvataggio prima di confermare.';
      }
    }}
  >
    <output></output>
    <input type="hidden" name="corso" value={c.codice} />
    <label>
      Conferma la specialità principale<select required name="principal">
        <option value="">Scegli una specialità</option>
        {#each c.principale_candidate as s}<option>{s}</option>{/each}
      </select>
    </label>
    <p>Puoi scegliere una sola volta. Cambiando specialità azzeri la prova e le specialità collegate.</p>
    <button class="btn" name="action" value="principal">Conferma specialità</button>
  </form>
{/if}
{#if r.editable}
  <details class="panel">
    <summary>Non mi riconosco in questa specialità</summary>
    <form method="post" class="form" use:enhance>
      <input
        type="hidden"
        name="testo"
        value={'Possiamo rivedere la specialità principale di ' + c.codice + ' (' + principal + ')?'}
      />
      <input type="hidden" name="entro" value="" />
      <label>
        Spiega il motivo<textarea name="motivo" required minlength="5" maxlength="1500"></textarea>
      </label>
      <button class="btn" name="action" value="ask">Chiedi ai Responsabili di Contesto</button>
    </form>
  </details>
{/if}
<form method="post" class="panel form" use:editor={r.editable}>
  <input type="hidden" name="action" value="sheet" /><input
    type="hidden"
    name="corso"
    value={c.codice}
  />
  <input type="hidden" name="principal" value={principal} />
  <fieldset class="form" disabled={!r.editable}>
    <label>
      Titolo del corso<input name="titolo" bind:value={d.titolo} placeholder="Un titolo per i ragazzi" />
    </label>
    <label>
      Cosa si fa<textarea
        name="cosa"
        bind:value={d.cosa}
        placeholder="Racconta alla pattuglia la giornata in almeno 60 caratteri"></textarea>
    </label>
    <label>
      Cosa si porta a casa<textarea
        name="output"
        bind:value={d.output}
        placeholder="Che cosa sapranno fare alla fine? Almeno 30 caratteri"></textarea>
    </label>
    <h2 class="h2">Specialità principale · {principal || 'Da definire'}</h2>
    {#if r.editable}<p>Scegli una prova di PO tra le prime tre della specialità principale.</p>
      {#each proofList as p}
        <label class="pick">
          <input type="radio" name="prova_n" value={p.n} bind:group={n} />
          {p.n} · {p.testo}
        </label>
      {:else}<p class="warning">
          Prove non disponibili. Chiedi al Responsabile di Contesto di verificare la specialità.
        </p>{/each}
    {:else}<p>Prova di PO · {n || ''} {d.prova || 'Da scegliere'}</p>{/if}
    <label>Note sulla prova<textarea name="prova_note" bind:value={d.prova_note}></textarea></label>
    {#if r.suggestions.length && (r.editable || linked.length)}<h3>Specialità collegate · fino a due</h3>
      <div class="row">
        {#each r.suggestions as s}<button
            class="btn sm"
            class:alt={!linked.includes(s)}
            aria-pressed={linked.includes(s)}
            disabled={linked.length >= 2 && !linked.includes(s)}
            type="button"
            onclick={() => toggle(linked, s, 2)}
          >
            {linked.includes(s) ? linked.indexOf(s) + 1 + ' · ' : ''}{s}
          </button>{/each}
      </div>
      {#each linked as s}<input type="hidden" name="linked" value={s} />{/each}
    {/if}
    <label>
      Impegno fisico<select name="fisico" bind:value={d.fisico}>
        <option value="">Scegli</option><option>Basso</option><option>Medio</option><option>Alto</option>
      </select>
    </label>
    <label>
      Cosa vi serve per partire<textarea
        name="capacita"
        bind:value={d.capacita}
        placeholder="Indica le capacità necessarie. Se non ci sono prerequisiti, scrivi «Niente»."
      ></textarea>
    </label>
    <h3>Etichette · da una a tre, la prima è la principale</h3>
    <div class="row">
      {#each labels as t}<button
          class="btn sm"
          class:alt={!tags.includes(t)}
          aria-pressed={tags.includes(t)}
          disabled={tags.length >= 3 && !tags.includes(t)}
          type="button"
          onclick={() => toggle(tags, t, 3)}
        >
          {tags.includes(t) ? tags.indexOf(t) + 1 + ' · ' : ''}{t}
        </button>{/each}
    </div>
    {#each tags as t}<input type="hidden" name="etichette" value={t} />{/each}
    <h3>Tre domande del livello</h3>
    <p class="note">
      {#if r.editable}Scrivi tre domande sì/no in ordine di difficoltà crescente, da 8 a 220 caratteri.
      {/if}La pattuglia si ferma al primo no. Con 0 o 1 sì è la prima volta, con 2 se la cava, con 3 è
      già esperta.
    </p>
    {#each examples as example, i}
      <label>
        Domanda {i + 1}<input
          name="domanda"
          maxlength="220"
          placeholder={example}
          bind:value={questions[i]}
        />
      </label>
    {/each}
    {#if r.editable}
      <p class="kicker">{Object.values(criteria).filter(Boolean).length}/8 indicazioni rispettate</p>
      <div class="row">
        {#each Object.entries(criteria) as [key, done]}<span class:positive={done}>
            {done ? '✓' : '○'}
            {key}
          </span>{/each}
      </div>
      <div class="row">
        <button class="btn alt">Salva bozza</button>
        <button
          class="btn"
          name="stamp"
          value="yes"
          disabled={!ready || !!c.principale_candidate?.length}
        >
          {row ? 'Consegno di nuovo' : 'Consegno l’abstract'}
        </button>
      </div>
      <p class="note">
        Dopo la consegna potrai modificare l’abstract solo se i Responsabili chiedono una revisione.
      </p>
    {/if}
  </fieldset>
</form>
<section class="panel form">
  <div class="kicker">Anteprima per la pattuglia</div>
  <h2>{d.titolo || 'Il titolo del corso'}</h2>
  <p>{d.cosa}</p>
  <p>{d.output}</p>
  <p>{principal} · {proof || d.prova}</p>
  {#if linked.length}<p>Anche {linked.join(' · ')}</p>{/if}
  <p>Impegno {d.fisico ?? '—'} · {tags.join(' · ')}</p>
  <p>Cosa vi serve per partire · {d.capacita}</p>
  <ol>
    {#each questions as q}<li>{q}</li>{/each}
  </ol>
</section>
