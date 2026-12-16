<script lang="ts">
  import type { Dashboard } from '../server/dashboard';
  import { norm } from '../domain';
  import sfe from '../assets/sfe.json';
  import { untrack } from 'svelte';
  let { a }: { a: Dashboard } = $props();
  let q = $state(''),
    area = $state(''),
    type = $state(''),
    mine = $state(untrack(() => ['maestro', 'ambito'].includes(a.p.ruolo ?? '')));
  const skills: Record<
    string,
    { sapere: string[]; fare: string[]; essere: string[]; derivato?: boolean }
  > = Object.fromEntries(Object.entries(sfe).map(([k, v]) => [norm(k), v]));
  function linked(name: string) {
    return a.arc.filter((c) => [...c.specialita, ...c.links].some((l) => norm(l) === norm(name)));
  }
</script>

{#if a.view === 'po'}
  <h1 class="display h1">Le prove PO</h1>
  <p class="note">
    Servono per scegliere la specialità giusta e capire che cosa deve portarsi a casa un ragazzo.
  </p>
  <div class="row">
    <label>Cerca nelle prove<input type="search" bind:value={q} /></label>
    <label>
      Area<select bind:value={area}>
        <option value="">Tutte</option>{#each [...new Set(a.specs.map((s) => s.area))] as v}<option>
            {v}
          </option>{/each}
      </select>
    </label>
    <label>
      Tipo<select bind:value={type}>
        <option value="">Tutti</option>{#each [...new Set(a.specs.map((s) => s.tipo))] as v}<option>
            {v}
          </option>{/each}
      </select>
    </label>
    {#if a.p.ruolo === 'maestro' || a.p.ruolo === 'ambito'}<label>
        {a.p.ruolo === 'ambito' ? 'Del mio contesto' : 'Solo le mie'}<input
          type="checkbox"
          bind:checked={mine}
        />
      </label>{/if}
  </div>
  <div class="grid3">
    {#each a.specs as s}
      {@const courses = linked(s.nome)}
      {@const proofs = a.proofs.filter((p) => p.specialita === s.nome && p.n <= 3)}
      {@const sf = skills[norm(s.nome)]}
      {#if (!mine || courses.some( (c) => a.courses.some((row) => row.codice === c.codice) )) && (!area || s.area === area) && (!type || s.tipo === type) && norm([s.nome, s.obiettivo, ...proofs.map((p) => p.testo)].join(' ')).includes(norm(q))}
        <article class="panel form">
          <span class="kicker">{s.area} · {s.jolly ? 'Jolly' : s.tipo}</span>
          <h2>{s.nome}</h2>
          {#if s.jolly}<p class="note">
              Specialità jolly: la prova si costruisce su misura con il Reparto, non ha prove fisse.
            </p>{/if}
          {#if s.obiettivo}<div>{s.obiettivo}</div>{/if}
          <ol>
            {#each proofs as p}<li>{p.testo}</li>{/each}
            <li value="4">Prova libera con lo staff di Reparto.</li>
          </ol>
          {#if sf}<details>
              <summary>Sapere · Saper fare · Saper essere</summary>
              {#if sf.derivato}<p>Desunti dalle prove, da validare.</p>{/if}
              {#each ['sapere', 'fare', 'essere'] as k}<h3>{k}</h3>
                <ul>
                  {#each sf[k as 'sapere' | 'fare' | 'essere'] as v}<li>{v}</li>{/each}
                </ul>{/each}
            </details>{/if}
          <div class="row">
            {#each courses as c}<span class="pill">{c.codice} · {c.nome}</span>{/each}
          </div>
        </article>
      {/if}{/each}
  </div>
{:else if a.docs}
  {#if !a.guide}<h1 class="display h1">{a.docs.title}</h1>{/if}
  <div class="docbar">
    <label>Cerca nel documento<input type="search" bind:value={q} /></label>
    <a href={'/documenti/' + a.docs.slug} download>Scarica documento ↓</a>
    <button class="btn alt sm" onclick={() => window.print()}>Stampa</button>
  </div>
  {@const sections = a.docs.sections.filter((s) => s.body && norm(s.body).includes(norm(q)))}
  <div class="docwrap">
    <nav class="list">
      {#each sections as s}<a href={'#' + s.id}>{s.title}</a>{/each}
    </nav>
    <article class="doc">
      {#each sections as s}
        <!-- Sanitized on the server after Markdown parsing. -->
        <section id={s.id} class="dsec">{@html s.body}</section>
      {:else}Nessun risultato.{/each}
    </article>
  </div>
{:else}<p>Documento non disponibile.</p>{/if}
