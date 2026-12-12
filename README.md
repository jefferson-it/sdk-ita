# SDK ITA — bots

[![npm](https://img.shields.io/npm/v/sdk-ita)](https://www.npmjs.com/package/sdk-ita) [![Licença ISC](https://img.shields.io/badge/license-ISC-blue)](LICENSE)

[Pacote oficial no npm](https://www.npmjs.com/package/sdk-ita) · [ITA Developers](https://itaapps.tech/developers/bots/)

**[Documentação completa](BOT_GUIDE.md)** · [Exemplo ping.js](examples/ping.js) · [Exemplo HTTP](examples/http-send.js) · [Tipos](index.d.ts) · [Índice para IA](llms.txt) · [Portal oficial](https://itaapps.tech/developers/bots/) · [Markdown para IA](https://itaapps.tech/developers/bots/guide.md)

SDK para Node.js 18+ (CommonJS, com tipos TypeScript). O código do bot roda no ambiente do desenvolvedor, nunca no ITA.

## Instalação

O pacote oficial é [sdk-ita](https://www.npmjs.com/package/sdk-ita). O contrato deste README corresponde ao código local da versão 0.3.0. A disponibilidade no npm e no servidor depende da publicação e implantação.

```bash
npm install sdk-ita
```

## Comece em poucos minutos

1. Crie seu bot em [Meus bots](https://itaapps.tech/settings/bots/).
2. Guarde a chave de API em `ITA_BOT_API_KEY` no ambiente do servidor.
3. Abra **Conversar com bot** pelo ID público ou adicione o bot a um chat comunitário público e habilite **Ler mensagens** e **Enviar mensagens**.
4. Crie `bot.js`:

```js
const { Client } = require('sdk-ita');

const bot = new Client({
  apiKey: process.env.ITA_BOT_API_KEY
});

bot.onReady(() => console.log('Bot conectado!'));
bot.onError(error => console.error(error.code || error.name, error.message));

bot.onCommand('ping', async (args, ctx) => {
  await ctx.reply('Pong!');
});

async function main() {
  const identity = await bot.me();
  console.log('Bot:', identity.name);
  process.once('SIGINT', () => bot.close());
  process.once('SIGTERM', () => bot.close());
  bot.run();
}

main().catch(error => {
  console.error(error.code || error.name, error.message);
  process.exitCode = 1;
});
```

Execute `node bot.js` e envie `!ping` no chat autorizado. Nunca compartilhe a chave real nem a coloque em código, logs ou prompts de IA.

Também é possível importar com ESM ou TypeScript:

```ts
import { Client } from 'sdk-ita';
```

## Recursos disponíveis

| Capacidade | SDK |
| --- | --- |
| Texto e comandos | onMessage, onCommand, sendMessage, ctx.reply |
| Receber imagem/GIF | onMedia, downloadMedia, ctx.message.media.download |
| Enviar figurinha | sendSticker, sendStickerById, ctx.replySticker |
| Salvar figurinha | saveAsSticker |
| Enviar imagem | sendImage, ctx.replyImage |
| Enviar áudio | sendAudio, ctx.replyAudio |
| Histórico textual | listMessages |
| Conversas privadas 1:1 | getDirectChats, ctx.isPrivate |
| Listar grupos, comunidades e figurinhas próprias | getGroups, getCommunities, getStickers |
| Sair de chat ou comunidade | exit(uuid, type) |
| Publicações | listPosts, onPostCreated, onPostUpdated, onPostDeleted |
| Moderação autorizada | kickMember, postAction |

As ações exigem permissões do contexto. Consulte o [guia completo](https://itaapps.tech/developers/bots/guide.md) para parâmetros, retornos, limites e formatos suportados.

A primeira criação é gratuita; as próximas vagas custam 20, 25 e 30 Rubis, com máximo de quatro bots. Reutilizar a primeira vaga após uma criação anterior custa 10 Rubis. A credencial é exibida uma única vez e pode ser rotacionada.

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
Métodos REST: me, getDirectChats, getGroups, getCommunities, getStickers, exit, listMessages, sendMessage, downloadMedia, sendSticker, sendStickerById, saveAsSticker, sendImage, sendAudio, kickMember, listPosts, postAction.
Use chaves de idempotência estáveis ao repetir operações. Para moderação de posts,
expectedRevision deve ser o updated_at recebido na leitura. A API permite reverter
somente desabilitações executadas pelo próprio bot.

O WebSocket autentica por cabeçalho Authorization: Bearer, usa uma conexão por
bot e revalida permissões; negocia ACK e replay limitado de uma hora por padrão. Servidores anteriores continuam em modo ao vivo. Não há entrega exatamente uma vez.
close() encerra o cliente. Não exponha credenciais no navegador ou em URLs.
Chats autorizados nesta versão são comunitários públicos ou conversas 1:1 iniciadas pelo usuário.

Para substituir uma sessão de eventos já existente, utilize replaceConnection: true ao criar o Client. É uma opção explícita, aplicada na primeira conexão; sem ela, o HTTP 409 encerra a tentativa e informa que existe outra instância. Use onReady para saber quando o servidor confirmou a conexão. No repositório de desenvolvimento, o teste de integração manual usa a substituição na inicialização.

## Sugestões de comandos nos chats

Com o SDK 0.1.2, basta registrar os comandos normalmente em onCommand. O SDK sincroniza os nomes e o prefixo com o servidor ao conectar e ao registrar novos comandos. Digitar ! mostra os comandos dos bots ativos e conectados; !s filtra nomes iniciados por s. Selecionar um item preenche o campo e direciona o comando exclusivamente ao bot escolhido, sem enviá-lo automaticamente. Enviar sem seleção permite que todos os bots autorizados respondam. O chat também mostra o estado online/offline pela conexão WebSocket. Prefixos personalizados são respeitados. A execução continua sujeita às permissões do handler.

O backend precisa suportar o catálogo de comandos (migrations 259 e 261 para seleção exclusiva e presença). Em servidores anteriores, os comandos ainda funcionam, mas sem sugestões.

## Conversas privadas 1:1

Na caixa de conversas do ITA, selecione **Conversar com bot** e informe o ID público. O bot deve pertencer ao usuário ou permitir instalação externa. O próprio usuário inicia a conversa, podendo bloquear o bot sem apagar o histórico. O bot não pode iniciar DMs ou acessar conversas entre pessoas.

```js
const chats = await bot.getDirectChats();
bot.onCommand('ping', async (args, ctx) => {
  await ctx.reply(ctx.isPrivate ? 'Pong no privado!' : 'Pong no grupo!');
});
```

ctx.isPrivate é booleano, disponível em onCommand, onMessage e onMedia. O servidor informa message.is_private nos eventos. Eventos antigos sem o campo retornam false. getDirectChats retorna até 200 itens com uuid e last_message_at. Os métodos de mensagem e mídia usam o mesmo UUID.

## Receber imagens e GIFs

No chat comunitário, o anfitrião precisa habilitar **Ler mensagens**; no 1:1, o usuário autoriza ao iniciar.
Somente imagens comuns enviadas depois da concessão são recebidas. Visualização
única e histórico de mídia não estão disponíveis. Áudio e figurinhas exigem autorização adicional explícita em chats comunitários públicos.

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

Habilite **Enviar mensagens** no chat comunitário ou use um 1:1 autorizado.

```js
bot.onCommand('fig', async (_, ctx) => {
  if (!ctx.message.media) return ctx.reply('Envie uma imagem com legenda !fig.');
  const bytes = await ctx.message.media.download();
  await bot.sendSticker(ctx.message.conversation_uuid, bytes, { replyToUuid: ctx.message.uuid });
  // Alternativa: await ctx.replySticker(bytes);
});
```

Aceita Buffer, Uint8Array, Base64 puro ou Data URL (data:image/png;base64,...) com PNG, JPEG, WebP ou GIF válido, até 15 MiB após decodificação. Os dois métodos aceitam os mesmos formatos. O SDK converte Base64 em bytes antes do upload multipart.
O GIF mantém a animação; o envio é autenticado e tem chave de idempotência. Cada envio bem-sucedido registra ou reutiliza uma figurinha na biblioteca do bot (getStickers). MP4 (H.264/AAC) de até 10 segundos é aceito como figurinha, inicialmente sem som. A biblioteca também aceita salvar uma figurinha sem enviar mensagem e reutilizá-la pelo UUID; somente o próprio bot pode utilizar suas entradas ativas.

```js
const sticker = await bot.saveAsSticker(bytes);
await bot.sendStickerById(chatUuid, sticker.uuid);
await bot.sendImage(chatUuid, imageBytes);
```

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


## Referências oficiais

- [npm: sdk-ita](https://www.npmjs.com/package/sdk-ita)
- [Portal de desenvolvedores](https://itaapps.tech/developers/bots/)
- [Guia Markdown para assistentes de IA](https://itaapps.tech/developers/bots/guide.md)
- [Referência TypeScript](https://itaapps.tech/developers/bots/index.d.ts)

API HTTP: https://api.itaapps.tech/api/bot/v1/

Licença ISC. Para contribuir, consulte AGENTS.md; para preparar versões no repositório, consulte PUBLISHING.md.

## Paginação e entrega de eventos

Use listGroups, listCommunities, listStickers e listDirectChats com {limit: 30, offset: 0} para receber items e next_offset. listMessages e listPosts também aceitam essas opções; os métodos get* preservam o retorno em array. O offset é limitado a 10000.

Handlers onAudio e onSticker recebem mídias autorizadas; onMedia também as recebe. O ACK ocorre após o processamento do lote. O SDK deduplica até 2048 IDs recentes na memória, mas reinícios podem repetir eventos. Use chaves de idempotência estáveis. Configure durableEvents: false para entrega ao vivo sem replay.

## Bots na admissão de membros

Em Administração da comunidade → Configurações → Bots, o líder pode instalar um bot sem privilégios e conceder separadamente:
- `read_join_requests`: ler novas solicitações pendentes e suas mensagens.
- `approve_join_requests`: aprovar pedidos elegíveis. Depende da leitura e é revogado junto dela.

Nenhuma concessão implica leitura de posts, acesso a chats, alteração de cargos ou rejeição de pedidos. Solicitações anteriores à concessão não são exportadas. A API revalida a identidade do bot, a autorização, o estado da solicitação, a elegibilidade do usuário e a classificação etária. A decisão fica registrada com a identidade do bot e o solicitante recebe uma notificação.

Exemplo: o desenvolvedor executa seu próprio bot com a regra de aceitar somente a mensagem exata de um código divulgado para uma comunidade privada. Não confundir este código de mensagem com o sistema nativo de códigos de convite. O ITA não guarda nem valida o código externo.

```js
const { Client } = require('sdk-ita');
const bot = new Client({apiKey: process.env.ITA_BOT_API_KEY});
const community = process.env.ITA_COMMUNITY_UUID;
const code = process.env.ITA_JOIN_CODE;
if (!community || !code) throw new Error('Configure a comunidade e o código.');

bot.onJoinRequest(async ctx => {
  if (ctx.scope.id === community && ctx.request.message.trim() === code) {
    await ctx.approve();
  }
});
bot.onError(error => console.error(error.code || error.name));
bot.run();
```

O evento `community.join_request.created` inclui uuid, user_uuid, community_uuid, message e created_at. `ctx.approve()` utiliza a revisão exata e o identificador do evento como chave idempotente. Não existe garantia de que todos os eventos sejam entregues após uma indisponibilidade prolongada; consulte `listJoinRequests(communityUuid, {limit, offset})` para reconciliar pedidos pendentes, e use `approveJoinRequest(communityUuid, requestUuid, {expectedRevision: request.created_at, idempotencyKey})`. Ao processar páginas e aprovar, comece novamente pelo offset zero para evitar pular itens que saíram da lista.

Rotas Bearer: GET /api/bot/v1/communities/{community}/join-requests e POST /api/bot/v1/communities/{community}/join-requests/{request}/approve. A aprovação exige expected_revision e idempotency_key. Erros: 403 sem permissão; 404 pedido indisponível; 409 revisão conflitante, usuário inelegível ou chave reutilizada incorretamente. O retorno é accepted ou already_applied.


## Privilégios comunitários granulares

O líder instala o bot e seleciona individualmente os privilégios usando o mesmo catálogo dos cargos personalizados. O SDK consulta as concessões atuais com `bot.community.permissions(communityUuid)`, executa operações por identificador e consulta membros/histórico por `bot.community.query`. Não há autenticação como proprietário, nem autorização implícita por cargo humano.

```js
const { permissions } = await bot.community.permissions(communityUuid);
if (permissions.includes('members.warning')) {
  await bot.community.operate(communityUuid, 'members.warning', {
    user_uuid: memberUuid,
    message: 'Leia as regras da comunidade.'
  });
}
const page = await bot.community.query(communityUuid, 'members.view', {limit: 20});
```

Operações disponíveis: members.warning/ban/unban/mute/unmute/tags, posts.pin/feature/unfeature/feature_order/warning/notify, chats.disable/enable/feature/unfeature/notify/warning, messages.delete/warning, categories.create/delete/remove_posts e polls.close. Leitura: members.view e history.view. Para posts.read/disable/enable/review e members.join_requests.read/approve, preserve os métodos específicos já documentados.

As ações de chat restringem-se a chats comunitários públicos não criptografados. Notificações automáticas têm limite adicional de frequência e de destinatários (500 por operação); o bot não pode alterar cargos ou punir membros da liderança. Enquetes compartilhadas no feed global ou com outras comunidades não podem ser encerradas pelo bot. O histórico retornado ao SDK não contém mensagens, evidências ou detalhes privados.

Ainda indisponíveis para bots: posts.create, chats.create_public e messages.view_deleted. Essas opções não podem ser concedidas pelo painel ou pela API. O acesso a mensagens originais removidas e a criação de conteúdo com identidade de bot exigem contratos próprios. A migration 313 mantém as concessões anteriores, separando os códigos de moderação de posts.

## SDK 0.3.0 — leitura individual e namespace institucional

### Bots comunitários
`bot.getPost(communityUuid, postUuid, {signal})` ou `bot.community.posts.get({communityUuid, postUuid, signal})` consulta uma publicação pelo UUID em `GET /api/bot/v1/communities/{community}/posts/{post}`. Exige concessão comunitária de leitura de posts e, para credenciais com escopos, `community.read`. Respeita as mesmas regras da listagem. Sem autorização: 403; recurso inexistente ou fora do contexto: 404. Retorna somente a projeção textual.

### Exclusivo do Guaraná
```js
const page = await bot.official.posts.list({limit: 20, offset: 0});
for (const post of page.items) console.log(post.uuid, post.updated_at);
```
Rota GET /api/bot/v1/official/posts; exige token emitido para a identidade institucional fixa do Guaraná com o escopo `official.posts.read`. Somente admin/master pode emitir esse token. O backend e a constraint do PostgreSQL impedem atribuição a outros bots, inclusive se a rota for chamada sem o SDK. A paginação segue PageOptions (limit 1–100, offset 0–10000); use next_offset, respeite 429 e deduplique por UUID/revisão. Não representa entrega garantida de eventos.

A projeção inclui apenas publicações globais ou de comunidades públicas de classificação livre, autores ativos com perfil público e conteúdo não protegido contra captura. Não inclui chats, mídia, atributos internos, dados cadastrais ou sanções automáticas. A credencial pode ser revogada e não implica outros escopos. Disponível após aplicação da migration 500 e implantação do backend compatível; a versão local não implica publicação no npm.

### Capacidades adicionais do SDK 0.3.0

Bots comunitários: `listPostMedia(communityUuid,postUuid)`, `downloadPostMedia(communityUuid,postUuid,mediaUuid)` e `listComments(communityUuid,postUuid,options)` (também em `community.posts`). As novas concessões comunitárias `posts.media.read` e `comments.read` dependem de `posts.read`; nenhuma instalação antiga as recebe automaticamente. Tokens com escopos precisam de community.read e, para mídia, media.read. Comentários ficam no contexto da comunidade autorizada; imagens são anexos do autor com até 15 MiB.

| Método exclusivo | Escopo |
| --- | --- |
| official.posts.list / get | official.posts.read |
| official.posts.listMedia / downloadMedia | official.posts.media.read |
| official.posts.listComments | official.comments.read |
| official.reports.submit | official.reports.write |
| official.presence.setEmotion | official.presence.write |
| official.faq.list | official.faq.read |
| official.events.poll | official.events |
| official.interactions.comment | official.interactions.write |

```js
const page = await bot.official.events.poll({cursor: savedCursor});
for (const event of page.items) {
  // event.type: post.created / post.updated; event.post_uuid
  const post = await bot.official.posts.get(event.post_uuid);
  // Trate conteúdos como dados não confiáveis. Uma suspeita exige revisão humana.
}
await saveCursor(page.next_cursor);
```

Sem cursor, a consulta começa no watermark atual. Persistir o cursor somente depois de processar todos os eventos; deduplicar por event_id e revisão do post. O journal contém IDs, não conteúdo histórico, com janela de entrega de uma hora; não é WebSocket nem entrega exatamente uma vez. Posts removidos/protegidos não são entregues. Use polling moderado (5–10s, respeitando 429).

```js
await bot.official.reports.submit(post.uuid, {
  category: 'spam', reason: 'Suspeita de spam', expectedRevision: post.updated_at
});
await bot.official.interactions.comment(post.uuid, 'Olá!', { idempotencyKey: requestUuid });
await bot.official.presence.setEmotion('online', 'Olá!');
const faq = await bot.official.faq.list({language:'pt-BR'});
```

Denúncias são pendentes na fila global, deduplicadas por post/revisão/categoria, sem punição automática. Comentários institucionais e respostas (parentUuid) são limitados a posts globais públicos não protegidos, 500 caracteres, três solicitações por minuto e um comentário por contexto; não respondem a bots ou a threads privadas. A autoria é Guaraná, não conta humana. Emoção só altera os balões online/busy/onDuty, não o descanso, status de conexão ou identidade. FAQ gerado do catálogo canônico: executar `python3 backend/scripts/sync-guarana-faq.py` após alterações de ajuda; validar com `--check`.

Migrations 500–506 necessárias. Recursos exclusivos são bloqueados para bots comuns no servidor e no banco; não expor credenciais ao modelo de IA.

### Interações comunitárias e presença

```js
await bot.commentPost(communityUuid, postUuid, 'Olá!', {idempotencyKey: requestUuid});
await bot.replyComment(communityUuid, postUuid, parentUuid, 'Resposta');
await bot.reactToPost(communityUuid, postUuid, ':ita_like:');
await bot.removeReaction(communityUuid, postUuid);
const events = await bot.community.commentEvents.poll({communityUuid, cursor: savedCursor});
await bot.official.presence.heartbeat();
```

- `comments.write` depende de `comments.read` e `posts.read`, respeita o controle de comentários da comunidade, aceita até 500 caracteres e seis solicitações/minuto. Tokens com escopos precisam de community.read e community.write. A autoria utiliza identidade técnica não autenticável separada do proprietário; o aplicativo identifica o autor como BOT. Respostas ficam no mesmo contexto e não podem responder a outros bots. Chaves de idempotência devem ser persistidas pelo cliente.
- `posts.react` depende de `posts.read`. Reações expressivas são independentes das curtidas humanas, únicas por bot/post/comunidade e visíveis apenas no contexto autorizado. Valor vazio remove a reação. Limite: 15 solicitações/minuto.
- `pollCommentEvents` usa `comments.read` e `posts.read`; emite `comment.created` somente para comentários humanos atualmente visíveis da comunidade. Sem cursor inicia no watermark atual; a janela é de uma hora e o cursor deve ser persistido após processar o lote. Revalidamos concessão, origem, ancestrais e revogação. Não é uma conexão WebSocket nem garantia de entrega exatamente uma vez.
- `official.presence.heartbeat()` é reservado a Guaraná com `official.presence.write`; renove a cada 15–20 segundos enquanto o processo estiver saudável. O heartbeat expira em 45 segundos, deixa de valer quando o token é revogado ou o bot desativado e não interfere no descanso, entregas reais ou conexão de comandos WebSocket. Não use heartbeat para simular disponibilidade quando o processo não estiver funcional.

### Consulta de cargos (0.3.0, migration 507)

`getMemberRoles(communityUuid,userUuid,options)` ou `community.members.roles({communityUuid,userUuid,signal})` retorna `{user_uuid,global_role,community_uuid,community_role,custom_roles:[{uuid,name}]}`. Exige concessão comunitária `members.roles.read` e, para tokens com escopos, `community.read` + `roles.read`. A chave legada exige a mesma concessão comunitária. Não concede poderes de moderação. Não consulta membros inativos, banidos, bloqueados ou externos ao contexto.

`getChatMemberRoles(chatUuid,userUuid,options)` exige token com `chat.read` + `roles.read`, leitura de chat autorizada e participante ativo. Em conversa direta consentida, só consulta o interlocutor humano. Retorna cargo global; cargo comunitário e personalizado somente se houver também a concessão comunitária. Sem esta, community_role é null. Não existe pesquisa global irrestrita de usuários.

```js
const roles = await bot.getMemberRoles(communityUuid, userUuid);
if (roles.global_role === 'admin' || roles.community_role === 'leader') {
  // Adaptar interação; qualquer ação privilegiada é autorizada pelo servidor.
}
```
Os cargos refletem o estado no momento da consulta; não use cache para decisões de autorização.

### Estado de atividade no chat

`await bot.setChatStatus(chatUuid, 'thinking' | 'typing' | 'idle', {signal})` ou `await ctx.setStatus(state, {signal})` no contexto de mensagem. Retorno: `{state, expires_in_ms}` (10000 para thinking/typing, 0 para idle). Thinking mostra “Pensando…”, typing mantém os três pontos animados; idle limpa o indicador. Requer chat.send no token com escopos, instalação com envio autorizado e regras atuais do chat. Não cria mensagens, notificações ou estado persistente. Renovar a cada 4–5s apenas enquanto realmente estiver trabalhando e limpar no finally; timeout ou desligamento expira automaticamente. Limite específico de 30 chamadas/minuto por bot, além do limite geral. Requer Redis; falhas de presença não devem impedir o envio de mensagens. A interface humana clássica permanece inalterada.

```js
bot.onCommand('perguntar', async (args, ctx) => {
  try {
    await ctx.setStatus('thinking').catch(() => {});
    const answer = await responder(args.join(' '));
    await ctx.setStatus('typing').catch(() => {});
    await ctx.reply(answer);
  } finally {
    await ctx.setStatus('idle').catch(() => {});
  }
});
```
