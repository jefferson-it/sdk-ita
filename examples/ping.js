const { Client } = require('sdk-ita');

const bot = new Client({
  apiKey: process.env.ITA_BOT_API_KEY,
  commandPrefix: '!',
  ...(process.env.ITA_BOT_BASE_URL
    ? { baseURL: process.env.ITA_BOT_BASE_URL }
    : {})
});

bot.onReady(() => console.log('Bot conectado. Envie !ping.'));
bot.onError(error => console.error(error.code || error.name, error.message));

bot.onCommand('ping', async (args, ctx) => {
  await ctx.reply('Pong!');
});

bot.onCommand('echo', async (args, ctx) => {
  await ctx.reply(args.join(' ').slice(0, 1500) || 'Uso: !echo texto');
});

async function main() {
  const me = await bot.me();
  console.log('Identidade:', me.name, me.uuid);
  process.once('SIGINT', () => bot.close());
  process.once('SIGTERM', () => bot.close());
  bot.run();
}

main().catch(error => {
  console.error(error.code || error.name, error.message);
  process.exitCode = 1;
});
