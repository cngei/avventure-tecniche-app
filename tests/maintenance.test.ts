import { test, expect } from 'vitest';
import { createServer } from 'node:net';
import pg from 'pg';
import { maintain } from '../scripts/maintenance.mjs';

const local = process.env.DATABASE_URL && new URL(process.env.DATABASE_URL).pathname === '/at_test';
test.skipIf(!local)('five-day escalation, SMTP delivery and queue cleanup', async () => {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  let mail = '';
  const smtp = createServer((socket) => {
    socket.setEncoding('utf8');
    socket.write('220 localhost\r\n');
    let data = false;
    socket.on('data', (part) => {
      const line = part.toString();
      if (data) {
        mail += line;
        if (mail.endsWith('\r\n.\r\n')) {
          data = false;
          socket.write('250 accepted\r\n');
        }
      } else if (line.startsWith('DATA')) {
        data = true;
        socket.write('354 send message\r\n');
      } else if (line.startsWith('QUIT')) socket.end('221 bye\r\n');
      else socket.write('250 localhost\r\n');
    });
  });
  await new Promise<void>((resolve) => smtp.listen(0, '127.0.0.1', resolve));
  const addr = smtp.address();
  if (!addr || typeof addr === 'string') throw Error('SMTP test setup failed');
  await client.connect();
  try {
    await client.query(`create temporary table sessions (like public.sessions including all);
 create temporary table profili (like public.profili including all);
 create temporary table domande (like public.domande including all);
 create temporary table corsi (like public.corsi including all);
 create temporary table consegne (like public.consegne including all);
 create temporary table mail_queue (like public.mail_queue including all);
 insert into corsi(codice,ambito,nome,ordine) values('ER1','Erranti','Test',1);
 insert into consegne(corso,tipo,consegnata_il) values ('ER1','abstract',now()-interval '6 days'),('ER1','scheda',now());
 insert into profili(email,keycloak_admin) values ('admin@example.org',true);
 insert into domande(autore,corso,testo,creata_il) select user_id,'ER1','Test',now()-interval '5 days 1 hour' from profili;
 insert into domande(autore,corso,testo,creata_il) select user_id,'ER1','New',now()-interval '4 days 23 hours' from profili`);
    await maintain(client, {
      QUESTION_EMAIL: 'true',
      SMTP_URL: 'smtp://127.0.0.1:' + addr.port,
      SMTP_FROM: 'test@example.org',
      ORIGIN: 'https://example.org',
    });
    expect(mail).toContain('multipart/alternative');
    expect(mail).toContain('admin@example.org');
    expect((await client.query("select testo from domande where stato='salita'")).rows).toEqual([
      { testo: 'Test' },
    ]);
    expect((await client.query('select * from mail_queue')).rowCount).toBe(0);
    expect((await client.query('select * from consegne where reminder_sent')).rowCount).toBe(0);
    mail = '';
    const deliverySettings = {
      DELIVERY_EMAIL: 'true',
      SMTP_URL: 'smtp://127.0.0.1:' + addr.port,
      SMTP_FROM: 'test@example.org',
      ORIGIN: 'https://example.org',
    };
    await maintain(client, deliverySettings);
    expect((await client.query('select tipo from consegne where reminder_sent')).rows).toEqual([
      { tipo: 'abstract' },
    ]);
    expect(mail).toContain('cruscotto');
    mail = '';
    await maintain(client, deliverySettings);
    expect(mail).toBe('');
    expect((await client.query('select * from mail_queue')).rowCount).toBe(0);
  } finally {
    smtp.close();
    await client.end();
  }
});
