import { test, expect, type Page, type Locator } from '@playwright/test';
import { createServer } from 'node:http';
import { demoIssuer } from '../scripts/demo/issuer.ts';
import pg from 'pg';
import sharp from 'sharp';
import { VADEMECUM_CAPI } from '../src/lib/domain.ts';
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
const issuer = 'http://127.0.0.1:4118';
const admins = new Set(['admin']);
const oidc = createServer(demoIssuer(issuer, 'http://127.0.0.1:4117', (user) => admins.has(user)));
test.beforeAll(async () => {
  await db.connect();
  if ((await db.query('select current_database() as name')).rows[0].name !== 'at_test')
    throw Error('Wrong database');
  await db.query(`truncate profili,corsi,specialita,documenti cascade;
 insert into corsi(codice,ambito,nome,ordine) values ('ER1','Erranti','Bosco',1),('AV1','Avamposto','Mare',2);
 update corsi set specialita=array['Natura'];
 insert into profili(email,ruolo,approvato,corso,ambito,nome) values
 ('maestro@example.org','maestro',true,'ER1',null,'Maestro'),
 ('ambito@example.org','ambito',true,null,'Erranti','Responsabile'),
 ('settore@example.org','settore',true,null,null,'Settore');
 insert into documenti(slug,titolo,md) values ('spunti','Spunti','## Prova<script>alert(1)</script>');
 insert into specialita(nome,area,tipo) values('Natura','Creatività','verde');
 insert into prove_po(specialita,n,testo) values ('Natura',1,'Una prova di natura');
 insert into budget_corso(corso,tetto) values ('ER1',100)`);
  await new Promise<void>((resolve) => oidc.listen(4118, '127.0.0.1', resolve));
});
test.afterAll(async () => {
  oidc.close();
  await db.end();
});
async function login(page: Page, user: string) {
  await page.goto('/');
  await page.getByText('Accedi con CNGEI').click();
  await page.locator('button[name=user][value="' + user + '"]').click();
  await expect(page.getByRole('button', { name: 'Esci', exact: true })).toBeVisible({ timeout: 6000 });
  await page.waitForLoadState('networkidle');
}
test('pending user, protected documents, self-assignment, logout and expiry', async ({ page }) => {
  await login(page, 'pending');
  expect((await page.request.get('/documenti/spunti')).status()).toBe(403);
  await page.getByLabel('Nome', { exact: true }).fill('Ada');
  await page.getByLabel('Cognome').fill('Test');
  await page.getByLabel('Sezione').fill('Roma');
  await page.getByLabel('Telefono').fill('123456');
  await page.locator('[name=assignment]').selectOption('AV1');
  page.once('dialog', (d) => {
    expect(d.message()).toContain('È proprio il tuo corso?');
    void d.accept();
  });
  await page.getByText('Conferma').click();
  await expect(page.locator('.lv')).toContainText('AV1');
  await page.getByRole('button', { name: 'Esci', exact: true }).click();
  await expect(page.getByText('Accedi con CNGEI')).toBeVisible();
  await login(page, 'pending');
  await db.query("update sessions set expires=now()-interval '1 hour'");
  await page.reload();
  await expect(page.getByText('Accedi con CNGEI')).toBeVisible();
});
test('maestro edits own plan, estimates costs, posts a question and cannot access another plan', async ({
  page,
}, info) => {
  await login(page, 'maestro');
  await page.screenshot({ path: info.outputPath('mappa.png'), fullPage: true, animations: 'disabled' });
  expect((await page.request.get('/?v=corso&c=AV1')).status()).toBe(403);
  expect((await page.request.get('/?v=persone')).status()).toBe(403);
  const other = await page.request.post('/', {
    headers: { origin: 'http://127.0.0.1:4117', accept: 'application/json' },
    form: { action: 'addMoment', corso: 'AV1' },
  });
  expect(other.status()).toBe(403);
  await page.goto('/?v=corso', { waitUntil: 'networkidle' });
  await page.getByText('+ Aggiungi un momento · mattino').click();
  await expect(page.locator('summary').filter({ hasText: 'Nuovo momento' })).toBeVisible();
  await page.getByLabel('Materiale', { exact: true }).fill('Corda');
  await page.getByLabel('€ a pezzo').fill('2,50');
  await page.getByRole('button', { name: '+ Aggiungi materiale' }).click();
  await expect(page.locator('table')).toContainText('45,00');
  await page.goto('/?v=domande', { waitUntil: 'networkidle' });
  await page.locator('textarea[name=testo]').fill('Chi coordina il corso?');
  await page.getByText('Pubblica la domanda').click();
  await expect(page.locator('article')).toContainText('Chi coordina');
});
test('supervisors, restricted questions and administration', async ({ page }) => {
  await db.query(
    `insert into domande(corso,autore,testo) select 'ER1',user_id,'Chi coordina il corso?' from profili where ruolo='maestro' and corso='ER1' and not exists(select from domande where corso='ER1')`,
  );
  await login(page, 'ambito');
  expect((await page.request.get('/?v=capi&c=AV1')).status()).toBe(403);
  await page.goto('/?v=domande', { waitUntil: 'networkidle' });
  await page.getByText('Gira ai Responsabili di Area').click();
  await expect(
    page.locator('section').filter({ hasText: 'Salite ai Responsabili di Area' }).locator('article'),
  ).toHaveCount(1);
  await expect(page.getByText('Rispondi', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Esci', exact: true }).click();
  await login(page, 'settore');
  await page.goto('/?v=persone');
  await expect(page.getByText('Libera ruolo')).toHaveCount(0);
  await page.getByRole('button', { name: 'Esci', exact: true }).click();
  await login(page, 'admin');
  await page.goto('/?v=domande', { waitUntil: 'networkidle' });
  await page.getByLabel('La tua risposta').fill('La squadra.');
  await page.getByText('Rispondi', { exact: true }).click();
  await expect(page.locator('.dqr')).toContainText('La squadra.');
  await page.goto('/?v=persone');
  await expect(page.getByText('Libera ruolo').first()).toBeVisible();
});
test('abstract, staff and authorized photo management', async ({ page }, info) => {
  await login(page, 'maestro');
  await page.goto('/?v=scheda', { waitUntil: 'networkidle' });
  await page.locator('[name=cosa]').fill('Attività in pattuglia. '.repeat(7));
  await expect(page.getByText('Più lungo di 130 caratteri')).toBeVisible();
  await page.locator('[name=cosa]').fill('Attività in pattuglia. '.repeat(4));
  await expect(page.getByText('Più lungo di 130 caratteri')).toHaveCount(0);
  await page.locator('[name=output]').fill('Materiali e nuove tecniche da portare al campo.');
  await page.locator('[name=titolo]').fill('Esploriamo');
  await page.getByText('Una prova di natura').click();
  await page.locator('[name=fisico]').selectOption('Medio');
  for (const nome of ['Costruire', 'Raccontare'])
    await page.getByRole('button', { name: nome, exact: true }).click();
  await expect(page.getByText('scelte 2 su 3')).toBeVisible();
  await page.getByRole('button', { name: 'Esplorare', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Guidare gli altri', exact: true })).toBeDisabled();
  await page.locator('[name=capacita]').fill('Niente');
  await expect(page.locator('[name=portate]')).toHaveAttribute('maxlength', '80');
  await page.locator('[name=portate]').fill('Una macchina fotografica');
  for (let i = 0; i < 3; i++)
    await page
      .locator('[name=domanda]')
      .nth(i)
      .fill('Sapete fare il passo ' + i + '?');
  await expect(page.locator('[name=bisogno]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Consegno l’abstract' }).click();
  await expect(page.getByText('Abstract consegnato, in lettura')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Abstract consegnato, in lettura')).toBeVisible();
  await page.screenshot({ path: info.outputPath('abstract.png'), fullPage: true });
  await page.goto('/?v=capi', { waitUntil: 'networkidle' });
  await page.getByLabel('Nome e cognome').fill('Ada Test');
  await page.getByLabel('Stato').selectOption('Ci sta');
  await page.getByRole('button', { name: '+ Aggiungi un Capo Corso' }).click();
  await expect(page.getByText('Ne hai trovati 1 su 6')).toBeVisible();
  await page.goto('/?v=carta', { waitUntil: 'networkidle' });
  await page.locator('[name=foto]').setInputFiles({
    name: 'test.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
      'base64',
    ),
  });
  await page.getByRole('button', { name: 'Salva carta' }).click();
  await expect(page.getByText('Immagine non valida')).toBeVisible();
  const photo = await sharp({ create: { width: 20, height: 20, channels: 3, background: 'red' } })
    .png()
    .toBuffer();
  await page
    .locator('[name=foto]')
    .setInputFiles({ name: 'valid.png', mimeType: 'image/png', buffer: photo });
  await page.getByRole('button', { name: 'Salva carta' }).click();
  const img = page.locator('img[src^="/foto/"]').first();
  await expect(img).toBeVisible();
  const path = await img.getAttribute('src');
  expect((await page.request.get(path!)).headers()['content-type']).toBe('image/jpeg');
  await page.getByText('Togli foto').click();
  await expect(img).toHaveCount(0);
  expect((await page.request.get(path!)).status()).toBe(404);
});
test('administrator approves and revokes an applicant', async ({ page }) => {
  await db.query("insert into profili(email,nome) values ('applicant@example.org','Applicant')");
  await login(page, 'admin');
  await page.goto('/?v=persone', { waitUntil: 'networkidle' });
  const row = page.locator('article').filter({ hasText: 'Applicant' });
  await expect(row.locator('option[value=admin]')).toHaveCount(0);
  const {
    rows: [{ user_id }],
  } = await db.query("select user_id from profili where email='applicant@example.org'");
  expect(
    (
      await postCourse(page, { action: 'manage', decision: 'approve', id: user_id, role: 'admin' })
    ).status(),
  ).toBe(400);
  await row.locator('[name=role]').selectOption('ambito');
  await row.locator('[name=area]').selectOption('Erranti');
  await row.getByText('Assegna ruolo').click();
  await expect(row).toContainText('Responsabile di Contesto · Erranti');
  page.once('dialog', (d) => d.accept());
  await row.getByText('Libera ruolo').click();
  await expect(row).toContainText('Revocato');
});
test('approved navigation, sanitized guides and reporting', async ({ page }) => {
  await login(page, 'admin');
  for (const view of [
    'istanze',
    'equipaggio',
    'rubrica',
    'numeri',
    'riunioni',
    'calendario',
    'po',
    'budget',
    'cruscotto',
    'spunti',
  ]) {
    const response = await page.goto('/?v=' + view);
    expect(response?.status()).toBe(200);
    await expect(page.locator('main h1').first()).toBeVisible();
  }
  await expect(page.locator('.doc h2')).toHaveText('Prova');
  expect(await page.locator('.doc script').count()).toBe(0);
});

async function postCourse(page: Page, form: Record<string, string>) {
  return page.request.post('/', {
    headers: { origin: 'http://127.0.0.1:4117', accept: 'application/json' },
    form: { corso: 'ER1', ...form },
  });
}
test('review, resubmission, approval and restricted reopening', async ({ page }) => {
  await db.query(`insert into schede(corso,stato,dati) values ('ER1','consegnata_app','{"titolo":"Bosco & mare","cosa":"Una giornata","output":"Ricordo","fisico":"Medio","prova_n":1,"prova":"Una prova di natura","capacita":"Niente","portate":"Un apparecchio che fa video","etichette":["Raccontare","acqua","Esplorare","Costruire"],"bisogni":["Accendere quando piove"," ","Meno legna","Turni del fuoco"],"domande_livello":["Sai farlo?","Lo sai dire?","Puoi insegnarlo?"]}') on conflict (corso) do update set dati=excluded.dati,stato=excluded.stato;
 insert into consegne(corso,tipo) values('ER1','abstract') on conflict(corso,tipo) do update set stato='consegnata',giri=1`);
  const {
    rows: [delivery],
  } = await db.query("select id from consegne where corso='ER1' and tipo='abstract'");
  const review = { action: 'review', id: delivery.id, giri: '1', esito: 'revisione' };
  await login(page, 'maestro');
  expect((await postCourse(page, { action: 'sheet' })).status()).toBe(409);
  expect((await postCourse(page, review)).status()).toBe(403);
  expect((await postCourse(page, { action: 'deliver', tipo: 'completa' })).status()).toBe(409);
  expect((await postCourse(page, { action: 'deliver', tipo: 'scheda' })).status()).toBe(400);
  expect((await page.request.get('/scheda/AV1')).status()).toBe(403);
  const doc = await page.request.get('/scheda/ER1');
  expect(doc.status()).toBe(200);
  expect((await doc.body()).subarray(0, 2).toString()).toBe('PK');
  expect((await doc.body()).toString()).toContain('Bosco &amp; mare');
  await page.getByRole('button', { name: 'Esci', exact: true }).click();
  await login(page, 'ambito');
  expect((await postCourse(page, review)).status()).toBe(400);
  expect((await postCourse(page, { ...review, corso: 'AV1', nota: 'Test' })).status()).toBe(403);
  await page.goto('/?v=cruscotto', { waitUntil: 'networkidle' });
  await page.getByLabel('Nota per il Maestro').fill('Chiarire il titolo');
  await page.getByText('Chiedi revisione').click();
  await expect(page.getByText('In revisione · 1')).toBeVisible();
  await page.getByRole('button', { name: 'Esci', exact: true }).click();
  await login(page, 'maestro');
  await page.goto('/?v=scheda', { waitUntil: 'networkidle' });
  await expect(page.getByText('Chiarire il titolo')).toBeVisible();
  await page.locator('[name=titolo]').fill('Il bosco');
  await page.getByText('Consegno di nuovo').click();
  await expect(page.locator('[name=titolo]')).toBeDisabled();
  await page.getByRole('button', { name: 'Esci', exact: true }).click();
  await login(page, 'ambito');
  expect((await postCourse(page, { ...review, esito: 'ok' })).status()).toBe(409);
  expect((await postCourse(page, { ...review, esito: 'ok', giri: '2' })).status()).toBe(200);
  // Dopo l'Ok il catalogo legge il testo, e può tenerlo in memoria.
  const feed = await page.request.get('/catalogo-pubblico');
  expect(feed.headers()['cache-control']).toBe('public, max-age=60');
  expect(feed.headers()['access-control-allow-origin']).toBe('*');
  const er1 = (await feed.json()).find((x: { corso: string }) => x.corso === 'ER1');
  expect(er1.titolo).toBe('Il bosco');
  // I bisogni li scrive la pattuglia, non il Maestro: nel catalogo non escono nemmeno se restano in una bozza vecchia.
  expect(er1).not.toHaveProperty('bisogni');
  const reopen = { ...review, esito: 'riapri', giri: '2', nota: 'Un ultimo controllo' };
  expect((await postCourse(page, reopen)).status()).toBe(403);
  await page.getByRole('button', { name: 'Esci', exact: true }).click();
  await login(page, 'admin');
  expect((await postCourse(page, reopen)).status()).toBe(200);
  expect(
    (await db.query('select stato,giri,nota from consegne where id=$1', [delivery.id])).rows[0],
  ).toEqual({ stato: 'revisione', giri: 2, nota: reopen.nota });
  // Riaperto: il Maestro riscrive, ma nel catalogo resta l'ultimo testo approvato.
  await db.query(
    `update schede set dati=jsonb_set(dati,'{titolo}','"Bozza non letta"') where corso='ER1'`,
  );
  expect(
    (await db.query("select stato,pubblicata->>'titolo' as t from schede where corso='ER1'")).rows[0],
  ).toEqual({ stato: 'in_corso', t: 'Il bosco' });
});
test('instances recalculate staffing, costs and capacity, with a return to equal allocation', async ({
  page,
}) => {
  await db.query(`update budget_corso set per_ragazzo=1 where corso='ER1';
 insert into numeri_campo(chiave,gruppo,etichetta,valore) values ('istanze_base_tot','Test','Test',72) on conflict(chiave) do update set valore=72`);
  await login(page, 'admin');
  await page.goto('/?v=istanze', { waitUntil: 'networkidle' });
  const card = page.locator('form.panel').filter({ hasText: 'ER1' });
  await card.locator('[name=istanze]').fill('5');
  await card.locator('[name=iscritti]').fill('900');
  await card.getByText('Salva').click();
  await expect(card).toContainText('30 ragazzi per istanza');
  await expect(card).toContainText('10 Capi');
  await expect(card).toContainText('900,00');
  expect((await postCourse(page, { action: 'instances', istanze: '17' })).status()).toBe(400);
  expect((await postCourse(page, { action: 'instances', istanze: '3', iscritti: '' })).status()).toBe(
    200,
  );
  expect(
    (
      await db.query(
        "select ragazzi_per_istanza::float as n,ragazzi_iscritti from corsi where codice='ER1'",
      )
    ).rows[0],
  ).toEqual({ n: 26.4, ragazzi_iscritti: null });
  await page.getByRole('button', { name: 'Esci', exact: true }).click();
  await login(page, 'settore');
  expect((await postCourse(page, { action: 'instances', istanze: '2', iscritti: '240' })).status()).toBe(
    403,
  );
});
test('plan form preserves requirements, supports home materials and checks submission readiness', async ({
  page,
}) => {
  await db.query(`insert into consegne(corso,tipo,stato) values('ER1','abstract','ok') on conflict(corso,tipo) do update set stato='ok';
 insert into momenti(corso,blocco) values('ER1','pomeriggio')`);
  await login(page, 'maestro');
  await page.goto('/?v=corso', { waitUntil: 'networkidle' });
  await page.getByLabel('Materiale', { exact: true }).last().fill('Zaino');
  await page.getByLabel('Lo portano i ragazzi').last().check();
  await page.getByRole('button', { name: '+ Aggiungi materiale' }).click();
  await expect(page.locator('table')).toContainText('Zaino · da casa');
  await page.evaluate(() =>
    document.querySelectorAll('details.block').forEach((d) => ((d as HTMLDetailsElement).open = true)),
  );
  await page.getByLabel('Cosa resta in mano').fill('Un ricordo della giornata in pattuglia');
  await page.getByLabel('Collaborazione ·').check();
  await page.getByLabel('Su cosa decidono?').fill('A metà mattina');
  await page.getByLabel('Scelta A').fill('Esplorare');
  await page.getByLabel('Scelta B').fill('Costruire');
  await page.getByLabel('Parlare ·').check();
  await page.getByLabel('Dimostrare ·').check();
  await page.locator('[name=piano_b]').fill('Riparo al coperto');
  await page.getByLabel('Rischi e gestione').fill('Verifica dei percorsi');
  await expect(page.locator('form[data-unsaved]')).toHaveCount(0);
  await expect(page.getByText('Consegno la Scheda di Corso')).toBeEnabled();
  await page.getByText('Consegno la Scheda di Corso').click();
  await expect(page.getByText('Consegno la scheda completa')).toBeDisabled();
  await page.reload();
  await page.evaluate(() =>
    document.querySelectorAll('details.block').forEach((d) => ((d as HTMLDetailsElement).open = true)),
  );
  await expect(page.getByLabel('Scelta B')).toHaveValue('Costruire');
  expect((await postCourse(page, { action: 'deliver', tipo: 'completa' })).status()).toBe(400);
});

test('only a valid one-time primary selection can replace the proof', async ({ page }) => {
  await db.query(`delete from consegne where corso='ER1';
 insert into specialita(nome,area,tipo) values('Acqua','Natura','verde');
 insert into specialita_suggerite(corso,specialita) values ('ER1','Natura');
 insert into prove_po(specialita,n,testo) values('Acqua',2,'Preparare la canoa in pattuglia');
 update corsi set principale_candidate=array['Natura','Acqua'] where codice='ER1';
 insert into schede(corso,stato,dati) values('ER1','in_corso','{"po_spec":"Natura","prova_n":1,"prova":"Una prova di natura"}') on conflict(corso) do update set stato='in_corso',dati=excluded.dati`);
  await login(page, 'maestro');
  expect((await postCourse(page, { action: 'principal', principal: 'Qualunque' })).status()).toBe(409);
  await page.goto('/?v=scheda', { waitUntil: 'networkidle' });
  await page.getByLabel('Conferma la specialità principale').selectOption('Acqua');
  await page.getByText('Conferma specialità').click();
  await expect(page.getByText('Preparare la canoa in pattuglia')).toBeVisible();
  await expect(page.locator('[name=prova_n]')).not.toBeChecked();
  expect((await postCourse(page, { action: 'principal', principal: 'Natura' })).status()).toBe(409);
  await page.getByRole('button', { name: 'Natura', exact: true }).click();
  await page.getByLabel('Preparare la canoa').check();
  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      response.request().postData()?.includes('action=sheet') === true,
  );
  await page.getByRole('button', { name: 'Salva bozza' }).click();
  expect((await saved).status()).toBe(200);
  const {
    rows: [{ dati }],
  } = await db.query("select dati from schede where corso='ER1'");
  expect(dati).toMatchObject({
    po_spec: 'Acqua',
    prova_n: 2,
    prova: 'Preparare la canoa in pattuglia',
    specialita_collegate: ['Natura'],
  });
});
test('final submission locks the course until revision', async ({ page }) => {
  await db.query(`delete from consegne where corso='ER1';
 insert into consegne(corso,tipo,stato) select 'ER1',key,'ok' from unnest(array['abstract','scheda','completa','odp']) as key`);
  await login(page, 'maestro');
  expect((await postCourse(page, { action: 'deliver', tipo: 'congelato' })).status()).toBe(200);
  expect((await postCourse(page, { action: 'addMoment', blocco: 'mattino' })).status()).toBe(409);
  await page.goto('/?v=corso', { waitUntil: 'networkidle' });
  await expect(page.getByText('Corso congelato, in attesa di conferma')).toBeVisible();
  await page.getByRole('button', { name: 'Esci', exact: true }).click();
  await login(page, 'ambito');
  await page.goto('/?v=cruscotto', { waitUntil: 'networkidle' });
  await page.getByLabel('Nota per il Maestro').fill('Ripensate il piano B');
  await page.getByText('Chiedi revisione').click();
  await expect(page.getByText('In revisione · 1')).toBeVisible();
  await page.getByRole('button', { name: 'Esci', exact: true }).click();
  await login(page, 'maestro');
  expect((await postCourse(page, { action: 'addMoment', blocco: 'mattino' })).status()).toBe(200);
});

test('CN27 branding and course navigation on mobile', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.locator('.authwrap')).toHaveCSS('background-color', 'rgb(0, 109, 79)');
  await page.screenshot({ path: info.outputPath('login.png'), fullPage: true });
  await db.query(`insert into corsi(codice,ambito,nome,ordine)
 select prefix||n,area,area||' '||n,offset_no+n
 from (values ('ER','Erranti',0),('AV','Avamposto',8),('CR','Crocevia',16)) as areas(prefix,area,offset_no)
 cross join generate_series(1,8) as n on conflict(codice) do nothing`);
  await login(page, 'maestro');
  await expect(page.locator('.pin')).toHaveCount(24);
  await expect(page.locator('.brand img')).toBeVisible();
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(254, 242, 233)');
  await expect(page.locator('.top')).toHaveCSS('background-color', 'rgb(0, 109, 79)');
  await expect(page.locator('.mapbox img')).toHaveJSProperty('complete', true);
  expect(
    await page.locator('.mapbox img').evaluate((img) => (img as HTMLImageElement).naturalWidth),
  ).toBeGreaterThan(0);
  expect(await page.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.screenshot({
    path: info.outputPath('isola-mobile.png'),
    fullPage: true,
    animations: 'disabled',
  });
  await page.getByRole('button', { name: /Il diario di bordo/ }).click();
  await page.getByRole('link', { name: 'Il corso', exact: true }).click();
  await expect(page.locator('main h1')).toHaveText('Il corso');
  await page.screenshot({ path: info.outputPath('corso-mobile.png') });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.screenshot({ path: info.outputPath('isola.png'), animations: 'disabled', fullPage: true });
});

test('Keycloak promotion and removal invalidate other sessions and preserve the course', async ({
  page,
  browser,
}) => {
  const other = await browser.newPage();
  try {
    await login(page, 'maestro');
    await expect(page.locator('.lv')).toContainText('MAESTRO ER1');
    admins.add('maestro');
    await login(other, 'maestro');
    await expect(other.locator('.lv')).toContainText('ADMIN');
    await other.goto('/?v=persone');
    await expect(other.getByText('Responsabile di Area · Keycloak').first()).toBeVisible();
    await page.reload();
    await expect(page.getByText('Accedi con CNGEI')).toBeVisible();

    admins.delete('maestro');
    await login(page, 'maestro');
    await expect(page.locator('.lv')).toContainText('MAESTRO ER1');
    expect((await page.request.get('/?v=persone')).status()).toBe(403);
    await other.goto('/');
    await expect(other.getByText('Accedi con CNGEI')).toBeVisible();
  } finally {
    admins.delete('maestro');
    await other.close();
  }
});

const TESTO = 'La pattuglia accende il fuoco senza fiammiferi e lo tiene vivo tutta la notte.';
const barra = (page: Page) => page.locator('.avvisi');
async function schedaPulita(page: Page) {
  await db.query(`delete from consegne where corso='ER1'; delete from schede where corso='ER1';
 delete from versioni_moduli where corso='ER1'; delete from momenti where corso='ER1';
 delete from materiali where corso='ER1'; delete from capi_corso where corso='ER1';
 update corsi set principale_candidate=null, specialita=array['Natura'] where codice='ER1'`);
  await login(page, 'maestro');
  await page.goto('/?v=scheda', { waitUntil: 'networkidle' });
}
const bozze = (page: Page) =>
  page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('at_bozza')));
