import { eq } from 'drizzle-orm';
import { error } from '@sveltejs/kit';
import { approved } from '#lib/server/auth.ts';
import { db } from '#lib/server/db.ts';
import { corsi, documenti } from '#lib/server/schema.ts';
import { textVars } from '#lib/server/numeri.ts';
import { fill } from '#lib/numeri.ts';
import { documentoCapi } from '#lib/domain.ts';
import { messaggioPronto } from '#lib/messaggio.ts';
import type { RequestHandler } from './$types';
export const GET: RequestHandler = async ({ params, locals }) => {
  const p = approved(locals.profile);
  if (!/^[a-z0-9-]+$/.test(params.slug)) error(404);
  const [doc] = await db.select().from(documenti).where(eq(documenti.slug, params.slug));
  if (!doc) error(404);
  const [corso] = p.corso
    ? await db
        .select({ ambito: corsi.ambito, nome: corsi.nome })
        .from(corsi)
        .where(eq(corsi.codice, p.corso))
    : [];
  const valori = { ...(await textVars(db)), ...documentoCapi(p.ambito ?? corso?.ambito) };
  const { guida } =
    corso && p.ruolo === 'maestro'
      ? messaggioPronto(doc.md, {
          ambito: corso.ambito,
          corso: corso.nome,
          nome: p.nome,
          cognome: p.cognome,
        })
      : { guida: doc.md };
  return new Response(fill(guida, valori), {
    headers: {
      'content-type': 'text/markdown; charset=utf-8',
      'content-disposition': 'attachment; filename="' + doc.slug + '.md"',
    },
  });
};
