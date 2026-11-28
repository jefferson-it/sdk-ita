'use strict';

const { Client } = require('../index');

async function main() {
  const apiKey = process.env.ITA_BOT_API_KEY?.trim();
  if (!apiKey) {
    console.error('Defina ITA_BOT_API_KEY com a chave do bot criada no ITA.');
    process.exitCode = 1;
    return;
  }

  const baseURL = process.env.ITA_BOT_BASE_URL || 'http://localhost:3000/api/bot/v1/';
  console.log('Conectando à API de bots...');
  const bot = new Client({
    apiKey,
    baseURL,
    commandPrefix: '!',
    replaceConnection: true, // Este teste assume a conexão existente ao iniciar.
  });

  // Opcional: restringir respostas a um chat de teste específico.
  const chatUuid = process.env.ITA_CHAT_UUID;
  const allowed = ctx => !chatUuid || ctx.scope.id === chatUuid;

  bot.onCommand('ping', async (_, ctx) => {
    if (allowed(ctx)) { await ctx.reply('Pong! 🏓'); console.log('[!ping] Resposta enviada.'); }
  });
  bot.onCommand('fig', async (_, ctx) => {
    if (!allowed(ctx)) return;
    if (!ctx.message.media) return ctx.reply('Envie uma imagem com a legenda !fig.');
    const bytes = await ctx.message.media.download();
    console.log('[!fig] Imagem recebida:', ctx.message.media.mime_type, bytes.length, 'bytes');
    await bot.sendSticker(ctx.message.conversation_uuid, bytes, { replyToUuid: ctx.message.uuid });
  });
  bot.onMedia(ctx => {
    if (allowed(ctx)) console.log('[Mídia recebida]', ctx.message.media.kind, ctx.message.media.uuid);
  });

  bot.onCommand('echo', async (args, ctx) => {
    if (allowed(ctx)) await ctx.reply(args.join(' ').slice(0, 1500) || 'Uso: !echo seu texto');
  });

  bot.onCommand('ajuda', async (_, ctx) => {
    if (allowed(ctx)) await ctx.reply('Comandos: !ping, !echo <texto>, !fig (imagem), !ajuda');
  });

  bot.onMessage(({ message, scope, ...ctx }) => {
    if (!chatUuid || scope.id === chatUuid) console.log('[Mensagem recebida]', message.uuid);
  });

  bot.onPostCreated(({ post }) => console.log('[Post criado]', post.uuid));
  bot.onPostUpdated(({ post }) => console.log('[Post atualizado]', post.uuid));
  bot.onPostDeleted(({ payload }) => console.log('[Post removido]', payload.uuid));
  bot.onReady(() => console.log('WebSocket conectado. Envie !ping ou uma imagem com legenda !fig no chat autorizado.'));
  bot.onError(error => console.error('[SDK]', error.code || error.name, error.statusCode || '', error.message));

  const identity = await bot.me();
  console.log('Bot autenticado:', identity.name, identity.uuid);
  if (process.env.ITA_COMMUNITY_UUID) {
    const { items } = await bot.listPosts(process.env.ITA_COMMUNITY_UUID);
    console.log('Publicações acessíveis:', items.length);
  }
  console.log('Aguardando conexão WebSocket...');
  process.once('SIGINT', () => bot.close());
  process.once('SIGTERM', () => bot.close());
  bot.run();
}

main().catch(error => {
  console.error('Falha ao iniciar:', error.code || error.name, error.statusCode || '', error.message);
  if (error.cause?.code) console.error('Causa da conexão:', error.cause.code);
  if (error.cause?.code === 'ECONNREFUSED' || error.message === 'fetch failed') console.error('Confira se o backend está ativo na porta 3000 e se ITA_BOT_BASE_URL aponta para /api/bot/v1/.');
  process.exitCode = 1;
});
