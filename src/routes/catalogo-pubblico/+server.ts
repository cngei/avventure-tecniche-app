import { json } from '@sveltejs/kit';
import { sql } from 'drizzle-orm';
import { db } from '#lib/server/db.ts';
import { labels } from '#lib/domain.ts';
import type { RequestHandler } from './$types';

// Elenco pubblico dei corsi per il catalogo. I testi escono interi: i limiti si controllano alla consegna,
// perché una condizione di sicurezza tagliata a metà è peggio di una riga lunga. Contiene solo testi già approvati dai Responsabili
// e nessun dato personale: per ogni corso la specialità principale e, se l'abstract è approvato,
// titolo, cosa si fa, output, prova di PO, impegno fisico, cosa serve per partecipare, cosa mettere nello zaino, etichette
// e, solo per gli Erranti, i bisogni della pattuglia.
const query = sql`
  select coalesce(jsonb_agg(r order by r->>'corso'), '[]'::jsonb) as elenco
  from (
    select jsonb_strip_nulls(jsonb_build_object(
      'corso', c.codice,
      'principale', c.specialita[1],
      'titolo', nullif(btrim(s.dati->>'titolo'), ''),
      'specialita_collegate', (
        select case when count(*) = 0 then null else jsonb_agg(x.sp order by x.ord) end
        from (
          select t.sp, t.ord
          from jsonb_array_elements_text(
                 case when jsonb_typeof(s.dati->'specialita_collegate') = 'array' then s.dati->'specialita_collegate' else '[]'::jsonb end
               ) with ordinality as t(sp, ord)
          join specialita_suggerite sg on sg.corso = c.codice and sg.specialita = t.sp
          where t.sp <> c.specialita[1]
          order by t.ord
          limit 2
        ) x
      ),
      'domande_livello', (
        select case when count(*) = 3 and bool_and(length(btrim(t.q)) between 8 and 220)
                    then jsonb_agg(btrim(t.q) order by t.ord) else null end
        from (
          select t0.q, t0.ord
          from jsonb_array_elements_text(
                 case when jsonb_typeof(s.dati->'domande_livello') = 'array' then s.dati->'domande_livello' else '[]'::jsonb end
               ) with ordinality as t0(q, ord)
          where length(btrim(t0.q)) > 0
          order by t0.ord
          limit 3
        ) t
      ),
      'cosa',   nullif(btrim(s.dati->>'cosa'), ''),
      'output', nullif(btrim(s.dati->>'output'), ''),
      'fisico', case when s.dati->>'fisico' in ('Basso','Medio','Alto') then s.dati->>'fisico' end,
      'capacita', (
        select case when count(*) = 0 then null else jsonb_agg(q.l) end
        from (
          select btrim(x) as l
          from regexp_split_to_table(coalesce(s.dati->>'capacita', ''), E'\\r?\\n') as x
          where length(btrim(x)) > 0
        ) q
      ),
      'portate', (
        select case when count(*) = 0 then null else jsonb_agg(q.l) end
        from (
          select btrim(x) as l
          from regexp_split_to_table(coalesce(s.dati->>'portate', ''), E'\\r?\\n') as x
          where length(btrim(x)) > 0
        ) q
      ),
      'etichette', (
        select case when count(*) = 0 then null else jsonb_agg(z.e order by z.ord) end
        from (
          select t.e, min(t.ord) as ord
          from jsonb_array_elements_text(
                 case when jsonb_typeof(s.dati->'etichette') = 'array' then s.dati->'etichette' else '[]'::jsonb end
               ) with ordinality as t(e, ord)
          where t.e in (${sql.join(
            labels.map((l) => sql`${l}`),
            sql`, `,
          )})
          group by t.e
          order by min(t.ord)
          limit 3
        ) z
      ),
      'bisogni', case when c.ambito = 'Erranti' then (
        select case when count(*) between 3 and 5 then jsonb_agg(q.l order by q.ord) end
        from (
          select btrim(t.b) as l, t.ord
          from jsonb_array_elements_text(
                 case when jsonb_typeof(s.dati->'bisogni') = 'array' then s.dati->'bisogni' else '[]'::jsonb end
               ) with ordinality as t(b, ord)
          where length(btrim(t.b)) > 0
          order by t.ord
          limit 5
        ) q
      ) end,
      'prova_n', pr.n,
      'prova',   pr.testo
    )) as r
    from corsi c
    left join (
      -- L'ultimo testo approvato. Il secondo caso copre le approvazioni fatte prima di questa colonna.
      select corso, coalesce(pubblicata, case when stato = 'approvata' then dati end) as dati from schede
    ) s on s.corso = c.codice and s.dati is not null
    left join lateral (
      select p.n, p.testo from prove_po p
      where p.specialita = c.specialita[1] and p.n between 1 and 3 and p.n::text = s.dati->>'prova_n'
        and coalesce(nullif(s.dati->>'po_spec', ''), c.specialita[1]) = c.specialita[1]
    ) pr on true
  ) z
`;

// Tutto il campo legge la stessa risposta: si tiene per mezzo minuto. Se il database non risponde
// si ripete l'ultima buona, così i ragazzi non vedono sparire i testi.
const DURATA = 30_000;
let ultima: { quando: number; elenco: unknown } | undefined;
let inCorso: Promise<unknown> | undefined;
async function leggi() {
  const { rows } = await db.execute<{ elenco: unknown }>(query);
  ultima = { quando: Date.now(), elenco: rows[0]?.elenco ?? [] };
  return ultima.elenco;
}
export const GET: RequestHandler = async () => {
  let elenco = ultima?.elenco;
  if (!ultima || Date.now() - ultima.quando > DURATA)
    try {
      elenco = await (inCorso ??= leggi().finally(() => (inCorso = undefined)));
    } catch (e) {
      if (!ultima) throw e;
      console.error('Catalogo pubblico: rispondo con l’ultima lettura buona');
    }
  return json(elenco, {
    headers: { 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=60' },
  });
};
