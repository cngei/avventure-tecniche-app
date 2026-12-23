<script lang="ts">
  import { invio } from '../forms';
  import type { Dashboard } from '../server/dashboard';
  import Reviews from './Reviews.svelte';
  import Instances from './Instances.svelte';
  import { euro, states, stages, properCase, roleLabel } from '../domain';
  let { a }: { a: Dashboard } = $props();
</script>

{#if a.view === 'persone'}
  <h1 class="display h1">Le persone</h1>
  {#each [false, true] as ok}
    <h2 class="h2">
      {ok ? 'A bordo' : 'In attesa di un ruolo'} · {a.people.filter((p) => p.approvato === ok).length}
    </h2>
    {#each a.people.filter((p) => p.approvato === ok) as p (p.user_id)}
      <article class="panel form">
        <div>
          <b>
            {[properCase(p.nome) + ' ' + properCase(p.cognome), properCase(p.sezione)]
              .filter(Boolean)
              .join(' · ')}
          </b>
          <p class="note">{p.email} · {p.telefono ?? ''}</p>
          <span class="kicker">
            {p.ruolo === 'admin'
              ? roleLabel('admin', null, null, null, p.titolo) + ' · Keycloak'
              : p.ruolo
                ? roleLabel(
                    p.ruolo,
                    p.ambito,
                    p.corso,
                    a.arc.find((c) => c.codice === p.corso)?.nome,
                    p.titolo,
                  )
                : p.revocato
                  ? 'Revocato'
                  : 'In attesa'}
          </span>
        </div>
        {#if a.p.ruolo === 'admin' && (p.ruolo || p.approvato)}
          <form method="post" class="row" use:invio data-tieni>
            <input type="hidden" name="id" value={p.user_id} /><input
              type="hidden"
              name="action"
              value="title"
            />
            <label>
              Titolo in rubrica<input
                name="titolo"
                maxlength="60"
                value={p.titolo ?? ''}
                placeholder={p.ruolo ? roleLabel(p.ruolo) : 'Titolo'}
              />
            </label>
            <button class="btn sm">Salva titolo</button>
          </form>
        {/if}
        {#if a.p.ruolo === 'admin' && p.user_id !== a.p.user_id && p.ruolo !== 'admin'}
          <form method="post" class="row" use:invio>
            <input type="hidden" name="id" value={p.user_id} /><input
              type="hidden"
              name="action"
              value="manage"
            />
            {#if ok}<button
                class="btn alt sm danger"
                name="decision"
                value="revoke"
                onclick={(e) => {
                  if (!confirm('Liberare il ruolo?')) e.preventDefault();
                }}
              >
                Libera ruolo
              </button>
            {:else}
              <label>
                Ruolo<select required name="role">
                  <option value="">Scegli</option><option value="maestro">Maestro</option><option
                    value="ambito"
                  >
                    Responsabile di Contesto
                  </option><option value="settore">Settore</option>
                </select>
              </label>
              <label>
                Contesto<select name="area">
                  <option value="">
                    Per Responsabile
                  </option>{#each [...new Set(a.arc.map((c) => c.ambito))] as v}<option>
                      {v}
                    </option>{/each}
                </select>
              </label>
              <label>
                Corso<select name="course">
                  <option value="">Per Maestro</option>{#each a.arc.filter((c) => !c.taken) as c}<option
                      value={c.codice}
                    >
                      {c.codice} · {c.nome}
                    </option>{/each}
                </select>
              </label>
              <button class="btn sm" name="decision" value="approve">Assegna ruolo</button>
            {/if}
          </form>{/if}
      </article>
    {/each}{/each}
{:else if a.view === 'istanze'}<Instances {a} />{:else}
  <h1 class="display h1">Il cruscotto</h1>
  <div class="row">
    {#each [['Corsi presi', a.courses.filter((c) => c.taken).length], ['Abstract consegnati', a.courses.filter((c) => c.stamps.abstract).length], ['Spesa prevista', euro(a.stats.reduce((n, s) => n + s.sum, 0))]] as [k, v]}
      <div class="panel grow">
        <span class="kicker">{k}</span>
        <h2>{v}</h2>
      </div>{/each}
  </div>
  <Reviews {a} />
  <p class="note">Le 6 consegne · {stages.map((s) => s.label).join(' · ')}</p>
  <h2 class="h2">Tutti i corsi</h2>
  {#each [...new Set(a.courses.map((c) => c.ambito))] as area}
    <h3 class="kicker">{area}</h3>
    <div class="grid3">
      {#each a.courses.filter((c) => c.ambito === area) as c}
        {@const row = a.stats.find((x) => x.code === c.codice)!}
        <article class="panel form">
          <a href={'/?v=corso&c=' + c.codice}><h3>{c.codice} · {c.nome}</h3></a>
          <p>{c.details?.maestro || 'Senza Maestro'}</p>
          <p class="positive">{c.total} consegne su 6</p>
          <a href={'/?v=scheda&c=' + c.codice}>
            Abstract · {c.stamps.abstract
              ? 'consegnato'
              : c.stato === 'in_corso'
                ? 'in corso'
                : 'da iniziare'}
          </a>
          <a href={'/?v=capi&c=' + c.codice}>
            Capi Corso · {c.details?.staff}/{c.capi_corso ?? 2 * c.istanze}
          </a>
          <p>{c.details?.moments} momenti · {c.details?.plan ? 'Piano B pronto' : 'Manca il Piano B'}</p>
          <a href={'/?v=budget&c=' + c.codice} class:warning={row.limit != null && row.sum > row.limit}>
            Previsto {euro(row.sum)} · tetto {euro(row.limit)}
          </a>
          {#if c.collisions.length}<p class="warning">
              Prova in comune con {c.collisions.join(', ')}
            </p>{/if}
          <a download href={'/scheda/' + c.codice}>Scarica la scheda Word ↓</a>
        </article>
      {/each}
    </div>
  {/each}
  <section class="panel">
    <h2 class="h2">Ricerca dei Capi Corso</h2>
    <div class="row">
      {#each states as s}<p>
          {s} · {a.stats.flatMap((row) => row.staff).filter((v) => v === s).length}
        </p>{/each}
    </div>
  </section>
{/if}
