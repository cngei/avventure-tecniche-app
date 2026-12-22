<script lang="ts">
  import { untrack } from 'svelte';
  import { invio } from '../forms';
  import type { Dashboard } from '../server/dashboard';
  import { norm, properCase, roleLabel } from '../domain';
  import Contacts from './Contacts.svelte';
  let { a }: { a: Dashboard } = $props();
  let q = $state('');
  const own = $derived(a.directory.find((r) => r.user_id === a.p.user_id));
  // I campi appartengono a chi scrive: un aggiornamento della pagina non li tocca.
  let mia = $state(
    untrack(() => ({ perche: own?.perche ?? '', posso: own?.posso ?? '', cerco: own?.cerco ?? '' })),
  );
  const full = $derived(a.view === 'equipaggio');
  const twins = [
    ['ER5', 'AV1', 'Pionierismo'],
    ['ER3', 'AV5', 'Fuochismo'],
    ['ER2', 'AV6', 'Cucina'],
  ];
</script>

{#if a.view === 'carta'}
  <h1 class="display h1">La mia carta d’imbarco</h1>
  {#if own?.photo}<img src={'/foto/' + a.p.user_id} width="120" alt="La mia foto" />{/if}
  <p>{a.p.email} · Account CNGEI</p>
  <details class="panel">
    <summary>I miei contatti</summary>
    <form class="form" method="post" use:invio data-tieni>
      <Contacts p={a.p} /><button class="btn" name="action" value="profile">Aggiorna</button>
    </form>
  </details>
  <form class="panel form" method="post" use:invio data-tieni enctype="multipart/form-data">
    <input type="hidden" name="action" value="bio" />

    <label>
      Foto · JPG, PNG o WebP fino a 5 MB<input
        type="file"
        name="foto"
        accept="image/jpeg,image/webp,image/png"
      />
    </label>
    <div class="row">
      <label>
        Perché ho detto sì<textarea maxlength="400" name="perche" bind:value={mia.perche}></textarea>
      </label>
      <label>
        Dove posso dare una mano<textarea maxlength="400" name="posso" bind:value={mia.posso}></textarea>
      </label>
      <label>
        Dove ho bisogno di aiuto<textarea maxlength="400" name="cerco" bind:value={mia.cerco}></textarea>
      </label>
    </div>
    <div class="row">
      <button class="btn sm">Salva carta</button>{#if own?.photo}<button
          class="btn alt sm"
          name="remove"
        >
          Togli foto
        </button>{/if}
    </div>
  </form>
  <p class="note">
    È come ti presenti agli altri nell’equipaggio: una foto e tre righe. Si salva da sola e puoi
    cambiarla quando vuoi: foto, tre righe e anche i tuoi dati. L’email è quella con cui hai fatto
    l’accesso e non si cambia da qui.
  </p>
  <a href="/?v=equipaggio">Guarda chi c’è a bordo →</a>
{:else}
  <h1 class="display h1">{full ? 'L’equipaggio' : 'La rubrica'}</h1>
  {#if !own?.perche && !own?.posso && !own?.cerco}<p class="panel highlight">
      La tua carta d’imbarco è vuota. Racconta agli altri perché hai detto sì.
    </p>{/if}
  <div class="row">
    <a href="/?v=carta">Modifica la mia carta d’imbarco →</a>
    <a class="btn sm" class:alt={!full} href="/?v=equipaggio">Le carte</a><a
      class="btn sm"
      class:alt={full}
      href="/?v=rubrica"
    >
      L’elenco
    </a>
  </div>
  <details class="panel">
    <summary>Corsi gemelli</summary>
    <p class="note">
      Stessa tecnica in due contesti. Mettetevi d’accordo su prove, materiali e livello, così il ragazzo
      che li fa entrambi non ripete la stessa cosa.
    </p>
    {#each twins as [x, y, name]}<p>{name} · {x} e {y}</p>{/each}
  </details>
  <p class="note">Qui compaiono solo le persone approvate.</p>
  <label>Cerca per nome, sezione o corso<input type="search" bind:value={q} /></label>
  <div class:grid3={full} class:list={!full}>
    {#each a.directory.filter( (r) => norm([r.nome, r.cognome, r.sezione, r.corso, a.arc.find((c) => c.codice === r.corso)?.nome].join(' ')).includes(norm(q)) ) as r}
      {@const course = a.arc.find((c) => c.codice === r.corso)}
      <article class:panel={full} class:eqc={full} class:item={!full}>
        <div class="eqh">
          {#if full && r.photo}<span class="eqb"><img src={'/foto/' + r.user_id} alt="" /></span>{/if}
          <div>
            <h2>{properCase(r.nome)} {properCase(r.cognome)}</h2>
            <span class="note">
              {[properCase(r.sezione), roleLabel(r.ruolo, r.ambito, r.corso, course?.nome, r.titolo)]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </div>
        </div>
        {#if full}<div class="eqbio">
            {#each [['Perché ho detto sì', r.perche], ['Posso', r.posso], ['Cerco', r.cerco]] as [key, v]}{#if v}<p>
                  <b>{key}</b> · {v}
                </p>{/if}{/each}
          </div>{/if}
        <div class="eqct">
          {#if r.telefono}<a href={'tel:' + r.telefono.replace(/[^\d+]/g, '')}>{r.telefono}</a>
          {/if}{#if r.email}<a href={'mailto:' + r.email}>{r.email}</a>{/if}
        </div>
      </article>
    {:else}<p>Nessun risultato.</p>{/each}
  </div>{/if}
