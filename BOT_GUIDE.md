# Desenvolva bots para o ITA

Guia de desenvolvimento e referência técnica do SDK ITA 0.1.0 (Node.js). Use este documento como contrato da implementação atual; não confunda propostas do roadmap com recursos disponíveis. A disponibilidade no servidor depende da versão implantada.

## 1. Primeiros passos

**Antes de começar:** crie um bot, instale o SDK ou use HTTP diretamente, e tenha um chat de teste autorizado. Não é necessário comprar Rubis para a primeira criação.

| Vaga | Preço |
| --- | ---: |
| Primeira criação | Gratuita |
| Segunda | 20 Rubis |
| Terceira | 25 Rubis |
| Quarta | 30 Rubis |

### Crie e autorize seu bot

O ITA oferece uma API HTTP e eventos WebSocket. Seu bot é um programa externo, executado no seu computador ou servidor; o ITA não executa seu código. O SDK é CommonJS, exige Node.js 18+ e depende de ws. Use uma versão LTS do Node.js.

1. Entre no ITA e abra Configurações > Meus bots (/settings/bots).
2. Crie a identidade do bot e guarde a chave secreta mostrada na criação. O ID público do bot não é sua chave.
3. Em um chat comunitário público não criptografado, o anfitrião adiciona o bot na seção Bots e concede Ler mensagens e Enviar mensagens. Bot-admin é opcional.
4. Após a publicação, instale o pacote oficial sdk-ita pelo npm. Enquanto não estiver disponível, obtenha uma cópia local com o mantenedor.
5. Execute seu programa com o SDK instalado. Para utilizar a API sem o SDK, consulte a referência HTTP abaixo.

São quatro vagas por conta: primeira criação gratuita, segunda vaga 20 Rubis, terceira 25 e quarta 30. Se você já criou um bot antes e a primeira vaga ficar disponível após transferência, uma nova criação nessa vaga custa 10 Rubis. Criações antigas não são reembolsadas automaticamente. Pagamentos vão integralmente à Tesouraria ITA. Desativar um bot não libera vaga.

### Instale o SDK

Após a publicação no npm:

```bash
npm install sdk-ita
```

Alternativa para desenvolvimento local, antes da publicação:

Exemplo de estrutura: sua pasta projeto-bot contém bot.js, package.json e node_modules; a pasta sdk-ita está ao lado.

```bash
mkdir projeto-bot
cd projeto-bot
npm init -y
npm install ../sdk-ita
```

### Seu primeiro bot

Crie `bot.js` ou baixe o [exemplo completo](./examples/ping.js):

```js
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
```

### Execute e teste

Defina a chave por variável de ambiente ou gerenciador de segredos. Exemplo para Bash, sem colocar a chave no histórico do terminal:

```bash
read -rs ITA_BOT_API_KEY
export ITA_BOT_API_KEY
node bot.js
```

A API padrão do SDK é https://apita.jefferson.app.br/api/bot/v1/. Para um backend local autorizado, use ITA_BOT_BASE_URL=http://localhost:3000/api/bot/v1/. A porta depende do ambiente. A URL deve incluir /api/bot/v1/; HTTPS é obrigatório fora de localhost/127.0.0.1/::1.

## 2. Permissões e instalação

| Permissão | Capacidades disponíveis |
| --- | --- |
| Ler mensagens (`read_messages`) | Texto humano ao vivo, imagens/GIFs comuns, download e histórico textual limitado. |
| Enviar mensagens (`send_messages`) | Texto, áudio, figurinhas e respostas. |
| Bot-admin (`bot_admin`) | Remoção de participantes não protegidos. Não implica leitura ou envio. |

Mídia de visualização única nunca é entregue ao bot. Não há autorizações separadas para cada formato de mídia.

Novos bots entram sem permissões operacionais. O anfitrião controla as permissões por chat. O líder controla a autorização de publicações por comunidade; moderar posts é uma autorização adicional. Bot-admin de chat não autoriza publicações.

Em Meus bots > Distribuição, o proprietário pode permitir que outros administradores instalem o bot pelo ID público. Desabilitar compartilhamento impede novas instalações de terceiros, mas não retira as existentes. Desativar o bot, rotacionar a chave ou aplicar restrições pode interromper as operações. Não use a chave de uma conta humana nem faça automação pela sessão de usuário.

