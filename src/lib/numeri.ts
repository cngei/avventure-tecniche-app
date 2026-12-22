// Numeri del campo: pochi dati di partenza, tutto il resto è calcolato.
export const INPUTS = [
  { key: 'esploratori', label: 'Esploratori iscritti', min: 1, max: 100000 },
  { key: 'esterni', label: 'Ragazzi esterni stimati', min: 0, max: 100000 },
  { key: 'pattuglie', label: 'Pattuglie iscritte', min: 1, max: 20000 },
  { key: 'reparti', label: 'Reparti iscritti', min: 1, max: 5000 },
  { key: 'capi_reparto', label: 'Capi Reparto (staff dei reparti)', min: 0, max: 20000 },
] as const;
// Regole fisse: compaiono in molti testi, quindi non si cambiano dal pannello.
export const RULES = ['turni', 'rapporto_adulti'] as const;
export type InputKey = (typeof INPUTS)[number]['key'] | (typeof RULES)[number];

const r1 = (v: number) => Math.round(v * 10) / 10;

export function derive(v: Record<InputKey, number>, contesti = 3) {
  const ragazzi = v.esploratori + v.esterni,
    perPattuglia = v.esploratori / v.pattuglie,
    pattuglie = ragazzi / perPattuglia,
    ragazziGiorno = ragazzi / v.turni,
    pattuglieGiorno = pattuglie / v.turni,
    repartiGiorno = pattuglieGiorno / (v.pattuglie / v.reparti);
  return {
    ragazzi_totali: Math.round(ragazzi),
    pattuglie_totali: r1(pattuglie),
    ragazzi_at_giorno: Math.round(ragazziGiorno),
    ragazzi_ambito_giorno: Math.round(ragazziGiorno / contesti),
    pattuglie_at_giorno: r1(pattuglieGiorno),
    pattuglie_ambito_giorno: r1(pattuglieGiorno / contesti),
    reparti_eq_at_giorno: r1(repartiGiorno),
    reparti_eq_ambito_giorno: r1(repartiGiorno / contesti),
    adulti_min_giorno: Math.ceil(ragazziGiorno / v.rapporto_adulti),
    cr_disponibili_turno: Math.round(v.capi_reparto / v.turni),
  };
}
export type Derived = ReturnType<typeof derive>;

const it = (v: number, decimals = 0) => {
  const [whole, frac] = v.toFixed(decimals).split('.');
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (frac ? ',' + frac : '');
};

type Course = {
  istanze: number;
  ragazzi_per_istanza: number;
  pattuglie_per_istanza: number;
  giorni: number;
};
// Valori che i testi possono usare come {{segnaposto}}.
export function textValues(f: Record<string, number | null>, courses: Course[], updated: string) {
  const n = (k: string) => f[k] ?? 0,
    istanze = courses.reduce((a, c) => a + c.istanze, 0) || 1,
    giorni = courses.length ? Math.max(...courses.map((c) => c.giorni)) : 6,
    perCorso = Math.max(1, courses.length);
  return {
    esploratori: it(n('esploratori')),
    reparti: it(n('reparti')),
    pattuglie: it(n('pattuglie')),
    pattuglie_per_reparto: it(n('pattuglie') / Math.max(1, n('reparti')), 1),
    esterni: it(n('esterni')),
    ragazzi_totali: it(n('ragazzi_totali')),
    pattuglie_totali: it(Math.round(n('pattuglie_totali'))),
    ragazzi_at_giorno: it(n('ragazzi_at_giorno')),
    ragazzi_ambito: it(n('ragazzi_ambito_giorno')),
    pattuglie_ambito: it(Math.round(n('pattuglie_ambito_giorno'))),
    istanze_staff: it(n('istanze_staff_tot')),
    istanze_base: it(n('istanze_base_tot')),
    istanze_jolly: it(n('istanze_staff_tot') - n('istanze_base_tot')),
    ragazzi_istanza: it(
      Math.round(courses.reduce((a, c) => a + c.istanze * c.ragazzi_per_istanza, 0) / istanze),
    ),
    pattuglie_istanza: it(
      courses.reduce((a, c) => a + c.istanze * c.pattuglie_per_istanza, 0) / istanze,
      1,
    ),
    volume_pattuglie: it(Math.round((n('pattuglie_at_giorno') * giorni) / perCorso)),
    volume_ragazzi: it(Math.round((n('ragazzi_at_giorno') * giorni) / perCorso)),
    capienza: it(n('pattuglie_max_istanza') * 3 * giorni),
    capienza_jolly: it(n('pattuglie_max_istanza') * 4 * giorni),
    capi_corso_tot: it(n('capi_corso_tot')),
    data_numeri: updated,
  };
}
// Sostituisce {{segnaposto}}; uno sconosciuto resta visibile, così un errore si nota.
export const fill = (md: string, values: Record<string, string>) =>
  md.replace(/\{\{([a-z_]+)\}\}/g, (m, k: string) => values[k] ?? m);
