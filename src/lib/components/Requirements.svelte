<script lang="ts">
  import { untrack } from 'svelte';
  import { defaults, INFO, LIVELLI, MODI, SDG } from '../planning';
  import type { Dashboard } from '../server/dashboard';
  import { editor } from '../forms';
  import Spunti from './Spunti.svelte';
  import { esempiCorso, esempiGenerici } from '../esempi';
  let { a, r }: { a: Dashboard; r: NonNullable<Dashboard['course']> } = $props();
  const backup = $derived(
    r.plan?.piano_b
      .filter((p) => p.a)
      .map((p) => [p.s, p.a].filter(Boolean).join(' · '))
      .join('\n') ||
      r.plan?.piano_b_note ||
      '',
  );
  const server = () => ({
    q: defaults(r.plan?.requisiti),
    piano_b: backup,
    rischi: r.plan?.sicurezza_rischi ?? '',
    benessere: r.plan?.benessere_note ?? '',
  });
  // I campi appartengono a chi scrive: dal server arrivano solo passando da scrivi().
  let v = $state(untrack(server));
  const q = $derived(v.q);
  // Esempi del corso (testi grigi e di aiuto): propri del corso se ci sono, altrimenti generici.
  const own = $derived(!!esempiCorso[r.c.codice]);
  const ex = $derived(esempiCorso[r.c.codice] ?? esempiGenerici);
  const lc = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
  function paragraphOf(text: string) {
    if (!own) return text;
    if (text.startsWith('Esempio, Pionierismo'))
      return `Esempio, ${r.c.nome}: la pattuglia decide ${ex.scelta.cosa}. ${ex.scelta.a}. ${ex.scelta.b}.`;
    if (text.startsWith('Esempio, Cucina, obiettivo 12'))
      return `Esempio, corso di ${r.c.nome}: ${ex.sdg}.`;
    return text;
  }
</script>

