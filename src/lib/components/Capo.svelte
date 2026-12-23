<script lang="ts">
  import { untrack } from 'svelte';
  import { editor } from '../forms';
  import { states } from '../domain';
  import type { Dashboard } from '../server/dashboard';
  type Corso = NonNullable<Dashboard['course']>;
  // Senza persona è il modulo per aggiungerne una.
  let { person, r }: { person: Corso['people'][number] | null; r: Corso } = $props();
  const server = () => ({
    nome: person?.nome ?? '',
    sezione: person?.sezione ?? '',
    telefono: person?.telefono ?? '',
    email: person?.email ?? '',
    profilo: person?.profilo ?? '',
    stato: person?.stato ?? states[0],
    note: person?.note ?? '',
  });
  let v = $state(untrack(server));
</script>

<!-- Nessuna copia nel browser: qui ci sono telefoni ed email. -->
<form
  method="post"
  class="panel"
  use:editor={{
    auto: !!person && r.editable,
    base: r.versions['staff:' + person?.id],
    server,
    leggi: () => $state.snapshot(v),
    scrivi: (x) => (v = x),
    nome: person ? 'Il Capo Corso «' + person.nome + '»' : 'Il Capo Corso nuovo',
  }}
>
  <input type="hidden" name="corso" value={r.c.codice} /><input
    type="hidden"
    name="id"
    value={person?.id ?? ''}
  />
  <fieldset disabled={!r.editable} class="form">
    <div class="row">
      <label>Nome e cognome<input name="nome" required={!person} bind:value={v.nome} /></label>
      <label>Sezione<input name="sezione" bind:value={v.sezione} /></label>
      <label>Telefono<input name="telefono" type="tel" bind:value={v.telefono} /></label>
      <label>Email<input name="email" type="email" bind:value={v.email} /></label>
    </div>
    <div class="row">
      <label>
        Profilo<select name="profilo" bind:value={v.profilo}>
          {#each ['', 'Tecnico', 'Educativo', 'Misto'] as v}<option>
              {v}
            </option>{/each}
        </select>
      </label>
      <label>
        Stato<select name="stato" bind:value={v.stato}>
          {#each states as v}<option>{v}</option>{/each}
        </select>
      </label>
      <label>Note<input name="note" bind:value={v.note} /></label>
    </div>
    <input type="hidden" name="action" value="staff" />
    <div class="row">
      <button class="btn sm">{person ? 'Salva' : '+ Aggiungi un Capo Corso'}</button>
      {#if person}<button class="btn alt sm danger" name="action" value="deleteStaff">
          Elimina
        </button>{/if}
    </div>
  </fieldset>
</form>
