'use strict';
const { Client } = require('../index');
const code = process.env.ITA_JOIN_CODE;
const community = process.env.ITA_COMMUNITY_UUID;
if (!code || !community) throw new Error('Configure ITA_JOIN_CODE e ITA_COMMUNITY_UUID');
const bot = new Client({apiKey:process.env.ITA_BOT_API_KEY,baseURL:process.env.ITA_BOT_BASE_URL});
bot.onJoinRequest(async ctx => {
  if (ctx.scope.id !== community || ctx.request.message.trim() !== code) return;
  await ctx.approve();
});
bot.onError(error => console.error(error.code || error.name));
bot.run();
