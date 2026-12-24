<script lang="ts">
  import type { Dashboard } from '../server/dashboard';
  import { islands } from '../islands';
  import map from '../assets/map.svg';
  import { dateLabel, stages, nextStage } from '../domain';
  let { a }: { a: Dashboard } = $props();
  let selected = $state('');
  const mine = $derived(a.arc.find((c) => c.codice === a.p.corso));
  const current = $derived(a.arc.find((c) => c.codice === selected) ?? mine ?? a.arc[0]);
  const meeting = $derived(a.meetings.find((m) => (m.entro ?? m.data ?? '') >= a.today));
</script>

<div class="hero">
  <div>
    <p class="kicker">Campo Nazionale · 2027</p>
    <h1 class="display h1">
      {a.view === 'isola' ? 'L’isola delle' : 'I tuoi'}
      <span class="emphasis">{a.view === 'isola' ? 'tecniche' : 'approdi'}</span>
    </h1>
  </div>
  <div class="stat panel">
    <b class="positive">
      {mine ? mine.total : a.arc.filter((c) => c.stamps.abstract).length}<small>
        / {mine ? 6 : a.arc.length}
      </small>
    </b><span>{mine ? 'approdi timbrati' : 'abstract consegnati'}</span>
  </div>
</div>
{#if a.view === 'isola'}
  <div class="atlas">
    <section class="panel">
      <div class="mapbox">
        <img src={map} alt="Arcipelago" />
        {#each islands as island}
          <span
            class="zone"
            style:left={island.zx + '%'}
            style:top={island.zy + '%'}
            style:color={island.col}
          >
            {island.k.toUpperCase()}
          </span>
          {#each island.off as offset, i}
            {@const c = a.arc.find((c) => c.codice === island.pre + (i + 1))}
            {#if c}
              <a
                class="pin"
                class:me={c.codice === a.p.corso}
                title={c.codice + ' · ' + c.nome}
                aria-label={c.codice + ' · ' + c.nome}
                style:left={(island.cx + offset[0]) / 8 + '%'}
                style:top={(island.cy + offset[1]) / 5.2 + '%'}
                style:color={c.stamps.abstract ? 'white' : island.col}
                style:background={c.stamps.abstract ? island.col : 'white'}
                style:border={'2px ' +
                  (c.stato === 'in_corso' || c.stamps.abstract ? 'solid ' : 'dashed ') +
                  island.col}
                onmouseenter={() => (selected = c.codice)}
                onfocus={() => (selected = c.codice)}
                href={a.p.ruolo === 'ambito' && a.p.ambito !== c.ambito
                  ? '#elenco'
                  : '/?v=scheda&c=' + c.codice}
              >
                {i + 1}
              </a>
            {/if}
          {/each}{/each}
      </div>
      <p class="note map-key">
        <span>● Consegnata</span><span>○ In progettazione</span><span>◌ Non iniziata</span>
      </p>
      <details id="elenco">
        <summary>Elenco dei corsi</summary>
        <div class="list">
          {#each a.p.ruolo === 'ambito' ? a.courses : a.arc as c}<a href={'/?v=scheda&c=' + c.codice}>
              {c.codice} · {c.nome}
            </a>{/each}
        </div>
      </details>
    </section>
    <aside class="form">
      {#if current}<div class="panel selected-course">
          <div class="kicker">{current.ambito} · {current.codice}</div>
          <h2>{current.nome}</h2>
          <p class="note">
            {current.taken ? 'Maestro a bordo' : 'Senza Maestro'} · {current.total}/6 timbri
          </p>
        </div>{/if}
      <p class="note">
        Il lavoro è diviso in sei consegne e ogni consegna ha il suo timbro. Quando una parte è pronta,
        premi «Consegno». Il timbro si accende e il tuo Responsabile di Contesto riceve una mail.
      </p>
      <a class="kicker" href="/?v=calendario">Le prossime tappe →</a>
      <section class="scad">
        {#each a.dates.filter((d) => (d.data_fine || d.data) >= a.today).slice(0, 5) as d, i}
          <div class:first={i === 0}>
            <small>{dateLabel(d.data)} {d.confermata ? '' : '· da confermare'}</small><b>{d.titolo}</b>
          </div>
        {:else}<p class="note">Nessuna scadenza in programma.</p>{/each}
      </section>
    </aside>
  </div>
  {#if meeting}<a class="panel" href="/?v=riunioni">
      Prossima riunione · {dateLabel(meeting.entro ?? meeting.data)} · {meeting.titolo}
    </a>{/if}
{/if}
{#if mine}
  {@const next = nextStage(a.deliveries)}
  <section class="panel form">
    <h2 class="h2">Gli approdi di {mine.codice} · {mine.nome}</h2>
    <div class="stamps">
      {#each stages as s, i}
        {@const row = a.deliveries.find((r) => r.tipo === s.key)}
        {@const on = mine.stamps[s.key]}
        <a class="stamp" class:done={on} href={'/?v=' + s.view}>
          <i>{on ? '✓' : i + 1}</i><b>{s.label}</b>
          <small>
            {row?.stato === 'revisione'
              ? 'Da rivedere'
              : row?.stato === 'consegnata'
                ? 'In lettura'
                : on
                  ? 'Completato'
                  : dateLabel(s.date)}
          </small>
        </a>
      {/each}
    </div>
    {#each a.deliveries.filter((r) => r.nota) as d}
      <p class:warning={d.stato === 'revisione'}>
        <b>{stages.find((s) => s.key === d.tipo)?.label}</b> · {d.nota}
      </p>
    {/each}
    {#if next}<a href={'/?v=' + next.view}>
        Prossima consegna · {next.label} entro {dateLabel(next.date)} →
      </a>{/if}
    {#if !mine.stamps.squadra}<a href="/?v=capi">
        Capi Corso trovati: {mine.details?.staff} su {mine.capi_corso ?? mine.istanze * 2}. Per
        cominciare a progettare ne bastano due.
      </a>{/if}
    <a href={'/scheda/' + mine.codice} download>Scarica la scheda Word</a>
  </section>
{/if}
