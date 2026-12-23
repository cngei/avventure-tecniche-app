import { readFile, writeFile, unlink } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import sharp from 'sharp';
import { eq } from 'drizzle-orm';
import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { config } from './config';
import { equipaggio } from './schema';
import type { Tx } from './db';

function path(key: string) {
  if (!/^[0-9a-f-]{36}\.jpg$/.test(key)) error(404);
  return join(config().STORAGE_PATH, key);
}
export const readPhoto = (key: string) => readFile(path(key));
export const removePhoto = (key: string) =>
  unlink(path(key)).catch(() => console.warn('Photo cleanup failed'));
const RIGHE = [
  ['perche', 'Perché ho detto sì'],
  ['posso', 'Dove posso dare una mano'],
  ['cerco', 'Dove ho bisogno di aiuto'],
] as const;
export async function saveBio(tx: Tx, user_id: string, f: FormData) {
  const field = z.string().trim().max(400);
  const bio = z.object({ perche: field, posso: field, cerco: field }).parse(Object.fromEntries(f));
  const [old] = await tx.select().from(equipaggio).where(eq(equipaggio.user_id, user_id));
  // Ogni riga dice da quale testo è partita. Una riga non toccata non cancella quella scritta altrove.
  for (const [k, nome] of RIGHE) {
    // Il primo è il testo di partenza; gli altri sono invii di questa pagina rimasti senza risposta.
    const note = f.getAll('versione_' + k).map((t) => String(t).trim()),
      adesso = (old?.[k] ?? '').replace(/\r\n?/g, '\n').trim();
    if (!note.length || note.includes(adesso)) continue;
    if (bio[k] === note[0]) bio[k] = adesso;
    else if (bio[k] !== adesso)
      error(409, `«${nome}» è cambiata su un altro dispositivo: scegli qui sotto quale testo tenere.`);
  }
  const current = old?.foto_path ?? null;
  let foto_path = current;
  const file = f.get('foto');
  // «remove» arriva dalle pagine aperte prima dell'aggiornamento.
  if (f.has('togli_foto') || f.has('remove')) foto_path = null;
  else if (file instanceof File && file.size) {
    if (file.size > 5 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
      error(400, 'Usa una foto JPG, PNG o WebP entro 5 MB');
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 25000000 });
    const meta = await image.metadata().catch(() => error(400, 'Immagine non valida'));
    if (!['jpeg', 'png', 'webp'].includes(meta.format)) error(400, 'Formato non valido');
    const buffer = await image
      .rotate()
      .resize(600, 600, { fit: 'inside', withoutEnlargement: true })
      .jpeg()
      .toBuffer()
      .catch(() => error(400, 'Immagine non valida'));
    foto_path = randomUUID() + '.jpg';
    await writeFile(path(foto_path), buffer, { flag: 'wx', mode: 0o600 });
  }
  const data = { ...bio, foto_path, aggiornato_il: new Date().toISOString() };
  await tx
    .insert(equipaggio)
    .values({ user_id, ...data })
    .onConflictDoUpdate({ target: equipaggio.user_id, set: data });
  return current !== foto_path ? current : null;
}
