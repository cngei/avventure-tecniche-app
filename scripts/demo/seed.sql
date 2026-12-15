-- Local identities only. Migration 0004 provides the shared sample catalogue.
insert into profili (email, nome, cognome, ruolo, approvato, approvato_il, corso, ambito) values
  ('maestro@example.org', 'Marta', 'Demo', 'maestro', true, now(), 'ER1', null),
  ('ambito@example.org', 'Andrea', 'Demo', 'ambito', true, now(), null, 'Erranti'),
  ('settore@example.org', 'Sara', 'Demo', 'settore', true, now(), null, null),
  ('admin@example.org', 'Anna', 'Demo', null, false, null, null, null)
on conflict do nothing;
