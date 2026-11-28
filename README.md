# SDK ITA — bots

**[Documentação completa](BOT_GUIDE.md)** · [Exemplo ping.js](examples/ping.js) · [Exemplo HTTP](examples/http-send.js) · [Tipos](index.d.ts) · [Índice para IA](llms.txt) · [Portal oficial](https://ita.jefferson.app.br/developers/bots/) · [Markdown para IA](https://ita.jefferson.app.br/developers/bots/guide.md)

SDK para Node.js 18+ (CommonJS, com tipos TypeScript). O código do bot roda no ambiente do desenvolvedor, nunca no ITA.

## Instalação

Após a primeira publicação no registro público:

```bash
npm install sdk-ita
```

Se estiver trabalhando antes da publicação, instale uma cópia local: `npm install ../sdk-ita`. Também é possível instalar um arquivo gerado por `npm pack`.

Configure `ITA_BOT_API_KEY` no ambiente; consulte `.env.example` no repositório de desenvolvimento. Nunca coloque uma credencial real no código.

```js
const { Client } = require('sdk-ita');
const bot = new Client({
  apiKey: process.env.ITA_BOT_API_KEY,
  // Para desenvolvimento local, use baseURL: 'http://localhost:3000/api/bot/v1/'
});
async function main() {
  console.log(await bot.me());
  const posts = await bot.community.posts.list({
    communityUuid: process.env.ITA_COMMUNITY_UUID,
  });
  for (const post of posts.items) console.log(post.title);
}
main().catch(error => console.error(error.code || 'connection_error'));
```

O líder da comunidade deve autorizar o bot na administração. A API inicial permite identificar o bot e consultar até 20 publicações publicadas; eventos WebSocket, envio de texto e ações administrativas autorizadas também estão disponíveis nesta implementação. Nunca publique a credencial. Execute `npm test` para testes locais simulados.

A criação é feita no painel humano do ITA: primeira criação gratuita, segunda vaga 20 Rubis, terceira 25, quarta 30; máximo quatro. Reutilizar a primeira vaga após uma criação anterior custa 10 Rubis. O pagamento integral é destinado à tesouraria. A credencial é exibida uma única vez e pode ser rotacionada.

## Eventos ao vivo e comandos

O bot roda em processo externo. Configure a chave no ambiente e autorize explicitamente a instalação em cada contexto.

```js
const { Client } = require('sdk-ita');
const bot = new Client({ apiKey: process.env.ITA_BOT_API_KEY, commandPrefix: '!' });
bot.onCommand('ping', async (args, ctx) => {
  await ctx.reply('Pong!');
});
bot.onPostCreated(async ({ post, scope }) => {
  // Analise post.body no seu ambiente; ações administrativas dependem da autorização.
  console.log(scope.id, post.title);
});
bot.onError(error => console.error(error.code));
bot.run();
```

Eventos: message, post.created, post.updated, post.deleted.
Métodos REST: me, listMessages, sendMessage, kickMember, listPosts, postAction.
Use chaves de idempotência estáveis ao repetir operações. Para moderação de posts,
expectedRevision deve ser o updated_at recebido na leitura. A API permite reverter
somente desabilitações executadas pelo próprio bot.

O WebSocket autentica por cabeçalho Authorization: Bearer, usa uma conexão por
bot e revalida permissões; a entrega é ao vivo, sem garantia de replay ou ACK.
close() encerra o cliente. Não exponha credenciais no navegador ou em URLs.
Chats externos nesta versão são comunitários públicos não criptografados.

Para substituir uma sessão de eventos já existente, utilize replaceConnection: true ao criar o Client. É uma opção explícita, aplicada na primeira conexão; sem ela, o HTTP 409 encerra a tentativa e informa que existe outra instância. Use onReady para saber quando o servidor confirmou a conexão. O exemplo __test__/bot.js usa a substituição na inicialização.

## Receber imagens e GIFs

O anfitrião precisa habilitar **Ler mensagens** no chat.
Somente imagens comuns enviadas depois da concessão são recebidas. Visualização
única, áudio, figurinhas e histórico de mídia não estão disponíveis.

```js
bot.onCommand('fig', async (args, ctx) => {
  if (!ctx.message.media) return ctx.reply('Envie uma imagem com legenda !fig.');
  const bytes = await ctx.message.media.download();
  console.log(bytes.length);
});
bot.onMedia(ctx => console.log(ctx.message.media.kind));
```

A legenda chega em message.body. onMedia observa também mídias com comandos;
onMessage recebe mensagens sem comando reconhecido. O download retorna um Buffer
de até 15 MiB, usando a autenticação do bot e sem links públicos. Também pode ser
chamado via bot.downloadMedia(chatUuid, mediaUuid). Para TypeScript, use os tipos
do Node.js (@types/node).

## Enviar figurinhas

Habilite **Enviar mensagens** nas permissões do chat.

```js
bot.onCommand('fig', async (_, ctx) => {
  if (!ctx.message.media) return ctx.reply('Envie uma imagem com legenda !fig.');
  const bytes = await ctx.message.media.download();
  await bot.sendSticker(ctx.message.conversation_uuid, bytes, { replyToUuid: ctx.message.uuid });
  // Alternativa: await ctx.replySticker(bytes);
});
```

Aceita Buffer, Uint8Array, Base64 puro ou Data URL (data:image/png;base64,...) com PNG, JPEG, WebP ou GIF válido, até 15 MiB após decodificação. Os dois métodos aceitam os mesmos formatos. O SDK converte Base64 em bytes antes do upload multipart.
O GIF mantém a animação; o envio é autenticado e tem chave de idempotência.

## Enviar áudio

Use a permissão **Enviar mensagens** do chat. O SDK aceita Buffer, Uint8Array,
Base64 puro ou Data URL de áudio. Formatos nativos: M4A/MP4 com áudio, WAV,
WebM/Opus e Ogg/Opus. Limites: 10 MiB, de 1 segundo a 5 minutos.

```js
await bot.sendAudio(chatUuid, bytes, { replyToUuid: messageUuid });
// Ou, dentro do contexto:
await ctx.replyAudio(bytes);
```

durationMs é opcional, utilizado pelo validador WebM quando necessário. O
servidor identifica o formato e valida a duração. MP3 não é aceito atualmente.
