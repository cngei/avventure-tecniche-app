<script lang="ts">
  import Requirements from './Requirements.svelte';
  import { editor, invio } from '../forms';
  import { timeline, timetable, clock, dayBounds, cost, euro } from '../domain';
  import type { Dashboard } from '../server/dashboard';
  import Moment from './Moment.svelte';
  let {
    a,
    r,
    begin = $bindable(),
  }: { a: Dashboard; r: NonNullable<Dashboard['course']>; begin: string } = $props();
  let c = $derived(r.c);
  let times = $derived(timeline(r.agenda, c.ambito, begin));
  let totals = $derived.by(() => {
    const groups = new Map<string, { name: string; per: number; total: number; euro: number | null }>();
    for (const m of r.items) {
      const name =
        m.nome.trim() +
        (m.da_casa ? ' · da casa' : '') +
        ' · ' +
        (m.riutilizzabile ? 'riutilizzabile' : m.di_recupero ? 'di recupero' : 'monouso');
      const key = name.toLowerCase();
      const prev = groups.get(key);
      const row = cost(m, c);
      if (prev) {
        prev.per += row.per;
        prev.total += row.total;
        prev.euro = prev.euro == null || row.euro == null ? null : prev.euro + row.euro;
      } else groups.set(key, { name, ...row });
    }
    return [...groups.values()];
  });
</script>

