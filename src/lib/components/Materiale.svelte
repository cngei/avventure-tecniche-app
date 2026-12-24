<script lang="ts">
  import { untrack } from 'svelte';
  import { editor } from '../forms';
  import type { Dashboard } from '../server/dashboard';
  type Corso = NonNullable<Dashboard['course']>;
  // Senza materiale è il modulo per aggiungerne uno.
  let { m, r }: { m: Corso['items'][number] | null; r: Corso } = $props();
  const server = () => ({
    nome: m?.nome ?? '',
    quantita: String(m?.quantita ?? 1).replace('.', ','),
    base: m?.base ?? 'in_tutto',
    natura: m?.riutilizzabile ? 'riutilizzabile' : m?.di_recupero ? 'di_recupero' : 'monouso',
    da_casa: m?.da_casa ?? false,
    link: m?.link ?? '',
    costo: String(m?.costo_unitario ?? '').replace('.', ','),
  });
  let v = $state(untrack(server));
</script>

<form
  method="post"
  class="panel"
  use:editor={{
    auto: !!m && r.editable,
    base: r.versions['material:' + m?.id],
    server,
    leggi: () => $state.snapshot(v),
    scrivi: (x) => (v = x),
    nome: m ? 'Il materiale «' + m.nome + '»' : 'Il materiale nuovo',
    bozza: m ? r.c.codice + ':material:' + m.id : undefined,
  }}
>
  <input type="hidden" name="corso" value={r.c.codice} /><input
    type="hidden"
    name="id"
    value={m?.id ?? ''}
  /><input type="hidden" name="action" value="material" />
  <fieldset disabled={!r.editable} class="form">
    <div class="row">
      <label>Materiale<input name="nome" bind:value={v.nome} required /></label>
      <label>
        Quantità<input name="quantita" inputmode="decimal" required bind:value={v.quantita} />
      </label>
      <label>
        Questa quantità è<select name="base" bind:value={v.base}>
          <option value="in_tutto">In tutto</option><option value="per_persona">
            Per ogni ragazzo
          </option><option value="per_pattuglia"> Per ogni pattuglia </option>
        </select>
      </label>
      <label>
        Dopo l’uso<select name="natura" bind:value={v.natura}>
          <option value="monouso">Si butta</option><option value="riutilizzabile">
            Si usa ancora
          </option><option value="di_recupero">È materiale di recupero</option>
        </select>
      </label>
    </div>
    <div class="row">
      <label class="pick">
        <input type="checkbox" name="da_casa" bind:checked={v.da_casa} />Lo portano i ragazzi da casa · a
        carico dei ragazzi: non entra nel budget
      </label>
      <label>Link per l’acquisto<input type="url" name="link" bind:value={v.link} /></label>
      <label class="unit-cost">
        € a pezzo<input inputmode="decimal" name="costo_unitario" bind:value={v.costo} />
      </label>
    </div>
    <div class="row">
      <button class="btn sm">{m ? 'Salva' : '+ Aggiungi materiale'}</button>
      {#if m}<button class="btn alt sm danger" name="action" value="deleteMaterial" formnovalidate>
          Elimina
        </button>{/if}
    </div>
  </fieldset>
</form>
