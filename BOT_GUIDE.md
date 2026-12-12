# Desenvolva bots para o ITA

Guia de desenvolvimento e referência técnica do SDK ITA 0.3.0 (código local) (Node.js). Use este documento como contrato da implementação atual; não confunda propostas do roadmap com recursos disponíveis. A disponibilidade no servidor depende da versão implantada. Pacote oficial: [sdk-ita no npm](https://www.npmjs.com/package/sdk-ita).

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
3. Para testar, abra Meus bots > Perfil > Conversar com bot, ou adicione o bot a um chat comunitário público com as permissões Ler mensagens e Enviar mensagens. Bot-admin é opcional e exclusivo de chats comunitários.
4. Instale o pacote oficial [sdk-ita](https://www.npmjs.com/package/sdk-ita) pelo npm.
5. Execute seu programa com o SDK instalado. Para utilizar a API sem o SDK, consulte a referência HTTP abaixo.

São quatro vagas por conta: primeira criação gratuita, segunda vaga 20 Rubis, terceira 25 e quarta 30. Se você já criou um bot antes e a primeira vaga ficar disponível após transferência, uma nova criação nessa vaga custa 10 Rubis. Criações antigas não são reembolsadas automaticamente. Pagamentos vão integralmente à Tesouraria ITA. Desativar um bot não libera vaga.

### Instale o SDK

Em um novo projeto Node.js:

```bash
mkdir projeto-bot
cd projeto-bot
npm init -y
npm install sdk-ita
```

Se você já tem um projeto Node.js, basta executar `npm install sdk-ita`.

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

A API padrão do SDK é https://api.itaapps.tech/api/bot/v1/. Para um backend local autorizado, use ITA_BOT_BASE_URL=http://localhost:3000/api/bot/v1/. A porta depende do ambiente. A URL deve incluir /api/bot/v1/; HTTPS é obrigatório fora de localhost/127.0.0.1/::1.

## 2. Permissões e instalação

| Permissão | Capacidades disponíveis |
| --- | --- |
| Ler mensagens (`read_messages`) | Texto humano ao vivo, imagens/GIFs comuns, download e histórico textual limitado. |
| Receber áudio e figurinhas (`read_extended_media`) | Concessão explícita adicional em chat comunitário público, com leitura habilitada. |
| Enviar mensagens (`send_messages`) | Texto, imagens, áudio, figurinhas e respostas. |
| Bot-admin (`bot_admin`) | Remoção de participantes não protegidos. Não implica leitura ou envio. |

Mídia de visualização única nunca é entregue ao bot. Áudio e figurinhas exigem a nova concessão explícita; não há acesso retroativo. Em 1:1, a permissão adicional ainda não está disponível.

Novas instalações em chats comunitários entram sem permissões operacionais. O anfitrião controla as permissões por chat. O líder controla a autorização de publicações por comunidade; moderar posts é uma autorização adicional. Bot-admin de chat não autoriza publicações.

Em Meus bots > Distribuição, o proprietário pode permitir que outros administradores instalem o bot pelo ID público. Desabilitar compartilhamento impede novas instalações de terceiros, mas não retira as existentes. Desativar o bot, rotacionar a chave ou aplicar restrições pode interromper as operações. Não use a chave de uma conta humana nem faça automação pela sessão de usuário.


### Conversas privadas 1:1 com bots

Na caixa de conversas, selecione **Conversar com bot** e informe o UUID público. O proprietário também pode iniciar pelo painel Meus bots > Perfil. O usuário inicia a conversa; o bot não pode abrir DMs por conta própria. O bot deve pertencer ao usuário ou permitir instalação externa.

Ao iniciar, o usuário autoriza leitura e envio de mensagens naquele chat, inclusive o recebimento de imagens/GIFs comuns. Não há Bot-admin no privado. As mensagens são criptografadas em repouso, não de ponta a ponta. O programa externo do bot pode processar o conteúdo autorizado. Conversas entre pessoas não são acessíveis ao bot.

O usuário pode bloquear o acesso do bot nas informações da conversa, mantendo o próprio histórico. Reabrir concede acesso apenas a partir da nova autorização. A transferência de propriedade não libera o histórico anterior ao novo operador. O bot também pode sair da conversa com exit(chatUuid, 'chat').

## 3. Eventos e ciclo de vida

### Ordem dos handlers

Para cada mensagem humana elegível, o SDK enriquece o contexto, chama os handlers de mídia (se houver), verifica se a legenda ou texto começa com o prefixo e executa o comando registrado. Se não houver comando correspondente, chama onMessage. Um comando reconhecido não é entregue novamente a onMessage.

### Sugestões automáticas de comandos

Registre os comandos normalmente com bot.onCommand antes de bot.run(). O SDK 0.1.2 divulga automaticamente o prefixo configurado (commandPrefix) e os nomes dos comandos registrados ao receber o frame ready do servidor. Comandos adicionados durante a conexão também são sincronizados. Não é necessário cadastrar os comandos manualmente no ITA.

```js
bot.onCommand('ping', async (args, ctx) => ctx.reply('Pong!'));
bot.onCommand('echo', async (args, ctx) => ctx.reply(args.join(' ')));
bot.onCommand('status', async (args, ctx) => ctx.reply('Online!'));
bot.run();
```

No chat, digitar ! (ou o prefixo configurado) abre as sugestões; !s filtra os comandos por nome. Tocar em uma sugestão preenche o comando e deixa espaço para argumentos, sem enviar automaticamente. A lista identifica o bot responsável. Se dois bots oferecem !ping, toque na opção do bot desejado: somente ele receberá o evento, e a mensagem exibirá o destinatário. Digitar e enviar sem seleção (ou tocar em Todos para limpar a seleção) continua entregando a todos os bots autorizados. As mensagens permanecem visíveis aos participantes humanos. O histórico REST dos demais bots não inclui comandos direcionados. Se o bot selecionado ficar indisponível, o servidor recusa o envio com 409 bot_command_unavailable, sem redirecionar para outros bots.

O catálogo tem até 500 nomes por conexão, com nomes normalizados em minúsculas. A interface mostra até 30 correspondências por vez e atualiza a lista enquanto se digita o primeiro token. Somente bots conectados, ativos, instalados, com leitura autorizada e sem restrição vigente aparecem. A presença distingue Online (sessão WebSocket válida), Offline, Desativado e Online sem acesso. O cabeçalho do chat privado mostra o estado do bot; chats comunitários mostram a quantidade online e os detalhes exibem os bots instalados. A atualização ocorre a cada 15 segundos com o chat aberto e a cada 5 segundos durante o primeiro token. A desconexão inesperada pode permanecer visível até expirar a concessão de 20 segundos e ocorrer a atualização da interface. Online não garante que o handler esteja saudável ou que responda. Não registre nomes de comandos secretos: eles são exibidos aos participantes autorizados, inclusive comandos cujo handler aplique restrições adicionais. Permissões de execução devem sempre ser verificadas dentro do handler.

Em versões antigas do backend, o campo commandLease não é enviado e o SDK continua processando comandos sem divulgar sugestões. A ausência da lista não impede a execução de comandos.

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

Registre handlers antes de run(). Use await dentro de handlers assíncronos. Não responda duas vezes à mesma mídia em onMedia e onCommand. O SDK processa eventos em sequência; handlers longos podem atrasar a fila. O SDK negocia ACK e replay limitado ao journal de uma hora por padrão; servidores antigos mantêm entrega ao vivo. Não há garantia de entrega exatamente uma vez. Há uma conexão ativa por bot. Reconexões transitórias usam backoff; 401 e 403 na abertura interrompem a tentativa; 409 também, por padrão. Use retryStreamConflict: true para aguardar Retry-After e tentar novamente sem substituir outra instância. onDisconnect avisa quando uma sessão anteriormente pronta é encerrada. Para substituir intencionalmente outra instância, use replaceConnection: true na criação do Client.

## 4. Contexto de mensagem

O contexto usa campos snake_case para objetos retornados pela API. Opções dos métodos JavaScript usam camelCase.

```js
bot.onMessage(({ message, scope, eventId, occurredAt, payload, isPrivate }) => {
  console.log(message.uuid, scope.id, eventId, occurredAt, isPrivate);
  // payload é o objeto da mensagem; não contém credencial.
});
```

Campos de EventContext: eventId, scope ({ kind: 'chat' | 'community', id }), occurredAt, payload e isPrivate (booleano). O evento ready é um frame de controle e não possui esses campos obrigatoriamente.

Campos de MessageContext:
- message.uuid: UUID da mensagem.
- message.conversation_uuid: UUID do chat.
- message.sender_uuid: UUID do autor humano.
- message.body: texto ou legenda da mídia (pode ser vazia).
- message.is_private: booleano enviado pelo servidor nos eventos de mensagem.
- ctx.isPrivate: true em conversas 1:1 com bot; false em chats comunitários e eventos sem conversa. Servidores antigos sem o campo também resultam em false. É uma propriedade, não uma função.
- message.sent_at: data ISO; message.reply_to_uuid: UUID da mensagem respondida ou null.
- message.media: opcional; uuid, kind ('image' ou 'gif'), mime_type, byte_size, width, height e caption opcionais; download() retorna Promise<Buffer>.
- ctx.reply(text, options): responde à mensagem atual.
- ctx.replySticker(bytes, options) e ctx.replyAudio(bytes, options): respondem com mídia, preenchendo chat e replyToUuid.

Não presuma a presença de username, perfil, URL de mídia, menções estruturadas, localização ou dados privados. Os eventos excluem mensagens de bots e eventos de sistema, reduzindo loops.

### Comandos exclusivos do privado

A propriedade ctx.isPrivate está disponível em onCommand, onMessage e onMedia. Não deduza o tipo de chat pelo texto, UUID ou nome.

```js
bot.onCommand('config', async (args, ctx) => {
  if (!ctx.isPrivate) {
    return ctx.reply('Use este comando no privado.');
  }
  await ctx.reply('Configuração privada do bot.');
});
```

### Frame WebSocket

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
    "is_private": true,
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

Envio de figurinhas aceita Buffer, Uint8Array, Base64 puro ou Data URL image/png, image/jpeg, image/webp ou image/gif; máximo 15 MiB após decodificar. Mantém os bytes da animação e transparência. O servidor valida imagem e dimensão (até 8192 px por lado, 40 milhões de pixels e 500 quadros por GIF). MP4 (H.264, áudio AAC opcional) de até 10 segundos também é aceito, inclusive Data URL video/mp4. No chat, começa sem som e o destinatário pode ativá-lo. Outros formatos de vídeo são rejeitados. GIF permanece aceito. Não aceita caminhos de arquivo nem URLs diretamente; leia os bytes com fs ou obtenha uma mídia autorizada.

```js
const fs = require('node:fs/promises');
bot.onCommand('logo', async (_, ctx) => {
  const bytes = await fs.readFile('./logo.png');
  await ctx.replySticker(bytes.toString('base64'));
});
```

Cada figurinha enviada com sucesso é registrada na biblioteca do bot. Conteúdo idêntico é reutilizado por SHA-256 dentro do mesmo bot. getStickers lista a biblioteca; saveAsSticker(bytes) salva sem enviar, sendStickerById(chatUuid, stickerUuid) envia uma entrada ativa própria, e sendImage(chatUuid, bytes) envia imagem comum. Não existe sendMedia() público. sendSticker envia figurinha, não uma imagem comum.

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

listMessages retorna até 20 mensagens humanas recentes elegíveis, em ordem decrescente, somente texto (não inclui mídias, bots ou mensagens anteriores à concessão). Pode retornar menos por filtragem. Use {limit, offset} e siga next_offset para obter páginas adicionais, inclusive quando uma página estiver vazia por filtragem. Os itens possuem uuid, sender_uuid, body, sent_at.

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
| `getDirectChats(options?)` | `Promise<{uuid, last_message_at}[]>` | Conversas 1:1 autorizadas |
| `getGroups(options?)` | `Promise<BotGroup[]>` | Instalações do próprio bot |
| `getCommunities(options?)` | `Promise<BotCommunity[]>` | Comunidades do próprio bot |
| `getStickers(options?)` | `Promise<BotSticker[]>` | Figurinhas do próprio bot |
| `exit(uuid, type, options?)` | `Promise<BotExitResult>` | Sair de instalação própria |
| `listMessages(chatUuid, options?)` | `Promise<{items}>` | Ler mensagens |
| `sendMessage(chatUuid, content, options?)` | `Promise<{uuid, sender_bot_uuid?}>` | Enviar mensagens |
| `downloadMedia(chatUuid, mediaUuid, options?)` | `Promise<Buffer>` | Ler mensagens |
| `sendSticker(chatUuid, bytes, options?)` | `Promise<StickerResult>` | Enviar mensagens |
| `sendAudio(chatUuid, bytes, options?)` | `Promise<AudioResult>` | Enviar mensagens |
| `kickMember(chatUuid, userUuid, options)` | `Promise<{removed}>` | Bot-admin |
| `listPosts(communityUuid, options?)` | `Promise<PostList>` | Ler posts |
| `community.posts.list({communityUuid, signal?})` | `Promise<PostList>` | Ler posts |
| `postAction(communityUuid, postUuid, action, options)` | `Promise<{status}>` | Moderar posts |

### Conversas, grupos, comunidades e biblioteca

```js
const directChats = await bot.getDirectChats();
const groups = await bot.getGroups();
const communities = await bot.getCommunities();
const stickers = await bot.getStickers();
// await bot.exit(groups[0].uuid, 'chat');
// await bot.exit(communities[0].uuid, 'community');
```

Os quatro métodos retornam arrays diretamente (vazios quando não houver itens). getDirectChats lista até 200 conversas privadas autorizadas, com uuid e last_message_at (ISO ou null), sem dados do perfil humano. Use o UUID nos métodos listMessages, sendMessage, sendSticker e sendAudio; os eventos onCommand, onMessage e onMedia funcionam normalmente. Grupos incluem UUID, nome, community_uuid e permissões configuradas; comunidades incluem UUID, nome, slug, photo_url, posts_read, moderate_posts e chat_count. A presença em um chat não concede acesso a posts. A listagem de figurinhas inclui uuid, mime_type, byte_size, width, height e created_at, sem expor URLs privadas. A saída retorna {removed, chats_removed}; repetir uma saída já concluída retorna removed: false. Não apaga mensagens, figurinhas ou outros bots. As permissões e restrições de cada operação continuam aplicadas no servidor.

O painel Configurações > Meus bots possui abas Comunidades, Grupos e Figurinhas. O proprietário pode copiar IDs, sair de instalações e retirar figurinhas da biblioteca sem apagar mensagens antigas. O painel usa a sessão humana, nunca a chave do bot. Um novo envio de figurinha removida pode adicioná-la novamente ao álbum. As permissões de outras administrações não podem ser ampliadas pelo proprietário.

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

Base HTTP: https://api.itaapps.tech/api/bot/v1/. Base WS: wss://api.itaapps.tech/api/bot/v1/events. Autentique com Authorization: Bearer seguido da chave de bot. Nunca coloque a chave na URL. O WebSocket exige ausência do header Origin e de query string; header X-ITA-Replace-Connection: true é opcional e substitui outra sessão.

Rotas relativas à base HTTP:

- GET me — identidade.
- GET chats — lista de grupos comunitários instalados, em `items`.
- GET direct-chats — até 200 conversas 1:1 autorizadas, em `items`; cada item possui uuid e last_message_at.
- GET communities — comunidades com concessão de posts ou instalação em chat, sem duplicatas, em `items`.
- GET stickers — figurinhas criadas pelo bot, em `items`; não expõe referências privadas de armazenamento.
- DELETE chats/{chat} — remove a instalação do próprio bot.
- DELETE communities/{community} — remove a concessão de posts e todas as instalações do próprio bot nos chats da comunidade.
- GET events — upgrade WebSocket. Frame de controle {type: "ready", schemaVersion: 1, liveOnly: true, commandLease: "<UUID da sessão>"}; eventos message e post.* no envelope da seção 4.
- PUT commands — catálogo da sessão ativa: JSON lease_uuid, prefix, commands (array de nomes, até 500). Retorna {registered: número}. O SDK 0.1.2 chama automaticamente. Sessões antigas/expiradas retornam 409.
- GET chats/{chat}/messages — histórico textual; Ler mensagens.
- POST chats/{chat}/messages — JSON content, idempotency_key, reply_to_uuid opcional; Enviar mensagens.
- GET chats/{chat}/media/{media} — binário de imagem/GIF; Ler mensagens.
- POST chats/{chat}/stickers — multipart file, idempotency_key, reply_to_uuid opcional; Enviar mensagens.
- POST chats/{chat}/audio — multipart file, idempotency_key, reply_to_uuid e duration_ms opcionais (idempotency_key obrigatório); Enviar mensagens.
- POST chats/{chat}/members/{user}/kick — JSON reason, idempotency_key; Bot-admin.
- GET communities/{community}/posts — leitura de posts autorizada.
- POST communities/{community}/posts/{post}/{action} — JSON reason, expected_revision, idempotency_key; moderação de posts.

### Rotas da interface humana (não usam a chave do bot)

- GET /api/chats/{conversationUUID}/bot-commands — lista {items: [{uuid, name, prefix, commands}], bots: [{uuid, name, photo_url, active, connected, available}]}. items contém comandos elegíveis; bots inclui as identidades instaladas, inclusive offline ou sem acesso. active indica habilitação e conta elegível, connected indica sessão atual, available indica acesso de leitura vigente e conexão. Acesso apenas aos participantes ativos; sem credenciais ou IDs de sessão.
- GET /api/chats/{conversationUUID}/bots/{botUUID}/profile — perfil público do bot no contexto do chat, acessível aos participantes ativos: UUID, nome, foto, biografia, active, connected e can_chat. Não retorna credenciais, proprietário ou inventário privado. A foto e o nome nas mensagens abrem esse perfil; Conversar com bot usa o fluxo 1:1 autorizado.
- POST /api/chats/{conversationUUID}/messages — envio humano de texto; target_bot_uuid opcional direciona um comando registrado para o bot selecionado. O servidor valida a instalação, sessão e comando; persiste o destino e retorna target_bot_uuid e target_bot_name. O mesmo campo funciona em message.send via WebSocket e deve ser preservado nos retries. Sem target_bot_uuid, o comportamento permanece broadcast.
- POST /api/chats/bots/{botUUID}/direct — inicia/reabre a conversa pelo UUID público e retorna conversation_uuid.
- DELETE /api/chats/{conversationUUID}/bot-access — bloqueia o acesso do bot sem apagar o histórico.
- GET /api/bots/{id}/inventory/chats, /communities, /stickers (mesmo prefixo /api/bots/{id}/inventory) — inventário do proprietário.
- DELETE /api/bots/{id}/inventory/chats/{chat} ou /communities/{community} (mesmo prefixo) — sair de instalações próprias.
- POST /api/bots/{id}/inventory/stickers/{sticker}/open — abrir figurinha autenticada.
- DELETE /api/bots/{id}/inventory/stickers/{sticker} — remover da biblioteca do bot.

Essas rotas exigem sessão humana e autorização correspondente. Não as chame com Bearer de bot.

### Exemplo HTTP sem SDK

Exemplo executável com Node.js usando fetch. [Baixar arquivo](./examples/http-send.js):

```js
const { randomUUID } = require('node:crypto');
const base = 'https://api.itaapps.tech/api/bot/v1/';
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
| Conectado, mas sem mensagens | Instalação e Ler mensagens no chat comunitário, ou conversa 1:1 autorizada; novas mensagens humanas após ready. |
| 409 stream_connected | Outra instância em execução; encerre-a ou substitua intencionalmente. |
| !fig não funciona | Legenda exatamente !fig, mídia comum, (args, ctx), await media.download(). |
| Envio retorna 403 | Enviar mensagens no chat e ausência de restrições. |
| Áudio retorna 400 | Formato/codec, duração real e tamanho; MP3 não aceito. |
| 429 | Reduza frequência; respeite Retry-After quando disponível. |

### Códigos e limites

BotError contém code e statusCode (0 para certos erros locais de stream). TypeError indica entrada inválida no SDK; falhas de rede podem ser erros nativos. Respostas HTTP de falha usam code/error; não dependa de texto traduzido.

- 400: invalid_request, invalid_id, invalid_sticker, invalid_audio; corrija entrada. Figurinhas de vídeo aceitam MP4 de até 10 segundos. GIF permanece aceito.
- 401: invalid_credential; confira chave e rotação.
- 403: permission_denied, bot_inactive, bot_muted, protected_action; confira escopo, permissões e restrições.
- 404: not_found; recurso inexistente ou indisponível.
- 409: stream_connected, idempotency_conflict, revision_conflict, already_disabled; não repita sem revisar causa.
- 413: arquivo acima do limite em rotas de mídia.
- 429: rate_limited; respeite Retry-After quando presente e aplique backoff.
- 503: bots_unavailable (infraestrutura/persistência) ou chat_storage_unavailable (armazenamento de mídia); confira logs e serviço de armazenamento antes de repetir com a mesma chave de idempotência.
- stream_rejected, stream_error, stream_replaced, stream_restricted: erros reportados pelo SDK para sessão de eventos.

Limites implementados por minuto: 60 requisições autenticadas por bot, 300 por IP, 15 envios de cada tipo de mídia por bot, 5 remoções e 10 ações de post. São limites cumulativos aplicáveis, não cotas garantidas.

Para repetir uma escrita após falha transitória, reutilize a mesma idempotencyKey e o mesmo conteúdo/alvo. Não gere nova chave a cada tentativa. Não repita 403/404 indiscriminadamente. A chave API deve ficar no ambiente do servidor, não no repositório, navegador, logs ou prompt de IA. Use exemplos fictícios; não encaminhe dados de usuários para serviços externos sem finalidade e autorização.

Se o bot autentica, mas não recebe mensagens: confirme onReady, chat público comunitário com Ler mensagens ou conversa 1:1 autorizada, bot ativo, ausência de mute/bloqueio, conexão única, e envie uma nova mensagem humana após o ready. Imagens com legenda usam message.body. Se o bot recebe mas não envia, confira Enviar mensagens. Se recebe apenas texto, confira versão do backend e tipo de mídia.

## 12. Limites atuais e guia para assistentes de IA

### Matriz de capacidades

| Recurso | Receber | Enviar |
| --- | --- | --- |
| Texto | Sim | Sim |
| Imagem comum/GIF | Sim | Sim |
| Figurinha | Com autorização adicional | Sim |
| Áudio | Com autorização adicional | Sim |
| Vídeo / arquivos | Não | Não |
| Visualização única | Não | Não |

### Como pedir ajuda à IA

Recursos implementados: conexão, texto, comandos, imagem/GIF, áudio e figurinha com as permissões aplicáveis, biblioteca própria de figurinhas, paginação, ACK/replay limitado, eventos de posts, moderação autorizada e conversas 1:1 iniciadas pelos usuários. Não implementados: comentários, demais eventos administrativos de chat/comunidade, acesso a álbuns humanos, histórico de mídia, DMs entre humanos, grupos privados, iniciar DM pelo bot, criar posts ou administrar bots via chave SDK.

Ao auxiliar alguém a criar um bot:
- Use a referência acima e os tipos index.d.ts; não invente métodos, nomes de eventos ou endpoints. Não reutilize interfaces de Discord, Telegram ou WhatsApp como se fossem do ITA.
- Pergunte apenas quais comandos/funcionalidades são desejados; prefira Node.js e o SDK oficial. Se não houver SDK disponível, use a API documentada.
- Entregue código executável com imports, registro de handlers, onError, run, variável de ambiente e instruções de autorização. Nunca solicite a chave real.
- Use (args, ctx) em onCommand; leia ctx.message.media e await media.download(); use ctx.replySticker ou ctx.replyAudio quando apropriado.
- Não prometa ações ou permissões não implementadas. Respeite a privacidade, limites e decisões humanas de moderação.
- Para exemplos de moderação, use confirmação/autorização humana, motivo e revisão; não execute ações destrutivas automaticamente.
- Se o servidor não corresponder à documentação, informe a diferença e consulte a versão real antes de sugerir novos métodos.

Prompt reutilizável: "Crie um bot para o ITA em Node.js usando somente o contrato de https://itaapps.tech/developers/bots/guide.md. Use ITA_BOT_API_KEY via ambiente, registre eventos e comandos com a assinatura correta, inclua tratamento de erros e passos de instalação. Não invente APIs. Funcionalidades desejadas: [descreva aqui]."

Para um resumo legível por máquinas, consulte [llms.txt do portal](./llms.txt) e os [tipos TypeScript](./index.d.ts).

Documentação HTML: https://itaapps.tech/developers/bots/ — versão Markdown: https://itaapps.tech/developers/bots/guide.md. Consulte também os Termos de Uso, Diretrizes Globais e Política de Privacidade do ITA.

## Consolidação do contrato local

- Métodos getGroups/getCommunities/getStickers/getDirectChats continuam retornando arrays; listGroups/listCommunities/listStickers/listDirectChats retornam objetos paginados. Para paginação explícita use limit de 1 a 100 e offset de 0 a 10000; siga next_offset até null. Alterações simultâneas podem deslocar páginas.
- onAudio e onSticker recebem contextos de mensagem; onMedia também os recebe. Evite registrar respostas duplicadas. O download verifica autorização novamente, mesmo após o evento. Não há acesso a álbuns humanos; getStickers consulta apenas a biblioteca própria.
- durableEvents: true (padrão) negocia ACK de lote após handlers concluídos. Uma falha no handler não confirma o lote. O journal tem janela de uma hora, e eventos são reavaliados quanto à autorização atual e à data da concessão. O SDK deduplica até 2048 IDs recentes em memória; reinícios podem repetir eventos. Use ctx.eventId e chaves de idempotência estáveis. durableEvents: false mantém modo ao vivo.
- Distribuição por ID não torna o bot pesquisável por nome. O proprietário precisa ativar também a opção de listagem pública. A instalação continua manual e não concede permissões automaticamente.
- AbortSignal pode ser passado em opções de operações HTTP.

```js
const sticker = await bot.saveAsSticker(bytes);
await bot.sendStickerById(chatUuid, sticker.uuid);
await bot.sendImage(chatUuid, imageBytes);
bot.onAudio(async ctx => { const audio = await ctx.message.media.download(); });
bot.onSticker(async ctx => { await ctx.reply('Figurinha recebida'); });
const page = await bot.listGroups({ limit: 30, offset: 0 });
// page.items e page.next_offset
```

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

### Modo lento de chat

Envios de texto e mídia podem receber HTTP 429 com `BotError.code === "CHAT_SLOW_MODE_LIMIT"`, `scope` (individual, collective ou both), `retryAfterMs` e `retryAfter` (cabeçalho em segundos). A tentativa é recusada sem consumir cota. Não reenvie em laço automático; respeite o prazo e a mesma chave de idempotência caso retente o envio. Bots não recebem isenção por padrão.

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

### Confirmação de leitura

Use await client.markMessageRead(chatUUID, messageUUID) para confirmar a leitura de uma mensagem de texto autorizada, em conversa direta do bot ou dirigida a ele. Usa chat.read; não confirma mensagens de outros bots nem o histórico inteiro. Repetições são idempotentes.

### Atendimento privado do Guaraná oficial

`client.lookupSupport(chatUuid, messageUuid, kind, query?, {signal}?)` usa `POST /api/bot/v1/chats/{chat}/support`. O servidor exige a identidade institucional e `chat.read`, deriva o solicitante da mensagem humana autorizada e aplica os escopos de cada operação. `mail_command`, `suggestion_command` e `secret_comment_lookup` usam a mensagem original no servidor e recebem `query` vazio. As três operações também exigem `chat.send`; a resolução de comentários exige `official.posts.read`.

`secret_comment_publish` recebe `query` com JSON contendo `post_uuid`, `revision` e `content`, exige também `official.interactions.write` e revalida a publicação, sua revisão e a autoria antes de confirmar a ação. Comandos da Staff pertencem ao backend do ITA, que valida o grupo e seus membros a cada solicitação. A API do SDK oferece o atendimento privado do Guaraná oficial e as capacidades institucionais delimitadas pelos respectivos escopos.
