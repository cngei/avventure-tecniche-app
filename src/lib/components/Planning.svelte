<script lang="ts">
  import Requirements from './Requirements.svelte';
  import { invio } from '../forms';
  import { avvisi } from '../avvisi';
  import { orfane, testo, togliBozza } from '../bozze';
  import { onMount } from 'svelte';
  import Materiale from './Materiale.svelte';
  import { timeline, timetable, clock, dayBounds, cost, euro } from '../domain';
  import type { Dashboard } from '../server/dashboard';
  import Moment from './Moment.svelte';
  let {
    a,
    r,
    begin = $bindable(),
  }: { a: Dashboard; r: NonNullable<Dashboard['course']>; begin: string } = $props();
  let c = $derived(r.c);
  // Rinominando un materiale l'ordine alfabetico cambia: spostarlo sotto le mani di chi scrive gli
  // toglierebbe il cursore. Ognuno resta dov'è finché la pagina è aperta, i nuovi vanno in fondo.
  const posti = new Map<string, number>();
  const materiali = $derived.by(() => {
    for (const m of r.items) if (!posti.has(m.id)) posti.set(m.id, posti.size);
    return [...r.items].sort((x, y) => posti.get(x.id)! - posti.get(y.id)!);
  });
  // Allo stesso modo un momento passa nell'altro blocco solo quando si smette di scriverci.
  let giro = $state(0);
  const mostrati = new Map<string, string>();
  const blocchi = $derived.by(() => {
    void giro;
    for (const m of r.agenda) {
      const box = mostrati.has(m.id) ? document.getElementById('momento-' + m.id) : null;
      const inUso =
        box?.contains(document.activeElement) || box?.querySelector('[data-unsaved],[aria-busy]');
      if (!inUso) mostrati.set(m.id, m.blocco);
    }
    return new Map(mostrati);
  });
  // Un momento eliminato altrove non ha più un modulo dove rimettere ciò che era rimasto scritto.
  onMount(() => {
    if (!r.editable) return;
    const perse = [
      ...orfane(
        c.codice + ':moment:',
        r.agenda.map((m) => m.id),
      ),
      ...orfane(
        c.codice + ':material:',
        r.items.map((m) => m.id),
      ),
    ];
    for (const bozza of perse)
      avvisi.set(bozza, {
        testo: 'Una voce eliminata aveva un testo non salvato: copialo da qui, se ti serve.',
        copia: testo(bozza.stato),
        azioni: [
          {
            nome: 'Fatto, chiudi',
            fai() {
              togliBozza(bozza.chiave);
              avvisi.delete(bozza);
            },
          },
        ],
      });
    return () => perse.forEach((b) => avvisi.delete(b));
  });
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
  {@const rows = r.agenda.filter((m) => blocchi.get(m.id) === block)}
  <h2 class="h2">
    {block === 'mattino' ? 'Mattino' : 'Pomeriggio'} · {rows.reduce((n, x) => n + x.durata_min, 0)} min
  </h2>
  {#each rows as m, i (m.id)}
    <Moment
      {m}
      uscito={() => giro++}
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
{#each [...materiali, ...(r.editable ? [null] : [])] as m (m?.id ?? 'new')}
  <Materiale {m} {r} />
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