{#snippet help(key: keyof typeof INFO)}
  <details class="guidance">
    <summary>ⓘ {INFO[key][0]}</summary>
    {#each INFO[key][1] as paragraph}
      {@const [, segno, forte, testo] = paragraphOf(paragraph).match(
        /^(## |- )?(?:\*\*(.+?)\*\*)?([^]*)$/,
      )!}
      {#if segno === '## '}<p><b>{testo}</b></p>
      {:else}<p>
          {#if segno}•&nbsp;{/if}{#if forte}<b>{forte}</b>{/if}{testo}
        </p>{/if}
    {/each}
  </details>
{/snippet}
<form
  method="post"
  use:editor={{
    auto: r.editable,
    base: r.versions['plan'],
    server,
    leggi: () => $state.snapshot(v),
    scrivi: (x) => (v = x),
    nome: 'La scheda',
    bozza: r.c.codice + ':plan',
  }}
  class="form"
>
  <input type="hidden" name="action" value="plan" /><input
    type="hidden"
    name="corso"
    value={r.c.codice}
  />
  <input type="hidden" name="requisiti" value={JSON.stringify(q)} />
  <fieldset class="form" disabled={!r.editable}>
    <section class="panel form">
      <h2 class="h2">Scelta e partecipazione</h2>
      <details class="block">
        <summary>Raccolta feedback</summary>
        <p class="note">
          <b>Raccolta feedback</b>: 5 minuti a fine giornata, già nel programma. Le domande sono
          elaborate dai Responsabili di Settore, che forniranno anche dinamiche e materiali utili alla
          raccolta.
        </p>
      </details>
      <details class="block">
        <summary>Cosa resta in mano alla pattuglia</summary>
        {@render help('output')}
        <p class="note">
          Qui scrivi, nero su bianco, l’oggetto o il risultato che la pattuglia porta a casa: deciso
          prima del campo, verificabile a fine giornata, da raccontare, mostrare o insegnare ad altri.
        </p>
        <label>
          Cosa resta in mano alla pattuglia, in una o due frasi<textarea
            bind:value={v.q.output_concreto}
            placeholder={'Per esempio: ' + lc(ex.output)}></textarea>
        </label>
      </details>
      <details class="block">
        <summary>Chi decide, durante il corso?</summary>
        {@render help('livello')}
        <Spunti {a} ids={['protagonismo']} mini label="Protagonismo" />
        <p class="note">
          Scegli quello che somiglia di più al tuo corso. Non c’è un livello giusto: conta che sia
          onesto.
        </p>
        {#each LIVELLI as [key, label, desc]}<label class="pick">
            <input type="radio" value={key} bind:group={v.q.livello} />
            {label} · {desc}
          </label>{/each}
      </details>
      <details class="block">
        <summary>Scelta reale della pattuglia</summary>
        {@render help('scelta')}
        <p class="note">
          C’è almeno un momento in cui la pattuglia sceglie. E la giornata cambia a seconda di quello che
          ha scelto. Esempio,
          {own ? r.c.nome : 'Pionierismo'}: decidono {ex.scelta.cosa}.
        </p>
        <label>
          Su cosa decidono?<textarea
            bind:value={v.q.scelta.cosa}
            placeholder={'Per esempio: ' + ex.scelta.cosa}></textarea>
        </label>
        <p class="note">
          Cosa cambia nella giornata, a seconda di cosa scelgono? Servono almeno due scelte diverse.
        </p>
        {#each q.scelta.esiti.keys() as i}<div class="row">
            <label>
              Scelta {'ABCDE'[i]}<textarea
                bind:value={v.q.scelta.esiti[i]}
                placeholder={i === 0 ? ex.scelta.a : ex.scelta.b}></textarea>
            </label>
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
            + un’altra scelta
          </button>{/if}
      </details>
      <details class="block">
        <summary>Modi di partecipare</summary>
        {@render help('partecip')}
        <p>Scegli almeno due modi per partecipare.</p>
        {#each MODI as [key, label, desc]}<label class="pick">
            <input type="checkbox" bind:group={v.q.modi} value={key} />
            {label} · {desc}
          </label>{/each}
        <label>
          Un esempio: chi fa cosa?<textarea
            bind:value={v.q.modi_dove}
            placeholder={'Per esempio: ' + ex.modi}></textarea>
        </label>
      </details>
      <details class="block">
        <summary>Obiettivi di sviluppo sostenibile · facoltativo</summary>
        {@render help('sdg')}
        <p class="note">Obiettivi di sviluppo sostenibile · facoltativo, al massimo 2.</p>
        <div class="row">
          {#each [0, 1] as i}<label>
              Obiettivo {i + 1}<select bind:value={v.q.sdg[i]}>
                <option value="">Nessuno</option>{#each SDG as goal, j}<option
                    value={String(j + 1)}
                    disabled={q.sdg[1 - i] === String(j + 1)}
                  >
                    {j + 1} · {goal}
                  </option>{/each}
              </select>
            </label>{/each}
        </div>
        <label>
          Come, nel concreto, il corso lo tocca? Solo se ne hai scelto uno<textarea
            bind:value={v.q.sdg_come}
            placeholder={'Per esempio: ' + ex.sdg}></textarea>
        </label>
      </details>
    </section>
    <section class="panel form">
      <h2 class="h2">Piano B, sicurezza e benessere</h2>
      <details class="block">
        <summary>Piano B</summary>
        {@render help('pianob')}
        <label>Piano B<textarea name="piano_b" bind:value={v.piano_b}></textarea></label>
      </details>
      <details class="block">
        <summary>Rischi e gestione</summary>
        {@render help('sicurezza')}
        <label>
          Rischi e gestione<textarea name="sicurezza_rischi" bind:value={v.rischi}></textarea>
        </label>
      </details>
      <details class="block">
        <summary>Benessere</summary>
        {@render help('benessere')}
        <label>Benessere<textarea name="benessere_note" bind:value={v.benessere}></textarea></label>
      </details>
    </section>
    <section class="panel form">
      <h2 class="h2">Scheda attività per il Reparto</h2>
      {@render help('attivita')}
      <p class="note">
        Al rientro è la <b>pattuglia</b> che propone al suo Reparto un’attività su quello che ha imparato,
        e la conduce. Questa scheda deve bastarle per farlo senza di te. Scrivila completa, non riassunta:
        noi Responsabili la leggiamo per capire se funziona.
      </p>
      <details class="block">
        <summary>Titolo, obiettivi e descrizione</summary>
        <label>
          Titolo dell’attività<input
            bind:value={v.q.att.titolo}
            placeholder={'Per esempio: ' + ex.att.titolo}
          />
        </label>
        <label>
          Gli obiettivi · cosa vuole che il Reparto provi o impari<textarea
            bind:value={v.q.att.obiettivi}
            placeholder={ex.att.obiettivi}></textarea>
        </label>
        <label>
          Cosa si fa · la descrizione intera<textarea
            bind:value={v.q.att.cosa}
            placeholder="Come comincia, cosa fa la pattuglia, cosa fanno gli altri ragazzi, come finisce. Chi legge deve poterla immaginare"
          ></textarea>
        </label>
      </details>
      <details class="block">
        <summary>Scaletta con i tempi</summary>
        <h3>
          La scaletta con i tempi · {q.att.scaletta.reduce((n, x) => n + (Number(x.min) || 0), 0)} min
        </h3>
        <p class="note">Passaggio per passaggio, con i minuti. Almeno tre.</p>
        {#each q.att.scaletta as step, i (step)}
          <div class="row">
            <label>Minuti<input type="number" min="0" max="1440" bind:value={step.min} /></label>
            <label>
              Passaggio {i + 1}<textarea
                bind:value={step.cosa}
                placeholder={[
                  'Come comincia: cosa dice e fa la pattuglia per aprire',
                  'Il cuore: cosa si fa, chi fa cosa',
                  'Come finisce: cosa resta al Reparto',
                ][i] ?? 'Cosa si fa in questo passaggio'}></textarea>
            </label>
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
          + un altro passaggio
        </button>
      </details>
      <details class="block">
        <summary>Materiali dell’attività</summary>
        <label>
          I materiali · cosa serve, quanto, dove si trova<textarea
            bind:value={v.q.att.materiali}
            placeholder={'Per esempio: ' + ex.att.materiali}></textarea>
        </label>
      </details>
      <details class="block">
        <summary>Utilità per il Reparto</summary>
        <label>
          A che cosa servirà al Reparto?<textarea
            bind:value={v.q.att.utilita}
            placeholder="Cosa porta al Reparto, quando conviene riproporla, cosa cambia dopo"></textarea>
        </label>
      </details>
    </section>
  </fieldset>
</form>
