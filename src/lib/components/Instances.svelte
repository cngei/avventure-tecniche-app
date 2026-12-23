<script lang="ts">
  import { invio } from '../forms';
  import type { Dashboard } from '../server/dashboard';
  import { euro } from '../domain';
  let { a }: { a: Dashboard } = $props();
  const figures = $derived(Object.fromEntries(a.figures.map((f) => [f.chiave, f.valore])));
  const min = $derived(figures.ragazzi_min_istanza || 25),
    max = $derived(figures.ragazzi_max_istanza || 35);
  const places = $derived(a.courses.reduce((n, c) => n + c.istanze * c.ragazzi_per_istanza, 0));
  const actual = $derived(a.courses.filter((c) => c.ragazzi_iscritti != null));
</script>

<h1 class="display h1">Istanze e iscritti</h1>
<section class="panel form">
  <h2>{a.courses.reduce((n, c) => n + c.istanze, 0)} istanze · {Math.round(places)} posti al giorno</h2>
  <p>
    {actual.length} corsi su {a.courses.length} con iscritti reali · {Math.round(
      actual.reduce((n, c) => n + c.ragazzi_iscritti! / c.giorni, 0),
    )} assegnati al giorno
    {#if a.p.ruolo !== 'ambito'}su {figures.ragazzi_at_giorno ?? ''} attesi{/if}
  </p>
  <p>
    {a.courses.reduce((n, c) => n + (c.capi_corso ?? c.istanze * 2), 0)} Capi Corso · {a.courses.reduce(
      (n, c) => n + (c.posti_cr_turno ?? 0),
      0,
    )} CR per turno · un adulto ogni {figures.rapporto_adulti ?? 7} ragazzi.
  </p>
  <p class="note">
    Tra {min} e {max} ragazzi per istanza. Lascia vuoto il numero di iscritti per tornare alla distribuzione
    equa.
  </p>
</section>
{#each [...new Set(a.courses.map((c) => c.ambito))] as area}
  <h2>{area}</h2>
  {#each a.courses.filter((c) => c.ambito === area) as c (c.codice)}
    {@const daily = (c.ragazzi_iscritti ?? 0) / c.giorni}
    {@const lo = Math.max(1, Math.ceil(daily / max))}
    {@const hi = Math.max(lo, Math.min(16, Math.floor(daily / min)))}
    {@const ideal = Math.min(hi, Math.max(lo, Math.round(daily / ((min + max) / 2))))}
    {@const balanced = c.ragazzi_per_istanza >= min && c.ragazzi_per_istanza <= max}
    <form method="post" class="panel form" use:invio data-tieni>
      <input type="hidden" name="corso" value={c.codice} />
      <h3>
        {c.codice} · {c.nome} ·
        <span class:positive={balanced} class:warning={!balanced}>
          {balanced ? 'In equilibrio' : c.ragazzi_per_istanza < min ? 'Poco pieno' : 'Troppo pieno'}
        </span>
      </h3>
      <fieldset disabled={a.p.ruolo !== 'admin' || c.stamps.congelato} class="row">
        <label>
          Istanze<input type="number" min="1" max="16" required name="istanze" value={c.istanze} />
        </label>
        <label>
          Ragazzi iscritti al corso<input
            type="number"
            min="0"
            name="iscritti"
            placeholder="Equa quota"
            value={c.ragazzi_iscritti ?? ''}
          />
        </label>
        {#if daily && lo <= 16 && !balanced}<button
            type="button"
            class="btn alt sm"
            onclick={(e) => {
              (e.currentTarget.form!.elements.namedItem('istanze') as HTMLInputElement).value =
                String(ideal);
            }}
          >
            Porta a {ideal} istanze
          </button>{/if}
        <button class="btn sm" name="action" value="instances">Salva</button>
      </fieldset>
      {#if c.stamps.congelato}<p>Corso congelato</p>{/if}
      {#if c.ragazzi_iscritti != null}<p>
          {lo > 16
            ? 'Capienza insufficiente anche con 16 istanze'
            : 'Istanze consigliate da ' + lo + ' a ' + hi}
        </p>{/if}
      <p>
        {c.ragazzi_per_istanza} ragazzi per istanza · {c.capi_corso ?? c.istanze * 2} Capi · {c.posti_cr_turno ??
          0} CR · {c.esterni_necessari ?? 0} esterni · tetto {euro(
          a.stats.find((s) => s.code === c.codice)?.limit,
        )}
      </p>
    </form>
  {/each}
{/each}
