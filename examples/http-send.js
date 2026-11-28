const { randomUUID } = require('node:crypto');
const base = 'https://apita.jefferson.app.br/api/bot/v1/';
const chat = process.env.ITA_CHAT_UUID;
const key = process.env.ITA_BOT_API_KEY;

async function main() {
  if (!key || !chat) throw new Error('Defina ITA_BOT_API_KEY e ITA_CHAT_UUID');
  const res = await fetch(new URL('chats/' + encodeURIComponent(chat) + '/messages', base), {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: 'Olá, ITA!', idempotency_key: randomUUID() }),
    redirect: 'error'
  });
  const result = await res.json();
  if (!res.ok) throw new Error(result.code || 'api_error');
  console.log(result.uuid);
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
