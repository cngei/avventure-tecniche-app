<script lang="ts">
  import { untrack } from 'svelte';
  import { invio } from '../forms';
  import { riduci } from '../foto';
  import type { Dashboard } from '../server/dashboard';
  import { norm, properCase, roleLabel } from '../domain';
  import Contacts from './Contacts.svelte';
  let { a }: { a: Dashboard } = $props();
  let q = $state('');
  const own = $derived(a.directory.find((r) => r.user_id === a.p.user_id));
  type Riga = 'perche' | 'posso' | 'cerco';
  const RIGHE: [Riga, string][] = [
    ['perche', 'Perché ho detto sì'],
    ['posso', 'Dove posso dare una mano'],
    ['cerco', 'Dove ho bisogno di aiuto'],
  ];
  // Un «a capo» si scrive in modi diversi nel campo e nel database: per confrontarli diventano uguali.
  const pulita = (t: string | null | undefined) => (t ?? '').replace(/\r\n?/g, '\n').trim();
  const salvata = (k: Riga) => pulita(own?.[k]);
  const tutte = () => ({ perche: salvata('perche'), posso: salvata('posso'), cerco: salvata('cerco') });
  // I campi appartengono a chi scrive: un aggiornamento della pagina non li tocca.
  let mia = $state(untrack(tutte));
  // Il testo del server da cui è partita ogni riga: serve ad accorgersi di un altro dispositivo.
  let prima = $state(untrack(tutte));
  // Ciò che questa pagina ha inviato e non ha ancora ritrovato: se la risposta si perde resta roba nostra.
  const inviate: Record<Riga, string[]> = { perche: [], posso: [], cerco: [] };
  const altrove = (k: Riga) => {
    const adesso = salvata(k);
    return adesso !== prima[k] && adesso !== pulita(mia[k]) ? adesso : null;
  };
  $effect(() => {
    const adesso = tutte();
    // Dopo che il modulo ha confrontato ciò che ha inviato con ciò che c'è scritto.
    const t = setTimeout(() => {
      for (const [k] of RIGHE) {
        const nostra = inviate[k].lastIndexOf(adesso[k]);
        if (nostra >= 0) inviate[k].splice(0, nostra + 1);
        if (nostra >= 0 || pulita(mia[k]) === adesso[k]) prima[k] = adesso[k];
        else if (pulita(mia[k]) === prima[k]) mia[k] = prima[k] = adesso[k];
      }
    });
    return () => clearTimeout(t);
  });
  const full = $derived(a.view === 'equipaggio');
  async function conFoto({ formData, cancel }: { formData: FormData; cancel: () => void }) {
    for (const [k] of RIGHE) {
      for (const t of [prima[k], ...inviate[k]]) formData.append('versione_' + k, t);
      const testo = pulita(mia[k]);
      if (testo !== prima[k]) inviate[k] = [...inviate[k].slice(-9), testo];
    }
    const foto = formData.get('foto');
    if (!(foto instanceof File) || !foto.size) return;
    const ridotta = await riduci(foto);
    if (ridotta.size <= 5 * 1024 * 1024) return void formData.set('foto', ridotta);
    cancel();
    alert(
      'Questa foto è troppo grande e il browser non riesce a rimpicciolirla. Scegline un’altra e premi di nuovo «Salva carta»: anche le tre righe non sono ancora salvate.',
    );
  }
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
  <form class="panel form" method="post" use:invio={conFoto} data-tieni enctype="multipart/form-data">
    <input type="hidden" name="action" value="bio" />

    <label>
      Foto · JPG, PNG o WebP<input type="file" name="foto" accept="image/jpeg,image/webp,image/png" />
    </label>
    <div class="row">
      {#each RIGHE as [k, nome] (k)}
        <label>
          {nome}<textarea maxlength="400" name={k} bind:value={mia[k]}></textarea>
        </label>
      {/each}
    </div>
    {#each RIGHE.filter(([k]) => altrove(k) !== null) as [k, nome] (k)}
      <div class="row" role="group" aria-label={nome}>
        <p class="warning">«{nome}»: su un altro dispositivo c’è scritto «{altrove(k) || 'niente'}».</p>
        <button type="button" class="btn alt sm" onclick={() => (mia[k] = prima[k] = salvata(k))}>
          Tengo quello
        </button>
        <button type="button" class="btn alt sm" onclick={() => (prima[k] = salvata(k))}>
          Tengo quello che vedo qui
        </button>
      </div>
    {/each}
    <div class="row">
      <button class="btn sm">
        Salva carta
      </button>{#if own?.photo}<!-- Mai «remove»: coprirebbe form.remove(), e la pagina non riuscirebbe più a chiudere il modulo. --><button
          class="btn alt sm"
          name="togli_foto"
        >
          Togli foto
        </button>{/if}
    </div>
  </form>
  <p class="note">
    Con una foto e tre righe ti presenti agli altri Maestri. Quando hai finito, premi «Salva carta». Puoi
    cambiarla tutte le volte che vuoi. Solo l’email non si cambia qui, perché è quella del tuo account
    CNGEI.
  </p>
  <a href="/?v=equipaggio">Guarda chi c’è a bordo →</a>
{:else}
  <h1 class="display h1">{full ? 'L’equipaggio' : 'La rubrica'}</h1>
  {#if !own?.perche && !own?.posso && !own?.cerco}<p class="panel highlight">
      La tua carta d’imbarco è ancora vuota. Racconta agli altri perché hai detto di sì.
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
      Questi corsi insegnano la stessa tecnica in due contesti diversi. Parlatevi: decidete insieme
      prove, materiali e livello. Così chi li fa tutti e due non ripete le stesse cose.
    </p>
    {#each twins as [x, y, name]}<p>{name} · {x} e {y}</p>{/each}
  </details>
  <p class="note">Qui trovi le persone che hanno già un corso o un ruolo.</p>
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