<section class="panel form">
  <h2 class="h2">La giornata tipo · {c.ambito}</h2>
  <p class="note">
    {c.istanze} istanze in parallelo · {c.giorni} giorni · {c.ragazzi_per_istanza} ragazzi per istanza<br
    />
    {clock(dayBounds(c.ambito).start)}–{clock(dayBounds(c.ambito).end)} · Pausa pranzo dalle 12:00 alle 13:30
    {#if c.ambito === 'Crocevia'}
      · Partenza alle 09:00, rientro dopo le 17:30{/if}
  </p>
  {#if c.ambito === 'Avamposto'}
    <p class="note">
      <strong>Il termine delle 16:30 è vincolante e non si può sforare:</strong> dopo i ragazzi devono spostarsi
      per le attività successive (Agorà). Il time table deve chiudersi entro quell'ora.
    </p>
  {/if}
  <label>
    Inizio giornata · anteprima su questo dispositivo<input
      type="time"
      value={begin || clock(dayBounds(c.ambito).start)}
      onchange={(e) => {
        begin = e.currentTarget.value;
        try {
          localStorage.setItem('at_dstart_' + c.codice, begin);
        } catch {
          /* optional preference */
        }
      }}
    />
  </label>
  <h2 class="h2">Il time table del corso</h2>
  <p class="note">
    {r.agenda.length
      ? 'Si compone da solo mentre aggiungi i momenti, dentro gli orari fissi. In rosso quello che non li rispetta.'
      : 'Quando aggiungi i momenti, qui compare il time table della giornata.'}
  </p>
  <div class="list">
    {#each timetable(r.agenda, c.ambito, begin) as t}
      <div class="item">
        <b>{clock(t.start)}–{clock(t.end)}</b><span>
          {t.title}{t.leader ? ' · ' + t.leader : ''}
        </span><strong class="warning">
          {t.warning}
        </strong>
      </div>
    {/each}
  </div>
  <a href="/?v=spunti" target="_blank" rel="noreferrer">Spunti per le attività ↗</a>
</section>
{#each ['mattino', 'pomeriggio'] as block}
  {@const rows = r.agenda.filter((m) => m.blocco === block)}
  <h2 class="h2">
    {block === 'mattino' ? 'Mattino' : 'Pomeriggio'} · {rows.reduce((n, x) => n + x.durata_min, 0)} min
  </h2>
  {#each rows as m, i (m.id)}
    <Moment
      {m}
      base={r.versions['moment:' + m.id]}
      first={!i}
      last={i === rows.length - 1}
      editable={r.editable}
      start={times[r.agenda.findIndex((x) => x.id === m.id)].start}
    />
  {/each}
  {#if r.editable}
    <form method="post" use:invio>
      <input type="hidden" name="corso" value={c.codice} /><input
        type="hidden"
        name="blocco"
        value={block}
      />
      <button class="btn" name="action" value="addMoment">+ Aggiungi un momento · {block}</button>
    </form>
  {/if}
{/each}
<h2 class="h2">Materiali del corso</h2>
<p class="note">
  Valgono per tutto il corso, non per un momento solo. Quantità per <b>una</b> istanza. Metti il link dove
  si compra (anche Amazon) e il costo di un pezzo: i totali li calcola l’app. Se un materiale lo portano i
  ragazzi da casa, spunta la casella: non entra nel budget.
</p>
<p class="note">
  Da casa arriva solo quello che è scritto in «Cosa mettere nello zaino» nell’abstract:
  <b>{r.sheet.portate || 'non ancora scritto'}</b>. Dopo l’Ok all’abstract puoi togliere un oggetto
  dall’elenco, ma non aggiungerne: se ti serve altro, lo procura il corso con il suo budget.
</p>
{#if !r.items.length}<p class="note">Nessun materiale: se non serve niente, va bene così.</p>{/if}
{#each [...r.items, ...(r.editable ? [null] : [])] as m (m?.id ?? 'new')}
  <form
    method="post"
    use:editor={{ auto: !!m && r.editable, base: r.versions['material:' + m?.id], segue: true }}
    class="panel"
  >
    <input type="hidden" name="corso" value={c.codice} /><input
      type="hidden"
      name="id"
      value={m?.id ?? ''}
    /><input type="hidden" name="action" value="material" />
    <fieldset disabled={!r.editable} class="form">
      <div class="row">
        <label>Materiale<input name="nome" value={m?.nome ?? ''} required /></label>
        <label>
          Quantità<input name="quantita" inputmode="decimal" required value={m?.quantita ?? 1} />
        </label>
        <label>
          Base<select name="base">
            <option value="in_tutto">In tutto</option><option
              value="per_persona"
              selected={m?.base === 'per_persona'}
            >
              Per ragazzo
            </option><option value="per_pattuglia" selected={m?.base === 'per_pattuglia'}>
              Per pattuglia
            </option>
          </select>
        </label>
        <label>
          Natura<select name="natura">
            <option value="monouso">Monouso</option><option
              value="riutilizzabile"
              selected={m?.riutilizzabile}
            >
              Riutilizzabile
            </option><option value="di_recupero" selected={m?.di_recupero}>Di recupero</option>
          </select>
        </label>
      </div>
      <div class="row">
        <label class="pick">
          <input type="checkbox" name="da_casa" checked={m?.da_casa} />Lo portano i ragazzi da casa · a
          carico dei ragazzi: non entra nel budget
        </label>
        <label>Link per l’acquisto<input type="url" name="link" value={m?.link ?? ''} /></label>
        <label class="unit-cost">
          € a pezzo<input inputmode="decimal" name="costo_unitario" value={m?.costo_unitario ?? ''} />
        </label>
      </div>
      <div class="row">
        <button class="btn sm">{m ? 'Salva' : '+ Aggiungi materiale'}</button>
        {#if m}<button class="btn alt sm danger" name="action" value="deleteMaterial" formnovalidate>
            Elimina
          </button>{/if}
      </div>
    </fieldset>
  </form>
{/each}
<section class="panel scroll">
  <h2 class="h2">Totali per tutto il campo</h2>
  <p class="note">
    Riutilizzabile = serve una volta per istanza. Monouso, di recupero e il resto si rinnovano ogni
    giorno ({c.giorni}).
  </p>
  {#if !totals.length}<p class="note">
      Quando aggiungi i materiali, qui compaiono i totali per tutto il campo.
    </p>{/if}
  <table>
    <thead><tr><th>Materiale</th><th>Per istanza</th><th>Totale</th><th>Costo</th></tr></thead><tbody>
      {#each totals as m}<tr>
          <td>{m.name}</td><td>{m.per}</td><td>{m.total}</td><td>{euro(m.euro)}</td>
        </tr>{/each}
    </tbody>
  </table>
</section>
<Requirements {a} {r} />