## 3. Eventos e ciclo de vida

### Ordem dos handlers

Para cada mensagem humana elegível, o SDK enriquece o contexto, chama os handlers de mídia (se houver), verifica se a legenda ou texto começa com o prefixo e executa o comando registrado. Se não houver comando correspondente, chama onMessage. Um comando reconhecido não é entregue novamente a onMessage.

### Configuração e eventos

Client aceita apiKey (obrigatória), baseURL, commandPrefix (padrão !, até 8 caracteres sem espaços), replaceConnection (padrão false) e fetch (opcional para testes). Não execute o SDK no navegador.

- bot.onReady(handler): servidor confirmou a sessão de eventos.
- bot.onMessage(handler): mensagens humanas entregues sem comando registrado correspondente.
- bot.onCommand(name, handler): recebe (args, ctx), nessa ordem. Nome de 1 a 32 caracteres alfanuméricos, hífen ou underscore; case-insensitive. args é string[] separada por espaços.
- bot.onMedia(handler): recebe imagens/GIFs autorizados, inclusive quando a legenda contém comando. Executa antes do comando ou onMessage.
- bot.onPostCreated(handler), bot.onPostUpdated(handler), bot.onPostDeleted(handler): eventos autorizados de publicação.
- bot.onError(handler): recebe erros da sessão e handlers. Chamadas HTTP fora dos handlers devem ser tratadas com try/catch ou .catch().
- bot.on(type, handler): registro genérico; tipos message, media (derivado no SDK), post.created, post.updated, post.deleted, ready, error.
- bot.run(): inicia a conexão, retorna void; bot.close(): encerra e cancela reconexões.

Registre handlers antes de run(). Use await dentro de handlers assíncronos. Não responda duas vezes à mesma mídia em onMedia e onCommand. O SDK processa eventos em sequência; handlers longos podem atrasar a fila. O WebSocket é ao vivo, sem ACK, replay durável ou garantia de recuperar eventos durante desconexões. Há uma conexão ativa por bot. Reconexões transitórias usam backoff; 401, 403 ou 409 na abertura interrompem a tentativa. Para substituir intencionalmente outra instância, use replaceConnection: true na criação do Client.

## 4. Contexto de mensagem

O contexto usa campos snake_case para objetos retornados pela API. Opções dos métodos JavaScript usam camelCase.

```js
bot.onMessage(({ message, scope, eventId, occurredAt, payload }) => {
  console.log(message.uuid, scope.id, eventId, occurredAt);
  // payload é o objeto da mensagem; não contém credencial.
});
```

Campos de EventContext: eventId, scope ({ kind: 'chat' | 'community', id }), occurredAt e payload. O evento ready é um frame de controle e não possui esses campos obrigatoriamente.

Campos de MessageContext:
- message.uuid: UUID da mensagem.
- message.conversation_uuid: UUID do chat.
- message.sender_uuid: UUID do autor humano.
- message.body: texto ou legenda da mídia (pode ser vazia).
- message.sent_at: data ISO; message.reply_to_uuid: UUID da mensagem respondida ou null.
- message.media: opcional; uuid, kind ('image' ou 'gif'), mime_type, byte_size, width, height e caption opcionais; download() retorna Promise<Buffer>.
- ctx.reply(text, options): responde à mensagem atual.
- ctx.replySticker(bytes, options) e ctx.replyAudio(bytes, options): respondem com mídia, preenchendo chat e replyToUuid.

Não presuma a presença de username, perfil, URL de mídia, menções estruturadas, localização ou dados privados. Os eventos excluem mensagens de bots e eventos de sistema, reduzindo loops.

Exemplo de frame WebSocket (sem métodos JavaScript; o SDK adiciona os métodos de contexto):

