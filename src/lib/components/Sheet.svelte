<script lang="ts">
  import { untrack } from 'svelte';
  import { editor, invio } from '../forms';
  import {
    labels,
    labelHelp,
    validLabels,
    checks,
    chiedeBisogni,
    BISOGNI_MAX,
    BISOGNI_MIN,
    BISOGNO_LUNGO,
    capacitaTroppe,
    CAPACITA_RIGA,
    CAPACITA_RIGHE,
    TESTO_MAX,
    TITOLO_MAX,
    COSA_CONSIGLIATI,
    ETICHETTE_PER_CORSO,
    ZAINO_MAX,
    type Abstract,
  } from '../domain';
  import { esempiLivello, esempiGenerici } from '../livelli';
  import Spunti from './Spunti.svelte';
  import Esito from './Esito.svelte';
  import type { Dashboard } from '../server/dashboard';
  let { a, r }: { a: Dashboard; r: NonNullable<Dashboard['course']> } = $props();
  const c = $derived(r.c),
    principal = $derived(c.specialita[0] ?? ''),
    erranti = $derived(chiedeBisogni(c.ambito));
  const righeBisogni = Array.from({ length: BISOGNI_MAX }, (_, i) => i);
  const row = $derived(r.rows.find((x) => x.tipo === 'abstract'));
  const proofList = $derived(a.proofs.filter((x) => x.specialita === principal && x.n >= 1 && x.n <= 3));
  const campi = ['titolo', 'cosa', 'output', 'capacita', 'portate', 'prova_note', 'fisico'] as const;
  const server = () => ({
    d: Object.fromEntries(campi.map((k) => [k, r.sheet[k] ?? ''])) as Record<
      (typeof campi)[number],
      string
    >,
    n: r.sheet.prova_n ?? (r.sheet.po_spec === principal ? r.sheet.po_n : null) ?? 0,
    tags: validLabels(r.sheet.etichette) as string[],
    linked: [...(r.sheet.specialita_collegate ?? [])].filter((x) => r.suggestions.includes(x)),
    questions: [0, 1, 2].map((i) => r.sheet.domande_livello?.[i] ?? ''),
    bisogni: righeBisogni.map((i) => r.sheet.bisogni?.[i] ?? ''),
  });
  // I campi appartengono a chi scrive: dal server arrivano solo passando da scrivi().
  const inizio = untrack(server);
  let d = $state<Abstract>({ ...untrack(() => r.sheet), ...inizio.d });
  let n = $state(inizio.n);
  let tags = $state(inizio.tags);
  let linked = $state(inizio.linked);
  let questions = $state(inizio.questions);
  let bisogni = $state(inizio.bisogni);
  const leggi = () =>
    $state.snapshot({
      d: Object.fromEntries(campi.map((k) => [k, d[k] ?? ''])) as typeof inizio.d,
      n,
      tags,
      linked,
      questions,
      bisogni,
    });
  function scrivi(x: typeof inizio) {
    d = { ...r.sheet, ...x.d };
    n = x.n;
    // Una bozza salvata nel browser può contenere ancora le vecchie etichette.
    tags = validLabels(x.tags);
    linked = x.linked.filter((s) => r.suggestions.includes(s));
    questions = [...x.questions];
    // Le bozze salvate prima di questo campo non ce l'hanno.
    bisogni = righeBisogni.map((i) => x.bisogni?.[i] ?? r.sheet.bisogni?.[i] ?? '');
  }
  const proof = $derived(proofList.find((x) => x.n === n)?.testo ?? '');
  const draft = $derived({
    ...d,
    prova_n: n,
    prova: proof,
    etichette: tags,
    domande_livello: questions,
    bisogni,
  });
  const criteria = $derived(checks(draft, true, erranti)),
    ready = $derived(Object.values(checks(draft, false, erranti)).every(Boolean));
  const conflicts = $derived(a.courses.find((x) => x.codice === c.codice)?.collisions ?? []);
  const examples = $derived(esempiLivello[c.codice] ?? esempiGenerici);
  function toggle(values: string[], key: string, max: number) {
    const i = values.indexOf(key);
    if (i >= 0) values.splice(i, 1);
    else if (values.length < max) values.push(key);
  }
</script>

