<script lang="ts">
  import { avvisi } from '../avvisi';
</script>

{#if avvisi.size}
  <aside class="avvisi" role="alert">
    {#each avvisi as [chiave, avviso] (chiave)}
      <div>
        <p>{avviso.testo}</p>
        {#if avviso.copia}<textarea readonly rows="6" value={avviso.copia}></textarea>{/if}
        {#if avviso.azioni?.length}<div class="row">
            {#each avviso.azioni as azione}
              {#if 'href' in azione}<a class="btn sm" href={azione.href} target="_blank">
                  {azione.nome}
                </a>
              {:else}<button type="button" class="btn sm" onclick={azione.fai}>
                  {azione.nome}
                </button>{/if}
            {/each}
          </div>{/if}
      </div>
    {/each}
  </aside>
{/if}

<style>
  .avvisi {
    position: fixed;
    inset: auto 0 0;
    z-index: 60;
    max-height: 60vh;
    overflow: auto;
    padding: 14px max(16px, calc(50vw - 420px));
    background: #fff;
    border-top: 4px solid var(--warning);
    box-shadow: 0 -6px 24px rgb(0 0 0 / 18%);
    font-weight: 600;
  }
  .avvisi > div + div {
    margin-top: 14px;
    padding-top: 14px;
    border-top: 1px solid var(--line);
  }
  .avvisi p {
    margin: 0 0 10px;
  }
  .avvisi textarea {
    width: 100%;
    margin-bottom: 10px;
  }
</style>
