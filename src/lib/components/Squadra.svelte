<script lang="ts">
  import { untrack } from 'svelte';
  import { flip } from 'svelte/animate';
  import { gruppi, VADEMECUM_CAPI } from '../domain';
  import type { Dashboard } from '../server/dashboard';
  import Capo from './Capo.svelte';
  import Elenco from './Elenco.svelte';
  type Corso = NonNullable<Dashboard['course']>;
  type Persona = Corso['people'][number];
  let { a, r }: { a: Dashboard; r: Corso } = $props();
  const c = $derived(r.c);
  const posti = $derived(c.capi_corso ?? c.istanze * 2);
  const mio = $derived(a.p.ruolo === 'maestro');
  const documento = $derived(VADEMECUM_CAPI[c.ambito]);
  // Mentre si scrive in una scheda, lei non cambia posto: si sposta quando si esce.
  let ferma = $state<{ id: number; stato: string } | null>(null);
  let chiusi = $state<Record<string, boolean>>({ 'Non può': true });
  const posto = (p: Persona) => (ferma?.id === p.id ? ferma.stato : p.stato);
  const conta = (stato: string) => r.people.filter((p) => p.stato === stato).length;
  const trovati = $derived(conta('Ci sta'));
  const attesa = $derived(conta('Contattato'));
  const riassunto = $derived(
    [
      [trovati, 'ci sta', 'ci stanno'],
      [attesa, 'deve ancora rispondere', 'devono ancora rispondere'],
      [conta('Da contattare'), 'è da contattare', 'sono da contattare'],
      [conta('Non può'), 'non può', 'non possono'],
    ]
      .filter(([n]) => n)
      .map(([n, uno, tanti]) => `${n} ${n === 1 ? uno : tanti}`),
  );
  // Titoli e schede in un elenco solo: cambiando gruppo una scheda si sposta, non rinasce.
  // Così chi sta scrivendo non perde il testo.
  type Voce = { k: string; stato: string; titolo?: string; quanti?: number; person?: Persona };
  const voci = $derived(
    gruppi.flatMap(({ stato, titolo }): Voce[] => {
      const persone = r.people.filter((p) => posto(p) === stato);
      // Chi aspetta da più tempo sta in cima.
      if (stato === 'Contattato')
        persone.sort(
          (x, y) => (x.contattato_il ?? '').localeCompare(y.contattato_il ?? '') || x.id - y.id,
        );
      if (!persone.length) return [];
      return [
        { k: stato, stato, titolo, quanti: persone.length },
        ...persone.map((person) => ({ k: 'p' + person.id, stato, person })),
      ];
    }),
  );
  const AIUTI: Record<string, string> = {
    'Da contattare':
      'Forse non si aspettano la tua chiamata: di’ subito chi sei e chi ti ha dato il nome.',
    Contattato: 'In cima c’è chi aspetta da più tempo.',
  };
  const durata = () =>
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260;
  // Aperto se non c'è ancora nessuno. Poi resta come lo lascia chi scrive: di solito i nomi sono più di uno.
  let aggiungi = $state(untrack(() => !r.people.length));
  let copiato = $state('');
  async function copia() {
    try {
      await navigator.clipboard.writeText(documento.url);
      copiato = 'Copiato ✓';
    } catch {
      copiato = 'Non riesco a copiarlo: apri il vademecum e copia l’indirizzo da lì.';
    }
    setTimeout(() => (copiato = ''), 4000);
  }
</script>

