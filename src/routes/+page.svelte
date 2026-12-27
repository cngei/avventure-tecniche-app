<script lang="ts">
  import type { PageProps } from './$types';
  import { daSalvare, invio, navigazione, tuttoSalvato } from '#lib/forms.ts';
  import Avvisi from '#lib/components/Avvisi.svelte';
  import { untrack } from 'svelte';
  import { browser } from '$app/env';
  import { afterNavigate, beforeNavigate } from '$app/navigation';
  import { page, updated } from '$app/state';
  import { freschi, paginaDi, persona } from '#lib/dati.ts';
  import { avvisi, riuscito } from '#lib/avvisi.ts';
  import { apriBozze, togliTutte } from '#lib/bozze.ts';
  const USCIRE =
    'Hai scritto qualcosa che non è ancora salvato. Se esci, si perde. Vuoi uscire lo stesso?';
  // Le copie si tolgono solo quando l'uscita è decisa: annullando devono restare.
  let esce = false;
  function esci(e: SubmitEvent) {
    if (daSalvare() && !confirm(USCIRE)) return e.preventDefault();
    esce = true;
    togliTutte();
  }
  // Da soli il corso non si cambia più: meglio una domanda adesso.
  function scelta({ formData, cancel }: { formData: FormData; cancel: () => void }) {
    const c = pending?.courses.find((x) => x.codice === formData.get('assignment'));
    if (
      c &&
      !confirm(
        `Hai scelto ${c.codice} · ${c.nome}. È proprio il tuo corso? Dopo potranno cambiarlo solo i Responsabili di Area.`,
      )
    )
      cancel();
  }
  // Toccare un numero di telefono non fa uscire dalla pagina, ma il browser lo tratta come un'uscita.
  let chiamata = 0;
  const chiama = (e: MouseEvent) => {
    if ((e.target as Element).closest?.('a[href^="tel:"]')) chiamata = Date.now();
  };
  beforeNavigate(({ cancel, willUnload, to, type }) => {
    if (to?.url.protocol === 'tel:' || (type === 'leave' && Date.now() - chiamata < 1000)) return;
    // Vale una volta sola: se l'uscita poi si ferma, da qui si torna ad avvisare.
    const decisa = esce;
    esce = false;
    if (!decisa && daSalvare() && (willUnload || !confirm(USCIRE))) return cancel();
    navigazione.attiva = !willUnload;
  });
  afterNavigate(() => {
    navigazione.attiva = false;
  });
  // Una pagina rimasta aperta mentre esce una versione nuova tiene i difetti di quella vecchia.
  const VERSIONE = {};
  const nuova = (testo: string) =>
    avvisi.set(VERSIONE, {
      testo,
      azioni: [
        { nome: 'Ricarico la pagina', fai: () => void ricarica() },
        { nome: 'Più tardi', fai: () => avvisi.delete(VERSIONE) },
      ],
    });
  async function ricarica() {
    avvisi.set(VERSIONE, { testo: 'Un attimo: salvo quello che hai scritto e ricarico la pagina.' });
    const salvato = await tuttoSalvato();
    // Un testo da copiare vive solo in questa pagina: prima si legge, poi si ricarica.
    if (salvato && ![...avvisi.values()].some((a) => a.copia)) return location.reload();
    nuova(
      salvato
        ? 'Non ho ricaricato la pagina, perché c’è un altro avviso da leggere prima. Scegli che cosa fare, poi ricarica.'
        : 'Non ho ricaricato la pagina, perché qui c’è qualcosa che hai scritto e che non è ancora salvato. Salvalo con il suo pulsante, oppure cancellalo. Poi ricarica.',
    );
  }
  $effect(() => {
    if (!updated.current) return;
    untrack(() =>
      nuova(
        'C’è una versione nuova dell’app. Finisci pure la frase che stai scrivendo, poi ricarica la pagina.',
      ),
    );
  });
  import './ui.css';
  import logo from '#lib/assets/logo-cn27.svg';
  import Contacts from '#lib/components/Contacts.svelte';
  import Home from '#lib/components/Home.svelte';
  import Course from '#lib/components/Course.svelte';
  import Crew from '#lib/components/Crew.svelte';
  import Questions from '#lib/components/Questions.svelte';
  import Library from '#lib/components/Library.svelte';
  import Ritrova from '#lib/components/Ritrova.svelte';
  import Admin from '#lib/components/Admin.svelte';
  import Calendar from '#lib/components/Calendar.svelte';
  let { data, form }: PageProps = $props();
  const dati = $derived($freschi?.pagina === paginaDi(page.url) ? $freschi.dati : data);
  // Quando la pagina ricarica i suoi dati, quelli presi a parte sono superati.
  $effect.pre(() => {
    void data;
    untrack(() => freschi.set(null));
  });
  let app = $derived(dati.app);
  let pending = $derived(dati.pending);
  $effect.pre(() => {
    persona.id = app?.p.user_id ?? pending?.p.user_id ?? '';
  });
  // Prima che i moduli si montino e cerchino le loro bozze.
  if (browser) untrack(() => apriBozze(app?.p.user_id ?? pending?.p.user_id));
  let menu = $state('');
  const groups = $derived.by(() => {
    const role = app?.p.ruolo,
      teacher = role === 'maestro';
    const links = [
      [
        "L'isola",
        ['isola', 'La mappa'],
        ['passaporto', 'Gli approdi'],
        ['numeri', 'I numeri'],
        ['carta', 'La mia carta d’imbarco'],
      ],
      [
        'La rotta',
        ['ambiti', 'I contesti'],
        ['vademecum', 'Il portolano'],
        ['spunti', 'Gli spunti'],
        ['po', 'Le prove PO'],
      ],
      [
        'Il diario di bordo',
        ['scheda', 'L’abstract'],
        ['corso', 'Il corso'],
        ['capi', 'I Capi Corso'],
        ['budget', 'Il budget'],
        ['domande', 'Le domande'],
        ['ritrova', role === 'admin' ? 'Ritrova un testo' : 'Ho perso un testo'],
      ],
      ['Il punto carta', ['calendario', 'Il calendario'], ['riunioni', 'Le riunioni']],
      [
        'La plancia',
        ['cruscotto', role === 'ambito' ? 'Il tuo contesto' : 'Il cruscotto'],
        ['istanze', 'Istanze e iscritti'],
        ['domande', 'Le domande'],
        ['equipaggio', 'L’equipaggio'],
        ['persone', 'Le persone'],
      ],
    ] as const;
    const [island, route, diary, calendar, bridge] = links;
    const courses = ['I corsi', diary[1], diary[2], diary[3], diary[4], diary[6]] as const;
    return teacher
      ? [island, route, diary, calendar, ['La plancia', bridge[4]] as const]
      : [bridge, courses, island, route, calendar];
  });
  function visible(key: string) {
    const role = app?.p.ruolo;
    if (role === 'settore' && ['domande', 'capi', 'po', 'spunti'].includes(key)) return false;
    if (role === 'ambito' && key === 'spunti') return false;
    if (key === 'ritrova') return role === 'maestro' || role === 'admin';
    if (key === 'passaporto') return role === 'maestro';
    if (key === 'cruscotto') return role !== 'maestro';
    if (key === 'persone') return role === 'admin' || role === 'settore';
    return true;
  }
  let message = $state.raw({ testo: '' });
  const mostra = (testo: string) => (message = { testo });
  $effect(() => {
    mostra(form?.message ?? (form?.success ? 'Salvato' : ''));
  });
  $effect(() => {
    if ($riuscito.testo) mostra($riuscito.testo);
  });
  $effect(() => {
    if (!message.testo) return;
    const t = setTimeout(() => (message = { testo: '' }), 4500);
    return () => clearTimeout(t);
  });
