const outbox = [];

export async function sendMail(to, subject, text) {
  if (process.env.MAIL_API) {
    await fetch(process.env.MAIL_API, { method: 'POST', headers: { authorization: `Bearer ${process.env.MAIL_KEY}`, 'content-type': 'application/json' }, body: JSON.stringify({ to, subject, text }) });
    return;
  }
  outbox.push({ to, subject, text });
}

export const lastMail = () => outbox.at(-1);
