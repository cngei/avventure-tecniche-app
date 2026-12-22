-- Nuovo numero calcolato: reparti (equivalenti) per contesto ogni giorno.
INSERT INTO numeri_campo (chiave, gruppo, etichetta, valore, nota)
SELECT 'reparti_eq_ambito_giorno', 'at', 'Reparti per contesto ogni giorno',
       round(valore / 3, 1), 'Reparti equivalenti al giorno divisi per i tre contesti'
FROM numeri_campo WHERE chiave = 'reparti_eq_at_giorno'
ON CONFLICT (chiave) DO NOTHING;
