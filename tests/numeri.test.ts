import { describe, expect, test } from 'vitest';
import { derive } from '../src/lib/numeri';

describe('numeri del campo', () => {
  test('riproduce i valori calcolati a mano con i numeri del 12 dicembre', () => {
    expect(
      derive({
        esploratori: 3546,
        esterni: 250,
        pattuglie: 599,
        reparti: 152,
        capi_reparto: 588,
        turni: 2,
        rapporto_adulti: 7,
        ragazzi_min_istanza: 25,
        ragazzi_max_istanza: 35,
      }),
    ).toEqual({
      ragazzi_totali: 3796,
      pattuglie_totali: 641.2,
      ragazzi_at_giorno: 1898,
      ragazzi_ambito_giorno: 633,
      pattuglie_at_giorno: 320.6,
      pattuglie_ambito_giorno: 106.9,
      reparti_eq_at_giorno: 81.4,
      adulti_min_giorno: 272,
      cr_disponibili_turno: 294,
    });
  });
  test('numeri di dicembre aggiornati', () => {
    const d = derive({
      esploratori: 3820,
      esterni: 250,
      pattuglie: 636,
      reparti: 161,
      capi_reparto: 640,
      turni: 2,
      rapporto_adulti: 7,
      ragazzi_min_istanza: 25,
      ragazzi_max_istanza: 35,
    });
    expect(d.ragazzi_totali).toBe(4070);
    expect(d.ragazzi_at_giorno).toBe(2035);
    expect(d.adulti_min_giorno).toBe(291);
    expect(d.cr_disponibili_turno).toBe(320);
  });
});