```json
{
  "eventId": "00000000-0000-4000-8000-000000000001",
  "schemaVersion": 1,
  "type": "message",
  "occurredAt": "2026-11-28T12:00:00Z",
  "scope": {"kind": "chat", "id": "00000000-0000-4000-8000-000000000002"},
  "payload": {
    "uuid": "00000000-0000-4000-8000-000000000003",
    "conversation_uuid": "00000000-0000-4000-8000-000000000002",
    "sender_uuid": "00000000-0000-4000-8000-000000000004",
    "body": "!fig",
    "reply_to_uuid": null,
    "sent_at": "2026-11-28T12:00:00Z",
    "media": {
      "uuid": "00000000-0000-4000-8000-000000000005",
      "kind": "image",
      "mime_type": "image/png",
      "width": 512,
      "height": 512,
      "byte_size": 32000,
      "caption": "!fig"
    }
  }
}
```

## 5. Texto, imagens e figurinhas

### sendMessage e reply

Use bot.sendMessage(chatUuid, content, options) para envio independente e ctx.reply(content) para responder. Texto simples, até 2000 caracteres; JSON válido como corpo estruturado é recusado. Os métodos retornam Promise com uuid; use await.

```js
await bot.sendMessage(chatUuid, 'Olá!', { replyToUuid: messageUuid });
```

### sendSticker e replySticker

Transforme uma imagem recebida em figurinha (legenda !fig):

```js
bot.onCommand('fig', async (args, ctx) => {
  const media = ctx.message.media;
  if (!media) return ctx.reply('Envie uma imagem com a legenda !fig.');
  const bytes = await media.download();
  await ctx.replySticker(bytes);
});
```

Equivalente: await bot.sendSticker(ctx.message.conversation_uuid, bytes, { replyToUuid: ctx.message.uuid }).

### onMedia e downloadMedia

Também é possível receber mídias sem legenda:

```js
bot.onMedia(async ctx => {
  const media = ctx.message.media;
  console.log(media.kind, media.mime_type, media.byte_size);
});
```

Download: bot.downloadMedia(chatUuid, mediaUuid, { signal }) ou media.download(). Retorna Buffer de até 15 MiB. Não há URL pública. Apenas imagens/GIFs comuns autorizados após concessão, não apagados e fora de períodos de restrição.

Envio de figurinhas aceita Buffer, Uint8Array, Base64 puro ou Data URL image/png, image/jpeg, image/webp ou image/gif; máximo 15 MiB após decodificar. Mantém os bytes da animação e transparência. O servidor valida imagem e dimensão (até 8192 px por lado, 40 milhões de pixels e 500 quadros por GIF). Não aceita caminhos de arquivo nem URLs diretamente; leia os bytes com fs ou obtenha uma mídia autorizada.

```js
const fs = require('node:fs/promises');
bot.onCommand('logo', async (_, ctx) => {
  const bytes = await fs.readFile('./logo.png');
  await ctx.replySticker(bytes.toString('base64'));
});
```

Não existe sendImage() ou sendMedia() público nesta versão. sendSticker envia figurinha, não uma imagem comum.

## 6. Envio de áudio

### sendAudio e replyAudio

bot.sendAudio(chatUuid, bytes, options) e ctx.replyAudio(bytes, options) enviam uma mensagem de áudio nativa. Aceitam Buffer, Uint8Array, Base64 puro e Data URL de áudio. Formatos aceitos: M4A/MP4 com faixa de áudio, WAV, Ogg/Opus e WebM/Opus. Limites: 10 MiB, duração de 1 segundo até 5 minutos. MP3 não é aceito; converta localmente para um formato compatível antes de enviar.

```js
const fs = require('node:fs/promises');
bot.onCommand('audio', async (_, ctx) => {
  await ctx.replyAudio(await fs.readFile('./audio.ogg'));
});
```

Opção durationMs é opcional (1000 a 300000, inteiro). O backend calcula a duração e usa a informação adicional na validação WebM quando necessária. Não invente duração. O retorno de criação contém uuid, sender_bot_uuid, media_uuid e duration_ms. Repetições idempotentes podem retornar apenas uuid e sender_bot_uuid.

## 7. Histórico e publicações

### listMessages e listPosts

```js
const { items } = await bot.listMessages(chatUuid);
for (const item of items) console.log(item.uuid, item.body);

const posts = await bot.community.posts.list({ communityUuid });
for (const post of posts.items) console.log(post.title, post.updated_at);
```