const salvato = async () =>
  (
    await db.query(
      "select dati->>'cosa' as cosa, dati->>'output' as output from schede where corso='ER1'",
    )
  ).rows[0];

test('sessione scaduta: il testo resta e si salva dopo il rientro', async ({ page, context }) => {
  await schedaPulita(page);
  await context.clearCookies();
  await page.locator('[name=cosa]').fill(TESTO);
  await expect(barra(page)).toContainText('l’app ti ha fatto uscire');
  await expect(page.locator('[name=cosa]')).toHaveValue(TESTO);
  expect(await salvato()).toBeUndefined();
  const [altra] = await Promise.all([
    context.waitForEvent('page'),
    barra(page).getByRole('link').click(),
  ]);
  await altra.locator('button[name=user][value=maestro]').click();
  await expect(altra.getByRole('button', { name: 'Esci', exact: true })).toBeVisible();
  await altra.close();
  await expect(barra(page)).toHaveCount(0, { timeout: 20000 });
  await expect.poll(async () => (await salvato())?.cosa).toBe(TESTO);
  expect(
    await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('at_bozza'))),
  ).toEqual([]);
});
test('app in riavvio e rete assente: riprova da sola senza perdere niente', async ({
  page,
  context,
}) => {
  await schedaPulita(page);
  let giu = true;
  await page.route('**/*', (r) =>
    giu && r.request().method() === 'POST'
      ? r.fulfill({ status: 503, contentType: 'text/plain', body: 'no available server' })
      : r.continue(),
  );
  await page.locator('[name=cosa]').fill(TESTO);
  await expect(barra(page)).toContainText('Ci riprovo io');
  await page.locator('[name=output]').fill('Continuo a scrivere mentre è giù.');
  giu = false;
  await expect(barra(page)).toHaveCount(0, { timeout: 20000 });
  await expect.poll(salvato).toEqual({ cosa: TESTO, output: 'Continuo a scrivere mentre è giù.' });
  await context.setOffline(true);
  await page.locator('[name=output]').fill('Scritto in treno, senza campo.');
  await expect(barra(page)).toContainText('Ci riprovo io');
  await context.setOffline(false);
  await expect(barra(page)).toHaveCount(0, { timeout: 20000 });
  await expect.poll(async () => (await salvato()).output).toBe('Scritto in treno, senza campo.');
});
test('risposta persa dopo un salvataggio riuscito: nessun falso conflitto', async ({ page }) => {
  await schedaPulita(page);
  let persa = 1;
  await page.route('**/*', async (r) => {
    if (r.request().method() !== 'POST' || !persa) return r.continue();
    persa--;
    await r.fetch();
    await r.abort();
  });
  await page.locator('[name=cosa]').fill(TESTO);
  await expect(barra(page)).toContainText('Ci riprovo io');
  await page.locator('[name=output]').fill('Aggiunta dopo la risposta persa.');
  await expect(barra(page)).toHaveCount(0, { timeout: 20000 });
  await expect.poll(salvato).toEqual({ cosa: TESTO, output: 'Aggiunta dopo la risposta persa.' });
});
test('pagina chiusa senza salvare: la bozza si ritrova, resiste a chi scrive e si rimette', async ({
  page,
  context,
}) => {
  await schedaPulita(page);
  await page.route('**/*', (r) => (r.request().method() === 'POST' ? r.abort() : r.continue()));
  await page.locator('[name=cosa]').fill(TESTO);
  await page.locator('button', { hasText: /^Raccontare$/ }).click();
  await expect(barra(page)).toContainText('copia è al sicuro');
  await page.close();
  const nuova = await context.newPage();
  await nuova.goto('/?v=scheda', { waitUntil: 'networkidle' });
  await expect(barra(nuova)).toContainText('testo non salvato');
  await expect(nuova.locator('[name=cosa]')).toHaveValue('');
  // Punto 3: scrivere non cancella la bozza ritrovata, nemmeno ricaricando.
  await nuova.locator('[name=titolo]').fill('F');
  await expect.poll(async () => !!(await salvato())).toBe(true);
  await expect(barra(nuova)).toContainText('testo non salvato');
  await nuova.reload({ waitUntil: 'networkidle' });
  await barra(nuova).getByText('Rimetti il testo').click();
  await expect(nuova.locator('[name=cosa]')).toHaveValue(TESTO);
  // Punto 14: tornano anche le scelte fatte con i pulsanti.
  await expect(nuova.locator('button[aria-pressed=true]')).toContainText('Raccontare');
  await expect.poll(async () => (await salvato())?.cosa).toBe(TESTO);
  await nuova.reload({ waitUntil: 'networkidle' });
  await expect(nuova.locator('[name=cosa]')).toHaveValue(TESTO);
  await expect(barra(nuova)).toHaveCount(0);
  await expect.poll(() => bozze(nuova)).toEqual([]);
});
test('due finestre: nessuna sovrascrive l’altra senza chiedere', async ({ page, context }) => {
  await schedaPulita(page);
  const altra = await context.newPage();
  await altra.goto('/?v=scheda', { waitUntil: 'networkidle' });
  await page.locator('[name=cosa]').fill(TESTO);
  await expect.poll(async () => (await salvato())?.cosa).toBe(TESTO);
  await page.locator('[name=output]').fill('Secondo salvataggio della stessa finestra.');
  await expect.poll(async () => (await salvato()).output).toContain('Secondo');
  await expect(barra(page)).toHaveCount(0);
  await altra.locator('[name=output]').fill('Dalla seconda finestra.');
  await expect(barra(altra)).toContainText('Hai aperto questa pagina due volte');
  // Punto 11: scrivere in una finestra non tocca la bozza dell'altra.
  const ferme = await bozze(altra);
  expect(ferme).toHaveLength(1);
  await page.locator('[name=titolo]').fill('Terzo');
  await expect(page.locator('form[data-unsaved]')).toHaveCount(0);
  expect(await bozze(altra)).toEqual(ferme);
  await barra(altra).getByText('Carico l’altra').click();
  await expect(altra.locator('[name=cosa]')).toHaveValue(TESTO);
  // Il testo lasciato non si butta: resta da parte.
  await expect(barra(altra)).toContainText('è da parte');
  await barra(altra).getByText('Rimetti il testo').click();
  await expect(altra.locator('[name=output]')).toHaveValue('Dalla seconda finestra.');
  await expect.poll(async () => (await salvato()).output).toBe('Dalla seconda finestra.');
  await page.locator('[name=cosa]').fill('Decido io quale vale, da qui.');
  await expect(barra(page)).toContainText('Hai aperto questa pagina due volte');
  await barra(page).getByText('Tengo quella che vedo qui').click();
  await expect(barra(page)).toHaveCount(0);
  await expect.poll(async () => (await salvato()).cosa).toBe('Decido io quale vale, da qui.');
});
test('punto 1: tanti salvataggi falliti di fila non creano un falso conflitto', async ({ page }) => {
  test.setTimeout(90000);
  await schedaPulita(page);
  await page.locator('[name=titolo]').fill('Prima');
  await expect.poll(async () => !!(await salvato())).toBe(true);
  let giu = true,
    persi = 0;
  await page.route('**/*', async (r) => {
    if (r.request().method() !== 'POST' || !giu) return r.continue();
    // Il primo arriva ma perde la risposta, gli altri non arrivano.
    if (!persi++) await r.fetch();
    await r.abort();
  });
  for (let i = 0; i < 14; i++) {
    await page.locator('[name=cosa]').fill(TESTO + ' ' + i);
    await page.waitForTimeout(1000);
  }
  expect(persi).toBeGreaterThan(10);
  giu = false;
  await expect(barra(page)).toHaveCount(0, { timeout: 40000 });
  await expect.poll(async () => (await salvato()).cosa).toBe(TESTO + ' 13');
});
test('punto 2: ciò che si scrive mentre un salvataggio è in viaggio resta', async ({ page }) => {
  test.setTimeout(120000);
  await schedaPulita(page);
  await db.query(`insert into momenti(corso,titolo) values('ER1','Fuoco');
 insert into materiali(corso,nome) values('ER1','Corda'); insert into capi_corso(corso,nome) values('ER1','Ada')`);
  await page.route('**/*', async (r) => {
    await new Promise((f) => setTimeout(f, 150));
    await r.continue();
  });
  const parole = Array.from({ length: 24 }, (_, i) => 'parola' + i);
  const scrivi = async (campo: ReturnType<Page['locator']>, query: string) => {
    await campo.click();
    await page.keyboard.press('ControlOrMeta+a');
    // Come una persona: tasti e basta, senza rimettere il cursore nel campo.
    for (const [i, parola] of parole.entries()) {
      await page.keyboard.type((i ? ' ' : '') + parola);
      await page.waitForTimeout([200, 950, 1100, 1300][i % 4]);
    }
    await expect(campo).toHaveValue(parole.join(' '));
    await expect.poll(async () => (await db.query(query)).rows[0].v).toBe(parole.join(' '));
  };
  await page.goto('/?v=corso', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
  await scrivi(
    page.locator('[name=cosa_si_fa]'),
    "select cosa_si_fa as v from momenti where corso='ER1'",
  );
  await scrivi(page.locator('[name=nome]').first(), "select nome as v from materiali where corso='ER1'");
  await scrivi(
    page.locator('[name=piano_b]'),
    "select piano_b->0->>'a' as v from corso_quadro where corso='ER1'",
  );
  await page.goto('/?v=capi', { waitUntil: 'networkidle' });
  await apri(page);
  await scrivi(
    page.locator('[name=note]').first(),
    "select note as v from capi_corso where corso='ER1'",
  );
});
test('punti 4 e 7: «Tengo quella che vedo qui» tiene davvero quella, e solo contro ciò che ha mostrato', async ({
  page,
  context,
}) => {
  await schedaPulita(page);
  await db.query("insert into momenti(corso,titolo) values('ER1','Fuoco')");
  const altra = await context.newPage();
  for (const p of [page, altra]) {
    await p.goto('/?v=corso', { waitUntil: 'networkidle' });
    await p.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
  }
  const cosa = async () =>
    (await db.query("select cosa_si_fa from momenti where corso='ER1'")).rows[0].cosa_si_fa;
  await page.locator('[name=cosa_si_fa]').fill('Testo della prima.');
  await expect.poll(cosa).toBe('Testo della prima.');
  await altra.locator('[name=cosa_si_fa]').fill('Testo della seconda.');
  await expect(barra(altra)).toContainText('Hai aperto questa pagina due volte');
  await altra.getByLabel('Materiale', { exact: true }).last().fill('Corda');
  await altra.getByText('+ Aggiungi materiale').click();
  await expect(altra.locator('table')).toContainText('Corda');
  await expect(altra.locator('[name=cosa_si_fa]')).toHaveValue('Testo della seconda.');
  // Punto 7: premuto senza rete, mentre l'altra finestra continua a lavorare.
  await altra.route('**/*', (r) => (r.request().method() === 'POST' ? r.abort() : r.continue()));
  await barra(altra).getByText('Tengo quella che vedo qui').click();
  await expect(barra(altra)).toContainText('Ci riprovo io');
  await page.locator('[name=cosa_si_fa]').fill('Lavoro fatto dopo.');
  await expect.poll(cosa).toBe('Lavoro fatto dopo.');
  await altra.unroute('**/*');
  await expect(barra(altra)).toContainText('Quale tieni?', { timeout: 20000 });
  expect(await cosa()).toBe('Lavoro fatto dopo.');
  await barra(altra).getByText('Tengo quella che vedo qui').click();
  await expect.poll(cosa).toBe('Testo della seconda.');
  // Punto 10: chi non ha niente in sospeso riceve i dati nuovi e non trova conflitti.
  await page.getByLabel('Materiale', { exact: true }).last().fill('Telo');
  await page.getByRole('button', { name: '+ Aggiungi materiale' }).click();
  await expect(page.locator('[name=cosa_si_fa]')).toHaveValue('Testo della seconda.');
  await page.locator('[name=cosa_si_fa]').fill('E io continuo da qui.');
  await expect.poll(cosa).toBe('E io continuo da qui.');
  await expect(barra(page)).toHaveCount(0);
});
test('punto 5: le bozze spariscono con «Esci», con un altro utente e quando scadono', async ({
  page,
}) => {
  await schedaPulita(page);
  await page.route('**/*', (r) =>
    r.request().method() === 'POST' && !r.request().url().includes('/auth/') ? r.abort() : r.continue(),
  );
  await page.locator('[name=cosa]').fill('Chiamare Ada al 0000000');
  await expect.poll(() => bozze(page)).toHaveLength(1);
  page.on('dialog', (d) => void d.accept());
  await page.getByRole('button', { name: 'Esci', exact: true }).click();
  await expect(page.getByText('Accedi con CNGEI')).toBeVisible();
  expect(await bozze(page)).toEqual([]);
  const metti = (utente: string, giorni: number) =>
    page.evaluate(
      ([u, g]) =>
        localStorage.setItem(
          `at_bozza:${u}:ER1:sheet:x`,
          JSON.stringify({ quando: Date.now() - Number(g) * 864e5, stato: {} }),
        ),
      [utente, giorni],
    );
  await metti('vecchia', 8);
  await metti('recente', 1);
  await page.reload();
  await expect.poll(() => bozze(page)).toEqual(['at_bozza:recente:ER1:sheet:x']);
  await page.unroute('**/*');
  await login(page, 'maestro');
  await expect.poll(() => bozze(page)).toEqual([]);
});
test('punto 6: ripetere un invio rimasto senza risposta non crea doppioni', async ({ page }) => {
  await schedaPulita(page);
  await db.query("delete from domande where corso='ER1'");
  const conta = async (tabella: string) =>
    (await db.query(`select count(*)::int as n from ${tabella} where corso='ER1'`)).rows[0].n;
  const perdiUna = async () => {
    let persa = false;
    await page.unroute('**/*');
    await page.route('**/*', async (r) => {
      if (r.request().method() !== 'POST' || persa) return r.continue();
      persa = true;
      await r.fetch();
      await r.abort();
    });
  };
  await page.goto('/?v=corso', { waitUntil: 'networkidle' });
  const nome = page.getByLabel('Materiale', { exact: true }).last();
  await perdiUna();
  await nome.fill('Corda');
  await page.getByRole('button', { name: '+ Aggiungi materiale' }).click();
  await expect(barra(page)).toContainText('non sappiamo se il testo è arrivato');
  expect(await conta('materiali')).toBe(1);
  await page.getByRole('button', { name: '+ Aggiungi materiale' }).click();
  await expect(page.locator('table')).toContainText('Corda');
  await expect(barra(page)).toHaveCount(0);
  await expect(nome).toHaveValue('');
  expect(await conta('materiali')).toBe(1);
  // Se intanto il testo è cambiato lo si dice, invece di perdere la correzione.
  await perdiUna();
  await nome.fill('Telo');
  await page.getByRole('button', { name: '+ Aggiungi materiale' }).click();
  await expect(barra(page)).toContainText('non sappiamo se il testo è arrivato');
  await nome.fill('Telo grande');
  await page.getByRole('button', { name: '+ Aggiungi materiale' }).click();
  await expect(barra(page)).toContainText('era già arrivato');
  await expect(nome).toHaveValue('Telo grande');
  expect(await conta('materiali')).toBe(2);
  await page.goto('/?v=capi', { waitUntil: 'networkidle' });
  await perdiUna();
  await page.locator('[name=nome]').last().fill('Ada');
  await page.getByRole('button', { name: '+ Aggiungi un Capo Corso' }).click();
  await expect(barra(page)).toContainText('non sappiamo se il testo è arrivato');
  await page.getByRole('button', { name: '+ Aggiungi un Capo Corso' }).click();
  await expect(barra(page)).toHaveCount(0);
  expect(await conta('capi_corso')).toBe(1);
  await page.goto('/?v=domande', { waitUntil: 'networkidle' });
  await perdiUna();
  await page.locator('[name=testo]').fill('Quanta legna possiamo usare?');
  const chiedi = page.locator('form:has([name=testo]) button').last();
  await chiedi.click();
  await expect(barra(page)).toContainText('non sappiamo se il testo è arrivato');
  await chiedi.click();
  await expect(barra(page)).toHaveCount(0);
  expect(await conta('domande')).toBe(1);
});
const COMPLETA = {
  titolo: 'Il coraggio del fuoco',
  cosa: TESTO,
  output: 'Il fuoco che sanno accendere anche sotto la pioggia.',
  capacita: 'Niente',
  portate: 'Niente',
  fisico: 'Medio',
  prova_n: 1,
  prova: 'Una prova di natura',
  etichette: ['Costruire', 'Raccontare', 'Esplorare'],
  domande_livello: [
    'Hai già acceso un fuoco?',
    'Lo sai fare senza carta?',
    'Sai insegnarlo a un altro?',
  ],
};
test('punto 8: «Consegno» senza rete non spegne il salvataggio automatico', async ({ page }) => {
  await schedaPulita(page);
  await db.query("insert into schede(corso,dati) values('ER1',$1)", [JSON.stringify(COMPLETA)]);
  await page.reload({ waitUntil: 'networkidle' });
  await page.route('**/*', (r) => (r.request().method() === 'POST' ? r.abort() : r.continue()));
  await page.locator('[name=output]').fill('Scritto appena prima di consegnare, senza rete.');
  await page.getByRole('button', { name: 'Consegno l’abstract' }).click();
  await expect(barra(page)).toContainText('non sappiamo se il testo è arrivato');
  await page.unroute('**/*');
  await expect
    .poll(async () => (await salvato()).output, { timeout: 20000 })
    .toBe('Scritto appena prima di consegnare, senza rete.');
  expect((await db.query("select 1 from consegne where corso='ER1'")).rowCount).toBe(0);
  await page.getByRole('button', { name: 'Consegno l’abstract' }).click();
  await expect(page.getByText('Abstract consegnato, in lettura')).toBeVisible();
  await expect(barra(page)).toHaveCount(0);
});
test('consegna arrivata con risposta persa: ciò che si scrive dopo si può copiare', async ({ page }) => {
  await schedaPulita(page);
  await db.query("insert into schede(corso,dati) values('ER1',$1)", [JSON.stringify(COMPLETA)]);
  await page.reload({ waitUntil: 'networkidle' });
  let persa = false;
  await page.route('**/*', async (r) => {
    if (r.request().method() !== 'POST' || persa) return r.continue();
    persa = true;
    await r.fetch();
    await r.abort();
  });
  await page.getByRole('button', { name: 'Consegno l’abstract' }).click();
  await expect(barra(page)).toContainText('non sappiamo se il testo è arrivato');
  await page.locator('[name=output]').fill('Aggiunto dopo aver consegnato.');
  await expect(barra(page)).toContainText('La consegna era arrivata');
  await expect(barra(page).locator('textarea')).toHaveValue(/Aggiunto dopo aver consegnato/);
  await expect(page.getByText('Abstract consegnato, in lettura')).toBeVisible();
  expect((await db.query("select 1 from consegne where corso='ER1'")).rowCount).toBe(1);
});
test('punto 9: se un momento è eliminato altrove il testo resta da copiare, anche ricaricando', async ({
  page,
}) => {
  await schedaPulita(page);
  await db.query("insert into momenti(corso,titolo) values('ER1','Fuoco')");
  await page.goto('/?v=corso', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
  await db.query("delete from momenti where corso='ER1'");
  await page.locator('[name=cosa_si_fa]').fill('Un’ora di lavoro.');
  await expect(barra(page)).toContainText('eliminata in un’altra finestra');
  await expect(barra(page).locator('textarea')).toHaveValue(/Un’ora di lavoro/);
  await page.reload({ waitUntil: 'networkidle' });
  await expect(barra(page).locator('textarea')).toHaveValue(/Un’ora di lavoro/);
  await barra(page).getByText('Fatto, chiudi').click();
  await expect(barra(page)).toHaveCount(0);
  expect(await bozze(page)).toEqual([]);
});
test('punti 15 e 16: avviso onesto, unico per tutti i moduli e piccolo sul telefono', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await schedaPulita(page);
  await db.query(`insert into momenti(corso,titolo) values('ER1','Fuoco');
 insert into materiali(corso,nome) values('ER1','Corda'),('ER1','Telo')`);
  await page.goto('/?v=corso', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
  await context.setOffline(true);
  await page.locator('[name=cosa_si_fa]').fill('a');
  await page.locator('[name=nome]').nth(0).fill('Corda 2');
  await page.locator('[name=nome]').nth(1).fill('Telo 2');
  await expect(barra(page)).toContainText('Il momento «Fuoco»');
  await expect(barra(page)).toContainText('Il materiale «Corda»');
  await expect(barra(page)).toContainText('Il materiale «Telo»');
  await expect(barra(page).locator('.avviso')).toHaveCount(1);
  expect((await barra(page).boundingBox())!.height).toBeLessThan(800 * 0.35);
  await context.setOffline(false);
  await expect(barra(page)).toHaveCount(0, { timeout: 20000 });
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('piena', 'QuotaExceededError');
    };
  });
  await context.setOffline(true);
  await page.locator('[name=cosa_si_fa]').fill('b');
  await expect(barra(page)).toContainText('non chiudere questa pagina');
  await expect(barra(page)).not.toContainText('al sicuro');
  await context.setOffline(false);
  await expect(barra(page)).toHaveCount(0, { timeout: 20000 });
});
test('rete che cade subito dopo un salvataggio: il modulo resta e si continua a scrivere', async ({
  page,
}) => {
  await schedaPulita(page);
  let giu = false;
  // Il salvataggio passa, da lì in poi non passa più niente.
  await page.route('**/*', async (r) => {
    if (giu) return r.abort();
    const salva = (r.request().postData() ?? '').includes('versione_nuova');
    await r.continue();
    if (salva) giu = true;
  });
  await page.locator('[name=cosa]').fill(TESTO);
  await expect.poll(async () => (await salvato())?.cosa).toBe(TESTO);
  await page.waitForTimeout(1500);
  await expect(page.locator('[name=cosa]')).toHaveValue(TESTO);
  await page.locator('[name=output]').fill('Scritto quando la rete non c’è già più.');
  await expect(barra(page)).toContainText('Ci riprovo io');
  await expect(page.locator('[name=output]')).toHaveValue('Scritto quando la rete non c’è già più.');
  await page.unroute('**/*');
  await expect
    .poll(async () => (await salvato()).output, { timeout: 20000 })
    .toBe('Scritto quando la rete non c’è già più.');
  await expect(barra(page)).toHaveCount(0);
});
test('rete ferma, finestre vecchie e Capi Corso', async ({ page, context }) => {
  test.setTimeout(90000);
  await schedaPulita(page);
  let ferma = true;
  await page.route('**/*', (r) =>
    ferma && r.request().method() === 'POST' ? new Promise(() => {}) : r.continue(),
  );
  await page.locator('[name=cosa]').fill(TESTO);
  // Una richiesta che non torna mai non blocca il modulo per sempre.
  await expect(barra(page)).toContainText('Ci riprovo io', { timeout: 35000 });
  ferma = false;
  await expect.poll(async () => (await salvato())?.cosa, { timeout: 20000 }).toBe(TESTO);
  // Punto 13: una finestra aperta prima dell'aggiornamento non sovrascrive in silenzio.
  const vecchia = await postCourse(page, { action: 'plan', piano_b: '', requisiti: '{}' });
  expect(vecchia.status()).toBe(400);
  expect((await postCourse(page, { action: 'sheet', cosa: 'sopra' })).status()).toBe(409);
  expect((await salvato()).cosa).toBe(TESTO);
  await db.query("insert into capi_corso(corso,nome) values('ER1','Ada')");
  await page.goto('/?v=capi', { waitUntil: 'networkidle' });
  await apri(page);
  await context.setOffline(true);
  await page.locator('[name=telefono]').first().fill('0000000');
  await expect(barra(page)).toContainText('non chiudere questa pagina');
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('0000000');
  await context.setOffline(false);
  await expect(barra(page)).toHaveCount(0, { timeout: 20000 });
});
const TASTI = 'Zappa grande con manico di legno';
const apri = (page: Page) =>
  page.evaluate(() => {
    document.querySelectorAll('details').forEach((d) => (d.open = true));
    document
      .querySelectorAll<HTMLButtonElement>('.capo .apri[aria-expanded=false]')
      .forEach((b) => b.click());
  });
