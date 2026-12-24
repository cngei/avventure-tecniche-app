<script lang="ts">
  import { invio } from '../forms';
  import type { Dashboard } from '../server/dashboard';
  let { a }: { a: Dashboard } = $props();
  const s = $derived(a.ritrova);
  type Voce = NonNullable<typeof s>['testi'][number];
  const ora = (t: string) =>
    new Date(t).toLocaleString('it-IT', {
      timeZone: 'Europe/Rome',
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
    });
</script>

{#snippet richieste(titolo: string)}
  {#if a.richieste.length}
    <section class="panel highlight">
      <h2 class="h2">{titolo}</h2>
      {#each a.richieste as r (r.id)}<p style="white-space:pre-wrap">
          <b>{ora(r.quando)}</b><br />{r.testo}
        </p>{/each}
      {#if a.p.ruolo === 'admin'}<p>
          Quando hai finito, avvisa il Maestro: <a href="/?v=domande">rispondi in Le domande →</a> Gli arriva
          una mail.
        </p>
      {:else}<p>
          Non serve chiedere di nuovo. Quando il testo è tornato ti rispondiamo in <a href="/?v=domande">
            Le domande
          </a> e ti arriva una mail.
        </p>{/if}
    </section>
  {/if}
{/snippet}
{#snippet testo(v: Voce)}
  {#each v.campi as x}
    <p style="white-space:pre-wrap"><b>{x.nome}</b><br />{x.prima}</p>
    {#if x.adesso !== null}<p class="note" style="white-space:pre-wrap">
        {x.adesso ? 'Adesso c’è scritto: ' + x.adesso : 'Adesso questo campo è vuoto.'}
      </p>{/if}
  {:else}<p class="note">Quando è stata eliminata, questa voce era vuota.</p>{/each}
  {#if v.da}<p class="note">Scritto da {v.da}.</p>{/if}
{/snippet}
{#snippet rimetti(v: Voce, pulsante: string)}
  {#if v.abstract && s?.consegnato}<p class="note">
      L’abstract è consegnato: qui puoi solo leggere. Per rimettere un testo, prima chiedi al Maestro una
      correzione dal cruscotto.
    </p>
  {:else if !s?.congelato}
    <form
      method="post"
      use:invio
      data-fatto={a.richieste.length
        ? 'Rimesso a posto. Ora avvisa il Maestro: rispondi in Le domande.'
        : 'Rimesso a posto'}
    >
      <input type="hidden" name="corso" value={s?.corso.codice} />
      <input type="hidden" name="id" value={v.id} />
      <input type="hidden" name="campo" value={v.campo} />
      <input type="hidden" name="visto" value={v.visto} />
      <button class="btn sm" name="action" value="rimetti">{pulsante}</button>
    </form>
  {/if}
{/snippet}

{#if s}
  <form class="row" method="get">
    <input type="hidden" name="v" value="ritrova" /><label style="max-width:400px">
      Corso<select name="c" onchange={(e) => e.currentTarget.form?.requestSubmit()}>
        {#each a.courses as row}<option value={row.codice} selected={row.codice === s.corso.codice}>
            {row.codice} · {row.nome}
          </option>{/each}
      </select>
    </label>
  </form>
  <div>
    <p class="kicker">{s.corso.codice} · {s.corso.nome}</p>
    <h1 class="h1 display">Ritrova un testo</h1>
  </div>
  {@render richieste('Che cosa ha perso il Maestro')}
  <div class="panel">
    <p>
      Qui trovi le voci eliminate e i testi cancellati o riscritti. Le correzioni di poche lettere non
      compaiono. Apri, leggi e premi «Rimetti questo»: torna solo quel pezzo, il resto del lavoro del
      Maestro non si tocca.
    </p>
    <p>
      Il testo che c’è adesso non si perde: finisce anche lui in questa pagina e lo puoi riprendere. Se
      il Maestro sta scrivendo proprio lì, l’app gli dice che cosa è successo e gli fa vedere il testo
      rimesso.
    </p>
  </div>
  {#if s.congelato}<p class="warning">
      Il corso è congelato: puoi leggere e copiare, ma non rimettere.
    </p>{/if}
  <h2 class="h2">Eliminati</h2>
  {#each s.eliminate as v (v.id)}
    <details class="panel">
      <summary>{v.nome} · eliminato il {ora(v.quando)}</summary>
      {@render testo(v)}
      {@render rimetti(v, 'Rimetti questo')}
      {#each s.dentro.filter((x) => x.dentro === v.id) as x (x.campo + x.id)}
        <hr />
        <p class="note">
          Prima di essere eliminato conteneva anche questo testo, perso il {ora(x.quando)}. Per riaverlo,
          rimetti prima la voce: poi lo trovi in «Testi cancellati o riscritti».
        </p>
        <p style="white-space:pre-wrap"><b>{x.campi[0].nome}</b><br />{x.campi[0].prima}</p>
      {/each}
    </details>
  {:else}<p class="note">In questo corso non c’è niente di eliminato da rimettere.</p>{/each}
  <h2 class="h2">Testi cancellati o riscritti</h2>
  {#each s.testi as v (v.campo + v.id + v.ripristino)}
    <details class="panel">
      <summary>
        {v.nome} · {v.campi[0].nome} · {v.ripristino ? 'sostituito da un testo rimesso il' : 'perso il'}
        {ora(v.quando)}
      </summary>
      {@render testo(v)}
      {@render rimetti(v, 'Rimetti questo')}
    </details>
  {:else}<p class="note">
      In questo corso non troviamo testi cancellati o riscritti. Le correzioni di poche lettere non
      compaiono qui.
    </p>{/each}
  {#if s.altri}<p>
      Questi sono i {s.testi.length} più recenti. Ce ne sono altri {s.altri} più vecchi:
      <a href={'/?v=ritrova&tutto=1&c=' + s.corso.codice}>mostra tutto →</a>
    </p>{/if}
{:else if a.p.ruolo === 'maestro'}
  <h1 class="h1 display">Ho perso un testo</h1>
  {@render richieste('Richiesta inviata')}
  <div class="panel">
    <p>
      Hai cancellato un momento, un materiale o un pezzo di abstract per sbaglio? Succede. L’app conserva
      quello che c’era prima e i Responsabili di Area possono rimetterlo al suo posto.
    </p>
    <p>
      Non riscrivere tutto da capo: raccontaci che cosa manca. Intanto puoi continuare a lavorare sul
      resto.
    </p>
  </div>
  <form
    method="post"
    use:invio
    class="panel form"
    data-fatto="Richiesta inviata. Ti rispondiamo in Le domande."
  >
    <label>
      {a.richieste.length
        ? 'Hai perso anche un’altra cosa? Raccontaci quale e quando, più o meno.'
        : 'Che cosa hai perso e quando, più o meno?'}<textarea
        name="testo"
        minlength="5"
        maxlength="1400"
        required
        placeholder="Per esempio: ieri sera, verso le nove, ho eliminato il momento «Accendiamo il fuoco»."
      ></textarea>
    </label>
    <p class="note">
      La richiesta arriva subito ai Responsabili di Area. Come le altre domande, la possono leggere anche
      il tuo Responsabile di Contesto e il Responsabile di Settore.
    </p>
    <button class="btn" name="action" value="perso">
      {a.richieste.length ? 'Chiedi anche questo' : 'Chiedi di ritrovarlo'}
    </button>
  </form>
{:else}
  <h1 class="h1 display">Ho perso un testo</h1>
  <div class="panel">
    <p>
      Da questa pagina un Maestro chiede di ritrovare un testo cancellato per sbaglio. A rimetterlo sono
      i Responsabili di Area. Se un Maestro lo racconta a te, digli di entrare nell’app e di aprire «Ho
      perso un testo».
    </p>
  </div>
{/if}