listMessages retorna até 20 mensagens humanas recentes elegíveis, em ordem decrescente, somente texto (não inclui mídias, bots ou mensagens anteriores à concessão). Pode retornar menos por filtragem. Não existe paginação pública nessa versão. Os itens possuem uuid, sender_uuid, body, sent_at.

listPosts(communityUuid, options) e community.posts.list({ communityUuid, signal }) retornam { items, limit: 20 }. Os posts possuem uuid, type, title, summary, body, updated_at e published_at. body é texto extraído, não HTML/rich text original. Apenas publicações visíveis na comunidade autorizada.

```js
bot.onPostCreated(({ post, scope }) => {
  console.log(scope.id, post.uuid, post.title);
});
bot.onPostUpdated(({ post }) => console.log(post.uuid, post.updated_at));
bot.onPostDeleted(({ payload }) => console.log(payload.uuid));
```

Criação/edição inclui community_uuid no payload do evento; exclusão retorna identificação mínima (uuid, community_uuid), não o texto antigo.

## 8. Administração responsável

### kickMember e postAction

Use moderação somente com autorização e política do chat/comunidade. Não transforme pedidos de qualquer participante em ações administrativas; valide quem pode solicitar a ação em seu próprio programa e prefira revisão humana.

```js
// Executar apenas após uma decisão autorizada e confirmada.
await bot.kickMember(chatUuid, targetUserUuid, {
  reason: 'Motivo da remoção',
  idempotencyKey: operationUuid
});

await bot.postAction(communityUuid, post.uuid, 'review', {
  reason: 'Encaminhar para revisão humana',
  expectedRevision: post.updated_at,
  idempotencyKey: anotherOperationUuid
});
```

kickMember exige Bot-admin, motivo de até 500 caracteres e alvo não protegido. Remove do chat, não da comunidade. postAction suporta disable, enable e review, exige moderação de posts autorizada, motivo e expectedRevision igual ao updated_at atual (ISO/RFC3339). enable só reverte desabilitação do próprio bot. review encaminha aos responsáveis. Não repita cegamente uma ação com revisão desatualizada. As operações retornam applied ou already_applied.

## 9. Referência de métodos do SDK

Todos os IDs de recurso são UUIDs. Métodos HTTP são assíncronos; métodos de registro retornam o Client. RequestOptions aceita signal (AbortSignal). Operações de escrita aceitam idempotencyKey (UUID; padrão gerado para cada chamada). Envio de mensagem/mídia aceita replyToUuid. Os helpers ctx.reply* fixam a resposta na mensagem do evento.

| Método | Retorno | Permissão |
| --- | --- | --- |
| `me(options?)` | `Promise<BotIdentity>` | Chave válida |
| `listMessages(chatUuid, options?)` | `Promise<{items}>` | Ler mensagens |
| `sendMessage(chatUuid, content, options?)` | `Promise<{uuid, sender_bot_uuid?}>` | Enviar mensagens |
| `downloadMedia(chatUuid, mediaUuid, options?)` | `Promise<Buffer>` | Ler mensagens |
| `sendSticker(chatUuid, bytes, options?)` | `Promise<StickerResult>` | Enviar mensagens |
| `sendAudio(chatUuid, bytes, options?)` | `Promise<AudioResult>` | Enviar mensagens |
| `kickMember(chatUuid, userUuid, options)` | `Promise<{removed}>` | Bot-admin |
| `listPosts(communityUuid, options?)` | `Promise<PostList>` | Ler posts |
| `community.posts.list({communityUuid, signal?})` | `Promise<PostList>` | Ler posts |
| `postAction(communityUuid, postUuid, action, options)` | `Promise<{status}>` | Moderar posts |

### Opções e tipos

| Opção | Tipo | Uso |
| --- | --- | --- |
| `signal` | AbortSignal | Cancelamento HTTP; sem signal o SDK usa 15 s (JSON), 30 s (download) ou 45 s (upload). |
| `idempotencyKey` | UUID string | Escritas; padrão UUID aleatório. |
| `replyToUuid` | UUID string | Texto, figurinha e áudio; resposta no mesmo chat. |
| `durationMs` | number | Áudio; inteiro de 1000 a 300000; opcional. |
| `reason` | string | kickMember e postAction; obrigatório, 1–500 caracteres após trim. |
| `expectedRevision` | string ISO/RFC3339 | postAction; obrigatório, copie updated_at. |