{#snippet help(text: string, example?: string)}
  <details class="fh">
    <summary>Come si scrive</summary>
    <div>
      {text}{#if example}
        <em>Esempio: {example}</em>{/if}
    </div>
  </details>
{/snippet}
{#if row}<section class="panel" class:highlight={row.stato === 'ok'}>
    <h2>
      {row.stato === 'ok'
        ? 'Abstract approvato e congelato'
        : row.stato === 'revisione'
          ? 'Revisione richiesta'
          : 'Abstract consegnato, in lettura'}
    </h2>
    {#if row.nota}<p>{row.nota}</p>{/if}
    <Esito d={row} ruolo={a.p.ruolo} />
  </section>{/if}
{#if conflicts.length}<p class="panel warning">
    La stessa prova è già stata scelta in un altro contesto · {conflicts.join(', ')}
  </p>{/if}
{#if c.principale_candidate?.length && r.editable}
  <form
    class="panel form"
    method="post"
    use:invio={({ cancel, formElement }) => {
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
    <form method="post" class="form" use:invio>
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
<form
  method="post"
  class="panel form"
  use:editor={{
    auto: r.editable,
    base: r.versions['sheet'],
    server,
    leggi,
    scrivi,
    nome: 'L’abstract',
    bozza: c.codice + ':sheet',
  }}
>
  <input type="hidden" name="action" value="sheet" /><input
    type="hidden"
    name="corso"
    value={c.codice}
  />
  <input type="hidden" name="principal" value={principal} />
  <fieldset class="form" disabled={!r.editable}>
    <label>
      1 · Titolo del corso<input
        name="titolo"
        bind:value={d.titolo}
        placeholder="Un titolo per i ragazzi"
      />
    </label>
    {#if r.editable && (d.titolo?.trim().length ?? 0) > TITOLO_MAX}<p class="warning" role="status">
        Il titolo supera {TITOLO_MAX} caratteri. Puoi salvarlo, ma per consegnare va accorciato.
      </p>{/if}
    {@render help(
      'Il nome con cui la pattuglia sceglie il corso: breve, senza gergo tecnico. Qui il corso si vende: fallo suonare come una sfida, con un richiamo al coraggio che incuriosisca e faccia venire voglia di dire «io ci sto».',
      '«Il coraggio di accendere il fuoco» al posto di «Corso di fuochismo».',
    )}
    <label>
      2 · Cosa si fa · 2-3 frasi che fanno venire voglia · {d.cosa?.trim().length ??
        0}/{COSA_CONSIGLIATI}<textarea
        name="cosa"
        bind:value={d.cosa}
        placeholder="Racconta alla pattuglia la giornata in 60-130 caratteri"></textarea>
    </label>
    {#if r.editable && (d.cosa?.trim().length ?? 0) > COSA_CONSIGLIATI}<p class="warning" role="status">
        Più lungo di {COSA_CONSIGLIATI} caratteri: puoi salvarlo e consegnarlo, ma sulla carta stampata per
        le pattuglie il testo si rimpicciolisce. Prova ad accorciarlo.
      </p>{/if}
    {@render help(
      'È la vetrina: la pattuglia legge questo e decide. Sii evocativo e suggestivo, non didascalico. Non spiegare il programma: fai vedere la scena, metti la pattuglia dentro e lascia una domanda aperta. Anche se le idee non sono chiare, scrivi qualcosa che stuzzichi. Due o tre frasi, circa 130 caratteri in tutto, niente gergo tecnico.',
      '«Il sottocampo ha una serata da vivere: la inventate voi, tra scene, canti e un fuoco. Poi sul palco ci salite voi.»',
    )}
    <label>
      3 · Cosa si porta a casa · l'output, in due righe<textarea
        name="output"
        bind:value={d.output}
        placeholder="Che cosa sapranno fare alla fine? Almeno 30 caratteri"></textarea>
    </label>
    {#if r.editable && Math.max(d.cosa?.trim().length ?? 0, d.output?.trim().length ?? 0) > TESTO_MAX}<p
        class="warning"
        role="status"
      >
        «Cosa si fa» o «Cosa si porta a casa» supera {TESTO_MAX} caratteri. Puoi salvare, ma per consegnare
        va accorciato: i ragazzi non lo leggerebbero.
      </p>{/if}
    {@render help(
      'Una frase che fa venire voglia: cosa porta a casa la pattuglia. Generica e accattivante. Il risultato preciso lo scrivi poi nella scheda del corso.',
      '«Il fuoco che sanno accendere anche sotto la pioggia, e il racconto per farlo accendere a tutto il Reparto.»',
    )}
    <h2 class="h2">
      4 · Prova di PO · {principal || 'Da definire'}<Spunti {a} ids={['po']} mini />
    </h2>
    {@render help(
      'Una delle tre prove della specialità principale. Al rientro il Capo Reparto riconosce la prova svolta. Scegli quella che il tuo corso copre davvero e, se serve, scrivi in una riga come la copre. Prima di scegliere leggi la specialità: Sapere, Saper fare, Saper essere.',
    )}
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
    {#if r.suggestions.length && (r.editable || linked.length)}<h3>
        Specialità collegate · da 0 a 2, la prima conta di più
      </h3>
      {@render help(
        'Sono le altre specialità di PO che il tuo corso tocca davvero, oltre alla principale. Nel catalogo servono a collegare il tuo corso agli altri: scegline solo se sono vere, metti prima quella che pesa di più. Puoi anche non sceglierne nessuna.',
      )}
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
      5 · Impegno fisico<select name="fisico" bind:value={d.fisico}>
        <option value="">Scegli</option><option>Basso</option><option>Medio</option><option>Alto</option>
      </select>
    </label>
    {@render help(
      'Basso, Medio o Alto. Il motivo lo scrivi nella scheda completa, alla voce accessibilità.',
    )}
    <label>
      6 · Per partecipare dovete: · capacità e condizioni, niente oggetti<textarea
        name="capacita"
        bind:value={d.capacita}
        placeholder="Saper nuotare, camminare per diverse ore… Se non serve niente, scrivi «Niente»."
      ></textarea>
    </label>
    {#if r.editable && capacitaTroppe(d.capacita)}<p class="warning" role="status">
        Al massimo {CAPACITA_RIGHE} righe, di {CAPACITA_RIGA} caratteri ciascuna. Puoi salvare, ma per consegnare
        va accorciato: qui i ragazzi leggono se possono partecipare, quindi deve starci tutto.
      </p>{/if}
    {@render help(
      "Completa la frase «Per partecipare dovete…»: saper nuotare, camminare per diverse ore, accettare spazi stretti e buio. Solo ciò senza cui il corso non si può fare o non è sicuro, una cosa per riga, e niente oggetti: quelli vanno nello zaino, al campo 7. Se è una cosa che si può imparare lì, non va qui. Se non serve niente, scrivi «Niente». Se non sai ancora cosa serve, lascia il campo vuoto e se ne parla con i Responsabili di Area. Quando vale per tutta la pattuglia (come nuotare), la conferma il Capo Reparto all'iscrizione: non si fa nessun test il primo giorno.",
      '«Saper nuotare per almeno 50 metri, in acqua dove non si tocca il fondo.»',
    )}
    <label>
      7 · Cosa mettere nello zaino: · solo oggetti specifici del corso · {d.portate?.length ??
        0}/{ZAINO_MAX}<input
        name="portate"
        maxlength={ZAINO_MAX}
        bind:value={d.portate}
        placeholder="Solo ciò che serve a questo corso. Se non serve niente, scrivi «Niente»."
      />
    </label>
    {@render help(
      'Solo oggetti specifici di questo corso, in 80 caratteri: al massimo 3, per pattuglia e non a testa. Borraccia, cappellino e tutto ciò che serve in ogni corso non vanno qui: nascondono l’unica cosa che conta. Cose che una pattuglia ha già o può farsi prestare, niente acquisti. Scrivi il minimo che basta, perché è un requisito: senza, la pattuglia non può partecipare, e tocca al Capo Reparto aiutarla a trovarlo o a farselo prestare. I telefoni sono ammessi, se servono per l’attività. Se non serve niente, scrivi «Niente». Pensaci bene prima di consegnare: dopo l’Ok puoi togliere un oggetto dall’elenco, ma non aggiungerne. Se più avanti ti serve altro, lo procura il corso con il suo budget.',
      'per Videomaking: «Macchina fotografica o telefono che fa video, caricatore, memoria libera».',
    )}
    <h3>8 · Etichette · scegline tre, la prima è la principale</h3>
    {@render help(
      "Le etichette sono stampate sulla carta del tuo corso. Le pattuglie le usano per trovare corsi che stanno bene insieme: per esempio, tre corsi che hanno tutti «Raccontare». Scegli solo quelle che i ragazzi riconoscerebbero alla fine della giornata. Se metti un'etichetta perché suona bene, la pattuglia cercherà nel corso una cosa che non c'è. Spunta per prima l'etichetta che descrive meglio il corso: nella Missione di Pattuglia conta di più delle altre due.",
    )}
    <p class="note">
      Scegli un’etichetta se, nel tuo corso, la pattuglia fa davvero quello che c’è scritto accanto. Ne
      hai scelte {tags.length} su {ETICHETTE_PER_CORSO}.
    </p>
    <ul class="etichette">
      {#each labels as t}<li>
          <button
            class="btn sm"
            class:alt={!tags.includes(t)}
            aria-pressed={tags.includes(t)}
            disabled={tags.length >= ETICHETTE_PER_CORSO && !tags.includes(t)}
            type="button"
            onclick={() => toggle(tags, t, ETICHETTE_PER_CORSO)}
          >
            {tags.includes(t) ? tags.indexOf(t) + 1 + ' · ' : ''}{t}
          </button>
          <span>{labelHelp[t]}</span>
        </li>{/each}
    </ul>
    {#each tags as t}<input type="hidden" name="etichette" value={t} />{/each}
    <h3>9 · Le tre domande del livello · sì o no, per capire a che punto è la pattuglia</h3>
    {@render help(
      "Servono ai Capi Reparto per capire con che livello arriva la pattuglia e per formare gruppi che si abbinano bene. Scrivi tre domande concrete su cose che si possono verificare, tutte specifiche del tuo corso, a cui si risponde sì o no. Una sola cosa per domanda (niente «e... e...»), con parole da ragazzo di 12-16 anni. Mettile in scala, dalla più facile alla più difficile: la pattuglia si ferma al primo «no» e i «sì» successivi non contano. «Sì» vale solo se è vero per la maggior parte della pattuglia. Niente domande vaghe sull'atteggiamento. Per dire «senza un adulto» puoi variare: in autonomia, senza supervisione, senza supporto, senza accompagnamento.",
      'per Canoa: «Avete già pagaiato su una canoa o un kayak, almeno una volta?», «Sapete andare dritti in canoa in due, senza ribaltarvi?», «Se la canoa si rovescia, sapete come mettervi in salvo?». Da evitare: «Sapete lavorare in gruppo?» e le domande doppie come «Sapete accendere un fuoco e spegnerlo del tutto?»',
    )}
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
    {#if erranti}
      <h3>10 · Di che cosa può aver bisogno la pattuglia · solo per i corsi Erranti</h3>
      {@render help(
        'Negli Erranti sei tu che vai dalla pattuglia. Scrivi da tre a cinque bisogni veri della vita al campo su cui, con questo corso, sai dare una mano. Nel catalogo la pattuglia ne sceglie fino a due, oppure ne scrive uno con parole sue. I Capi Corso partono da lì per preparare la giornata. Scrivi solo quello che il corso può fare davvero in sei ore: per la pattuglia è una promessa.',
        'per Fuochismo: «Accendere il fuoco quando piove», «Consumare meno legna», «Organizzare i turni del fuoco».',
      )}
      <p class="note">
        Almeno {BISOGNI_MIN}, uno per riga, al massimo {BISOGNO_LUNGO} caratteri ciascuno.
      </p>
      {#each righeBisogni as i}
        <label>
          Bisogno {i + 1}{i >= BISOGNI_MIN ? ' · facoltativo' : ''}<input
            name="bisogno"
            maxlength={BISOGNO_LUNGO}
            bind:value={bisogni[i]}
          />
        </label>
      {/each}
    {/if}
    {#if r.editable}
      <p class="kicker">
        {Object.values(criteria).filter(Boolean).length}/{Object.keys(criteria).length} indicazioni rispettate
      </p>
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
  <h3>Cosa si fa</h3>
  <p>{d.cosa || '—'}</p>
  <h3>Cosa si porta a casa</h3>
  <p>{d.output || '—'}</p>
  <h3>Prova di PO · {principal}</h3>
  <p>{proof || d.prova || '—'}</p>
  {#if linked.length}
    <h3>Specialità collegate</h3>
    <p>{linked.join(' · ')}</p>
  {/if}
  <h3>Impegno fisico</h3>
  <p>{d.fisico ?? '—'}</p>
  <h3>Etichette</h3>
  <p>{tags.join(' · ') || '—'}</p>
  <h3>Per partecipare dovete:</h3>
  <p class="righe">{d.capacita || '—'}</p>
  <h3>Cosa mettere nello zaino:</h3>
  <p class="righe">{d.portate || '—'}</p>
  <h3>Tre domande per decidere il livello</h3>
  <ol>
    {#each questions as q}<li>{q || '—'}</li>{/each}
  </ol>
  {#if erranti}
    <h3>Che cosa vi servirebbe davvero?</h3>
    <ul>
      {#each bisogni.filter((x) => x.trim()) as b}<li>{b}</li>{:else}<li>—</li>{/each}
    </ul>
  {/if}
</section>

<style>
  .etichette {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 8px;
  }
  .etichette li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 12px;
  }
  .etichette span {
    flex: 1 1 240px;
  }
  .righe {
    white-space: pre-line;
  }
  .fh {
    margin: -0.4rem 0 0.6rem;
    font-size: 0.9rem;
  }
  .fh summary {
    cursor: pointer;
    color: var(--green, #006d4f);
    font-weight: 600;
  }
  .fh div {
    margin-top: 0.4rem;
    padding: 0.6rem 0.8rem;
    border-left: 3px solid var(--green, #006d4f);
    background: rgba(0, 109, 79, 0.06);
    line-height: 1.45;
  }
</style>