const lenta = (page: Page, ms: number) =>
  page.route('**/*', async (r) => {
    if (r.request().method() === 'POST') await new Promise((f) => setTimeout(f, ms));
    await r.continue().catch(() => {});
  });
const senzaPost = (page: Page) =>
  page.route('**/*', (r) => (r.request().method() === 'POST' ? r.abort() : r.continue()));
/** Lascia passare il primo invio che contiene `segno`, poi più niente. */
const cadeDopo = async (page: Page, segno: string) => {
  let giu = false;
  await page.route('**/*', async (r) => {
    if (r.request().method() !== 'POST') return r.continue();
    if (giu) return r.abort();
    if ((r.request().postData() ?? '').includes(segno)) giu = true;
    await r.continue();
  });
};
test('seconda rilettura 1: cambiando pagina dentro l’app la copia si ritrova', async ({ page }) => {
  await schedaPulita(page);
  page.on('dialog', (d) => void d.accept());
  const vai = async (menu: string, voce: string) => {
    await page.getByRole('button', { name: menu }).click();
    await page.locator('.ngm').getByRole('link', { name: voce, exact: true }).click();
    await expect(page).toHaveURL(voce === 'L’abstract' ? /v=scheda/ : /v=capi/);
    await page.waitForLoadState('networkidle');
  };
  await senzaPost(page);
  await page.locator('[name=cosa]').fill(TESTO);
  await expect(barra(page)).toContainText('copia è al sicuro');
  await vai('Il diario di bordo', 'I Capi Corso');
  await vai('Il diario di bordo', 'L’abstract');
  await expect(page.locator('[name=cosa]')).toHaveValue('');
  await expect(barra(page)).toContainText('testo non salvato');
  await page.locator('[name=titolo]').fill('F');
  await barra(page).getByText('Rimetti il testo').click();
  await expect(page.locator('[name=cosa]')).toHaveValue(TESTO);
  await page.unroute('**/*');
  await expect.poll(async () => (await salvato())?.cosa, { timeout: 20000 }).toBe(TESTO);
  // Con la rete buona, uscendo subito dopo aver scritto.
  await page.locator('[name=output]').fill('Scritto e via.');
  await vai('Il diario di bordo', 'I Capi Corso');
  await vai('Il diario di bordo', 'L’abstract');
  if ((await salvato()).output !== 'Scritto e via.')
    await barra(page).getByText('Rimetti il testo').click();
  await expect(page.locator('[name=output]')).toHaveValue('Scritto e via.');
});
test('seconda rilettura 2: la carta d’imbarco non cancella ciò che era salvato', async ({ page }) => {
  await schedaPulita(page);
  await db.query('delete from equipaggio_profilo');
  await page.goto('/?v=carta', { waitUntil: 'networkidle' });
  await cadeDopo(page, 'perche');
  await page.locator('[name=perche]').fill('Per i ragazzi.');
  await page.getByRole('button', { name: 'Salva carta' }).click();
  await expect(barra(page)).toContainText('La rete si è fermata subito dopo');
  await expect(page.locator('[name=perche]')).toHaveValue('Per i ragazzi.');
  await page.unroute('**/*');
  await page.locator('[name=posso]').fill('In cucina.');
  await page.getByRole('button', { name: 'Salva carta' }).click();
  const carta = async () =>
    (await db.query('select perche, posso, cerco from equipaggio_profilo')).rows[0];
  await expect.poll(carta).toEqual({ perche: 'Per i ragazzi.', posso: 'In cucina.', cerco: '' });
  await expect(barra(page)).toHaveCount(0, { timeout: 10000 });
  // Punto 4, sulla carta: scrivere mentre l'invio è in viaggio.
  await lenta(page, 1500);
  await page.locator('[name=cerco]').fill('Una mano');
  await page.getByRole('button', { name: 'Salva carta' }).click();
  await page.locator('[name=cerco]').click();
  await page.keyboard.press('End');
  await page.keyboard.type(' con il budget');
  await expect(barra(page)).toContainText('è ancora qui', { timeout: 15000 });
  await expect(page.locator('[name=cerco]')).toHaveValue('Una mano con il budget');
});
test('seconda rilettura 3: rinominare un materiale o cambiare blocco non toglie il cursore', async ({
  page,
}) => {
  test.setTimeout(60000);
  await schedaPulita(page);
  await db.query(`insert into materiali(corso,nome) values('ER1','Accetta'),('ER1','Corda'),('ER1','Telo');
 insert into momenti(corso,titolo,blocco,ordine) values('ER1','Fuoco','mattino',0),('ER1','Gioco','pomeriggio',1)`);
  await page.goto('/?v=corso', { waitUntil: 'networkidle' });
  await apri(page);
  await page.locator('[name=nome]').first().click();
  await page.keyboard.press('ControlOrMeta+a');
  for (const [i, parola] of TASTI.split(' ').entries()) {
    await page.keyboard.type((i ? ' ' : '') + parola);
    await page.waitForTimeout(1600);
  }
  const nomi = async () =>
    (await db.query("select nome from materiali where corso='ER1' order by nome")).rows.map(
      (r) => r.nome,
    );
  await expect.poll(nomi).toEqual(['Corda', 'Telo', TASTI]);
  const fuoco = page.locator('.moment', { has: page.locator('summary', { hasText: 'Fuoco' }) });
  await fuoco.locator('[name=blocco]').selectOption('pomeriggio');
  await fuoco.locator('[name=cosa_si_fa]').click();
  for (const parola of TASTI.split(' ')) {
    await page.keyboard.type(parola + ' ');
    await page.waitForTimeout(1600);
  }
  await expect
    .poll(
      async () =>
        (await db.query("select blocco, cosa_si_fa from momenti where titolo='Fuoco'")).rows[0],
    )
    .toEqual({ blocco: 'pomeriggio', cosa_si_fa: TASTI });
  // Smettendo di scriverci, il momento va al suo posto.
  await page.locator('h1').first().click();
  await expect(page.locator('.moment summary').last()).toContainText(/Fuoco|Gioco/);
  await expect(page.getByRole('heading', { name: 'Mattino · 0 min' })).toBeVisible();
  await expect(barra(page)).toHaveCount(0);
});
test('seconda rilettura 4: ciò che si scrive mentre «Aggiungi» è in viaggio resta', async ({ page }) => {
  await schedaPulita(page);
  await db.query("delete from domande where corso='ER1'");
  await lenta(page, 1500);
  await page.goto('/?v=capi', { waitUntil: 'networkidle' });
  await page.locator('[name=nome]').last().fill('Ada');
  await page.getByRole('button', { name: '+ Aggiungi un Capo Corso' }).click();
  await page.locator('[name=note]').last().fill('Sa cucinare');
  await expect(barra(page)).toContainText('è ancora qui', { timeout: 15000 });
  await expect(page.locator('[name=note]').last()).toHaveValue('Sa cucinare');
  // Ripremendo non nasce una seconda Ada: il nome, già in elenco, non è più nel modulo.
  await expect(page.locator('[name=nome]').last()).toHaveValue('');
  await page.getByRole('button', { name: '+ Aggiungi un Capo Corso' }).click();
  await page.waitForTimeout(2500);
  expect((await db.query("select 1 from capi_corso where corso='ER1'")).rowCount).toBe(1);
  await page.goto('/?v=corso', { waitUntil: 'networkidle' });
  const nome = page.getByLabel('Materiale', { exact: true }).last();
  await nome.fill('Corda');
  await page.getByRole('button', { name: '+ Aggiungi materiale' }).click();
  await nome.fill('Corda e telo');
  await expect(barra(page)).toContainText('è ancora qui', { timeout: 15000 });
  await expect(page.getByLabel('Materiale', { exact: true }).last()).toHaveValue('Corda e telo');
  await page.goto('/?v=domande', { waitUntil: 'networkidle' });
  await page.locator('[name=testo]').fill('Quanta legna possiamo usare?');
  await page.getByRole('button', { name: 'Pubblica la domanda' }).click();
  await page.locator('[name=motivo]').fill('Per il fuoco serale');
  await expect(barra(page)).toContainText('è ancora qui', { timeout: 15000 });
  await expect(page.locator('[name=motivo]')).toHaveValue('Per il fuoco serale');
  await expect(page.locator('[name=testo]')).toHaveValue('');
});
test('seconda rilettura 5: annullare «Elimina» non ferma il salvataggio', async ({ page }) => {
  await schedaPulita(page);
  await db.query("insert into capi_corso(corso,nome) values('ER1','Ada')");
  await page.goto('/?v=capi', { waitUntil: 'networkidle' });
  await apri(page);
  page.on('dialog', (d) => void d.dismiss());
  const note = async () =>
    (await db.query("select note from capi_corso where corso='ER1'")).rows[0].note;
  const elimina = page.getByRole('button', { name: 'Elimina' }).first();
  await page.locator('[name=note]').first().fill('Prima');
  await elimina.click();
  await expect.poll(note).toBe('Prima');
  await senzaPost(page);
  await page.locator('[name=note]').first().fill('Senza rete');
  await expect(barra(page)).toContainText('Ci riprovo io');
  await elimina.click();
  await page.unroute('**/*');
  await expect.poll(note, { timeout: 20000 }).toBe('Senza rete');
  await expect(barra(page)).toHaveCount(0);
});
test('seconda rilettura 6: dopo la consegna il testo rimasto si può sempre copiare', async ({
  page,
  context,
}) => {
  const pronta = async () => {
    await schedaPulita(page);
    await db.query("insert into schede(corso,dati) values('ER1',$1)", [JSON.stringify(COMPLETA)]);
    await page.reload({ waitUntil: 'networkidle' });
  };
  const copiabile = async (p: Page, testo: RegExp) => {
    await expect(barra(p).locator('textarea').first()).toHaveValue(testo, { timeout: 15000 });
    await p.reload({ waitUntil: 'networkidle' });
    await expect(barra(p).locator('textarea').first()).toHaveValue(testo);
    await barra(p).getByText('Fatto, chiudi').click();
    await expect(barra(p)).toHaveCount(0);
    expect(await bozze(p)).toEqual([]);
  };
  await pronta();
  await lenta(page, 1500);
  await page.getByRole('button', { name: 'Consegno l’abstract' }).click();
  await page.locator('[name=output]').fill('Scritto mentre la consegna viaggiava.');
  await copiabile(page, /mentre la consegna viaggiava/);
  await page.unroute('**/*');
  await page.getByRole('button', { name: 'Esci', exact: true }).click();
  await pronta();
  const altra = await context.newPage();
  await altra.goto('/?v=scheda', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Consegno l’abstract' }).click();
  await expect(page.getByText('Abstract consegnato, in lettura')).toBeVisible();
  await altra.locator('[name=output]').fill('Scritto nell’altra finestra.');
  // Qui può comparire prima il conflitto: caricando l'altra, il testo resta da copiare.
  await expect(barra(altra)).toBeVisible();
  const carica = barra(altra).getByText('Carico l’altra');
  if (await carica.count()) await carica.click();
  await copiabile(altra, /nell’altra finestra/);
});
test('seconda rilettura 7: un invio rimasto indietro non passa sopra a quello dopo', async ({
  page,
}) => {
  await schedaPulita(page);
  let ritardato: { url: string; data: string; headers: Record<string, string> } | undefined;
  await page.route('**/*', async (r) => {
    if (r.request().method() !== 'POST' || ritardato) return r.continue();
    ritardato = {
      url: r.request().url(),
      data: r.request().postData()!,
      headers: await r.request().allHeaders(),
    };
    await r.abort();
  });
  await page.locator('[name=cosa]').fill('Testo vecchio.');
  await expect(barra(page)).toContainText('Ci riprovo io');
  await page.locator('[name=cosa]').fill(TESTO);
  await expect.poll(async () => (await salvato())?.cosa).toBe(TESTO);
  const headers = { ...ritardato!.headers };
  delete headers['content-length'];
  const tardi = await page.request.post(ritardato!.url, { headers, data: ritardato!.data });
  expect(await tardi.text()).toContain('409');
  expect((await salvato()).cosa).toBe(TESTO);
  await page.locator('[name=output]').fill('Continuo senza conflitti.');
  await expect.poll(async () => (await salvato()).output).toBe('Continuo senza conflitti.');
  await expect(barra(page)).toHaveCount(0);
});
test('seconda rilettura, il resto: quantità, consegna in coda, doppioni, «Esci» con due finestre', async ({
  page,
  context,
}) => {
  test.setTimeout(60000);
  await schedaPulita(page);
  await db.query(`insert into materiali(corso,nome) values('ER1','Corda');
 insert into schede(corso,dati) values('ER1','${JSON.stringify(COMPLETA).replaceAll("'", "''")}')`);
  await page.goto('/?v=corso', { waitUntil: 'networkidle' });
  await lenta(page, 1200);
  await page.locator('[name=quantita]').first().click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('0');
  await page.waitForTimeout(1500);
  await page.keyboard.type(',5');
  await expect
    .poll(
      async () =>
        (await db.query("select quantita::float as q from materiali where corso='ER1'")).rows[0].q,
    )
    .toBe(0.5);
  await expect(barra(page)).toHaveCount(0, { timeout: 10000 });
  // La rete cade subito dopo l'aggiunta: ripremere non ne crea un altro.
  await page.unroute('**/*');
  await cadeDopo(page, 'addMoment');
  const aggiungi = page.getByRole('button', { name: '+ Aggiungi un momento · mattino' });
  await aggiungi.click();
  await expect(barra(page)).toContainText('non serve ripetere');
  await page.unroute('**/*');
  await aggiungi.click();
  await expect(page.locator('.moment')).toHaveCount(1, { timeout: 15000 });
  expect((await db.query("select 1 from momenti where corso='ER1'")).rowCount).toBe(1);
  await aggiungi.click();
  await expect(page.locator('.moment')).toHaveCount(2);
  // «Consegno» premuto durante un salvataggio che non riesce: lo si dice.
  await page.goto('/?v=scheda', { waitUntil: 'networkidle' });
  let blocca = true;
  await page.route('**/*', async (r) => {
    if (r.request().method() !== 'POST' || !blocca) return r.continue();
    await new Promise((f) => setTimeout(f, 5000));
    await r.abort();
  });
  await page.locator('[name=output]').fill('Pronto per la consegna, davvero pronto.');
  await expect(page.locator('form[aria-busy]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Consegno l’abstract' }).click();
  await expect(barra(page)).toContainText('non è partito', { timeout: 15000 });
  blocca = false;
  await expect
    .poll(async () => (await salvato()).output, { timeout: 20000 })
    .toBe('Pronto per la consegna, davvero pronto.');
  await page.getByRole('button', { name: 'Consegno l’abstract' }).click();
  await expect(page.getByText('Abstract consegnato, in lettura')).toBeVisible();
  // «Esci» in una finestra: l'altra non tiene più copie.
  await db.query("delete from consegne where corso='ER1'");
  const altra = await context.newPage();
  await altra.goto('/?v=scheda', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Esci', exact: true }).click();
  await expect(page.getByText('Accedi con CNGEI')).toBeVisible();
  await altra.locator('[name=cosa]').fill('Chiamare Ada al 0000000');
  await expect(barra(altra)).toContainText('non chiudere questa pagina');
  expect(await bozze(altra)).toEqual([]);
});

test('ostile 3 e 5: chi cambia pagina è avvisato, anche nei moduli che non si salvano da soli', async ({
  page,
}) => {
  const viste: string[] = [];
  let rispondi = false;
  page.on('dialog', (d) => {
    viste.push(d.message());
    void (rispondi ? d.accept() : d.dismiss());
  });
  await login(page, 'maestro');
  await page.goto('/?v=carta', { waitUntil: 'networkidle' });
  await expect(page.getByText('premi «Salva carta»')).toBeVisible();
  // Aprire e chiudere senza scrivere non chiede niente.
  await page.getByRole('link', { name: 'Guarda chi c’è a bordo' }).click();
  await expect(page.getByRole('heading', { name: 'L’equipaggio' })).toBeVisible();
  expect(viste).toEqual([]);
  await page.goto('/?v=carta', { waitUntil: 'networkidle' });
  await page.locator('[name=perche]').fill('Tre righe importanti.');
  await page.getByRole('link', { name: 'Guarda chi c’è a bordo' }).click();
  await expect.poll(() => viste.length).toBe(1);
  await expect(page.locator('[name=perche]')).toHaveValue('Tre righe importanti.');
  // Salvata, non chiede più niente.
  await page.getByRole('button', { name: 'Salva carta' }).click();
  await expect(page.locator('.toast')).toContainText('Salvato');
  await page.waitForLoadState('networkidle');
  await page.getByRole('link', { name: 'Guarda chi c’è a bordo' }).click();
  await expect(page.getByText('Tre righe importanti.')).toBeVisible();
  expect(viste.length).toBe(1);
  await page.goto('/?v=domande', { waitUntil: 'networkidle' });
  await page.locator('textarea[name=testo]').fill('Una domanda lunga, non ancora pubblicata.');
  await page.locator('a.brand').click();
  await expect.poll(() => viste.length).toBe(2);
  // «Esci» annullato lascia tutto com'era.
  await page.getByRole('button', { name: 'Esci', exact: true }).click();
  await expect.poll(() => viste.length).toBe(3);
  await expect(page.locator('textarea[name=testo]')).toHaveValue(/Una domanda lunga/);
  await page.locator('textarea[name=testo]').fill('');
  await page.goto('/?v=capi', { waitUntil: 'networkidle' });
  await apri(page);
  await page.locator('form:has-text("+ Aggiungi un Capo Corso") [name=nome]').fill('Capo da aggiungere');
  await page.locator('a.brand').click();
  await expect.poll(() => viste.length).toBe(4);
  rispondi = true;
  await page.getByRole('button', { name: 'Esci', exact: true }).click();
  await expect(page.getByText('Accedi con CNGEI')).toBeVisible();
  expect(viste.length).toBe(5);
});
test('ostile 4: una foto grande del telefono si salva insieme alle tre righe', async ({ page }) => {
  test.setTimeout(60000);
  await login(page, 'maestro');
  await page.goto('/?v=carta', { waitUntil: 'networkidle' });
  const lato = 2900;
  const rumore = Buffer.from(Array.from({ length: lato * lato * 3 }, () => Math.random() * 256));
  const foto = await sharp(rumore, { raw: { width: lato, height: lato, channels: 3 } })
    .jpeg({ quality: 98 })
    .toBuffer();
  expect(foto.length).toBeGreaterThan(8_000_000);
  await page
    .locator('[name=foto]')
    .setInputFiles({ name: 'IMG_0001.jpg', mimeType: 'image/jpeg', buffer: foto });
  await page.locator('[name=posso]').fill('Con la foto grande.');
  await page.getByRole('button', { name: 'Salva carta' }).click();
  await expect(page.getByAltText('La mia foto')).toBeVisible({ timeout: 20000 });
  const { rows } = await db.query(
    "select foto_path from equipaggio_profilo where posso='Con la foto grande.'",
  );
  expect(rows[0].foto_path).toMatch(/jpg$/);
});
test('ostile 11: Safari vecchio apre l’abstract, salva e mostra le voci nuove', async ({ page }) => {
  await page.addInitScript(() => {
    delete (Crypto.prototype as Partial<Crypto>).randomUUID;
    delete (AbortSignal as Partial<typeof AbortSignal>).timeout;
    delete (HTMLFormElement.prototype as Partial<HTMLFormElement>).requestSubmit;
    Object.defineProperty(navigator, 'locks', { value: undefined });
    // Prima di Safari 16.4 il pulsante premuto non entra nei dati, prima del 15.4 non si sa qual è.
    const Nativa = window.FormData;
    window.FormData = new Proxy(Nativa, {
      construct: (F, [modulo], nuovo) => Reflect.construct(F, modulo ? [modulo] : [], nuovo),
    });
    Reflect.deleteProperty(SubmitEvent.prototype, 'submitter');
  });
  const errori: string[] = [];
  page.on('pageerror', (e) => errori.push(e.message));
  await schedaPulita(page);
  await page.locator('[name=output]').fill('Scritto da un iPad vecchio.');
  await expect
    .poll(
      async () =>
        (await db.query("select dati->>'output' as o from schede where corso='ER1'")).rows[0]?.o,
    )
    .toBe('Scritto da un iPad vecchio.');
  await page.goto('/?v=corso', { waitUntil: 'networkidle' });
  await page.getByText('+ Aggiungi un momento · mattino').click();
  await expect(page.locator('summary').filter({ hasText: 'Nuovo momento' }).first()).toBeVisible();
  expect(errori).toEqual([]);
});
test('ostile 12: corso già preso, avviso che resta ed elenco aggiornato; caratteri invisibili tolti', async ({
  page,
}) => {
  await db.query(
    "update profili set corso=null, approvato=false, ruolo=null where email='pending@example.org'",
  );
  await db.query("update profili set corso=null where corso='AV1'");
  page.on('dialog', (d) => void d.accept());
  await login(page, 'pending');
  await page.getByLabel('Nome', { exact: true }).fill('Ada');
  await page.getByLabel('Cognome').fill('Test');
  await page.getByLabel('Sezione').fill('Roma');
  await page.getByLabel('Telefono').fill('123456');
  await page.locator('[name=assignment]').selectOption('AV1');
  await db.query(
    `insert into profili(email,ruolo,approvato,corso,nome) values('primo@example.org','maestro',true,'AV1','Primo')`,
  );
  await page.getByText('Conferma').click();
  await expect(barra(page)).toContainText('Corso già assegnato');
  await expect(page.locator('option[value=AV1]')).toBeDisabled();
  await page.waitForTimeout(5000);
  await expect(barra(page)).toContainText('Corso già assegnato');
  await db.query("delete from profili where email='primo@example.org'");
  await page.context().clearCookies();
  await login(page, 'maestro');
  await page.goto('/?v=carta', { waitUntil: 'networkidle' });
  await page.locator('[name=cerco]').fill('Testo\0 incollato');
  await page.getByRole('button', { name: 'Salva carta' }).click();
  await expect
    .poll(async () => (await db.query('select cerco from equipaggio_profilo')).rows.map((r) => r.cerco))
    .toContain('Testo incollato');
});

test('killer 1 e 3: scelto il corso si va dove si vuole, e un corso perso non diventa un’attesa', async ({
  page,
}) => {
  await db.query(
    "update profili set corso=null, approvato=false, ruolo=null, telefono=null where email='pending@example.org'",
  );
  await db.query("update profili set corso=null where corso='AV1'");
  page.on('dialog', (d) => void d.accept());
  await login(page, 'pending');
  await page.getByLabel('Nome', { exact: true }).fill('Ada');
  await page.getByLabel('Cognome').fill('Test');
  await page.getByLabel('Sezione').fill('Roma');
  await page.getByLabel('Telefono').fill('123456');
  await page.locator('[name=assignment]').selectOption('AV1');
  await db.query(
    `insert into profili(email,ruolo,approvato,corso,nome) values('primo@example.org','maestro',true,'AV1','Primo')`,
  );
  await page.getByText('Conferma').click();
  await expect(page.locator('option[value=AV1]')).toBeDisabled();
  await page.getByText('Conferma').click();
  await expect(barra(page)).toContainText('Corso già assegnato: scegline un altro');
  await expect(page.getByText('Abbiamo ricevuto la tua richiesta')).toHaveCount(0);
  await db.query("delete from profili where email='primo@example.org'");
  await page.reload({ waitUntil: 'networkidle' });
  if (await page.getByLabel('Nome', { exact: true }).count()) {
    await page.getByLabel('Nome', { exact: true }).fill('Ada');
    await page.getByLabel('Cognome').fill('Test');
    await page.getByLabel('Sezione').fill('Roma');
    await page.getByLabel('Telefono').fill('123456');
  }
  await page.locator('[name=assignment]').selectOption('AV1');
  await page.getByText('Conferma').click();
  await expect(page.locator('.lv')).toContainText('AV1');
  // Dal menu, senza ricaricare: prima tornava «Benvenuto a bordo».
  await page.getByRole('button', { name: /Il diario di bordo/ }).click();
  await page.locator('.ngm').getByRole('link', { name: 'L’abstract' }).click();
  await expect(page.locator('[name=titolo]')).toBeVisible();
  await expect(page.locator('.lv')).toContainText('AV1');
});
test('killer 2 e 4: con la foto salvata si esce dalla carta, e ciò che si scrive durante l’invio resta', async ({
  page,
}) => {
  test.setTimeout(60000);
  await login(page, 'maestro');
  await page.goto('/?v=carta', { waitUntil: 'networkidle' });
  const foto = await sharp({ create: { width: 4000, height: 3000, channels: 3, background: '#7a4' } })
    .jpeg()
    .toBuffer();
  await page
    .locator('[name=foto]')
    .setInputFiles({ name: 'io.jpg', mimeType: 'image/jpeg', buffer: foto });
  await page.locator('[name=posso]').fill('Prima');
  // Si scrive ancora mentre il browser rimpicciolisce la foto.
  await page.evaluate(() => {
    const decodifica = HTMLImageElement.prototype.decode;
    HTMLImageElement.prototype.decode = async function () {
      await new Promise((r) => setTimeout(r, 1500));
      return decodifica.call(this);
    };
  });
  await page.getByRole('button', { name: 'Salva carta' }).click();
  await page.locator('[name=posso]').fill('Prima e dopo');
  await expect(barra(page)).toContainText('è ancora qui', { timeout: 15000 });
  await page.getByRole('button', { name: 'Salva carta' }).click();
  await expect
    .poll(async () => (await db.query('select posso from equipaggio_profilo')).rows.map((r) => r.posso))
    .toContain('Prima e dopo');
  await expect(page.getByAltText('La mia foto')).toBeVisible();
  await expect(barra(page)).toHaveCount(0, { timeout: 10000 });
  await page.getByRole('link', { name: 'Guarda chi c’è a bordo' }).click();
  await expect(page.getByRole('heading', { name: 'L’equipaggio' })).toBeVisible();
  await page.goto('/?v=carta', { waitUntil: 'networkidle' });
  await page.locator('a.brand').click();
  await expect(page.locator('nav.nav')).toBeVisible();
  await expect(page.locator('[name=perche]')).toHaveCount(0);
  await page.goto('/?v=carta', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Togli foto' }).click();
  await expect(page.getByAltText('La mia foto')).toHaveCount(0);
});
test('terzo giro 1 e 5: l’indice della guida non riporta indietro la pagina', async ({ page }) => {
  await db.query(`insert into documenti(slug,titolo,md) values
    ('guida-capi','Guida','## Uno\nprimo\n## Due\nsecondo'),('guida-corso','Guida','## Uno\nprimo')
    on conflict (slug) do update set md=excluded.md`);
  await db.query("delete from consegne where corso='ER1'");
  await db.query("delete from capi_corso where corso='ER1'");
  await login(page, 'maestro');
  await page.goto('/?v=capi', { waitUntil: 'networkidle' });
  const nuovo = page.locator('form').filter({ has: page.getByRole('button', { name: /Aggiungi/ }) });
  await nuovo.locator('[name=nome]').fill('Pino');
  await nuovo.getByRole('button', { name: /Aggiungi/ }).click();
  const nomi = () =>
    page.locator('[name=nome]').evaluateAll((x) => x.map((i) => (i as HTMLInputElement).value));
  await expect.poll(nomi).toContain('Pino');
  const indice = page.locator('nav.list a').first();
  await indice.evaluate((a) => a.closest('details')?.setAttribute('open', ''));
  await indice.click();
  await expect(page).toHaveURL(/#section-/);
  await page.waitForTimeout(300);
  expect(await nomi()).toContain('Pino');
  // Dopo il salto si continua ad aggiornare.
  await nuovo.locator('[name=nome]').fill('Rosa');
  await nuovo.getByRole('button', { name: /Aggiungi/ }).click();
  await expect.poll(nomi).toContain('Rosa');
  // Con l'abstract da correggere, «Il corso» spiega perché manca il pulsante.
  await db.query(
    "insert into consegne(corso,tipo,stato,nota) values('ER1','abstract','revisione','Titolo troppo lungo')",
  );
  await page.goto('/?v=corso', { waitUntil: 'networkidle' });
  await expect(page.getByText('ti hanno chiesto di correggere l’abstract')).toBeVisible();
  await db.query("delete from consegne where corso='ER1'");
  await db.query("delete from capi_corso where corso='ER1'");
});
test('terzo giro 2: senza requestSubmit il pulsante passato arriva fino al server', async ({ page }) => {
  await page.addInitScript(() => {
    delete (HTMLFormElement.prototype as Partial<HTMLFormElement>).requestSubmit;
  });
  await schedaPulita(page);
  expect(
    await page.evaluate(() => {
      const f = document.createElement('form');
      f.innerHTML = '<button name="action" value="deliver">Consegno</button>';
      document.body.append(f);
      let visto = '';
      f.addEventListener('submit', (e) => {
        e.preventDefault();
        visto = (e.submitter as HTMLButtonElement | null)?.value ?? 'nessuno';
      });
      f.requestSubmit(f.querySelector('button'));
      return visto;
    }),
  ).toBe('deliver');
  // «Consegno» premuto mentre si sta ancora salvando parte appena il salvataggio è finito.
  await db.query("insert into schede(corso,dati) values('ER1',$1)", [JSON.stringify(COMPLETA)]);
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('[name=output]').fill('Scritto e consegnato di corsa.');
  await page.getByRole('button', { name: 'Consegno l’abstract' }).click();
  await expect(page.getByText('Abstract consegnato, in lettura')).toBeVisible();
  expect((await db.query("select dati->>'output' as o from schede where corso='ER1'")).rows[0].o).toBe(
    'Scritto e consegnato di corsa.',
  );
});
test('terzo giro 4: sul telefono l’avviso in basso non copre l’ultima riga', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await db.query(
    "update profili set corso=null, approvato=false, ruolo=null where email='pending@example.org'",
  );
  await login(page, 'pending');
  await page.route('**/*', (r) => (r.request().method() === 'POST' ? r.abort() : r.continue()));
  for (const nome of ['nome', 'cognome', 'sezione', 'telefono'])
    await page.locator(`[name=${nome}]`).fill('1234567');
  await page.getByText('Conferma').click();
  await expect(barra(page)).toBeVisible();
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  const esci = await page.getByRole('button', { name: 'Esci', exact: true }).boundingBox();
  const avviso = await page.locator('.avvisi').boundingBox();
  expect(esci!.y + esci!.height).toBeLessThanOrEqual(avviso!.y);
});
const copiato = (page: Page) => barra(page).locator('textarea');
async function consegnato(...corsi: string[]) {
  for (const c of corsi)
    await db.query(
      `insert into consegne(corso,tipo,stato,giri) values($1,'abstract','consegnata',1)
       on conflict(corso,tipo) do update set stato='consegnata',giri=1,nota=''`,
      [c],
    );
}
test('quarto giro 2 e 11: la nota di un Responsabile non sparisce se un altro ha già risposto', async ({
  page,
}) => {
  await schedaPulita(page);
  await page.getByRole('button', { name: 'Esci', exact: true }).click();
  await consegnato('ER1', 'AV1');
  await login(page, 'admin');
  await page.goto('/?v=cruscotto', { waitUntil: 'networkidle' });
  const scheda = (c: string) => page.locator('article').filter({ hasText: c + ' · Abstract' });
  const collega = async (c: string) =>
    db.query("update consegne set stato='ok' where corso=$1 and tipo='abstract'", [c]);
  await scheda('ER1').locator('[name=nota]').fill('Il titolo è troppo lungo');
  await collega('ER1');
  await scheda('ER1').getByText('Chiedi revisione').click();
  await expect(barra(page)).toContainText('Questa consegna è già cambiata');
  await expect(copiato(page)).toHaveValue('Il titolo è troppo lungo');
  await barra(page).getByText('Fatto, chiudi').click();
  await expect(barra(page)).toHaveCount(0);
  // Senza nota resta almeno il motivo.
  await consegnato('ER1');
  await page.reload({ waitUntil: 'networkidle' });
  await collega('ER1');
  await scheda('ER1').getByText('Approva', { exact: true }).click();
  await expect(barra(page)).toContainText('Questa consegna è già cambiata');
  // 11: una nota mai inviata, mentre si approva un altro corso.
  await consegnato('ER1');
  await page.reload({ waitUntil: 'networkidle' });
  await scheda('ER1').locator('[name=nota]').fill('Nota a metà');
  await collega('ER1');
  await scheda('AV1').getByText('Approva', { exact: true }).click();
  await expect(copiato(page)).toHaveValue('Nota a metà');
  // Un'approvazione normale non lascia avvisi.
  await consegnato('ER1');
  await page.reload({ waitUntil: 'networkidle' });
  await scheda('ER1').locator('[name=nota]').fill('Bravo');
  await scheda('ER1').getByText('Approva', { exact: true }).click();
  await expect(page.getByText('Consegne da leggere · 0')).toBeVisible();
  await expect(barra(page)).toHaveCount(0);
  // Due risposte alla stessa domanda.
  await db.query(
    "insert into domande(corso,autore,testo,stato) select 'ER1',user_id,'Doppia risposta?','salita' from profili where email='maestro@example.org'",
  );
  await page.goto('/?v=domande', { waitUntil: 'networkidle' });
  const domanda = page.locator('article').filter({ hasText: 'Doppia risposta?' });
  await domanda.locator('[name=risposta]').fill('La mia risposta lunga');
  await db.query(
    "update domande set stato='risposta',risposta='Prima io' where testo='Doppia risposta?'",
  );
  await domanda.getByText('Rispondi', { exact: true }).click();
  await expect(copiato(page)).toHaveValue('La mia risposta lunga');
  await expect(barra(page)).toContainText('ha già risposto a questa domanda');
  await db.query("delete from domande where testo='Doppia risposta?'");
  await db.query("delete from consegne where corso in ('ER1','AV1')");
});
test('quarto giro 4: la carta aperta su due dispositivi non si cancella', async ({ page, browser }) => {
  await db.query('delete from equipaggio_profilo');
  const altro = await (await browser.newContext()).newPage();
  for (const p of [page, altro]) {
    await login(p, 'maestro');
    await p.goto('/?v=carta', { waitUntil: 'networkidle' });
  }
  const riga = async (k: string) =>
    (await db.query(`select perche,posso,cerco from equipaggio_profilo`)).rows[0]?.[k];
  await page.locator('[name=perche]').fill('Scritto al computer');
  await page.getByText('Salva carta', { exact: true }).click();
  await expect.poll(() => riga('perche')).toBe('Scritto al computer');
  await altro.locator('[name=cerco]').fill('Scritto al telefono');
  await altro.getByText('Salva carta', { exact: true }).click();
  await expect.poll(() => riga('cerco')).toBe('Scritto al telefono');
  expect(await riga('perche')).toBe('Scritto al computer');
  await expect(altro.locator('[name=perche]')).toHaveValue('Scritto al computer');
  await expect(barra(altro)).toHaveCount(0);
  // La stessa riga, cambiata in due modi: si chiede.
  await altro.locator('[name=perche]').fill('Cambiato al telefono');
  await altro.getByText('Salva carta', { exact: true }).click();
  await expect.poll(() => riga('perche')).toBe('Cambiato al telefono');
  await page.locator('[name=perche]').fill('Cambiato al computer');
  await page.getByText('Salva carta', { exact: true }).click();
  await expect(barra(page)).toContainText('su un altro dispositivo');
  expect(await riga('perche')).toBe('Cambiato al telefono');
  await expect(page.getByText('c’è scritto «Cambiato al telefono»')).toBeVisible();
  await page.getByText('Tengo quello che vedo qui').click();
  await page.getByText('Salva carta', { exact: true }).click();
  await expect.poll(() => riga('perche')).toBe('Cambiato al computer');
  expect(await riga('cerco')).toBe('Scritto al telefono');
  await expect(barra(page)).toHaveCount(0);
  // Si può svuotare una riga.
  await page.locator('[name=perche]').fill('');
  await page.getByText('Salva carta', { exact: true }).click();
  await expect.poll(() => riga('perche')).toBe('');
  // E uscire senza falsi avvisi.
  await page.getByRole('link', { name: /Guarda chi c’è a bordo/ }).click();
  await expect(page).toHaveURL(/equipaggio/);
  await altro.context().close();
});
test('quarto giro 6: istanze, iscritti e titolo restano nei campi dopo il salvataggio', async ({
  page,
}) => {
  await login(page, 'admin');
  await page.goto('/?v=istanze', { waitUntil: 'networkidle' });
  const card = page.locator('form.panel').filter({ hasText: 'ER1' });
  await card.locator('[name=iscritti]').fill('480');
  const iscritti = async () =>
    (await db.query("select istanze,ragazzi_iscritti::int as i from corsi where codice='ER1'")).rows[0];
  for (const n of ['4', '5']) {
    await card.locator('[name=istanze]').fill(n);
    await card.getByText('Salva', { exact: true }).click();
    await expect.poll(iscritti).toEqual({ istanze: Number(n), i: 480 });
    await page.waitForTimeout(400);
    await expect(card.locator('[name=iscritti]')).toHaveValue('480');
    await expect(card.locator('[name=istanze]')).toHaveValue(n);
  }
  await card.locator('[name=istanze]').fill('3');
  await card.locator('[name=iscritti]').fill('');
  await card.getByText('Salva', { exact: true }).click();
  await expect.poll(iscritti).toEqual({ istanze: 3, i: null });
  await page.goto('/?v=persone', { waitUntil: 'networkidle' });
  const persona = page.locator('article').filter({ hasText: 'maestro@example.org' });
  await persona.locator('[name=titolo]').fill('Capitano');
  for (let i = 0; i < 2; i++) {
    await persona.getByText('Salva titolo').click();
    await page.waitForTimeout(500);
    await expect(persona.locator('[name=titolo]')).toHaveValue('Capitano');
  }
  const titolo = "select titolo from profili where email='maestro@example.org'";
  expect((await db.query(titolo)).rows[0].titolo).toBe('Capitano');
  await db.query("update profili set titolo=null where email='maestro@example.org'");
});
test('quarto giro 7: con un altro account nello stesso browser la pagina vecchia non scrive', async ({
  page,
  context,
}) => {
  await schedaPulita(page);
  await page.goto('/?v=carta', { waitUntil: 'networkidle' });
  const bozza = await context.newPage();
  await bozza.goto('/?v=scheda', { waitUntil: 'networkidle' });
  const bruno = await context.newPage();
  await bruno.goto('/', { waitUntil: 'networkidle' });
  await bruno.getByRole('button', { name: 'Esci', exact: true }).click();
  await login(bruno, 'ambito');
  await page.locator('[name=perche]').fill('Sono Anna');
  await page.getByText('Salva carta', { exact: true }).click();
  await expect(barra(page)).toContainText('è entrato un altro account');
  await expect(page.locator('[name=perche]')).toHaveValue('Sono Anna');
  await bozza.locator('[name=output]').fill('Testo di Anna');
  await expect(barra(bozza)).toContainText('è entrato un altro account');
  expect((await db.query("select 1 from equipaggio_profilo where perche='Sono Anna'")).rowCount).toBe(0);
  expect((await db.query("select 1 from schede where corso='ER1'")).rowCount).toBe(0);
  // Anna rientra: tutto riparte.
  await bruno.getByRole('button', { name: 'Esci', exact: true }).click();
  await login(bruno, 'maestro');
  await page.getByText('Salva carta', { exact: true }).click();
  await expect
    .poll(
      async () =>
        (
          await db.query(
            "select email from equipaggio_profilo join profili using(user_id) where perche='Sono Anna'",
          )
        ).rows[0]?.email,
    )
    .toBe('maestro@example.org');
  await expect.poll(async () => (await salvato())?.output, { timeout: 20000 }).toBe('Testo di Anna');
});
test('quarto giro 8, 10, 12 e 19: motivo del pulsante spento, 1.200 euro, rete lenta, Spunti', async ({
  page,
}) => {
  await page.addInitScript(() => {
    delete (HTMLDialogElement.prototype as Partial<HTMLDialogElement>).showModal;
    delete (HTMLDialogElement.prototype as Partial<HTMLDialogElement>).close;
  });
  await schedaPulita(page);
  await db.query("insert into schede(corso,dati) values('ER1',$1)", [JSON.stringify(COMPLETA)]);
  await db.query("update corsi set principale_candidate=array['Natura','Altra'] where codice='ER1'");
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByRole('button', { name: 'Consegno l’abstract' })).toBeDisabled();
  await expect(page.getByText('Prima di consegnare conferma la specialità principale')).toBeVisible();
  await db.query("update corsi set principale_candidate=null where codice='ER1'");
  const errori: string[] = [];
  page.on('pageerror', (e) => errori.push(e.message));
  if (await page.locator('.spbar button').count()) {
    await page.locator('.spbar button').first().click();
    await expect(page.locator('dialog[open]')).toBeVisible();
    await page.locator('.spx').click();
    await expect(page.locator('dialog[open]')).toHaveCount(0);
  }
  expect(errori).toEqual([]);
  await page.goto('/?v=corso', { waitUntil: 'networkidle' });
  const nuovo = page
    .locator('form')
    .filter({ has: page.getByRole('button', { name: '+ Aggiungi materiale' }) });
  for (const [nome, costo, atteso] of [
    ['Barca', '1.200', 1200],
    ['Vela', '1.234,50', 1234.5],
    ['Nodo', '1.5', 1.5],
    ['Corda', '2,75', 2.75],
  ] as const) {
    await nuovo.locator('[name=nome]').fill(nome);
    await nuovo.locator('[name=costo_unitario]').fill(costo);
    await nuovo.getByRole('button').click();
    await expect
      .poll(
        async () =>
          (await db.query('select costo_unitario::float as c from materiali where nome=$1', [nome]))
            .rows[0]?.c,
      )
      .toBe(atteso);
    await expect(nuovo.locator('[name=nome]')).toHaveValue('');
  }
  await db.query("delete from materiali where corso='ER1'");
  await page.goto('/?v=domande', { waitUntil: 'networkidle' });
  await page.route('**/*', async (r) => {
    if (r.request().method() === 'POST') await new Promise((f) => setTimeout(f, 3000));
    await r.continue();
  });
  await page.locator('[name=testo]').fill('Domanda con rete lenta');
  await page.getByText('Pubblica la domanda').click();
  await expect(barra(page)).toContainText('Sto inviando');
  await expect(page.locator('article').filter({ hasText: 'Domanda con rete lenta' })).toBeVisible({
    timeout: 15000,
  });
  await expect(barra(page)).toHaveCount(0);
  await db.query("delete from domande where testo='Domanda con rete lenta'");
});
test('quinto giro A: la carta con gli «a capo» e con una risposta persa si salva senza domande', async ({
  page,
}) => {
  await db.query('delete from equipaggio_profilo');
  await login(page, 'maestro');
  await page.goto('/?v=carta', { waitUntil: 'networkidle' });
  const campo = page.locator('[name=perche]');
  const salva = page.getByText('Salva carta', { exact: true });
  const riga = async () => (await db.query('select perche from equipaggio_profilo')).rows[0]?.perche;
  await campo.click();
  await page.keyboard.type('Prima riga');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Seconda riga');
  await salva.click();
  await expect.poll(riga).toBe('Prima riga\nSeconda riga');
  await page.waitForTimeout(500);
  await expect(page.getByText('su un altro dispositivo')).toHaveCount(0);
  await campo.press('Control+End');
  await page.keyboard.type(' e altro');
  await salva.click();
  await expect.poll(riga).toBe('Prima riga\nSeconda riga e altro');
  await expect(barra(page)).toHaveCount(0);
  // Un testo salvato prima di questa versione, con gli «a capo» di allora.
  await db.query("update equipaggio_profilo set perche=E'Uno\\r\\nDue'");
  await page.reload({ waitUntil: 'networkidle' });
  await campo.fill('Uno\nDue\nTre');
  await salva.click();
  await expect.poll(riga).toBe('Uno\nDue\nTre');
  await expect(barra(page)).toHaveCount(0);
  // La risposta si perde, si continua a scrivere e si salva ancora.
  let persa = false;
  await page.route('**/*', async (r) => {
    if (r.request().method() !== 'POST' || persa) return r.continue();
    persa = true;
    await r.fetch();
    await r.abort();
  });
  await campo.fill('Primo invio');
  await salva.click();
  await expect(barra(page)).toContainText('non sappiamo se il testo è arrivato');
  await campo.fill('Primo invio, due parole');
  await salva.click();
  await page.waitForTimeout(800);
  await expect(page.getByText('su un altro dispositivo')).toHaveCount(0);
  if ((await riga()) !== 'Primo invio, due parole') await salva.click();
  await expect.poll(riga).toBe('Primo invio, due parole');
  await expect(page.getByText('su un altro dispositivo')).toHaveCount(0);
  await expect(barra(page)).toHaveCount(0);
  // 400 caratteri con molti «a capo» ci stanno.
  const lungo = 'abc\n'.repeat(99) + 'abc';
  await campo.fill(lungo);
  await salva.click();
  await expect.poll(riga).toBe(lungo);
  await db.query('delete from equipaggio_profilo');
});
test('quinto giro A: con testi su più righe un altro dispositivo vero si vede ancora', async ({
  page,
  browser,
}) => {
  await db.query('delete from equipaggio_profilo');
  await login(page, 'maestro');
  await page.goto('/?v=carta', { waitUntil: 'networkidle' });
  const altro = await (await browser.newContext()).newPage();
  await login(altro, 'maestro');
  await altro.goto('/?v=carta', { waitUntil: 'networkidle' });
  const riga = async () => (await db.query('select perche from equipaggio_profilo')).rows[0]?.perche;
  await page.locator('[name=perche]').fill('Dal telefono\nriga due');
  await page.getByText('Salva carta', { exact: true }).click();
  await expect.poll(riga).toBe('Dal telefono\nriga due');
  await altro.locator('[name=perche]').fill('Dal computer\nriga due');
  await altro.getByText('Salva carta', { exact: true }).click();
  await expect(altro.getByText('su un altro dispositivo').first()).toBeVisible();
  expect(await riga()).toBe('Dal telefono\nriga due');
  await expect(altro.locator('[name=perche]')).toHaveValue('Dal computer\nriga due');
  await altro.getByText('Tengo quello che vedo qui').click();
  await altro.getByText('Salva carta', { exact: true }).click();
  await expect.poll(riga).toBe('Dal computer\nriga due');
  await altro.waitForTimeout(500);
  await expect(altro.getByText('su un altro dispositivo')).toHaveCount(0);
  await altro.context().close();
  await db.query('delete from equipaggio_profilo');
});
async function rimettiDa(page: Page, voce: Locator) {
  await voce.locator('summary').click();
  await voce.getByRole('button', { name: 'Rimetti questo' }).click();
  await expect(voce).toHaveCount(0);
}
test('ripristino: il Maestro chiede, il Responsabile di Area rimette a posto', async ({
  page,
  browser,
}) => {
  await db.query("delete from domande; delete from momenti where corso='ER1'");
  await db.query("delete from consegne where corso='ER1'; delete from schede where corso='ER1'");
  await db.query("delete from versioni_moduli where corso='ER1'; delete from storico_corsi");
  const { rows } = await db.query(
    `insert into momenti(corso,titolo,cosa_si_fa,scaletta) values('ER1','Accendiamo il fuoco','Legna, esca e pazienza','[{"titolo":"Legna","cosa":"Si raccoglie","dur":60}]') returning id`,
  );
  await db.query(
    `insert into schede(corso,dati,stato) values('ER1','{"titolo":"Il titolo buono"}','in_corso')`,
  );
  await login(page, 'maestro');
  await page.goto('/?v=corso', { waitUntil: 'networkidle' });
  page.on('dialog', (d) => void d.accept());
  await page.locator('summary').filter({ hasText: 'Accendiamo il fuoco' }).click();
  await page.getByText('Elimina momento').click();
  const quanti = async () =>
    (await db.query("select count(*)::int n from momenti where corso='ER1'")).rows[0].n;
  await expect.poll(quanti).toBe(0);
  // L'abstract sovrascritto.
  await page.goto('/?v=scheda', { waitUntil: 'networkidle' });
  await page.locator('[name=titolo]').fill('Ops');
  const titolo = async () =>
    (await db.query("select dati->>'titolo' t from schede where corso='ER1'")).rows[0].t;
  await expect.poll(titolo).toBe('Ops');
  await page.getByRole('link', { name: 'Chiedi qui →' }).click();
  await expect(page.getByText('Rimetti questo')).toHaveCount(0);
  await page.waitForLoadState('networkidle');
  await page.locator('[name=testo]').fill('Ieri sera ho eliminato il momento del fuoco');
  await page.getByText('Chiedi di ritrovarlo').click();
  await expect(page.locator('.toast')).toContainText('Richiesta inviata');
  // Resta scritto: chi ha paura non la manda due volte.
  await expect(page.getByRole('heading', { name: 'Richiesta inviata' })).toBeVisible();
  await expect(page.getByText('Non serve chiedere di nuovo')).toBeVisible();
  await expect
    .poll(async () => (await db.query('select stato,testo from domande')).rows)
    .toEqual([
      { stato: 'salita', testo: 'Ho perso un testo. Ieri sera ho eliminato il momento del fuoco' },
    ]);
  const { rows: storico } = await db.query('select id,eliminata,autore from storico_corsi order by id');
  expect(storico[0].eliminata).toBe(true);
  expect(storico[0].autore).toBeTruthy();
  // Il Maestro non può farlo da solo, e nemmeno un Responsabile di Contesto.
  const prova = (p: Page) =>
    p.request.post('/', {
      headers: { origin: 'http://127.0.0.1:4117', accept: 'application/json' },
      form: { action: 'rimetti', corso: 'ER1', id: String(storico[0].id) },
    });
  expect(await (await prova(page)).json()).toMatchObject({ type: 'failure', status: 403 });
  const contesto = await (await browser.newContext()).newPage();
  await login(contesto, 'ambito');
  const pagina = await (await contesto.request.get('/?v=ritrova&c=ER1')).text();
  expect(pagina).toContain('Da questa pagina un Maestro chiede');
  expect(pagina).not.toContain('Accendiamo il fuoco');
  expect(await (await prova(contesto)).json()).toMatchObject({ type: 'failure', status: 403 });
  await contesto.context().close();
  expect(await quanti()).toBe(0);
  // Intanto il Maestro ha l'abstract aperto: se ci scrive dopo il ripristino, deve scegliere.
  await page.goto('/?v=scheda', { waitUntil: 'networkidle' });
  const admin = await (await browser.newContext()).newPage();
  await login(admin, 'admin');
  await admin.goto('/?v=domande', { waitUntil: 'networkidle' });
  await admin.getByText('Cerca il testo perso del corso ER1').click();
  const voce = admin.locator('details').filter({ hasText: 'Momento · Accendiamo il fuoco' });
  await admin.waitForLoadState('networkidle');
  await expect(admin.getByText('Ieri sera ho eliminato il momento del fuoco')).toBeVisible();
  await voce.locator('summary').click();
  await expect(voce).toContainText('Legna, esca e pazienza');
  await voce.getByText('Rimetti questo').click();
  await expect.poll(quanti).toBe(1);
  await expect(voce).toHaveCount(0);
  const tornato = (await db.query("select * from momenti where corso='ER1'")).rows[0];
  expect(tornato).toMatchObject({ id: rows[0].id, titolo: 'Accendiamo il fuoco' });
  expect(tornato.scaletta).toEqual([{ titolo: 'Legna', cosa: 'Si raccoglie', dur: 60 }]);
  const abstract = admin.locator('details').filter({ hasText: 'Il titolo buono' });
  await abstract.locator('summary').click();
  await abstract.getByText('Rimetti questo').click();
  await expect.poll(titolo).toBe('Il titolo buono');
  // Ci si può ripensare: anche il testo di adesso è finito nello storico.
  await expect(admin.locator('details').filter({ hasText: 'Ops' })).toHaveCount(1);
  await expect(admin.locator('.toast')).toContainText('avvisa il Maestro');
  await page.locator('[name=cosa]').fill('Scrivo senza sapere del ripristino');
  await expect(barra(page)).toContainText('un Responsabile di Area ha appena rimesso');
  expect(await titolo()).toBe('Il titolo buono');
  await expect(barra(page).getByRole('button').first()).toHaveText('Vedo il testo rimesso');
  await barra(page).getByText('Vedo il testo rimesso').click();
  // Il titolo rimesso e la frase appena scritta stanno in campi diversi: restano tutti e due.
  await expect(page.locator('[name=titolo]')).toHaveValue('Il titolo buono');
  await expect(page.locator('[name=cosa]')).toHaveValue('Scrivo senza sapere del ripristino');
  await expect
    .poll(async () => (await db.query("select dati from schede where corso='ER1'")).rows[0].dati)
    .toMatchObject({ titolo: 'Il titolo buono', cosa: 'Scrivo senza sapere del ripristino' });
  await expect(barra(page)).toHaveCount(0);
  // Se il campo è lo stesso, il testo di chi scriveva si può copiare.
  await db.query(
    "update versioni_moduli set versione='rimesso-'||gen_random_uuid()||':1' where corso='ER1' and modulo='sheet'",
  );
  await db.query(`update schede set dati=dati||'{"titolo":"Rimesso di nuovo"}' where corso='ER1'`);
  await page.locator('[name=titolo]').fill('Il titolo che stavo scrivendo');
  await barra(page).getByText('Vedo il testo rimesso').click();
  await expect(page.locator('[name=titolo]')).toHaveValue('Rimesso di nuovo');
  await expect(copiato(page)).toHaveValue('Il titolo che stavo scrivendo');
  await barra(page).getByText('Fatto, chiudi').click();
  expect(await titolo()).toBe('Rimesso di nuovo');
  // Consegnato: si legge soltanto.
  await db.query("insert into consegne(corso,tipo) values('ER1','abstract')");
  await admin.reload({ waitUntil: 'networkidle' });
  await admin.locator('details').filter({ hasText: 'Ops' }).locator('summary').click();
  await expect(admin.getByRole('button', { name: 'Rimetti questo' })).toHaveCount(0);
  await admin.context().close();
  await db.query("delete from consegne where corso='ER1'; delete from domande");
});
test('ripristino: materiali, Capi Corso e piano tornano uguali; un guasto dello storico non blocca nessuno', async ({
  page,
}) => {
  await db.query("delete from materiali where corso='ER1'; delete from capi_corso where corso='ER1'");
  await db.query("delete from corso_quadro where corso='ER1'; delete from momenti where corso='ER1'");
  await db.query(`insert into momenti(corso,titolo) values('ER1','Uno'),('ER1','Due');
 insert into materiali(corso,nome,quantita,costo_unitario,base,riutilizzabile,momento_id)
 select 'ER1','Corda',2.5,1.2,'per_pattuglia',true,id from momenti where titolo='Uno' and corso='ER1';
 insert into capi_corso(corso,nome,telefono,stato) values('ER1','Capo di prova','000','Ci sta');
 insert into corso_quadro(corso,sicurezza_rischi,piano_b,requisiti) values('ER1','Il fuoco','[{"s":"","a":"Sotto la tenda"}]','{"modi_dove":"Nel bosco"}');
 delete from storico_corsi`);
  const tutto = async () =>
    (
      await db.query(`select (select jsonb_agg(to_jsonb(m)-'momento_id') from materiali m where corso='ER1') m,
 (select jsonb_agg(to_jsonb(c)-'aggiornato_il') from capi_corso c where corso='ER1') c,
 (select jsonb_agg(to_jsonb(q)-'aggiornato_il') from corso_quadro q where corso='ER1') q`)
    ).rows[0];
  const prima = await tutto();
  // Cambiare solo l'ordine non è un testo perso.
  await db.query("update momenti set ordine=ordine+1,versione=versione+1 where corso='ER1'");
  expect((await db.query('select 1 from storico_corsi')).rowCount).toBe(0);
  await db.query(`delete from materiali where corso='ER1'; delete from capi_corso where corso='ER1';
 delete from momenti where corso='ER1';
 update corso_quadro set sicurezza_rischi='',piano_b='[]',requisiti=null where corso='ER1'`);
  await login(page, 'admin');
  await page.goto('/?v=ritrova&c=ER1', { waitUntil: 'networkidle' });
  await expect(page.locator('details').filter({ hasText: 'Capo Corso · Capo di prova' })).toHaveCount(1);
  await expect(page.locator('details').filter({ hasText: 'Piano del corso · Piano B' })).toContainText(
    'Sotto la tenda',
  );
  const { rows } = await db.query("select id from storico_corsi where tabella='materiali'");
  for (const pezzo of ['Materiale · Corda', 'Capo Corso · Capo di prova'])
    await rimettiDa(page, page.locator('details').filter({ hasText: pezzo }));
  for (const pezzo of ['Sicurezza', 'Piano B', 'Dove si partecipa così'])
    await rimettiDa(page, page.locator('details').filter({ hasText: 'Piano del corso · ' + pezzo }));
  const dopo = await tutto();
  expect(dopo.m).toEqual(prima.m);
  expect(dopo.c).toEqual(prima.c);
  expect(dopo.q[0]).toMatchObject({ ...prima.q[0], requisiti: { modi_dove: 'Nel bosco' } });
  // Un altro corso non pesca da qui.
  const altro = await page.request.post('/', {
    headers: { origin: 'http://127.0.0.1:4117', accept: 'application/json' },
    form: { action: 'rimetti', corso: 'AV1', id: String(rows[0].id) },
  });
  expect(await altro.json()).toMatchObject({ type: 'failure', status: 410 });
  // Se lo storico si guasta, chi scrive salva lo stesso.
  await db.query('alter table storico_corsi rename to storico_rotto');
  try {
    expect((await db.query("update materiali set nome='Spago' where corso='ER1'")).rowCount).toBe(1);
    expect((await db.query("delete from materiali where corso='ER1'")).rowCount).toBe(1);
  } finally {
    await db.query('alter table storico_rotto rename to storico_corsi');
  }
  await db.query("delete from capi_corso where corso='ER1'; delete from corso_quadro where corso='ER1'");
});
test('abstract in sola lettura: solo le etichette scelte, ognuna col suo nome', async ({ page }) => {
  await db.query("delete from consegne where corso='ER1'; delete from schede where corso='ER1'");
  await db.query(
    `insert into schede(corso,dati,stato) values('ER1','{"titolo":"Prova","etichette":["Raccontare"]}','in_corso')`,
  );
  await login(page, 'admin');
  await page.goto('/?v=scheda&c=ER1', { waitUntil: 'networkidle' });
  const righe = page.locator('.etichette li');
  await expect(righe).toHaveCount(1);
  await expect(righe.first().getByRole('button')).toHaveText('1 · Raccontare');
  await expect(page.getByText('Il Maestro ne ha scelte 1 su 3')).toBeVisible();
  const esempio = () =>
    page
      .locator('[name=domanda]')
      .first()
      .evaluate((el) => getComputedStyle(el, '::placeholder').opacity);
  expect(await esempio()).toBe('0');
  await page.getByRole('button', { name: 'Esci', exact: true }).click();
  await login(page, 'maestro');
  await page.goto('/?v=scheda', { waitUntil: 'networkidle' });
  await expect(righe).toHaveCount(8);
  await expect(righe.getByRole('button')).toHaveCount(8);
  expect(await esempio()).not.toBe('0');
});

test('sesto giro 1-4, 8 e 9: nessun testo perso si nasconde e si rimette solo quello', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const maestro = (await db.query("select user_id from profili where corso='ER1'")).rows[0].user_id;
  await db.query("delete from consegne where corso='ER1'; delete from schede where corso='ER1'");
  await db.query("delete from momenti where corso='ER1'; delete from corso_quadro where corso='ER1'");
  await db.query("delete from versioni_moduli where corso='ER1'; delete from storico_corsi");
  // Il contatore passa da 999 a 1000 a metà della storia: 1000 viene dopo 999, non prima.
  await db.query("select setval('storico_corsi_id_seq', 980)");
  // Ogni modifica è un salvataggio, tutte in pochi secondi.
  const come = async (sql: string, valori: unknown[] = []) => {
    await db.query('begin');
    await db.query("select set_config('app.utente',$1,true)", [maestro]);
    await db.query(sql, valori);
    await db.query('commit');
  };
  const abstract = (x: object) =>
    come("update schede set dati=dati||$1::jsonb where corso='ER1'", [JSON.stringify(x)]);
  await db.query(
    `insert into schede(corso,dati,stato) values('ER1','{"cosa":"La serata la inventate voi, attorno al fuoco"}','in_corso')`,
  );
  // A: cancella un campo e continua a scrivere negli altri.
  await abstract({ cosa: '' });
  await abstract({ titolo: 'Un titolo nuovo' });
  await abstract({
    output: 'Un canzoniere scritto a mano da tutta la pattuglia, con i disegni di ognuno',
  });
  const momento = async (titolo: string, cosa: string) =>
    (
      await db.query("insert into momenti(corso,titolo,cosa_si_fa) values('ER1',$1,$2) returning id", [
        titolo,
        cosa,
      ])
    ).rows[0].id;
  // B: svuota e riscrive più lungo; poi cambia nome.
  const b = await momento('Accendiamo', 'Legna, esca e pazienza');
  await come("update momenti set cosa_si_fa='' where id=$1", [b]);
  await come('update momenti set cosa_si_fa=$2 where id=$1', [
    b,
    'Adesso ci scrivo tutta un’altra storia, ben più lunga',
  ]);
  await come("update momenti set titolo='Ops' where id=$1", [b]);
  // C: svuota e poi elimina.
  const c = await momento('Il gran finale', 'Il canto dell’addio');
  await come("update momenti set titolo='',cosa_si_fa='' where id=$1", [c]);
  await come('delete from momenti where id=$1', [c]);
  // D: un momento eliminato, poi centinaia di modifiche.
  const d = await momento('Il ponte tibetano', 'Corde e moschettoni');
  await come('delete from momenti where id=$1', [d]);
  for (let i = 0; i < 700; i++)
    await db.query('update momenti set affidato_a=$2 where id=$1', [b, 'Capo numero ' + i]);
  await login(page, 'admin');
  await page.goto('/?v=ritrova&c=ER1', { waitUntil: 'networkidle' });
  const voce = (t: string) => page.locator('details').filter({ hasText: t });
  await expect(voce('Abstract · Cosa si fa')).toContainText('La serata la inventate voi');
  await expect(voce('Legna, esca e pazienza')).toContainText('Momento · Ops (prima: Accendiamo)');
  await expect(voce('Il ponte tibetano')).toHaveCount(1);
  await expect(voce('Il gran finale')).toHaveCount(1);
  await expect(voce('Il gran finale')).toContainText('Il canto dell’addio');
  await expect(voce('Abstract · Cosa si fa')).toContainText('Adesso questo campo è vuoto');
  // Due Responsabili, la stessa voce: il secondo ha la pagina di prima.
  const vecchia = await voce('Abstract · Cosa si fa')
    .locator('input[type=hidden]')
    .evaluateAll((l) => Object.fromEntries((l as HTMLInputElement[]).map((x) => [x.name, x.value])));
  await rimettiDa(page, voce('Abstract · Cosa si fa'));
  const dati = async () => (await db.query("select dati from schede where corso='ER1'")).rows[0].dati;
  expect(await dati()).toMatchObject({
    cosa: 'La serata la inventate voi, attorno al fuoco',
    titolo: 'Un titolo nuovo',
    output: 'Un canzoniere scritto a mano da tutta la pattuglia, con i disegni di ognuno',
  });
  await abstract({ cosa: 'La serata la inventate voi, attorno al fuoco. E poi si canta' });
  const secondo = await page.request.post('/', {
    headers: { origin: 'http://127.0.0.1:4117', accept: 'application/json' },
    form: { action: 'rimetti', ...vecchia },
  });
  expect(await secondo.json()).toMatchObject({ type: 'failure', status: 409 });
  expect((await dati()).cosa).toContain('E poi si canta');
  // Il testo sostituito da un ripristino si ritrova sempre, anche se è solo un pezzo dell'altro.
  await come("update momenti set cosa_si_fa='Legna,' where id=$1", [b]);
  await page.reload({ waitUntil: 'networkidle' });
  const legna = voce('Legna, esca e pazienza');
  await legna.locator('summary').click();
  await legna.getByRole('button', { name: 'Rimetti questo' }).click();
  await expect(voce('sostituito da un testo rimesso')).toContainText('Legna,');
  expect((await db.query('select titolo,cosa_si_fa from momenti where id=$1', [b])).rows[0]).toEqual({
    titolo: 'Ops',
    cosa_si_fa: 'Legna, esca e pazienza',
  });
  // Il gran finale: prima la voce, poi i suoi testi.
  await voce('Il gran finale').locator('summary').click();
  await voce('Il gran finale').getByRole('button', { name: 'Rimetti questo' }).click();
  const canto = voce('Il canto dell’addio').filter({ hasText: 'Cosa si fa · perso il' });
  await rimettiDa(page, canto);
  expect((await db.query('select cosa_si_fa from momenti where id=$1', [c])).rows[0].cosa_si_fa).toBe(
    'Il canto dell’addio',
  );
  await page.setViewportSize({ width: 390, height: 800 });
  await db.query("delete from momenti where corso='ER1'; delete from schede where corso='ER1'");
});

test('testi nuovi: le due date dell’abstract nel calendario', async ({ page }) => {
  await login(page, 'maestro');
  await page.goto('/?v=calendario');
  await expect(page.getByRole('heading', { name: 'Consegna dell’abstract' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Abstract definitivo' })).toBeVisible();
});

test('spiegazioni: niente simboli grezzi, né nell’esempio del corso', async ({ page }) => {
  await login(page, 'maestro');
  await page.goto('/?v=corso', { waitUntil: 'networkidle' });
  const spiegazioni = page.locator('details.guidance').filter({ hasText: 'ⓘ' });
  await expect(spiegazioni).toHaveCount(9);
  for (const testo of await spiegazioni.allTextContents())
    expect(testo).not.toMatch(/##|\*\*|undefined|^\s*- /m);
  await expect(spiegazioni.filter({ hasText: 'Benessere e Brave Space' })).toContainText(
    'avvisa subito il suo Capo Reparto e il Responsabile di Contesto',
  );
});
const POST = { origin: 'http://127.0.0.1:4117', accept: 'application/json' };
const squadra = (page: Page) =>
  page.evaluate(() => {
    const gruppi: Record<string, string[]> = {};
    let ora = '';
    for (const d of document.querySelectorAll('.squadra > div')) {
      const titolo = d.querySelector('.gruppo button')?.childNodes;
      if (titolo)
        gruppi[
          (ora = [...titolo]
            .map((n) => n.nodeValue ?? '')
            .join('')
            .trim())
        ] = [];
      else gruppi[ora].push(d.querySelector('b')!.textContent!);
    }
    return gruppi;
  });
test('Capi Corso: ogni risposta ha il suo gruppo e il suo colore, e chi scrive non perde il posto', async ({
  page,
}) => {
  await db.query("delete from consegne where corso='ER1'; delete from capi_corso where corso='ER1'");
  await db.query(`insert into capi_corso(corso,nome,telefono,stato,contattato_il) values
    ('ER1','Ada Finta','000 1234567','Da contattare',null),('ER1','Bea Finta','','Da contattare',null),
    ('ER1','Ciro Finto','000 3','Contattato',current_date-2),('ER1','Dino Finto','000 4','Contattato',current_date-9),
    ('ER1','Ugo Finto','000 5','Non può',null)`);
  await login(page, 'maestro');
  await page.goto('/?v=capi', { waitUntil: 'networkidle' });
  expect(await squadra(page)).toEqual({
    'Da contattare': ['Ada Finta', 'Bea Finta'],
    'In attesa di risposta': ['Dino Finto', 'Ciro Finto'],
    'Non possono': ['Ugo Finto'],
  });
  await expect(page.getByText('In attesa da 9 giorni')).toBeVisible();
  await expect(page.getByRole('link', { name: '000 1234567' })).toHaveAttribute(
    'href',
    'tel:0001234567',
  );
  // Le schede sono chiuse, e il gruppo di chi non può anche.
  await expect(page.locator('.capo [name=telefono]').first()).toBeHidden();
  await expect(page.getByRole('button', { name: 'Ugo Finto' })).toBeHidden();
  await page.getByRole('button', { name: 'Non possono' }).click();
  await expect(page.getByRole('button', { name: 'Ugo Finto' })).toBeVisible();
  const ada = page.locator('.capo').filter({ hasText: 'Ada Finta' });
  const colore = () => ada.evaluate((x) => getComputedStyle(x).backgroundColor);
  const bianco = await colore();
  const stato = page.getByLabel('Stato di Ada Finta');
  await stato.focus();
  await stato.selectOption('Contattato');
  await expect.poll(async () => (await squadra(page))['In attesa di risposta']).toContain('Ada Finta');
  await expect(stato).toBeFocused();
  await expect(ada).toContainText('Contattato oggi');
  expect(await colore()).not.toBe(bianco);
  // Si scrive una nota subito dopo aver segnato la risposta: la scheda aspetta, poi si sposta.
  await stato.selectOption('Ci sta');
  await page.getByRole('button', { name: 'Ada Finta' }).click();
  await ada.locator('[name=note]').click();
  await page.keyboard.type('Arriva il quattro sera, con la chitarra', { delay: 60 });
  const riga = async () =>
    (await db.query("select stato,note,contattato_il from capi_corso where nome='Ada Finta'")).rows[0];
  await expect.poll(async () => (await riga()).note).toBe('Arriva il quattro sera, con la chitarra');
  expect((await squadra(page))['In attesa di risposta']).toContain('Ada Finta');
  await page.locator('h1').first().click();
  await expect.poll(async () => (await squadra(page))['Ci stanno']).toEqual(['Ada Finta']);
  expect((await riga()).contattato_il).not.toBeNull();
  await expect(page.getByText('Ne hai trovati 1 su 6')).toBeVisible();
  // Un errore in una scheda chiusa la riapre.
  await ada.locator('[name=email]').fill('sbagliata');
  await page.getByRole('button', { name: 'Ada Finta' }).click();
  await expect(barra(page)).toContainText('un campo non è scritto bene');
  await expect(ada.locator('[name=email]')).toBeVisible();
  await ada.locator('[name=email]').fill('');
  await expect(barra(page)).toHaveCount(0);
  await stato.selectOption('Da contattare');
  await expect.poll(async () => (await riga()).stato).toBe('Da contattare');
  await expect(page.getByText('Contattato oggi')).toHaveCount(0);
  await db.query("delete from capi_corso where corso='ER1'");
});
test('Capi Corso: i nomi li mettono anche i Responsabili, solo nel loro contesto', async ({ page }) => {
  await db.query("delete from capi_corso; insert into capi_corso(corso,nome) values('ER1','Ada Finta')");
  const nomi = async () =>
    (await db.query('select corso,nome,telefono,note from capi_corso order by id')).rows;
  const persona = {
    nome: 'Zoe',
    sezione: '',
    telefono: '',
    email: '',
    profilo: '',
    stato: 'Ci sta',
    note: '',
  };
  const manda = async (form: Record<string, string>) =>
    (await page.request.post('/', { headers: POST, form })).status();
  const righe =
    'Corso\tMaestro\tPossibile Capo Corso\tTelefono\tDa sapere\n' +
    'bosco\tM\tADA FINTA\t000 1\t\nBosco\tM\tEva Finta\t000 2\tRoma. Numero da trovare\nCucito\tM\tIvo\t\t';
  await login(page, 'ambito');
  await page.goto('/?v=capi', { waitUntil: 'networkidle' });
  await expect(page.getByText('Qui scrivi anche tu')).toBeVisible();
  await page.getByText('Incolla un elenco dal foglio').click();
  await page.locator('[name=elenco]').fill(righe);
  await expect(page.getByText('Ho letto 2 persone.')).toBeVisible();
  await expect(page.getByText('Cucito · M · Ivo')).toBeVisible();
  await page.getByRole('button', { name: 'Aggiungi 2 persone' }).click();
  await expect(page.getByRole('button', { name: 'Eva Finta' })).toBeVisible();
  expect(await nomi()).toEqual([
    { corso: 'ER1', nome: 'Ada Finta', telefono: null, note: null },
    { corso: 'ER1', nome: 'Eva Finta', telefono: '000 2', note: 'Roma' },
  ]);
  await page.getByLabel('Stato di Eva Finta').selectOption('Contattato');
  await expect
    .poll(async () => (await db.query("select 1 from capi_corso where stato='Contattato'")).rowCount)
    .toBe(1);
  expect(await manda({ action: 'staff', corso: 'AV1', ...persona })).toBe(403);
  expect(await manda({ action: 'elenco', ambito: 'Avamposto', elenco: 'Mare\tM\tIvo' })).toBe(403);
  expect(await manda({ action: 'addMoment', corso: 'ER1', blocco: 'mattino' })).toBe(403);
  await page.getByRole('button', { name: 'Esci', exact: true }).click();
  for (const chi of ['settore', 'maestro']) {
    await login(page, chi);
    expect(await manda({ action: 'elenco', ambito: 'Erranti', elenco: righe })).toBe(403);
    if (chi === 'settore') {
      expect(await manda({ action: 'staff', corso: 'ER1', ...persona })).toBe(403);
      await page.goto('/?v=capi&c=ER1', { waitUntil: 'networkidle' });
      await expect(page.getByLabel('Stato di Eva Finta')).toBeDisabled();
      await expect(page.getByText('Aggiungi una persona')).toHaveCount(0);
    }
    await page.getByRole('button', { name: 'Esci', exact: true }).click();
  }
  // Un corso congelato non cambia più, nemmeno con un elenco.
  await db.query("insert into consegne(corso,tipo,stato) values('ER1','congelato','ok')");
  await login(page, 'admin');
  const nuova = 'Bosco\tM\tTea Finta';
  expect(await manda({ action: 'elenco', ambito: 'Erranti', elenco: nuova })).toBe(409);
  expect(await manda({ action: 'elenco', ambito: 'Avamposto', elenco: 'Mare\tM\tTea Finta' })).toBe(200);
  expect((await nomi()).map((x) => x.corso)).toEqual(['ER1', 'ER1', 'AV1']);
  await db.query("delete from consegne where corso='ER1'; delete from capi_corso");
});
test('Capi Corso: il vademecum è quello del contesto, nella pagina e nella guida', async ({ page }) => {
  await db.query(`insert into documenti(slug,titolo,md) values
    ('guida-capi','Guida','## Uno\nQui: {{link_capi}}\n\nDa mandare: {{documento_capi}}')
    on conflict (slug) do update set md=excluded.md`);
  const indirizzi = Object.entries(VADEMECUM_CAPI);
  const solo = (testo: string, ambito: string) => {
    for (const [nome, { url }] of indirizzi) expect(testo.includes(url)).toBe(nome === ambito);
    expect(testo).not.toContain('{{');
  };
  await login(page, 'maestro');
  await page.goto('/?v=capi', { waitUntil: 'networkidle' });
  await expect(
    page.getByRole('link', { name: 'Vademecum per i Capi Corso degli Erranti ↗' }),
  ).toHaveAttribute('href', VADEMECUM_CAPI.Erranti.url);
  solo(await page.locator('main').innerHTML(), 'Erranti');
  solo(await (await page.request.get('/documenti/guida-capi')).text(), 'Erranti');
  await page.getByRole('button', { name: 'Esci', exact: true }).click();
  await login(page, 'admin');
  await page.goto('/?v=capi&c=AV1', { waitUntil: 'networkidle' });
  solo(await page.locator('main').innerHTML(), 'Avamposto');
  // Chi non ha un contesto scarica la guida con tutti e tre.
  const tutti = await (await page.request.get('/documenti/guida-capi')).text();
  for (const [, { url }] of indirizzi) expect(tutti).toContain(url);
});
test('ostile 8, punto 1: l’elenco di un altro contesto non entra, nemmeno se i corsi si chiamano uguale', async ({
  page,
}) => {
  await db.query("delete from capi_corso; update corsi set nome='Bosco' where codice='AV1'");
  const quanti = async () => (await db.query('select 1 from capi_corso')).rowCount;
  const riga = 'Bosco\tM\tTea Finta\t000 1\t\nBosco\tM\tIvo Finto\t\t';
  const erranti = 'Erranti: i possibili Capi Corso\n' + riga;
  await login(page, 'admin');
  await page.goto('/?v=capi&c=AV1', { waitUntil: 'networkidle' });
  await page.getByText('Incolla un elenco dal foglio').click();
  await page.locator('[name=elenco]').fill(erranti);
  await expect(
    page.getByText('Questo elenco è degli Erranti, ma questa pagina è dell’Avamposto.'),
  ).toBeVisible();
  await expect(page.locator('button[value=elenco]')).toBeDisabled();
  // Neanche chi salta la pagina e parla con il server.
  const r = await page.request.post('/', {
    headers: POST,
    form: { action: 'elenco', ambito: 'Avamposto', elenco: erranti },
  });
  expect(r.status()).toBe(400);
  expect(await quanti()).toBe(0);
  await page.locator('[name=elenco]').fill(erranti.replace('Erranti', 'Avamposto'));
  await expect(page.getByText('Vanno nei corsi dell’Avamposto. Senza telefono: 1.')).toBeVisible();
  await page.getByRole('button', { name: 'Aggiungi 2 persone' }).click();
  await expect.poll(quanti).toBe(2);
  await db.query("delete from capi_corso; update corsi set nome='Mare' where codice='AV1'");
});
test('ostile 8, punto 2: gli iPhone vecchi ricevono le regole del telefono in una forma che capiscono', async ({
  page,
}) => {
  await login(page, 'maestro');
  await page.goto('/?v=capi', { waitUntil: 'networkidle' });
  const fogli = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLLinkElement>('link[rel=stylesheet]')].map((x) => x.href),
  );
  const css = (await Promise.all(fogli.map(async (x) => (await page.request.get(x)).text()))).join('\n');
  expect(css).toContain('max-width:720px');
  expect(css).not.toMatch(/@media[^{]*width\s*[<>]/);
  expect(css).not.toContain('color-mix');
});
test('ostile 8, punto 3: due persone sulla stessa scheda non si cancellano il lavoro', async ({
  page,
  browser,
}) => {
  await db.query(`delete from consegne where corso='ER1'; delete from capi_corso where corso='ER1';
    insert into capi_corso(corso,nome,telefono) values('ER1','Ada Finta','000 1')`);
  const riga = async () =>
    (await db.query("select telefono,note,stato from capi_corso where corso='ER1'")).rows[0];
  const altra = await (await browser.newContext({ baseURL: 'http://127.0.0.1:4117' })).newPage();
  await login(page, 'maestro');
  await login(altra, 'ambito');
  for (const p of [page, altra]) {
    await p.goto('/?v=capi&c=ER1', { waitUntil: 'networkidle' });
    await p.getByRole('button', { name: 'Ada Finta' }).click();
  }
  const campo = (p: Page, nome: string) => p.locator(`.capo [name=${nome}]`);
  // Campi diversi: restano tutte e due le modifiche e nessuno deve scegliere.
  await campo(page, 'note').fill('Chiamare la sera');
  await expect.poll(async () => (await riga()).note).toBe('Chiamare la sera');
  await campo(altra, 'telefono').fill('000 2');
  await expect
    .poll(riga)
    .toEqual({ telefono: '000 2', note: 'Chiamare la sera', stato: 'Da contattare' });
  await expect(campo(altra, 'note')).toHaveValue('Chiamare la sera');
  await expect(barra(altra)).toHaveCount(0);
  // Lo stesso campo: a chi scrive il testo non cambia sotto le dita, e quello dell'altra persona si vede.
  await campo(page, 'telefono').click();
  await campo(page, 'telefono').press('Control+A');
  await page.keyboard.type('000 3');
  await expect(barra(page)).toContainText('ha scritto nello stesso punto');
  await expect(barra(page).locator('textarea')).toHaveValue('000 2');
  await page.keyboard.type('4 (la sera)');
  await expect.poll(async () => (await riga()).telefono).toBe('000 34 (la sera)');
  await expect(campo(page, 'telefono')).toHaveValue('000 34 (la sera)');
  await barra(page).getByText('Rimetti il suo').click();
  await expect.poll(async () => (await riga()).telefono).toBe('000 2');
  await expect(campo(page, 'telefono')).toHaveValue('000 2');
  await expect(barra(page)).toHaveCount(0);
  // La rete cade proprio mentre si uniscono: niente si perde e si riprova da soli.
  await campo(page, 'telefono').fill('000 9');
  await expect.poll(async () => (await riga()).telefono).toBe('000 9');
  let taglia = false;
  await altra.route('**/*', (r) => {
    const aggiorna = r.request().postData()?.includes('aggiorna');
    return taglia && aggiorna ? r.abort() : r.continue();
  });
  taglia = true;
  await campo(altra, 'note').fill('Chiamare la sera, dopo le otto');
  await expect(barra(altra)).toContainText('metto insieme le due modifiche');
  expect((await riga()).note).toBe('Chiamare la sera');
  taglia = false;
  await expect
    .poll(riga, { timeout: 20000 })
    .toEqual({ telefono: '000 9', note: 'Chiamare la sera, dopo le otto', stato: 'Da contattare' });
  await expect(barra(altra)).toHaveCount(0);
  await altra.context().close();
  await db.query("delete from capi_corso where corso='ER1'");
});
test('ostile 8, punti 6 e 7: chi segna «Non può» vede ancora la scheda e l’errore si mostra davvero', async ({
  page,
}) => {
  await db.query(`delete from capi_corso where corso='ER1';
    insert into capi_corso(corso,nome) values('ER1','Ada Finta'),('ER1','Bea Finta')`);
  await login(page, 'maestro');
  await page.goto('/?v=capi', { waitUntil: 'networkidle' });
  const ada = page.locator('.capo').filter({ hasText: 'Ada Finta' });
  await page.getByRole('button', { name: 'Ada Finta' }).click();
  await page.getByLabel('Stato di Ada Finta').selectOption('Non può');
  const riga = async () =>
    (await db.query("select stato,note from capi_corso where nome='Ada Finta'")).rows[0];
  await expect.poll(async () => (await riga()).stato).toBe('Non può');
  await page.waitForTimeout(600);
  expect((await squadra(page))['Da contattare']).toEqual(['Ada Finta', 'Bea Finta']);
  await ada.locator('[name=note]').click();
  await page.keyboard.type('Ha già un impegno');
  await expect.poll(async () => (await riga()).note).toBe('Ha già un impegno');
  // Chiudendola va nel suo gruppo, che si apre: non sparisce.
  await page.getByRole('button', { name: 'Ada Finta' }).click();
  await expect.poll(async () => (await squadra(page))['Non possono']).toEqual(['Ada Finta']);
  await expect(ada).toBeVisible();
  // Con la scheda chiusa si può segnare e basta: anche così resta in vista.
  await page.getByLabel('Stato di Bea Finta').selectOption('Non può');
  await expect
    .poll(async () => (await squadra(page))['Non possono'])
    .toEqual(['Ada Finta', 'Bea Finta']);
  await expect(page.getByRole('button', { name: 'Bea Finta' })).toBeVisible();
  // Un errore in un gruppo che si è chiuso.
  await page.getByRole('button', { name: 'Ada Finta' }).click();
  await ada.locator('[name=email]').fill('sbagliata');
  await expect(barra(page)).toContainText('un campo non è scritto bene');
  await page.getByRole('button', { name: 'Non possono' }).click();
  await expect(ada).toBeHidden();
  await barra(page).getByText('Mostra il campo').click();
  await expect(ada.locator('[name=email]')).toBeVisible();
  await ada.locator('[name=email]').fill('');
  await expect(barra(page)).toHaveCount(0);
  await db.query("delete from capi_corso where corso='ER1'");
});
test('ostile 8, punto 4: «Elimina» si ferma se un’altra persona ha appena cambiato la scheda', async ({
  page,
  browser,
}) => {
  await db.query(`delete from consegne where corso='ER1'; delete from capi_corso where corso='ER1';
    insert into capi_corso(corso,nome) values('ER1','Ada Finta'),('ER1','Bea Finta')`);
  const altra = await (await browser.newContext({ baseURL: 'http://127.0.0.1:4117' })).newPage();
  await login(page, 'maestro');
  await login(altra, 'ambito');
  for (const p of [page, altra]) await p.goto('/?v=capi&c=ER1', { waitUntil: 'networkidle' });
  const ada = (p: Page) => p.locator('.capo').filter({ hasText: 'Ada Finta' });
  await altra.getByRole('button', { name: 'Ada Finta' }).click();
  await ada(altra).locator('[name=telefono]').fill('000 2');
  const telefono = async () =>
    (await db.query("select telefono from capi_corso where nome='Ada Finta'")).rows[0]?.telefono;
  await expect.poll(telefono).toBe('000 2');
  page.on('dialog', (d) => void d.accept());
  await page.getByRole('button', { name: 'Ada Finta' }).click();
  await ada(page).getByRole('button', { name: 'Elimina' }).click();
  await expect(barra(page)).toContainText('Non l’ho eliminato');
  await expect(ada(page).locator('[name=telefono]')).toHaveValue('000 2');
  expect(await telefono()).toBe('000 2');
  // Dopo aver visto com'è adesso, si può.
  await ada(page).getByRole('button', { name: 'Elimina' }).click();
  await expect(ada(page)).toHaveCount(0);
  await expect(barra(page)).toHaveCount(0);
  // Le proprie modifiche non fermano nessuno.
  await page.getByRole('button', { name: 'Bea Finta' }).click();
  const bea = page.locator('.capo').filter({ hasText: 'Bea Finta' });
  await bea.locator('[name=note]').fill('Scritto da me');
  await expect
    .poll(
      async () => (await db.query("select note from capi_corso where nome='Bea Finta'")).rows[0].note,
    )
    .toBe('Scritto da me');
  await bea.locator('[name=note]').fill('Scritto da me un attimo fa');
  await bea.getByRole('button', { name: 'Elimina' }).click();
  await expect(bea).toHaveCount(0);
  expect((await db.query("select 1 from capi_corso where corso='ER1'")).rowCount).toBe(0);
  await altra.context().close();
});
test('ostile 8, punto 5: l’elenco dice quanti sono nuovi, mostra i numeri e spiega se è troppo lungo', async ({
  page,
}) => {
  await db.query("delete from capi_corso; insert into capi_corso(corso,nome) values('ER1','Ada Finta')");
  await login(page, 'admin');
  await page.goto('/?v=capi&c=ER1', { waitUntil: 'networkidle' });
  await page.getByText('Incolla un elenco dal foglio').click();
  const casella = page.locator('[name=elenco]');
  const righe =
    'Corso\tNome\tTel.\nBosco\tAda Finta\t000 1\nBosco\tEva Finta\t000 2\nBosco\tEva Finta\t000 3';
  await casella.fill(righe);
  await expect(page.getByText('Ada Finta (000 1), Eva Finta (000 2)')).toBeVisible();
  await expect(page.getByText('Eva Finta (ER1): c’è due volte')).toBeVisible();
  await page.getByRole('button', { name: 'Aggiungi 2 persone' }).click();
  await expect(page.getByText('Aggiunta una persona, una c’era già')).toBeVisible();
  await casella.fill(righe);
  await page.getByRole('button', { name: 'Aggiungi 2 persone' }).click();
  await expect(page.getByText('Nessun nome nuovo, 2 c’erano già')).toBeVisible();
  await casella.fill('Bosco\tM\tIvo Finto\t000 4\t' + 'x'.repeat(100_000));
  await page.locator('button[value=elenco]').click();
  await expect(barra(page)).toContainText('L’elenco è troppo lungo');
  expect((await db.query('select 1 from capi_corso')).rowCount).toBe(2);
  await db.query('delete from capi_corso');
});
test('ostile 8, punto 8: un tocco sbagliato non azzera i giorni di attesa', async ({ page }) => {
  await db.query(`delete from capi_corso where corso='ER1';
    insert into capi_corso(corso,nome,stato,contattato_il,aggiornato_il) values
    ('ER1','Ada Finta','Contattato',current_date-5,now()-interval '5 days'),
    ('ER1','Bea Finta','Contattato',null,now()-interval '9 days'),
    ('ER1','Ciro Finto','Non può',current_date-9,now()-interval '3 days'),
    ('ER1','Dora Finta','Non può',current_date-10,now()-interval '2 hours')`);
  await login(page, 'maestro');
  await page.goto('/?v=capi', { waitUntil: 'networkidle' });
  // Chi non ha una data non può stare in cima fra chi aspetta da più tempo.
  expect((await squadra(page))['In attesa di risposta']).toEqual(['Ada Finta', 'Bea Finta']);
  const stato = (nome: string) => page.getByLabel('Stato di ' + nome);
  const nel = async (nome: string) =>
    (await db.query('select stato from capi_corso where nome=$1', [nome])).rows[0].stato;
  for (const sbaglio of ['Da contattare', 'Non può']) {
    await stato('Ada Finta').selectOption(sbaglio);
    await expect.poll(() => nel('Ada Finta')).toBe(sbaglio);
    await stato('Ada Finta').selectOption('Contattato');
    await expect.poll(() => nel('Ada Finta')).toBe('Contattato');
    await expect(page.getByText('In attesa da 5 giorni')).toBeVisible();
  }
  // Richiamare chi aveva detto di no è un'attesa nuova: qualche giorno fa, ma anche la mattina stessa.
  for (const nome of ['Ciro Finto', 'Dora Finta']) {
    await stato(nome).selectOption('Contattato');
    await expect(page.locator('.capo').filter({ hasText: nome })).toContainText('Contattato oggi');
  }
  await db.query("delete from capi_corso where corso='ER1'");
});
test('ostile 8, punti 9 e 12: i numeri si leggono e si chiamano, e telefonare non fa uscire', async ({
  page,
}) => {
  await db.query(`delete from capi_corso where corso='ER1';
    insert into capi_corso(corso,nome,telefono) values
    ('ER1','Ada Finta','000 1234567 / 0001 234568'),('ER1','Bea Finta','+00 000 123 4567')`);
  await page.setViewportSize({ width: 360, height: 740 });
  await login(page, 'maestro');
  await page.goto('/?v=capi', { waitUntil: 'networkidle' });
  const numeri = page.locator('.capo a.tel');
  expect(await numeri.evaluateAll((x) => x.map((a) => a.getAttribute('href')))).toEqual([
    'tel:0001234567',
    'tel:0001234568',
    'tel:+000001234567',
  ]);
  const dentro = () =>
    page.locator('.capo').evaluateAll((schede) =>
      schede.every((s) => {
        const menu = s.querySelector('.testa select')!.getBoundingClientRect();
        return [...s.querySelectorAll<HTMLElement>('a.tel')].every((a) => {
          const r = a.getBoundingClientRect();
          const accanto =
            r.right <= menu.left + 1 || r.bottom <= menu.top + 1 || r.top >= menu.bottom - 1;
          return accanto && a.scrollWidth <= a.clientWidth + 1;
        });
      }),
    );
  expect(await dentro()).toBe(true);
  // Il testo grande il doppio, come può volerlo chi ci vede poco.
  await page.evaluate(() => {
    const tutti = [...document.querySelectorAll<HTMLElement>('.capo *')];
    const doppio = tutti.map((el) => parseFloat(getComputedStyle(el).fontSize) * 2 + 'px');
    tutti.forEach((el, i) => (el.style.fontSize = doppio[i]));
  });
  expect(await dentro()).toBe(true);
  // Appena segnata la risposta si telefona: nessuna domanda sull'uscita.
  const domande: string[] = [];
  page.on('dialog', (d) => {
    domande.push(d.type());
    void d.accept();
  });
  await page.getByLabel('Stato di Bea Finta').selectOption('Contattato');
  await numeri.last().click();
  await page.waitForTimeout(300);
  expect(domande).toEqual([]);
  await expect
    .poll(
      async () => (await db.query("select stato from capi_corso where nome='Bea Finta'")).rows[0].stato,
    )
    .toBe('Contattato');
  await db.query("delete from capi_corso where corso='ER1'");
});
test('ostile 8, punto 11: il messaggio si copia già con il corso, il nome e il link giusti', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const guida =
    '## Uno\nCiao [Nome]!\n\nSono [Nome e cognome]. Preparo il corso di [nome del corso] [solo Crocevia: con il viaggio].\n\n' +
    '**[Se il corso è a Crocevia o all’Avamposto]** In due:\n\n- uno;\n- due.\n\n**[Se il corso è degli Erranti]** Forti in tutto.\n\n' +
    'Qui: {{link_capi}}\n\nGrazie!\n[Nome]\n\nFine della guida.';
  await db.query(
    `insert into documenti(slug,titolo,md) values('guida-capi','Guida',$1)
     on conflict (slug) do update set md=excluded.md`,
    [guida],
  );
  await login(page, 'maestro');
  const [{ nome, cognome }] = (
    await db.query("select nome,cognome from profili where email='maestro@example.org'")
  ).rows;
  await page.goto('/?v=capi', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Copia il messaggio' }).click();
  await expect(page.getByText('Copiato ✓')).toBeVisible();
  const atteso = [
    'Ciao [Nome]!',
    `Sono ${[nome, cognome].filter(Boolean).join(' ')}. Preparo il corso di Bosco.`,
    'Forti in tutto.',
    `Qui: ${VADEMECUM_CAPI.Erranti.url}`,
    `Grazie!\n${nome}`,
  ].join('\n\n');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(atteso);
  // Se il telefono non lascia copiare, il testo si apre da solo.
  await expect(page.locator('.messaggio')).toBeHidden();
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(Error('no'));
  });
  await page.getByRole('button', { name: 'Copia il messaggio' }).click();
  await expect(page.locator('.messaggio')).toBeVisible();
  expect(await page.locator('.messaggio').textContent()).toBe(atteso);
  await page.getByRole('button', { name: 'Esci', exact: true }).click();
  await login(page, 'admin');
  await page.goto('/?v=capi&c=AV1', { waitUntil: 'networkidle' });
  await page.getByText('Leggi il messaggio').click();
  await expect(page.locator('.messaggio')).toContainText(
    'Sono [Nome e cognome]. Preparo il corso di Mare.',
  );
  await expect(page.locator('.messaggio')).toContainText('In due:');
});
test('ostile 8: chi lascia la pagina subito, i nomi vuoti e i doppioni a mano', async ({ page }) => {
  await db.query(`delete from capi_corso where corso='ER1';
    insert into capi_corso(corso,nome) values('ER1','Ada Finta')`);
  await login(page, 'maestro');
  await page.goto('/?v=capi', { waitUntil: 'networkidle' });
  const ada = page.locator('.capo').first();
  const riga = async () =>
    (await db.query("select nome,note from capi_corso where corso='ER1'")).rows[0];
  const visibile = (come: string) =>
    page.evaluate((value) => {
      Object.defineProperty(document, 'visibilityState', { value, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, come);
  await page.getByRole('button', { name: 'Ada Finta' }).click();
  // Scrive e cambia app: non si aspetta il secondo di pausa.
  await ada.locator('[name=note]').fill('Scritto di corsa');
  await page.waitForTimeout(50);
  await visibile('hidden');
  await expect
    .poll(async () => (await riga()).note, { timeout: 600, intervals: [50] })
    .toBe('Scritto di corsa');
  await visibile('visible');
  await ada.locator('[name=nome]').fill('');
  await expect(barra(page)).toContainText('manca qualcosa');
  expect((await riga()).nome).toBe('Ada Finta');
  await ada.locator('[name=nome]').fill('Ada Finta');
  await expect(barra(page)).toHaveCount(0);
  await page.getByText('Aggiungi una persona').click();
  const nuovo = page.locator('form').filter({ hasText: '+ Aggiungi un Capo Corso' });
  await nuovo.locator('[name=nome]').fill('ada finta');
  await expect(page.getByText('c’è già una scheda con questo nome')).toBeVisible();
  await nuovo.locator('[name=nome]').fill('Bea Finta');
  await expect(page.getByText('c’è già una scheda con questo nome')).toHaveCount(0);
  await db.query("delete from capi_corso where corso='ER1'");
});
test('ostile 9: le cose piccole che si notano la prima sera', async ({ page, context }) => {
  await db.query(`delete from consegne where corso='ER1'; delete from capi_corso where corso='ER1';
    insert into capi_corso(corso,nome,telefono,stato) values
    ('ER1','Ada Finta','000/1234567','Da contattare'),('ER1','Bea Finta','','Da contattare'),
    ('ER1','Ciro Finto','','Da contattare')`);
  await login(page, 'maestro');
  await page.goto('/?v=capi', { waitUntil: 'networkidle' });
  const scheda = (nome: string) => page.locator('.capo').filter({ hasText: nome });
  const apri = (nome: string) => page.getByRole('button', { name: nome });
  const riga = async (nome: string) =>
    (await db.query('select nome,stato,note from capi_corso where nome=$1', [nome])).rows[0];
  // Il prefisso con la barra: un pulsante solo, con il numero intero.
  await expect(scheda('Ada Finta').locator('a.tel')).toHaveCount(1);
  await expect(scheda('Ada Finta').locator('a.tel')).toHaveAttribute('href', 'tel:0001234567');
  await expect(scheda('Ada Finta').locator('a.tel')).toContainText('000/1234567');
  // Con il mouse il primo clic su un'altra scheda la apre, anche se la prima deve cambiare gruppo.
  await apri('Ada Finta').click();
  await page.getByLabel('Stato di Ada Finta').selectOption('Ci sta');
  await expect.poll(async () => (await riga('Ada Finta')).stato).toBe('Ci sta');
  const dove = (await apri('Bea Finta').boundingBox())!;
  await page.mouse.move(dove.x + 40, dove.y + dove.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(400);
  await page.mouse.up();
  await expect(apri('Bea Finta')).toHaveAttribute('aria-expanded', 'true');
  await expect.poll(async () => (await squadra(page))['Ci stanno']).toEqual(['Ada Finta']);
  // Un nome di soli spazi non si salva.
  await scheda('Bea Finta').locator('[name=nome]').fill('   ');
  await expect(barra(page)).toContainText('un campo non è scritto bene');
  expect(await riga('Bea Finta')).toBeTruthy();
  await page.locator('.capo [name=nome]').nth(0).fill('Bea Finta');
  await expect(barra(page)).toHaveCount(0);
  // Pagina nascosta con un'email sbagliata: al ritorno la scheda chiusa è ancora chiusa.
  const visibile = (come: string) =>
    page.evaluate((value) => {
      Object.defineProperty(document, 'visibilityState', { value, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, come);
  await apri('Ciro Finto').click();
  await scheda('Ciro Finto').locator('[name=email]').fill('sbagliata');
  await apri('Ciro Finto').click();
  await visibile('hidden');
  await expect(apri('Ciro Finto')).toHaveAttribute('aria-expanded', 'false');
  await visibile('visible');
  await expect(apri('Ciro Finto')).toHaveAttribute('aria-expanded', 'true');
  await scheda('Ciro Finto').locator('[name=email]').fill('');
  await expect(barra(page)).toHaveCount(0);
  // Dopo una telefonata, chi cambia pagina con qualcosa da salvare riceve ancora la domanda.
  const domande: string[] = [];
  page.on('dialog', (d) => {
    domande.push(d.message());
    void d.dismiss();
  });
  await context.setOffline(true);
  await scheda('Ciro Finto').locator('[name=note]').fill('Richiamare');
  await page.waitForTimeout(100);
  await scheda('Ada Finta').locator('a.tel').click();
  await page.evaluate(() =>
    document.querySelector<HTMLAnchorElement>('nav a[href*="v=scheda"]')!.click(),
  );
  await expect.poll(() => domande.length).toBe(1);
  expect(domande[0]).toContain('non è ancora salvato');
  await context.setOffline(false);
  await expect.poll(async () => (await riga('Ciro Finto')).note, { timeout: 15000 }).toBe('Richiamare');
  await db.query("delete from capi_corso where corso='ER1'");
});
test('ostile 9: sessione scaduta mentre si uniscono, secondo cambio a pagina nascosta, versione nuova', async ({
  page,
  browser,
}) => {
  await db.query(`delete from capi_corso where corso='ER1';
    insert into capi_corso(corso,nome) values('ER1','Ada Finta')`);
  const riga = async () =>
    (await db.query("select telefono,note,stato from capi_corso where corso='ER1'")).rows[0];
  const altra = await (await browser.newContext({ baseURL: 'http://127.0.0.1:4117' })).newPage();
  await page.clock.install();
  await login(page, 'maestro');
  await login(altra, 'ambito');
  for (const p of [page, altra]) {
    await p.goto('/?v=capi&c=ER1', { waitUntil: 'networkidle' });
    await p.getByRole('button', { name: 'Ada Finta' }).click();
  }
  await altra.locator('.capo [name=telefono]').fill('000 2');
  await expect.poll(async () => (await riga()).telefono).toBe('000 2');
  // La sessione scade fra il rifiuto e l'aggiornamento: si offre di rientrare, non si dà la colpa alla rete.
  // Risponde il server vero, a cui manca il cookie: un errore finto avrebbe un'altra forma.
  let scaduta = true;
  await page.route('**/*', async (r) => {
    if (!scaduta || !r.request().postData()?.includes('aggiorna')) return r.continue();
    const intestazioni = await r.request().allHeaders();
    await r.fulfill({
      response: await page.request.fetch(r.request().url(), {
        method: 'POST',
        headers: { ...intestazioni, cookie: 'niente=1' },
        data: r.request().postDataBuffer()!,
      }),
    });
  });
  await page.locator('.capo [name=note]').fill('La sera');
  await page.clock.runFor(1500);
  await expect(barra(page)).toContainText('l’app ti ha fatto uscire');
  await expect(barra(page).getByRole('link', { name: 'Rientra' })).toBeVisible();
  scaduta = false;
  await page.clock.runFor(6000);
  await expect
    .poll(async () => {
      await page.clock.runFor(1000);
      return riga();
    })
    .toEqual({ telefono: '000 2', note: 'La sera', stato: 'Da contattare' });
  await expect(barra(page)).toHaveCount(0);
  // Due cambi di fila con la rete lenta e la pagina che si nasconde: parte anche il secondo.
  let lenta = true;
  await page.route('**/*', async (r) => {
    if (lenta && r.request().method() === 'POST') await new Promise((ok) => setTimeout(ok, 700));
    await r.continue();
  });
  const stato = page.getByLabel('Stato di Ada Finta');
  await stato.selectOption('Contattato');
  await page.clock.runFor(1000);
  await stato.selectOption('Ci sta');
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(async () => (await riga()).stato, { timeout: 5000 }).toBe('Ci sta');
  lenta = false;
  // Esce una versione nuova: chi ha la pagina aperta lo sa.
  await page.route('**/version.json', (r) => r.fulfill({ json: { version: 'nuova' } }));
  await page.clock.runFor(5 * 60_000 + 1000);
  await expect(barra(page)).toContainText('C’è una versione nuova dell’app');
  await barra(page).getByText('Più tardi').click();
  await expect(barra(page)).toHaveCount(0);
  await altra.context().close();
  await db.query("delete from capi_corso where corso='ER1'");
});
test('ostile 10, punto 2: i nomi dei corsi doppi si guardano prima di aggiungerli', async ({ page }) => {
  await db.query("delete from capi_corso; update corsi set nome='Bosco' where codice='AV1'");
  const nomi = async () =>
    (await db.query('select nome from capi_corso order by nome')).rows.map((r) => r.nome).join();
  const elenco = 'Bosco\tM\tTea Finta\t000 1\t\nBosco\tM\tIvo Finto\t\t';
  await login(page, 'admin');
  await page.goto('/?v=capi&c=AV1', { waitUntil: 'networkidle' });
  await page.getByText('Incolla un elenco dal foglio').click();
  const casella = page.locator('[name=elenco]'),
    spunta = page.getByLabel('Li ho guardati: sono tutti dell’Avamposto.'),
    aggiungi = page.locator('button[value=elenco]');
  await casella.fill(elenco);
  await expect(page.getByText('Fermati un momento su questi nomi.')).toBeVisible();
  await expect(
    page.getByText(
      'Bosco (è anche un corso degli Erranti): Tea Finta (000 1), Ivo Finto (senza telefono)',
    ),
  ).toBeVisible();
  await expect(aggiungi).toBeDisabled();
  // Neanche chi salta la pagina e parla con il server.
  const manda = (conferma: Record<string, string>) =>
    page.request.post('/', {
      headers: POST,
      form: { action: 'elenco', ambito: 'Avamposto', elenco, ...conferma },
    });
  expect((await manda({})).status()).toBe(400);
  expect(await nomi()).toBe('');
  // La spunta vale per i nomi che si sono guardati: se l'elenco cambia, si guarda di nuovo.
  await spunta.check();
  await expect(page.getByRole('button', { name: 'Aggiungi 2 persone' })).toBeEnabled();
  await casella.fill(elenco + '\nBosco\tM\tUgo Finto\t000 3\t');
  await expect(spunta).not.toBeChecked();
  await expect(aggiungi).toBeDisabled();
  await casella.fill(elenco);
  await spunta.check();
  await page.getByRole('button', { name: 'Aggiungi 2 persone' }).click();
  await expect.poll(nomi).toBe('Ivo Finto,Tea Finta');
  // La volta dopo si ricomincia da capo, senza la spunta di prima.
  await casella.fill('Bosco\tM\tEva Finta\t000 4\t');
  await expect(spunta).not.toBeChecked();
  await expect(aggiungi).toBeDisabled();
  await db.query("delete from capi_corso; update corsi set nome='Mare' where codice='AV1'");
});
test('ostile 10, punti 1 e 6: un numero che non è sicuro si legge ma non si chiama', async ({
  page,
}) => {
  await db.query(`delete from consegne where corso='ER1'; delete from capi_corso where corso='ER1';
    insert into capi_corso(corso,nome,telefono) values
    ('ER1','Ada Finta','0721 000001/7'),('ER1','Bea Finta','chiedere a Rita 2 volte'),
    ('ER1','Ciro Finto','333\u20110000001'),('ER1','Dina Finta','333 0000001 334 0000002'),
    ('ER1','Elio Finto','dopo le 18: 333 0000001')`);
  await login(page, 'maestro');
  await page.goto('/?v=capi', { waitUntil: 'networkidle' });
  const scheda = (nome: string) => page.locator('.capo').filter({ hasText: nome });
  const chiama = (nome: string) =>
    scheda(nome)
      .locator('a[href^="tel:"]')
      .evaluateAll((x) => x.map((a) => a.getAttribute('href')));
  expect(await chiama('Ada Finta')).toEqual([]);
  await expect(scheda('Ada Finta').getByText('0721 000001/7')).toBeVisible();
  expect(await chiama('Bea Finta')).toEqual([]);
  await expect(scheda('Bea Finta').getByText('chiedere a Rita 2 volte')).toBeVisible();
  expect(await chiama('Ciro Finto')).toEqual(['tel:3330000001']);
  expect(await chiama('Dina Finta')).toEqual(['tel:3330000001', 'tel:3340000002']);
  expect(await chiama('Elio Finto')).toEqual(['tel:3330000001']);
  await db.query("delete from capi_corso where corso='ER1'");
});
test('ostile 10, punti 3 e 5: due riquadri di fila non si cancellano e dicono di quale campo parlano', async ({
  page,
  browser,
}) => {
  await db.query(`delete from consegne where corso='ER1'; delete from capi_corso where corso='ER1';
    insert into capi_corso(corso,nome,telefono,note) values('ER1','Ada Finta','000 1','Prima')`);
  const riga = async () =>
    (await db.query("select telefono,note,stato from capi_corso where corso='ER1'")).rows[0];
  const altra = await (await browser.newContext({ baseURL: 'http://127.0.0.1:4117' })).newPage();
  await login(page, 'maestro');
  await login(altra, 'ambito');
  for (const p of [page, altra]) {
    await p.goto('/?v=capi&c=ER1', { waitUntil: 'networkidle' });
    await p.getByRole('button', { name: 'Ada Finta' }).click();
  }
  const campo = (p: Page, nome: string) => p.locator(`.capo [name=${nome}]`);
  const insieme = async (nome: string, suo: string, mio: string) => {
    await campo(altra, nome).fill(suo);
    await expect.poll(async () => (await riga())[nome]).toBe(suo);
    await campo(page, nome).fill(mio);
    await expect.poll(async () => (await riga())[nome]).toBe(mio);
    await expect(campo(altra, nome)).toHaveValue(suo);
    await altra.reload({ waitUntil: 'networkidle' });
    await altra.getByRole('button', { name: 'Ada Finta' }).click();
  };
  await insieme('telefono', '000 2', '000 3');
  await expect(barra(page)).toContainText('nello stesso punto di questa scheda: «Telefono».');
  await expect(barra(page).locator('textarea')).toHaveValue('000 2');
  // Il primo riquadro è ancora lì quando arriva il secondo.
  await insieme('note', 'Le sue note', 'Le mie note');
  await expect(barra(page)).toContainText('«Telefono» e «Note»');
  await expect(barra(page).locator('textarea')).toHaveValue('Telefono: 000 2\nNote: Le sue note');
  await barra(page).getByText('Rimetti il suo').click();
  await expect.poll(riga).toEqual({ telefono: '000 2', note: 'Le sue note', stato: 'Da contattare' });
  await expect(barra(page)).toHaveCount(0);
  await altra.reload({ waitUntil: 'networkidle' });
  await altra.getByRole('button', { name: 'Ada Finta' }).click();
  // Un campo svuotato: niente da copiare, e l'avviso lo dice.
  await insieme('note', '', 'Le mie note');
  await expect(barra(page)).toContainText('Lei aveva svuotato «Note».');
  await expect(barra(page).locator('textarea')).toHaveCount(0);
  await barra(page).getByText('Va bene il mio').click();
  await expect(barra(page)).toHaveCount(0);
  expect((await riga()).note).toBe('Le mie note');
  // La risposta si chiama come nel menu.
  await altra.getByLabel('Stato di Ada Finta').selectOption('Contattato');
  await expect.poll(async () => (await riga()).stato).toBe('Contattato');
  await page.getByLabel('Stato di Ada Finta').selectOption('Non può');
  await expect.poll(async () => (await riga()).stato).toBe('Non può');
  await expect(barra(page)).toContainText('«Stato»');
  await expect(barra(page).locator('textarea')).toHaveValue('In attesa');
  await altra.context().close();
  await db.query("delete from capi_corso where corso='ER1'");
});
test('ostile 10, punto 4: «Ricarico la pagina» salva prima, e si ferma se qualcosa si perderebbe', async ({
  page,
  browser,
}) => {
  await db.query(`delete from consegne where corso='ER1'; delete from capi_corso where corso='ER1';
    insert into capi_corso(corso,nome) values('ER1','Ada Finta')`);
  await page.clock.install();
  await login(page, 'maestro');
  await page.goto('/?v=capi', { waitUntil: 'networkidle' });
  const domande: string[] = [];
  page.on('dialog', (d) => (domande.push(d.message()), d.accept()));
  let nuova = true;
  await page.route('**/version.json', (r) =>
    nuova ? r.fulfill({ json: { version: 'nuova' } }) : r.continue(),
  );
  await page.clock.runFor(5 * 60_000 + 1000);
  await expect(barra(page)).toContainText('C’è una versione nuova dell’app');
  await page.clock.resume();
  nuova = false;
  // La rete è lenta e l'ultima lettera è appena stata scritta.
  await page.route('**/*', async (r) => {
    if (r.request().method() === 'POST') await new Promise((ok) => setTimeout(ok, 1500));
    await r.fallback();
  });
  await page.getByRole('button', { name: 'Ada Finta' }).click();
  await page.locator('.capo [name=note]').fill('Scritto un attimo prima');
  const ricaricata = page.waitForEvent('load');
  await barra(page).getByText('Ricarico la pagina').click();
  await ricaricata;
  expect((await db.query("select note from capi_corso where corso='ER1'")).rows[0].note).toBe(
    'Scritto un attimo prima',
  );
  expect(domande).toEqual([]);
  // Una persona nuova, non ancora aggiunta, non si salva da sola: la pagina non si ricarica.
  nuova = true;
  await page.waitForLoadState('networkidle');
  await page.getByText('Aggiungi una persona').click();
  await page
    .locator('form.nuova [name=nome], form:has([name=id][value=""]) [name=nome]')
    .first()
    .fill('Bea');
  await page.evaluate(() => ((window as { segno?: number }).segno = 1));
  await page.clock.runFor(5 * 60_000 + 1000);
  await barra(page).getByText('Ricarico la pagina').click();
  await expect(barra(page)).toContainText('Non ho ricaricato la pagina', { timeout: 15000 });
  expect(await page.evaluate(() => (window as { segno?: number }).segno)).toBe(1);
  expect(domande).toEqual([]);
  // Un riquadro con il testo di un'altra persona vive solo in questa pagina: prima si sceglie.
  await page.locator('form:has([name=id][value=""]) [name=nome]').first().fill('');
  const altra = await (await browser.newContext({ baseURL: 'http://127.0.0.1:4117' })).newPage();
  await login(altra, 'ambito');
  await altra.goto('/?v=capi&c=ER1', { waitUntil: 'networkidle' });
  await altra.getByRole('button', { name: 'Ada Finta' }).click();
  await altra.locator('.capo [name=note]').fill('Il suo appunto');
  await expect
    .poll(async () => (await db.query("select note from capi_corso where corso='ER1'")).rows[0].note)
    .toBe('Il suo appunto');
  await page.getByRole('button', { name: 'Ada Finta' }).click();
  await page.locator('.capo [name=note]').first().fill('Il mio appunto');
  await barra(page).getByText('Ricarico la pagina').click();
  await expect(barra(page)).toContainText('c’è un altro avviso da leggere prima', { timeout: 15000 });
  await expect(barra(page).locator('textarea')).toHaveValue('Il suo appunto');
  expect(await page.evaluate(() => (window as { segno?: number }).segno)).toBe(1);
  await altra.context().close();
  await db.query("delete from capi_corso where corso='ER1'");
});
