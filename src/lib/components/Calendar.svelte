<script lang="ts">
  import NumeriAdmin from './NumeriAdmin.svelte';
  import type { Dashboard } from '../server/dashboard';
  import { dateLabel, clock } from '../domain';
  let { a }: { a: Dashboard } = $props();
</script>

{#if a.view === 'riunioni'}
  <h1 class="display h1">Le riunioni</h1>
  <p class="note">
    Calendario, ordini del giorno e attività sono proposte di lavoro: come impostare in modo proficuo lo
    staff e il lavoro di squadra lo decidete voi. Restano reali le scadenze delle consegne e i sei
    requisiti non negoziabili. Le riunioni non hanno una data, le scadenze sì: sono nel calendario.
    Clicca una riunione per aprirla.
  </p>
  {#each a.meetings as m}
    {@const agenda = a.activities.filter((v) => v.riunione_id === m.id)}
    <details class="panel form" id={'meeting-' + m.id}>
      <summary>{m.titolo} · {m.durata_min} min</summary>
      <span class="kicker">
        {m.data || !m.entro ? '' : 'Entro '}
        {dateLabel(m.data ?? m.entro)} · {m.luogo ?? ''} · {m.durata_min} min
      </span>

      <b>{m.obiettivo ?? ''}</b>
      {#if m.prima}<h3>A casa, prima</h3>
        <ul>
          {#each m.prima.split('\n').filter((x) => x.trim()) as line}<li>{line}</li>{/each}
        </ul>{/if}
      <h3>Scaletta consigliata · {agenda.reduce((sum, x) => sum + (x.durata_min || 10), 0)} minuti</h3>
      {#each agenda as item, i}
        {@const start = agenda.slice(0, i).reduce((n, x) => n + (x.durata_min || 10), 0)}
        <details class="item">
          <summary>+{clock(start)} · {item.titolo || item.testo} · {item.durata_min || 10} min</summary>
          {#if item.titolo}<p>{item.testo}</p>{/if}
          {#if item.come}<ol>
              {#each item.come.split('\n').filter((x) => x.trim()) as step}<li>{step}</li>{/each}
            </ol>{/if}
          {#if item.esce}<p>Risultato · {item.esce}</p>{/if}
        </details>
      {/each}
      {#each [['Cosa puoi chiedere', m.chiedi], ['A casa, dopo', m.dopo]] as [title, v]}{#if v}<h3>
            {title}
          </h3>
          <ul>
            {#each v.split('\n').filter((x) => x.trim()) as line}<li>{line}</li>{/each}
          </ul>{/if}{/each}
      {#each [['Attesi', m.attesi], ['Se non succede', m.se_non_succede], ['Verso', m.verso], ['Note', m.note]] as [title, v]}{#if v}<div>
            <b>{title}</b> · {v}
          </div>{/if}{/each}
    </details>{:else}<p>Nessuna riunione.</p>{/each}
{:else if a.view === 'calendario'}
  <h1 class="display h1">Il calendario</h1>
  {#each a.dates as d, i}
    {#if d.data.slice(0, 7) !== a.dates[i - 1]?.data.slice(0, 7)}<h2 class="h2">
        {new Date(d.data + 'T12:00:00Z').toLocaleString('it-IT', { month: 'long', year: 'numeric' })}
      </h2>{/if}
    <span class="kicker" class:positive={d.tipo === 'evento'} class:emphasis={d.tipo === 'scadenza'}>
      {d.tipo}
    </span>
    <section class="panel form" class:muted={(d.data_fine ?? d.data) < a.today}>
      <span class="kicker">
        {dateLabel(d.data)}
        {d.data_fine ? '– ' + dateLabel(d.data_fine) : ''}
        {d.confermata ? '' : '· da confermare'} · {d.per_ambito ?? ''}
      </span>
      <h2>{d.titolo}</h2>
      {#if d.descrizione}<p>{d.descrizione}</p>{/if}
      {#if d.riunione_id}<a href={'/?v=riunioni#meeting-' + d.riunione_id}>Vai alla riunione</a>{/if}
    </section>
  {:else}<p>Nessuna scadenza.</p>{/each}
{:else}
  <h1 class="display h1">I numeri del campo</h1>
  <NumeriAdmin {a} />
  {@const fig = (k: string) =>
    (a.figures.find((f) => f.chiave === k)?.valore ?? 0).toLocaleString('it-IT')}
  <div class="grid3">
    {#each [...new Set(a.arc.map((c) => c.ambito))] as area}
      {@const group = a.arc.filter((c) => c.ambito === area)}
      <article class="panel form">
        <h2>{area}</h2>
        <b>
          {Math.round(group.reduce((n, c) => n + c.ragazzi_per_istanza * c.istanze, 0))} ragazzi al giorno
        </b>
        <p class="note">
          Capienza delle istanze. Domanda attesa: {fig('ragazzi_ambito_giorno')} ragazzi, {fig(
            'pattuglie_ambito_giorno',
          )} pattuglie, {fig('reparti_eq_ambito_giorno')} reparti.
        </p>
        <p>
          {group.length} corsi · {group.reduce((n, c) => n + c.istanze, 0)} istanze · {group.reduce(
            (n, c) => n + (c.capi_corso ?? c.istanze * 2),
            0,
          )} Capi Corso
        </p>
      </article>
    {/each}
  </div>
  {#each [...new Set(a.figures.map((f) => f.gruppo))] as group}
    <h2>{group}</h2>
    <div class="grid3">
      {#each a.figures.filter((f) => f.gruppo === group) as f}
        <div class="panel">
          <span class="kicker">{f.etichetta}</span>
          <h2>{f.valore?.toLocaleString('it-IT') ?? ''}</h2>
          {#if f.nota}<p class="note">{f.nota}</p>{/if}
        </div>{/each}
    </div>
  {/each}
  <section class="panel scroll">
    <table>
      <thead>
        <tr>
          <th>Corso</th><th>Istanze</th><th>Ragazzi / istanza</th><th>Pattuglie / istanza</th><th>
            Presenze
          </th><th>Ore</th><th>Capi Corso</th><th>CR</th><th>Esterni</th>
        </tr>
      </thead>
      <tbody>
        {#each a.arc as c}
          <tr>
            <td>{c.codice} · {c.nome}</td><td>{c.istanze} {c.jolly ? '· jolly' : ''}</td><td>
              {c.ragazzi_per_istanza}
            </td><td>{c.pattuglie_per_istanza}</td>
            <td>{Math.round(c.istanze * c.giorni * c.ragazzi_per_istanza)}</td>
            <td>
              {c.istanze * c.giorni * (a.figures.find((f) => f.chiave === 'ore_giorno')?.valore ?? 6)}
            </td>
            <td>{c.capi_corso}</td><td>{c.posti_cr_turno}</td><td>{c.esterni_necessari}</td>
          </tr>{/each}
      </tbody>
    </table>
  </section>
{/if}
