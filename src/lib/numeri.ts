// Numeri del campo: pochi dati di partenza, tutto il resto è calcolato.
export const INPUTS = [
  { key: 'esploratori', label: 'Esploratori iscritti', min: 1, max: 100000 },
  { key: 'esterni', label: 'Ragazzi esterni stimati', min: 0, max: 100000 },
  { key: 'pattuglie', label: 'Pattuglie iscritte', min: 1, max: 20000 },
  { key: 'reparti', label: 'Reparti iscritti', min: 1, max: 5000 },
  { key: 'capi_reparto', label: 'Capi Reparto (staff dei reparti)', min: 0, max: 20000 },
  { key: 'turni', label: 'Turni delle Avventure Tecniche', min: 1, max: 6 },
  { key: 'rapporto_adulti', label: 'Ragazzi per adulto', min: 1, max: 50 },
  { key: 'ragazzi_min_istanza', label: 'Ragazzi minimi per istanza', min: 1, max: 200 },
  { key: 'ragazzi_max_istanza', label: 'Ragazzi massimi per istanza', min: 1, max: 200 },
] as const;
export type InputKey = (typeof INPUTS)[number]['key'];

const r1 = (v: number) => Math.round(v * 10) / 10;

export function derive(v: Record<InputKey, number>, contesti = 3) {
  const ragazzi = v.esploratori + v.esterni,
    perPattuglia = v.esploratori / v.pattuglie,
    pattuglie = ragazzi / perPattuglia,
    ragazziGiorno = ragazzi / v.turni,
    pattuglieGiorno = pattuglie / v.turni;
  return {
    ragazzi_totali: Math.round(ragazzi),
    pattuglie_totali: r1(pattuglie),
    ragazzi_at_giorno: Math.round(ragazziGiorno),
    ragazzi_ambito_giorno: Math.round(ragazziGiorno / contesti),
    pattuglie_at_giorno: r1(pattuglieGiorno),
    pattuglie_ambito_giorno: r1(pattuglieGiorno / contesti),
    reparti_eq_at_giorno: r1(pattuglieGiorno / (v.pattuglie / v.reparti)),
    adulti_min_giorno: Math.ceil(ragazziGiorno / v.rapporto_adulti),
    cr_disponibili_turno: Math.round(v.capi_reparto / v.turni),
  };
}
export type Derived = ReturnType<typeof derive>;
