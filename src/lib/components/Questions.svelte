<script lang="ts">
  import { invio } from '../forms';
  import type { Dashboard } from '../server/dashboard';
  import { dateLabel, PERSO } from '../domain';
  let { a }: { a: Dashboard } = $props();
</script>

<h1 class="display h1">Le domande <span class="emphasis">aperte</span></h1>
{#if a.p.ruolo === 'ambito'}<p>
    Qui trovi le domande dei Maestri del tuo contesto. Puoi rispondere o girarle ai Responsabili di Area.
  </p>{:else if a.p.ruolo === 'admin'}<p>
    Rispondi alle domande salite dai contesti. Il Maestro troverà la risposta nel diario di bordo.
  </p>{/if}
{#if a.p.ruolo === 'maestro'}
  <form method="post" use:invio class="panel form">
    <label>
      Che cosa vuoi chiedere?<textarea name="testo" minlength="5" maxlength="1500" required></textarea>
    </label>
    <label>Perché ti serve saperlo?<textarea name="motivo" maxlength="1500"></textarea></label>
    <label>Serve una risposta entro<input type="date" name="entro" min={a.today} /></label>
    <p class="note">
      Il tuo Responsabile di Contesto riceve subito una mail. Se dopo cinque giorni nessuno ti ha
      risposto, la domanda passa da sola ai Responsabili di Area.
    </p>
    <button class="btn" name="action" value="ask">Pubblica la domanda</button>
  </form>
{/if}
{#each [['salita', 'Salite ai Responsabili di Area'], ['aperta', 'In attesa di risposta'], ['risposta', 'Con risposta']] as [status, title]}
  <section class="form">
    <h2 class="h2">{title}</h2>
    {#each a.questionsList.filter((row) => row.q.stato === status) as { q, nome, cognome, count, voted } (q.id)}
      <article class="panel form">
        <span class="kicker">{q.corso} · {nome} {cognome} · {dateLabel(q.creata_il.slice(0, 10))}</span>
        <h3>{q.testo}</h3>
        {#if q.motivo}<p>{q.motivo}</p>{/if}
        {#if a.p.ruolo === 'admin' && q.corso && q.testo.startsWith(PERSO)}<p>
            <a href={'/?v=ritrova&c=' + q.corso}>Cerca il testo perso del corso {q.corso} →</a>
          </p>{/if}
        {#if q.entro}<small>Entro il {dateLabel(q.entro)}</small>{/if}
        {#if q.risposta}<div class="dqr">
            <b>Risposta</b>
            <p>{q.risposta}</p>
          </div>
        {:else}
          {#if a.p.ruolo !== 'settore'}<form method="post" use:invio>
              <input type="hidden" name="id" value={q.id} /><button
                class="btn alt sm"
                name="action"
                value="vote"
              >
                {voted ? 'Ritira voto' : 'Vota'} · {count}
              </button>
            </form>{/if}
          {#if a.p.ruolo === 'admin' || (a.p.ruolo === 'ambito' && status === 'aperta')}
            <form class="form" method="post" use:invio>
              <input type="hidden" name="id" value={q.id} />
              <label>
                La tua risposta<textarea name="risposta" required minlength="2" maxlength="3000"
                ></textarea>
              </label>
              <div class="row">
                <button class="btn sm" name="action" value="answer">Rispondi</button>
                {#if status === 'aperta'}<button
                    class="btn alt sm"
                    name="action"
                    value="escalate"
                    formnovalidate
                  >
                    Gira ai Responsabili di Area
                  </button>{/if}
              </div>
            </form>
          {/if}{/if}
      </article>
    {:else}<p class="note">Nessuna domanda.</p>{/each}
  </section>
{/each}