<section class="panel form conto">
  <h2>{mio ? 'Ne hai trovati' : 'Trovati'} {trovati} su {posti}</h2>
  <div class="posti" aria-hidden="true">
    {#each Array.from({ length: posti }, (x, i) => i) as i (i)}<span
        class:si={i < trovati}
        class:forse={i >= trovati && i < trovati + attesa}
      ></span>{/each}
  </div>
  {#if riassunto.length}<p class="riassunto">
      {#each riassunto as x (x)}<span>{x}</span>{/each}
    </p>{/if}
  <p class="note">Servono due Capi per istanza. Potete iniziare a progettare già in due.</p>
  {#if a.p.ruolo === 'admin'}<a href="/?v=istanze">Gestisci istanze e iscritti →</a>{/if}
</section>

{#if documento}
  <section class="panel documento">
    <div>
      <h2 class="h2">Il vademecum da mandare</h2>
      <p class="note">
        Spiega a un possibile Capo Corso {documento.di} che cosa farà, in quali giorni e quanto costa. Nella
        guida qui sopra c’è il messaggio già scritto, con questo link dentro.
      </p>
    </div>
    <div class="row">
      <a class="btn sm" href={documento.url} target="_blank" rel="noreferrer">
        Vademecum per i Capi Corso {documento.di} ↗
      </a>
      <button type="button" class="btn alt sm" onclick={copia}>Copia il link</button>
    </div>
    <p class="note" role="status">{copiato}</p>
  </section>
{/if}

{#if voci.length}
  <div class="squadra">
    {#each voci as voce (voce.k)}
      <div
        animate:flip={{ duration: durata }}
        hidden={!!voce.person && chiusi[voce.stato] && ferma?.id !== voce.person.id}
      >
        {#if voce.person}
          {@const person = voce.person}
          <Capo
            {person}
            {r}
            oggi={a.today}
            scrive={(si) => {
              if (si && ferma?.id !== person.id) ferma = { id: person.id, stato: voce.stato };
              else if (!si && ferma?.id === person.id) ferma = null;
            }}
          />
        {:else}
          <h2 class="gruppo" data-stato={voce.stato}>
            <button
              type="button"
              aria-expanded={!chiusi[voce.stato]}
              onclick={() => (chiusi[voce.stato] = !chiusi[voce.stato])}
            >
              <span class="punto" aria-hidden="true"></span>
              {voce.titolo} <span class="quanti">{voce.quanti}</span>
              <span class="mostra">{chiusi[voce.stato] ? 'Mostra' : 'Nascondi'}</span>
            </button>
          </h2>
          {#if AIUTI[voce.stato] && r.capiEditable && !chiusi[voce.stato]}<p class="note aiuto">
              {AIUTI[voce.stato]}
            </p>{/if}
        {/if}
      </div>
    {/each}
  </div>
{:else}
  <p class="panel">
    Per questo corso non c’è ancora nessun nome. Parti da chi conosci: la tua Sezione, un vecchio campo,
    un amico che questa cosa la sa fare.
  </p>
{/if}

{#if r.capiEditable}
  <details class="panel" bind:open={aggiungi}>
    <summary>Aggiungi una persona</summary>
    <Capo person={null} {r} oggi={a.today} />
  </details>
  {#if !mio}<Elenco ambito={c.ambito} corsi={a.courses.filter((x) => x.ambito === c.ambito)} />{/if}
{/if}

<style>
  .posti {
    display: flex;
    gap: 6px;
    max-width: 520px;
  }
  .posti span {
    flex: 1;
    height: 14px;
    border-radius: 99px;
    border: 1.5px solid var(--line2);
    background: var(--panel);
  }
  .posti .si {
    border-color: #00915f;
    background: #00915f;
  }
  .posti .forse {
    border-color: #d99a00;
    background: #ffe48a;
  }
  .riassunto {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 20px;
    margin: 0;
    font-weight: 700;
  }
  .conto p,
  .documento p {
    margin: 0;
  }
  .documento {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px 24px;
  }
  .documento > div:first-child {
    flex: 1 1 340px;
  }
  .documento .row {
    gap: 10px;
  }
  .documento [role='status']:empty {
    display: none;
  }
  .documento [role='status'] {
    flex-basis: 100%;
  }
  .squadra {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .squadra > [hidden] {
    display: none;
  }
  .gruppo {
    margin-top: 14px;
    font-size: 17px;
  }
  .gruppo button {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: 44px;
    padding: 4px;
    border: 0;
    background: none;
    color: var(--forest);
    font-size: inherit;
    font-weight: 800;
    text-align: left;
  }
  .punto {
    width: 14px;
    height: 14px;
    border-radius: 99px;
    border: 2px solid var(--line2);
    background: #fff;
  }
  [data-stato='Contattato'] .punto {
    border-color: #d99a00;
    background: #ffe48a;
  }
  [data-stato='Ci sta'] .punto {
    border-color: #00915f;
    background: #00915f;
  }
  [data-stato='Non può'] .punto {
    border-color: #b8392e;
    background: #b8392e;
  }
  .quanti {
    min-width: 28px;
    padding: 1px 9px;
    border-radius: 99px;
    background: var(--panel);
    border: 1px solid var(--line2);
    font-size: 14px;
    text-align: center;
  }
  .mostra {
    margin-left: auto;
    font-size: 13px;
    color: var(--green);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .aiuto {
    margin: 0 4px 4px;
  }
</style>
