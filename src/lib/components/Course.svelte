<script lang="ts">
  import type { Dashboard } from '../server/dashboard';
  import { editor, invio } from '../forms';
  import { states, cost, euro, nextStage, missing, delivered, dateLabel, stages } from '../domain';
  import Sheet from './Sheet.svelte';
  import Esito from './Esito.svelte';
  import { onMount } from 'svelte';
  import Planning from './Planning.svelte';
  import Spunti from './Spunti.svelte';
  let { a }: { a: Dashboard } = $props();
  const r = $derived(a.course);
  const c = $derived(r?.c);
  let begin = $state('');
  onMount(() => {
    try {
      begin = localStorage.getItem('at_dstart_' + c?.codice) ?? '';
    } catch {
      /* optional preference */
    }
  });
  const total = $derived(
    r
      ? r.items
          .filter((m) => m.nome.trim() && !m.da_casa)
          .reduce((sum, m) => sum + (cost(m, r!.c).euro ?? 0), 0)
      : 0,
  );
</script>

{#if r && c}
  {#if a.p.ruolo !== 'maestro'}
    <form class="row" method="get">
      <input type="hidden" name="v" value={a.view} /><label style="max-width:400px">
        Corso<select name="c" onchange={(e) => e.currentTarget.form?.requestSubmit()}>
          {#each a.courses as row}<option value={row.codice} selected={row.codice === c.codice}>
              {row.codice} · {row.nome}
            </option>{/each}
        </select>
      </label>
    </form>
  {/if}
  <div>
    <p class="kicker">{c.codice} · {c.ambito} · {c.nome}</p>
    <h1 class="h1 display">
      {a.view === 'scheda'
        ? 'L’abstract'
        : a.view === 'capi'
          ? 'Capi Corso'
          : a.view === 'corso'
            ? 'Il corso'
            : 'Il budget'}
    </h1>
  </div>
  {#if a.courses.some((x) => x.codice === c.codice)}<a
      download
      href={'/scheda/' + c.codice + (begin ? '?start=' + encodeURIComponent(begin) : '')}
    >
      Scarica la scheda Word ↓
    </a>{/if}
  {#if delivered(r.rows, 'congelato')}<p class="panel highlight">
      {r.rows.some((x) => x.tipo === 'congelato' && x.stato === 'ok')
        ? 'Corso congelato e confermato'
        : 'Corso congelato, in attesa di conferma'}
    </p>{/if}
  {#if a.p.ruolo === 'ambito' || a.p.ruolo === 'admin'}
    {#each r.rows.filter((x) => x.tipo !== 'odp' && x.stato === 'consegnata' && (a.view !== 'scheda' || x.tipo !== 'abstract')) as d (d.id)}
      <article class="panel form">
        <b>Da leggere · {stages.find((s) => s.key === d.tipo)?.label}</b>
        <Esito {d} ruolo={a.p.ruolo} />
      </article>
    {/each}
  {/if}
  {#if a.p.ruolo !== 'maestro' || a.p.corso !== c.codice}<div class="note">
      Sola lettura · Scrive il Maestro del corso. {#if a.p.ruolo === 'maestro'}<a href="/?v=scheda">
          Torna al tuo corso
        </a>{/if}
    </div>{/if}
  {#if a.view === 'scheda'}<Spunti
      {a}
      ids={['protagonismo', 'brave', 'ruoli', 'po', 'restituzione']}
      titolo="Prima di scrivere: i requisiti"
      nota="Tocca per leggere la regola in due minuti."
    />{#key c.specialita[0]}<Sheet {a} {r} />{/key}
  {:else if a.view === 'capi'}
    <div class="panel form">
      <h2>
        Ne hai trovati {r.people.filter((p) => p.stato === 'Ci sta').length} su {c.capi_corso ??
          c.istanze * 2}
      </h2>
      <p>Servono due Capi per istanza. Potete iniziare a progettare già in due.</p>
      <p class="note">
        Nessun nome ancora? Aggiungi chi hai in mente anche solo come ipotesi: lo stato dice a che punto
        sei.
      </p>
      {#if a.p.ruolo === 'admin'}<a href="/?v=istanze">Gestisci istanze e iscritti →</a>{/if}
    </div>
    {#each [...r.people, ...(r.editable ? [null] : [])] as person (person?.id ?? 'new')}
      <form
        method="post"
        class="panel"
        use:editor={{
          auto: !!person && r.editable,
          base: r.versions['staff:' + person?.id],
          segue: true,
        }}
      >
        <input type="hidden" name="corso" value={c.codice} /><input
          type="hidden"
          name="id"
          value={person?.id ?? ''}
        />
        <fieldset disabled={!r.editable} class="form">
          <div class="row">
            <label>Nome e cognome<input name="nome" value={person?.nome ?? ''} /></label>
            <label>Sezione<input name="sezione" value={person?.sezione ?? ''} /></label>
            <label>Telefono<input name="telefono" type="tel" value={person?.telefono ?? ''} /></label>
            <label>Email<input name="email" type="email" value={person?.email ?? ''} /></label>
          </div>
          <div class="row">
            <label>
              Profilo<select name="profilo">
                {#each ['', 'Tecnico', 'Educativo', 'Misto'] as v}<option
                    selected={v === person?.profilo}
                  >
                    {v}
                  </option>{/each}
              </select>
            </label>
            <label>
              Stato<select name="stato">
                {#each states as v}<option selected={v === person?.stato}>{v}</option>{/each}
              </select>
            </label>
            <label>Note<input name="note" value={person?.note ?? ''} /></label>
          </div>
          <input type="hidden" name="action" value="staff" />
          <div class="row">
            <button class="btn sm">{person ? 'Salva' : '+ Aggiungi un Capo Corso'}</button>
            {#if person}<button class="btn alt sm danger" name="action" value="deleteStaff">
                Elimina
              </button>{/if}
          </div>
        </fieldset>
      </form>
    {/each}
  {:else if a.view === 'corso'}
    {@const next = nextStage(r.rows)}
    <details class="panel">
      <summary>Abstract · {r.sheet.titolo || 'Da scrivere'}</summary>
      <p class="note">
        Sono i campi dell’abstract, quelli che vedono i ragazzi e i Capi Reparto: qui in sola lettura,
        per controllare che la scheda sia coerente. Finiscono anche nel file Word.
      </p>
      <p>{r.sheet.cosa}</p>
      <p>{r.sheet.output}</p>
      <p>{c.specialita[0]} · {r.sheet.prova}</p>
      <p>{r.sheet.fisico} · {r.sheet.etichette?.join(' · ')}</p>
      <p>Per partecipare dovete: {r.sheet.capacita || '—'}</p>
      <p>Cosa mettere nello zaino: {r.sheet.portate || '—'}</p>
      <p>{r.sheet.specialita_collegate?.join(' · ')}</p>
      <ol>
        {#each r.sheet.domande_livello ?? [] as q}<li>{q}</li>{/each}
      </ol>
    </details>
    <Spunti
      {a}
      ids={['costruire', 'tecnica', 'protagonismo', 'brave', 'ruoli', 'restituzione', 'postura']}
      titolo="Mentre costruisci i momenti"
      nota="Lancio, sviluppo, conclusione: tocca per le regole."
    />
    <Planning {a} {r} bind:begin />
    {#if next && next.key !== 'abstract' && r.editable}
      {@const needs = missing(next.key, r.rows, r.agenda, r.items, r.plan, a.today)}
      {@const revision = r.rows.find((x) => x.tipo === next.key)}
      <form
        class="panel form"
        method="post"
        use:invio={({ cancel, formElement }) => {
          if (document.querySelector('form[data-unsaved],form[aria-busy]')) {
            cancel();
            formElement.querySelector('output')!.textContent =
              'Attendi il salvataggio delle modifiche prima di consegnare.';
          }
        }}
      >
        <h2>{next.label} · {dateLabel(next.date)}</h2>
        {#if revision}<p class="warning">Revisione richiesta · {revision.nota}</p>{/if}
        {#if needs.length}<p>Ancora da completare</p>
          <ul>
            {#each needs as need}<li>{need}</li>{/each}
          </ul>{/if}
        {#if next.key === 'congelato'}<p>
            Con la consegna si bloccano tutte le modifiche al corso.
          </p>{/if}
        <input type="hidden" name="corso" value={c.codice} /><input
          type="hidden"
          name="tipo"
          value={next.key}
        />
        <output></output><button class="btn" disabled={!!needs.length} name="action" value="deliver">
          {revision ? 'Consegno di nuovo' : next.button}
        </button>
      </form>
    {/if}
  {:else}
    {@const b = r.limit}
    <section class="panel form">
      <h2 class="h2">Quanto hai a disposizione</h2>
      <div class="bdhead">
        <div><small>A RAGAZZO</small><b>{euro(b?.per_ragazzo)}</b></div>
        <div><small>PER ISTANZA</small><b>{euro(b?.per_istanza)}</b></div>
        <div><small>TETTO DEL CORSO</small><b class="emphasis">{euro(b?.tetto)}</b></div>
      </div>
      {#if b?.tetto == null}<p class="note">Per questo corso non c'è un budget assegnato.</p>{/if}
      <p class="note">
        Il tetto copre tutte le istanze per {c.giorni} giorni · {Number(
          (((c.ragazzi_per_istanza * (c.capi_corso ?? c.istanze * 2)) / 2) * c.giorni).toFixed(1),
        ).toLocaleString('it-IT')} presenze.
      </p>
      {#if b && (b.incluso.length || b.escluso.length)}<details>
          <summary>Cosa c’è da sapere sul tetto</summary>
          {#if b.incluso.length}<p>Incluso · {b.incluso.join(' · ')}</p>{/if}{#if b.escluso.length}<p>
              Escluso · {b.escluso.join(' · ')}
            </p>{/if}
        </details>{/if}
    </section>
    <section class="panel form">
      <div class="bdhead">
        <div><small>PREVISTO</small><b>{euro(total)}</b></div>
        {#if b?.tetto != null}<div>
            <small>DISPONIBILE</small><b class:warning={total > b.tetto}>{euro(b.tetto - total)}</b>
          </div>{/if}
      </div>
      {#if b?.tetto != null && total > b.tetto}<p class="warning">
          I materiali superano il tetto di {euro(total - b.tetto)}. Parlane con il Responsabile prima di
          comprare.
        </p>{/if}
      {#if r.items.some((m) => m.nome.trim() && !m.da_casa && m.costo_unitario == null)}<p>
          Il previsto è parziale. Mancano alcuni costi.
        </p>{/if}
      {#each r.items.filter((m) => m.nome.trim() && !m.da_casa) as m}
        {@const v = cost(m, c)}
        <div class="item">
          {m.nome} · {v.total} pezzi <b>{v.euro == null ? 'Costo mancante' : euro(v.euro)}</b>
        </div>
      {/each}
      {#if !r.items.some((m) => m.nome.trim() && !m.da_casa)}<p class="note">
          Ancora niente: i materiali che inserisci in «Il corso» compaiono qui con il loro costo.
        </p>{/if}
      <p class="note">Per aggiungere o cambiare un materiale vai in «Il corso».</p>
      <a href={'/?v=corso&c=' + c.codice}>Materiali del corso →</a>
    </section>
  {/if}
{:else}<p>Nessun corso da mostrare.</p>{/if}