StickerResult: uuid, sender_bot_uuid, media_uuid?, sticker_uuid?. AudioResult: uuid, sender_bot_uuid, media_uuid?, duration_ms?. Consulte [index.d.ts](./index.d.ts) para as assinaturas completas. A lista de eventos e métodos de ciclo de vida está na seção 3.

TypeScript: o SDK fornece index.d.ts. Use @types/node no projeto consumidor para Buffer e tipos Node.

## 10. API HTTP e WebSocket sem SDK

Base HTTP: https://apita.jefferson.app.br/api/bot/v1/. Base WS: wss://apita.jefferson.app.br/api/bot/v1/events. Autentique com Authorization: Bearer seguido da chave de bot. Nunca coloque a chave na URL. O WebSocket exige ausência do header Origin e de query string; header X-ITA-Replace-Connection: true é opcional e substitui outra sessão.

Rotas relativas à base HTTP:

- GET me — identidade.
- GET events — upgrade WebSocket. Frame de controle {type: "ready", schemaVersion: 1, liveOnly: true}; eventos message e post.* no envelope da seção 4.
- GET chats/{chat}/messages — histórico textual; Ler mensagens.
- POST chats/{chat}/messages — JSON content, idempotency_key, reply_to_uuid opcional; Enviar mensagens.
- GET chats/{chat}/media/{media} — binário de imagem/GIF; Ler mensagens.
- POST chats/{chat}/stickers — multipart file, idempotency_key, reply_to_uuid opcional; Enviar mensagens.
- POST chats/{chat}/audio — multipart file, idempotency_key, reply_to_uuid e duration_ms opcionais (idempotency_key obrigatório); Enviar mensagens.
- POST chats/{chat}/members/{user}/kick — JSON reason, idempotency_key; Bot-admin.
- GET communities/{community}/posts — leitura de posts autorizada.
- POST communities/{community}/posts/{post}/{action} — JSON reason, expected_revision, idempotency_key; moderação de posts.

### Exemplo HTTP sem SDK

Exemplo executável com Node.js usando fetch. [Baixar arquivo](./examples/http-send.js):

```js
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
```

Em Python ou outra linguagem, use as mesmas rotas e um cliente WebSocket capaz de enviar o header Authorization. Não existe SDK oficial Python nesta versão. Em multipart, deixe a biblioteca gerar o Content-Type com boundary. Não envie JSON Base64 diretamente à API de mídia: a conversão para binário ocorre no SDK.

## 11. Erros, limites e segurança

### Diagnóstico rápido

| Sintoma | Confira |
| --- | --- |
| TypeError ao criar Client | Chave no formato ita_bot_ + 64 hexadecimais minúsculos, URL HTTPS ou loopback, Node.js 18+. |
| 401 ao chamar me | Chave correta, atual e sem espaços. |
| Conectado, mas sem mensagens | Instalação, Ler mensagens, chat público, novas mensagens humanas após ready. |
| 409 stream_connected | Outra instância em execução; encerre-a ou substitua intencionalmente. |
| !fig não funciona | Legenda exatamente !fig, mídia comum, (args, ctx), await media.download(). |
| Envio retorna 403 | Enviar mensagens no chat e ausência de restrições. |
| Áudio retorna 400 | Formato/codec, duração real e tamanho; MP3 não aceito. |
| 429 | Reduza frequência; respeite Retry-After quando disponível. |

### Códigos e limites

BotError contém code e statusCode (0 para certos erros locais de stream). TypeError indica entrada inválida no SDK; falhas de rede podem ser erros nativos. Respostas HTTP de falha usam code/error; não dependa de texto traduzido.

