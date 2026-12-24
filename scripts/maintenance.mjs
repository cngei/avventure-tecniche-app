// Run as a short-lived Kubernetes CronJob. All times use the camp's local date.
import pg from 'pg';
import nodemailer from 'nodemailer';
import { pathToFileURL } from 'node:url';
/** @param {import('pg').Client} client
 * @param {NodeJS.ProcessEnv} env */
export async function maintain(client, env) {
  const enabled = env.QUESTION_EMAIL === 'true';
  const deliveries = env.DELIVERY_EMAIL === 'true';
  if ((enabled || deliveries) && (!env.SMTP_URL || !env.SMTP_FROM || !env.ORIGIN))
    throw Error('Missing mail settings');
  await client.query("set time zone 'Europe/Rome'");
  await client.query('delete from sessions where expires<=now()');
  await client.query("delete from invii where quando<now()-interval '30 days'");
  // Nomi e telefoni dei Capi Corso tolti restano un mese; gli altri testi fino alla fine del campo.
  // Se lo storico ha un guasto, le mail devono partire lo stesso.
  try {
    await client.query(
      "delete from storico_corsi where quando<now()-case when tabella='capi_corso' then interval '30 days' else interval '1 year' end",
    );
  } catch (e) {
    console.error('storico_corsi cleanup failed', e);
  }
  const result = await client.query(
    `
 with moved as (
 update domande d set stato='salita',salita_il=now()
 where stato='aperta' and creata_il <= now()-interval '5 days' and
 (select count(*) from generate_series(d.creata_il+interval '1 day',now(),interval '1 day') day
 where extract(isodow from day)<=5)>=5 returning corso
 )
 insert into mail_queue(recipient,subject)
 select p.user_id,'Domanda da esaminare · '||m.corso from moved m cross join profili p
 where $1::boolean and p.keycloak_admin
 `,
    [enabled],
  );
  if (!enabled && !deliveries) return;
  if (deliveries)
    await client.query(`
 with due as (
 update consegne set reminder_sent=true
 where stato='consegnata' and tipo<>'odp' and not reminder_sent and consegnata_il<=now()-interval '5 days'
 returning corso,tipo)
 insert into mail_queue(recipient,subject,destination)
 select p.user_id,'Consegna da leggere · '||due.corso||' · '||due.tipo,'cruscotto'
 from due join corsi c on c.codice=due.corso
 join profili p on (p.keycloak_admin or (p.approvato and p.ruolo='ambito' and p.ambito=c.ambito))
 `);
  console.log('Escalation emails queued', result.rowCount);
  const smtp = nodemailer.createTransport(String(env.SMTP_URL));

  for (let i = 0; i < 50; i++) {
    await client.query('begin');
    try {
      const {
        rows: [m],
      } = await client.query(
        `select q.*,p.email,(p.approvato or p.keycloak_admin) as approvato from mail_queue q join profili p on p.user_id=q.recipient
 where attempts<5 and next_attempt<=now() and
 ((destination='domande' and $1::boolean) or (destination in ('passaporto','cruscotto') and $2::boolean))
 order by next_attempt limit 1 for update of q skip locked`,
        [enabled, deliveries],
      );
      if (!m) {
        await client.query('commit');
        break;
      }
      let sent = true;
      if (m.approvato && m.email) {
        try {
          const url = new URL('/?v=' + m.destination, String(env.ORIGIN)).href;
          const label = m.destination === 'domande' ? 'la domanda' : 'la consegna';
          await smtp.sendMail({
            from: env.SMTP_FROM,
            to: { address: m.email, name: '' },
            subject: m.subject,
            text: 'Apri il diario di bordo per leggere ' + label + '. ' + url,
            html: '<p><a href="' + url + '">Apri il diario di bordo</a> per leggere ' + label + '.</p>',
          });
        } catch {
          sent = false;
          console.warn('SMTP delivery failed', m.id, m.attempts + 1);
        }
      }
      if (sent) await client.query('delete from mail_queue where id=$1', [m.id]);
      else
        await client.query(
          "update mail_queue set attempts=attempts+1,next_attempt=now()+interval '5 minutes'*power(2,attempts) where id=$1",
          [m.id],
        );
      await client.query('commit');
    } catch (e) {
      await client.query('rollback');
      throw e;
    }
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.env.DATABASE_URL) throw Error('DATABASE_URL required');
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await maintain(client, process.env);
  } finally {
    await client.end();
  }
}
