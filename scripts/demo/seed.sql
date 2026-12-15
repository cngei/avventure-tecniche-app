-- The isolated demo keeps edits across restarts, including role assignments.
insert into specialita (nome, area, tipo) values
  ('Orientamento', 'Esplorazione', 'verde'),
  ('Pionierismo', 'Tecnica', 'verde'),
  ('Fotografia', 'Creatività', 'verde')
on conflict do nothing;

insert into prove_po (specialita, n, testo) values
  ('Orientamento', 1, 'Orienta una carta con la bussola.'),
  ('Orientamento', 2, 'Individua tre punti di riferimento.'),
  ('Orientamento', 3, 'Disegna il percorso della tua pattuglia.'),
  ('Pionierismo', 1, 'Mostra una legatura alla pattuglia.'),
  ('Fotografia', 1, 'Crea un racconto con tre fotografie.')
on conflict do nothing;

insert into corsi (codice, ambito, nome, ordine, specialita)
select prefix || n, area, title || ' ' || n, start_no + n, array[skill]
from (values
  ('ER', 'Erranti', 'Sentieri nel bosco', 0, 'Orientamento'),
  ('AV', 'Avamposto', 'Costruzioni al campo', 8, 'Pionierismo'),
  ('CR', 'Crocevia', 'Storie per immagini', 16, 'Fotografia')
) as areas(prefix, area, title, start_no, skill)
cross join generate_series(1,8) as n
on conflict do nothing;

insert into budget_corso (corso, tetto) select codice, 150 from corsi
on conflict do nothing;

insert into profili (email, nome, cognome, ruolo, approvato, approvato_il, corso, ambito) values
  ('maestro@example.org', 'Marta', 'Demo', 'maestro', true, now(), 'ER1', null),
  ('ambito@example.org', 'Andrea', 'Demo', 'ambito', true, now(), null, 'Erranti'),
  ('settore@example.org', 'Sara', 'Demo', 'settore', true, now(), null, null),
  ('admin@example.org', 'Anna', 'Demo', 'admin', true, now(), null, null)
on conflict do nothing;

insert into documenti (slug, titolo, md) values
  ('spunti', 'Gli spunti', E'## Orientamento\nProponi una caccia fotografica lungo il sentiero.'),
  ('ambiti', 'I contesti', E'## Erranti\nNel sottocampo.\n## Avamposto\nIn avamposto.\n## Crocevia\nFuori campo.'),
  ('vademecum', 'Il portolano', E'## Demo locale\nApri il diario di bordo e prepara il tuo primo corso di prova.')
on conflict do nothing;
