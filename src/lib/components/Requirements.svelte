<script lang="ts">
  import { untrack } from 'svelte';
  import { defaults, INFO, LIVELLI, MODI, SDG } from '../planning';
  import type { Dashboard } from '../server/dashboard';
  import { editor } from '../forms';
  import Spunti from './Spunti.svelte';
  import { esempiCorso, esempiGenerici } from '../esempi';
  let {
    a,
    r,
    reflection = $bindable(),
  }: { a: Dashboard; r: NonNullable<Dashboard['course']>; reflection: number | undefined } = $props();
  let q = $state(untrack(() => defaults(r.plan?.requisiti)));
  // Esempi del corso (testi grigi e di aiuto): propri del corso se ci sono, altrimenti generici.
  const own = $derived(!!esempiCorso[r.c.codice]);
  const ex = $derived(esempiCorso[r.c.codice] ?? esempiGenerici);
  const lc = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
  function paragraphOf(text: string) {
    if (!own) return text;
    if (text.startsWith('Esempio, Pionierismo'))
      return `Esempio, ${r.c.nome}: la pattuglia decide ${ex.scelta.cosa}. ${ex.scelta.a}. ${ex.scelta.b}.`;
    if (text.startsWith('Corso di Cucina, SDG 12')) return `Esempio, corso di ${r.c.nome}: ${ex.sdg}.`;
    return text;
  }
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
    {#each INFO[key][1] as paragraph}<p>{paragraphOf(paragraph)}</p>{/each}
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
        Rielaborazione (minuti)<input
          type="number"
          min="15"
          max={r.c.ambito === 'Crocevia' ? 225 : r.c.ambito === 'Avamposto' ? 135 : 165}
          name="rielaborazione_min"
          bind:value={reflection}
        />
      </label>
      <p class="note">
        Almeno 15 minuti, dopo l’ultima attività e prima della Raccolta feedback. Si rielabora ciò
        che si è saputo e saputo fare: cosa ho capito, cosa so fare adesso che prima non sapevo. Il
        momento è già nel programma: scrivi quanto dura e come lo svolgi. Lo progetti tu insieme ai
        Capi Corso, che poi lo conducono con i ragazzi.
      </p>
      <label>
        Come la svolgerai<textarea
          bind:value={q.rielab_come}
          placeholder="Per esempio: ognuno dice una cosa che non sapeva fare e un compagno prova a rifarla"
        ></textarea>
      </label>
      <p class="note">
        Domande che aiutano: cosa sapevamo prima e cosa sappiamo adesso? Cosa sappiamo fare che prima
        non sapevamo? Cosa faremmo diversamente e perché? Cosa insegneresti a un altro Reparto? Non
        serve che tutti parlino: cartelloni, voto con i piedi e post-it anonimi funzionano anche per
        chi parla poco.
      </p>
      <details class="note" open={['ER6', 'ER8', 'AV2', 'AV8', 'CR7'].includes(r.c.codice)}>
        <summary><b>i</b> Rielaborazione cognitiva e rielaborazione emotiva</summary>
        <p>
          La rielaborazione cognitiva riguarda il sapere e il saper fare: cosa ho capito, cosa so
          fare adesso. Quella emotiva riguarda il saper essere: come mi sono sentito, cosa è
          cambiato in me, cosa porto nel mio modo di stare nel Reparto. Chiede più tempo e non ha
          senso in tutti i corsi.
        </p>
        {#if ['ER6', 'ER8', 'AV2', 'AV8', 'CR7'].includes(r.c.codice)}
          <p>
            <b>Per questo corso ti suggeriamo di provarla:</b> dedica alla rielaborazione 30 minuti
            o più e tocca anche il saper essere.
          </p>
        {/if}
      </details>
      <p class="note">
        <b>Raccolta feedback</b>: 5 minuti fissi, già nel programma, subito dopo la rielaborazione e
        prima del quadrato di chiusura. I ragazzi rispondono a tre domande su fogli A4 con gli
        sticker, non in app e non con strumenti digitali. I fogli li prepara il Responsabile di
        Contesto; i Capi Corso li raccolgono e glieli consegnano, possibilmente in formato digitale,
        con le parole dei ragazzi, aggregate per pattuglia e mai per nome.
      </p>
      {@render help('output')}
      <p class="note">
        Non è la frase dell’abstract. Qui scrivi, nero su bianco, l’oggetto o il risultato che la
        pattuglia porta a casa: deciso prima del campo, verificabile a fine giornata, da raccontare,
        mostrare o insegnare ad altri. Lo vediamo solo noi.
      </p>
      <label>
        Cosa resta in mano alla pattuglia, in una o due frasi<textarea
          bind:value={q.output_concreto}
          placeholder={'Per esempio: ' + lc(ex.output)}
        ></textarea>
      </label>
      {@render help('livello')}
      <Spunti {a} ids={['protagonismo']} mini label="Protagonismo" />
      <p class="note">
        Scegli quello che somiglia di più al tuo corso. Non c’è un livello giusto: conta che sia onesto.
      </p>
      {#each LIVELLI as [key, label, desc]}<label class="pick">
          <input type="radio" value={key} bind:group={q.livello} />
          {label} · {desc}
        </label>{/each}
      {@render help('scelta')}
      <p class="note">
        Qualunque livello tu abbia scelto, in un momento la pattuglia decide davvero. Esempio,
        {own ? r.c.nome : 'Pionierismo'}: decidono {ex.scelta.cosa}.
      </p>
      <label>
        Su cosa decidono?<textarea
          bind:value={q.scelta.cosa}
          placeholder={'Per esempio: ' + ex.scelta.cosa}></textarea>
      </label>
      <p class="note">
        Cosa cambia nella giornata, a seconda di cosa scelgono? Servono almeno due scelte diverse.
      </p>
      {#each q.scelta.esiti.keys() as i}<div class="row">
          <label>
            Scelta {'ABCDE'[i]}<textarea
              bind:value={q.scelta.esiti[i]}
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
      {@render help('partecip')}
      <p>Scegli almeno due modi per partecipare.</p>
      {#each MODI as [key, label, desc]}<label class="pick">
          <input type="checkbox" bind:group={q.modi} value={key} />
          {label} · {desc}
        </label>{/each}
      <label>
        Un esempio: chi fa cosa?<textarea
          bind:value={q.modi_dove}
          placeholder={'Per esempio: ' + ex.modi}
        ></textarea>
      </label>
      {@render help('sdg')}
      <p class="note">Obiettivi di sviluppo sostenibile · facoltativo, al massimo 2.</p>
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
      <label>
        Come, nel concreto, il corso lo tocca? Solo se ne hai scelto uno<textarea
          bind:value={q.sdg_come}
          placeholder={'Per esempio: ' + ex.sdg}
        ></textarea>
      </label>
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
      <p class="note">
        Al rientro è la <b>pattuglia</b> che propone al suo Reparto un’attività su quello che ha imparato,
        e la conduce. Questa scheda deve bastarle per farlo senza di te. Scrivila completa, non riassunta:
        noi Responsabili la leggiamo per capire se funziona.
      </p>
      <label>
        Titolo dell’attività<input
          bind:value={q.att.titolo}
          placeholder={'Per esempio: ' + ex.att.titolo}
        />
      </label>
      <label>
        Gli obiettivi · cosa vuole che il Reparto provi o impari<textarea
          bind:value={q.att.obiettivi}
          placeholder={ex.att.obiettivi}
        ></textarea>
      </label>
      <label>
        Cosa si fa · la descrizione intera<textarea
          bind:value={q.att.cosa}
          placeholder="Come comincia, cosa fa la pattuglia, cosa fanno gli altri ragazzi, come finisce. Chi legge deve poterla immaginare"
        ></textarea>
      </label>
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
      <label>
        I materiali · cosa serve, quanto, dove si trova<textarea
          bind:value={q.att.materiali}
          placeholder={'Per esempio: ' + ex.att.materiali}
        ></textarea>
      </label>
      <label>
        Quanto può essere utile al Reparto · e perché<textarea
          bind:value={q.att.utilita}
          placeholder="Cosa porta al Reparto, quando conviene riproporla, cosa cambia dopo"></textarea>
      </label>
      {#if r.editable}<button class="btn">Salva piano</button>{/if}
    </section>
  </fieldset>
</form>