</script>

<svelte:document onclickcapture={chiama} />

<svelte:head><title>Avventure Tecniche · CN27</title><link rel="icon" href={logo} /></svelte:head>
<svelte:window
  onkeydown={(e) => {
    if (e.key === 'Escape') menu = '';
  }}
  onclick={(e) => {
    if (!(e.target as Element).closest('.ngb')) menu = '';
  }}
/>
<Avvisi />
{#if message.testo}<div class="toast" role="status">{message.testo}</div>{/if}
{#if !app}
  <main class="authwrap">
    <div class="auth" class:onboarding={pending}>
      <img src={logo} alt="CNGEI · Campo Nazionale 2027" />
      <div class="kicker">Campo Nazionale 2027 · CNGEI</div>
      {#if pending}
        <h1 class="display">Benvenuto <span class="emphasis">a bordo</span></h1>
        {#if pending.p.revocato}<p>
            Il tuo corso è cambiato. Scrivi ai Responsabili di Area: ti diranno che cosa fare.
          </p>
        {:else}
          {#if pending.p.telefono}<p class="note">
              Abbiamo ricevuto la tua richiesta. I Responsabili di Area ti daranno un corso. Se
              nell’elenco vedi il tuo, puoi già sceglierlo.
            </p>{/if}
          <form method="post" class="form" use:invio={scelta} data-tieni>
            <Contacts p={pending.p} />
            <label>
              Il tuo corso<select name="assignment">
                <option value="">Il mio corso non c’è: chiedo ai Responsabili di Area</option>
                {#each pending.courses as c}<option value={c.codice} disabled={c.taken}>
                    {c.codice} · {c.nome}
                    {c.taken ? '· assegnato' : ''}
                  </option>{/each}
              </select>
            </label>
            <button class="btn" name="action" value="profile">Conferma</button>
          </form>{/if}
        <form method="post" action="/auth/logout" onsubmit={esci}>
          <button class="btn alt sm">Esci</button>
        </form>
      {:else}
        <h1 class="display">
          Avventure<br /><span class="emphasis">Tecniche</span>
        </h1>
        <p class="note">Il tavolo dei Maestri e dei Responsabili di Area</p>
        <a class="btn" data-sveltekit-reload href="/auth/login">Accedi con CNGEI →</a>
        <details>
          <summary>È il tuo primo accesso?</summary>
          <p>
            Usa la tessera e la password del portale CNGEI: sono le stesse di sempre. Poi scrivi i tuoi
            contatti e scegli il tuo corso. Se non ricordi la password, la recuperi dalla pagina in cui
            si scrive la password.
          </p>
        </details>
      {/if}
    </div>
  </main>
{:else}
  <main class="wrap">
    <header class="top">
      <a class="brand" href="/">
        <img src={logo} alt="CN27" />
        <div><b>AVVENTURE TECNICHE</b><span>Campo Nazionale 2027 · tavolo dei Maestri</span></div>
      </a>
      <div class="chip">
        <div class="av">{app.p.corso ?? (app.p.nome?.[0] ?? '') + (app.p.cognome?.[0] ?? '')}</div>
        <div>
          <div class="lv">{app.p.ruolo?.toUpperCase()} {app.p.ambito ?? app.p.corso ?? ''}</div>
          <form method="post" action="/auth/logout" onsubmit={esci}><button>Esci</button></form>
        </div>
      </div>
      <nav class="nav">
        {#each groups as [name, ...links]}
          <div class="ng" class:open={menu === name} class:on={links.some(([k]) => k === app?.view)}>
            <button
              class="ngb"
              aria-expanded={menu === name}
              onclick={() => (menu = menu === name ? '' : name)}
            >
              {name} ▾
            </button>
            <div class="ngm">
              {#each links as [k, t]}{#if visible(k)}<a class:on={k === app.view} href={'/?v=' + k}>
                    {t}
                  </a>{/if}{/each}
            </div>
          </div>
        {/each}
      </nav>
    </header>
    {#key app.view}
      {#if app.guide && app.docs}<details class="panel">
          <summary>{app.docs.title}</summary><Library a={app} />
        </details>{/if}
      {#if ['isola', 'passaporto'].includes(app.view)}<Home a={app} />
      {:else if ['scheda', 'corso', 'capi', 'budget'].includes(app.view)}
        {#key app.course?.c.codice}<Course a={app} />{/key}
      {:else if ['equipaggio', 'rubrica', 'carta'].includes(app.view)}<Crew a={app} />
      {:else if app.view === 'ritrova'}<Ritrova a={app} />
      {:else if app.view === 'domande'}<Questions a={app} />
      {:else if ['persone', 'cruscotto', 'istanze'].includes(app.view)}<Admin a={app} />
      {:else if ['calendario', 'riunioni', 'numeri'].includes(app.view)}<Calendar a={app} />
      {:else}<Library a={app} />{/if}
    {/key}
  </main>
{/if}
