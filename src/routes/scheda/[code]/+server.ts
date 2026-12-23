import type { RequestHandler } from './$types';
import { approved } from '#lib/server/auth.ts';
import { readCourse } from '#lib/server/course.ts';
import { docxBlob, type Block } from '#lib/server/docx.ts';
import { clock, cost, dateLabel, euro, timeline, timetable, today } from '#lib/domain.ts';
import { defaults, MODI, LIVELLI, SDG } from '#lib/planning.ts';

export const GET: RequestHandler = async ({ locals, params, url }) => {
  const start = url.searchParams.get('start') ?? '';
  const begin = /^([01]\d|2[0-3]):[0-5]\d$/.test(start) ? start : '';
  const {
    c,
    sheet: d,
    plan,
    agenda,
    items,
    people,
    limit,
  } = await readCourse(approved(locals.profile), params.code, 'word');
  const r = defaults(plan?.requisiti),
    title = d.titolo || c.nome;
  const blocks: Block[] = [
    {
      t: 'cover',
      title,
      kicker: 'Avventure Tecniche · Campo Nazionale 2027 · ' + c.ambito,
      sub: [c.codice, c.specialita[0], dateLabel(today())].filter(Boolean).join(' · '),
    },
  ];
  let section = 0;
  function heading(anchor: string, text: string) {
    blocks.push({ t: 'h1', num: String(++section).padStart(2, '0'), anchor, text });
  }
  function field(label: string, value?: string | null) {
    blocks.push({ t: 'lab', label, text: value?.trim() || '—' });
  }
  function table(widths: number[], rows: unknown[][]) {
    blocks.push({ t: 'table', widths, rows });
  }
  heading('corso', 'Il corso in breve');
  field('Cosa si fa', d.cosa);
  field('Cosa si porta a casa', d.output);
  field('Output concreto', r.output_concreto);
  field('Specialità principale', c.specialita[0]);
  field('Specialità collegate', d.specialita_collegate?.join(' · '));
  field('Prova di PO', [d.prova_n, d.prova, d.prova_note].filter(Boolean).join(' · '));
  field('Impegno fisico', d.fisico);
  field('Per partecipare dovete', d.capacita);
  field('Cosa mettere nello zaino', d.portate);
  field('Etichette in ordine di priorità', d.etichette?.join(' · '));
  field('Tre domande del livello', d.domande_livello?.join('\n'));
  if (c.ambito === 'Erranti') field('Bisogni della pattuglia', d.bisogni?.join('\n'));
  field(
    'Capi Corso',
    people
      .filter((p) => p.stato === 'Ci sta')
      .map((p) => [p.nome, p.sezione].filter(Boolean).join(' · '))
      .join('\n'),
  );
  heading('giornata', 'La giornata');
  const times = timeline(agenda, c.ambito, begin);
  const range = (t: { start: number; end: number }) => clock(t.start) + '–' + clock(t.end);
  table(
    [1700, 4900, 1700, 1338],
    [
      ['Orario', 'Momento', 'Chi', 'Durata'],
      ...timetable(agenda, c.ambito, begin).map((t) => [
        range(t),
        [t.title, t.warning].filter(Boolean).join(' · '),
        t.leader,
        t.end - t.start + ' min',
      ]),
    ],
  );
  for (const block of ['mattino', 'pomeriggio']) {
    const moments = agenda.filter((m) => m.blocco === block);
    if (moments.length) blocks.push({ t: 'h2', text: block });
    for (const m of moments) {
      const t = times[agenda.findIndex((x) => x.id === m.id)];
      blocks.push({
        t: 'mom',
        title: m.titolo,
        when: [range(t), m.affidato_a].filter(Boolean).join(' · '),
        text: m.cosa_si_fa,
      });
      let start = t.start;
      if (m.scaletta.length)
        table(
          [900, 1000, 2400, 5338],
          [
            ['Ora', 'Durata', 'Passo', 'Cosa si fa'],
            ...m.scaletta.map((s) => {
              const time = clock(start);
              start += Number(s.dur);
              return [time, s.dur + ' min', s.titolo ?? s.fase, s.cosa ?? s.testo];
            }),
          ],
        );
    }
  }
  heading('scelta', 'Scelta e partecipazione');
  field('Quanto guida la pattuglia', LIVELLI.find((l) => l[0] === r.livello)?.[1]);
  field('Quando decide la pattuglia', r.scelta.cosa);
  field('Esiti possibili', r.scelta.esiti.join('\n'));
  field('Come può partecipare ognuno', r.modi.map((k) => MODI.find((m) => m[0] === k)?.[1]).join(' · '));
  field('Chi fa cosa', r.modi_dove);
  field(
    'Obiettivi di sviluppo sostenibile',
    [...r.sdg.filter(Boolean).map((k) => 'SDG ' + k + ' · ' + SDG[Number(k) - 1]), r.sdg_come].join(
      '\n',
    ),
  );
  heading('materiali', 'Materiali e budget');
  table(
    [2500, 1200, 1100, 1500, 3338],
    [
      ['Materiale', 'Per istanza', 'Totale', 'A pezzo', 'Note'],
      ...items.map((m) => [
        m.nome,
        cost(m, c).per,
        cost(m, c).total,
        m.da_casa ? '—' : euro(m.costo_unitario),
        [
          m.da_casa ? 'Da casa' : '',
          m.riutilizzabile ? 'Riutilizzabile' : m.di_recupero ? 'Di recupero' : 'Monouso',
          m.link,
        ]
          .filter(Boolean)
          .join(' · '),
      ]),
    ],
  );
  field(
    'Spesa prevista e tetto',
    euro(items.reduce((n, m) => n + (cost(m, c).euro ?? 0), 0)) + ' / ' + euro(limit?.tetto),
  );
  heading('quadro', 'Piano B, sicurezza e benessere');
  field('Piano B', plan?.piano_b.map((p) => p.a).join('\n') || plan?.piano_b_note);
  field('Sicurezza', plan?.sicurezza_rischi);
  field('Benessere', plan?.benessere_note);
  heading('reparto', 'Scheda attività per il Reparto');
  field('Titolo', r.att.titolo);
  field('Obiettivi', r.att.obiettivi);
  field('Cosa si fa', r.att.cosa);
  field('Scaletta', r.att.scaletta.reduce((n, s) => n + Number(s.min || 0), 0) + ' min');
  table(
    [900, 1100, 7638],
    [['N.', 'Minuti', 'Cosa si fa'], ...r.att.scaletta.map((s, i) => [i + 1, s.min, s.cosa])],
  );
  field('Materiali', r.att.materiali);
  field('Utilità per il Reparto', r.att.utilita);
  const body = docxBlob(blocks, {
    footer: ('Avventure Tecniche · CN27 · ' + c.codice + ' ' + title).slice(0, 90),
  });
  return new Response(body, {
    headers: {
      'Content-Type': body.type,
      'Content-Disposition':
        'attachment; filename="Scheda-' + c.codice.replace(/[^a-z0-9_-]/gi, '') + '.docx"',
      'Cache-Control': 'private, no-store',
    },
  });
};
