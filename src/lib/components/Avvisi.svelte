<script lang="ts">
  import { avvisi, type Avviso, type Azione } from '../avvisi';
  // Lo stesso problema in più moduli è un avviso solo, con i loro nomi e un pulsante per tutti.
  const gruppi = $derived.by(() => {
    const per = new Map<string, Avviso[]>();
    for (const avviso of avvisi.values()) {
      const chiave = avviso.testo + (avviso.copia ?? '');
      per.set(chiave, [...(per.get(chiave) ?? []), avviso]);
    }
    return [...per].map(([chiave, voci]) => {
      const scelta = voci.length > 1 && (voci[0].azioni?.length ?? 0) > 1;
      return {
        chiave,
        testo: voci[0].testo,
        copia: voci[0].copia,
        nomi: [...new Set(voci.map((v) => v.nome).filter(Boolean))].join(', '),
        // Quando c'è da scegliere si decide un modulo per volta.
        righe: (scelta ? voci : [voci[0]]).map((voce) => ({
          nome: scelta ? voce.nome : '',
          azioni: (voce.azioni ?? []).map((azione, i): Azione => {
            if (scelta || 'href' in azione) return azione;
            return {
              nome: azione.nome,
              fai: () =>
                voci.forEach((v) => {
                  const sua = v.azioni?.[i];
                  if (sua && 'fai' in sua) sua.fai();
                }),
            };
          }),
        })),
      };
    });
  });
  // L'avviso sta sopra la pagina: questo spazio in fondo permette di scorrere fino a ciò che coprirebbe.
  let alto = $state(0);
  $effect(() => {
    document.body.style.paddingBottom = gruppi.length ? alto + 'px' : '';
    return () => (document.body.style.paddingBottom = '');
  });
</script>

{#if gruppi.length}
  <aside class="avvisi" role="alert" bind:offsetHeight={alto}>
    {#each gruppi as g (g.chiave)}
      <div class="avviso">
        <p>
          {#if g.nomi}<b>{g.nomi}</b> ·
          {/if}{g.testo}
        </p>
        {#if g.copia}<textarea readonly rows="4" value={g.copia}></textarea>{/if}
        {#each g.righe as riga}
          {#if riga.azioni.length}<div class="row">
              {#if riga.nome}<span>{riga.nome}</span>{/if}
              {#each riga.azioni as azione}
                {#if 'href' in azione}<a class="btn sm" href={azione.href} target="_blank">
                    {azione.nome}
                  </a>
                {:else}<button type="button" class="btn sm" onclick={azione.fai}>
                    {azione.nome}
                  </button>{/if}
              {/each}
            </div>{/if}
        {/each}
      </div>
    {/each}
  </aside>
{/if}

<style>
  .avvisi {
    position: fixed;
    inset: auto 0 0;
    z-index: 60;
    max-height: 40vh;
    overflow: auto;
    padding: 12px max(16px, calc(50vw - 420px));
    background: #fff;
    border-top: 4px solid var(--warning);
    box-shadow: 0 -6px 24px rgb(0 0 0 / 18%);
    font-size: 15px;
    line-height: 1.4;
  }
  .avviso + .avviso {
    margin-top: 12px;
    padding-top: 12px;
    border-top: 1px solid var(--line);
  }
  .avviso p {
    margin: 0 0 8px;
  }
  .avviso .row {
    gap: 8px;
  }
  .avviso textarea {
    width: 100%;
    margin-bottom: 8px;
  }
</style>
