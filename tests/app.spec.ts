import { test, expect, type Page } from '@playwright/test';
import { createServer } from 'node:http';
import { demoIssuer } from '../scripts/demo/issuer.ts';
import pg from 'pg';
import sharp from 'sharp';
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
  await page.getByText('+ Aggiungi materiale').click();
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
  await page.getByRole('button', { name: 'acqua', exact: true }).click();
  await page.locator('[name=capacita]').fill('Niente');
  await expect(page.locator('[name=portate]')).toHaveAttribute('maxlength', '80');
  await page.locator('[name=portate]').fill('Una macchina fotografica');
  for (let i = 0; i < 3; i++)
    await page
      .locator('[name=domanda]')
      .nth(i)
      .fill('Sapete fare il passo ' + i + '?');
  await page.getByText('Consegno l’abstract').click();
  await expect(page.getByText('Abstract consegnato, in lettura')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Abstract consegnato, in lettura')).toBeVisible();
  await page.screenshot({ path: info.outputPath('abstract.png'), fullPage: true });
  await page.goto('/?v=capi', { waitUntil: 'networkidle' });
  await page.getByLabel('Nome e cognome').fill('Ada Test');
  await page.getByLabel('Stato').selectOption('Ci sta');
  await page.getByText('+ Aggiungi un Capo Corso').click();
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
  await page.getByText('Salva carta').click();
  await expect(page.getByText('Immagine non valida')).toBeVisible();
  const photo = await sharp({ create: { width: 20, height: 20, channels: 3, background: 'red' } })
    .png()
    .toBuffer();
  await page
    .locator('[name=foto]')
    .setInputFiles({ name: 'valid.png', mimeType: 'image/png', buffer: photo });
  await page.getByText('Salva carta').click();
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
  await db.query(`insert into schede(corso,stato,dati) values ('ER1','consegnata_app','{"titolo":"Bosco & mare","cosa":"Una giornata","output":"Ricordo","fisico":"Medio","prova_n":1,"prova":"Una prova di natura","capacita":"Niente","portate":"Un apparecchio che fa video","etichette":["acqua"],"domande_livello":["Sai farlo?","Lo sai dire?","Puoi insegnarlo?"]}') on conflict (corso) do update set dati=excluded.dati,stato=excluded.stato;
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
  const reopen = { ...review, esito: 'riapri', giri: '2', nota: 'Un ultimo controllo' };
  expect((await postCourse(page, reopen)).status()).toBe(403);
  await page.getByRole('button', { name: 'Esci', exact: true }).click();
  await login(page, 'admin');
  expect((await postCourse(page, reopen)).status()).toBe(200);
  expect(
    (await db.query('select stato,giri,nota from consegne where id=$1', [delivery.id])).rows[0],
  ).toEqual({ stato: 'revisione', giri: 2, nota: reopen.nota });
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
  await page.getByText('+ Aggiungi materiale').click();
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
 update corsi set principale_candidate=null where codice='ER1'`);
  await login(page, 'maestro');
  await page.goto('/?v=scheda', { waitUntil: 'networkidle' });
}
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
  await expect(barra(page)).toContainText('la sessione è scaduta');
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
  await expect(barra(page)).toContainText('riprovo da solo');
  await page.locator('[name=output]').fill('Continuo a scrivere mentre è giù.');
  giu = false;
  await expect(barra(page)).toHaveCount(0, { timeout: 20000 });
  await expect.poll(salvato).toEqual({ cosa: TESTO, output: 'Continuo a scrivere mentre è giù.' });
  await context.setOffline(true);
  await page.locator('[name=output]').fill('Scritto in treno, senza campo.');
  await expect(barra(page)).toContainText('riprovo da solo');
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
  await expect(barra(page)).toContainText('riprovo da solo');
  await page.locator('[name=output]').fill('Aggiunta dopo la risposta persa.');
  await expect(barra(page)).toHaveCount(0, { timeout: 20000 });
  await expect.poll(salvato).toEqual({ cosa: TESTO, output: 'Aggiunta dopo la risposta persa.' });
});
test('pagina chiusa senza salvare: la bozza si ritrova e si rimette', async ({ page, context }) => {
  await schedaPulita(page);
  await page.route('**/*', (r) => (r.request().method() === 'POST' ? r.abort() : r.continue()));
  await page.locator('[name=cosa]').fill(TESTO);
  await expect(barra(page)).toContainText('riprovo da solo');
  await page.close();
  const nuova = await context.newPage();
  await nuova.goto('/?v=scheda', { waitUntil: 'networkidle' });
  await expect(barra(nuova)).toContainText('testo non salvato');
  await expect(nuova.locator('[name=cosa]')).toHaveValue('');
  await barra(nuova).getByText('Rimetti il testo').click();
  await expect(nuova.locator('[name=cosa]')).toHaveValue(TESTO);
  await expect.poll(async () => (await salvato())?.cosa).toBe(TESTO);
  await nuova.reload({ waitUntil: 'networkidle' });
  await expect(nuova.locator('[name=cosa]')).toHaveValue(TESTO);
  await expect(barra(nuova)).toHaveCount(0);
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
  await expect(barra(altra)).toContainText('modificata in un’altra finestra');
  expect((await salvato()).cosa).toBe(TESTO);
  await barra(altra).getByText('Carico l’altra').click();
  await expect(altra.locator('[name=cosa]')).toHaveValue(TESTO);
  await altra.waitForLoadState('networkidle');
  await altra.locator('[name=output]').fill('Ora riparte da quella giusta.');
  await expect.poll(async () => (await salvato()).output).toBe('Ora riparte da quella giusta.');
  await page.locator('[name=cosa]').fill('Decido io quale vale, da qui.');
  await expect(barra(page)).toContainText('modificata in un’altra finestra');
  await barra(page).getByText('Tengo quella che vedo qui').click();
  await expect(barra(page)).toHaveCount(0);
  await expect.poll(async () => (await salvato()).cosa).toBe('Decido io quale vale, da qui.');
});
test('momenti, materiali e Capi Corso: conflitti rilevati, telefoni mai nel browser', async ({
  page,
  context,
}) => {
  await schedaPulita(page);
  await db.query(`insert into momenti(corso,titolo) values('ER1','Fuoco');
 insert into materiali(corso,nome) values('ER1','Corda'); insert into capi_corso(corso,nome) values('ER1','Ada')`);
  const altra = await context.newPage();
  for (const p of [page, altra]) await p.goto('/?v=corso', { waitUntil: 'networkidle' });
  for (const p of [page, altra])
    await p
      .locator('.moment details')
      .first()
      .evaluate((d) => ((d as HTMLDetailsElement).open = true));
  await page.locator('.moment [name=titolo]').fill('Fuoco vivo');
  await expect
    .poll(async () => (await db.query("select titolo from momenti where corso='ER1'")).rows[0].titolo)
    .toBe('Fuoco vivo');
  await altra.locator('.moment [name=cosa_si_fa]').fill('Si raccoglie la legna.');
  await expect(barra(altra)).toContainText('modificata in un’altra finestra');
  await page.locator('[name=nome]').first().fill('Corda lunga');
  await page.waitForTimeout(1500);
  await page.locator('[name=nome]').first().fill('Corda lunga 10 m');
  await expect
    .poll(async () => (await db.query("select nome from materiali where corso='ER1'")).rows[0].nome)
    .toBe('Corda lunga 10 m');
  await expect(barra(page)).toHaveCount(0);
  await page.goto('/?v=capi', { waitUntil: 'networkidle' });
  await context.setOffline(true);
  await page.locator('[name=telefono]').first().fill('0000000');
  await expect(barra(page)).toContainText('Non chiudere questa pagina');
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('0000000');
  await context.setOffline(false);
  await expect(barra(page)).toHaveCount(0, { timeout: 20000 });
});