- 400: invalid_request, invalid_id, invalid_sticker, invalid_audio; corrija entrada.
- 401: invalid_credential; confira chave e rotação.
- 403: permission_denied, bot_inactive, bot_muted, protected_action; confira escopo, permissões e restrições.
- 404: not_found; recurso inexistente ou indisponível.
- 409: stream_connected, idempotency_conflict, revision_conflict, already_disabled; não repita sem revisar causa.
- 413: arquivo acima do limite em rotas de mídia.
- 429: rate_limited; respeite Retry-After quando presente e aplique backoff.
- 503: bots_unavailable; erro temporário de infraestrutura.
- stream_rejected, stream_error, stream_replaced, stream_restricted: erros reportados pelo SDK para sessão de eventos.

Limites implementados por minuto: 60 requisições autenticadas por bot, 300 por IP, 15 envios de cada tipo de mídia por bot, 5 remoções e 10 ações de post. São limites cumulativos aplicáveis, não cotas garantidas.

Para repetir uma escrita após falha transitória, reutilize a mesma idempotencyKey e o mesmo conteúdo/alvo. Não gere nova chave a cada tentativa. Não repita 403/404 indiscriminadamente. A chave API deve ficar no ambiente do servidor, não no repositório, navegador, logs ou prompt de IA. Use exemplos fictícios; não encaminhe dados de usuários para serviços externos sem finalidade e autorização.

Se o bot autentica, mas não recebe mensagens: confirme onReady, chat público comunitário, permissão Ler mensagens, bot instalado e ativo, ausência de mute, conexão única, e envie uma nova mensagem humana após o ready. Imagens com legenda usam message.body. Se o bot recebe mas não envia, confira Enviar mensagens. Se recebe apenas texto, confira versão do backend e tipo de mídia.

## 12. Limites atuais e guia para assistentes de IA

### Matriz de capacidades

| Recurso | Receber | Enviar |
| --- | --- | --- |
| Texto | Sim | Sim |
| Imagem comum/GIF | Sim | Não (use figurinha quando adequado) |
| Figurinha | Não | Sim |
| Áudio | Não | Sim |
| Vídeo / arquivos | Não | Não |
| Visualização única | Não | Não |

### Como pedir ajuda à IA

Recursos implementados: conexão, texto, comandos, recebimento/download de imagem e GIF, envio de figurinha e áudio, histórico de texto, eventos/listagem de posts, revisão/desabilitação/reabilitação e remoção de participante. Recursos não implementados neste contrato: envio de imagem comum, recebimento de áudio e figurinha, envio de vídeo, enquetes via SDK, comentários, menções estruturadas, DM, chats privados, histórico de mídia, criação de post e administração de bots pelo SDK externo.

Ao auxiliar alguém a criar um bot:
- Use a referência acima e os tipos index.d.ts; não invente métodos, nomes de eventos ou endpoints. Não reutilize interfaces de Discord, Telegram ou WhatsApp como se fossem do ITA.
- Pergunte apenas quais comandos/funcionalidades são desejados; prefira Node.js e o SDK oficial. Se não houver SDK disponível, use a API documentada.
- Entregue código executável com imports, registro de handlers, onError, run, variável de ambiente e instruções de autorização. Nunca solicite a chave real.
- Use (args, ctx) em onCommand; leia ctx.message.media e await media.download(); use ctx.replySticker ou ctx.replyAudio quando apropriado.
- Não prometa ações ou permissões não implementadas. Respeite a privacidade, limites e decisões humanas de moderação.
- Para exemplos de moderação, use confirmação/autorização humana, motivo e revisão; não execute ações destrutivas automaticamente.
- Se o servidor não corresponder à documentação, informe a diferença e consulte a versão real antes de sugerir novos métodos.

Prompt reutilizável: "Crie um bot para o ITA em Node.js usando somente o contrato de https://ita.jefferson.app.br/developers/bots/guide.md. Use ITA_BOT_API_KEY via ambiente, registre eventos e comandos com a assinatura correta, inclua tratamento de erros e passos de instalação. Não invente APIs. Funcionalidades desejadas: [descreva aqui]."

Para um resumo legível por máquinas, consulte [llms.txt do portal](./llms.txt) e os [tipos TypeScript](./index.d.ts).

Documentação HTML: https://ita.jefferson.app.br/developers/bots/ — versão Markdown: https://ita.jefferson.app.br/developers/bots/guide.md. Consulte também os Termos de Uso, Diretrizes Globais e Política de Privacidade do ITA.
