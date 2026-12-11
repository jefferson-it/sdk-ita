'use strict';
const { randomUUID } = require('node:crypto');
const WebSocket = require('ws');

class BotError extends Error {
  constructor(message, code, statusCode) {
    super(message); this.name = 'BotError'; this.code = code; this.statusCode = statusCode;
  }
}

class Client {
  #apiKey;
  #base;
  #fetch;
  #socket;
  #running = false;
  #retry;
  #handlers = new Map();
  #commands = new Map();
  #prefix;
  #commandLease;
  #commandTimer;
  #commandSync = Promise.resolve();
  #replaceConnection;
  #durableEvents;
  #seenEvents = new Map();
  #eventChain = Promise.resolve();
  constructor({ apiKey, baseURL = 'https://apita.jefferson.app.br/api/bot/v1/', fetch: fetchImpl = globalThis.fetch, commandPrefix = '!', replaceConnection = false, durableEvents = true } = {}) {
    if (typeof apiKey !== 'string' || !/^ita_bot_[a-f0-9]{64}$/.test(apiKey)) throw new TypeError('Credencial de bot inválida');
    const url = new URL(baseURL);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if ((url.protocol !== 'https:' && !(local && url.protocol === 'http:')) || url.username || url.password || url.search || url.hash) throw new TypeError('URL da API inválida; use HTTPS');
    if (typeof fetchImpl !== 'function') throw new TypeError('Node.js 18+ é necessário');
    this.#apiKey = apiKey;
    this.#base = url.href.replace(/\/?$/, '/');
    this.#fetch = fetchImpl;
    if (typeof commandPrefix !== 'string' || !commandPrefix || commandPrefix.length > 8 || /\s/.test(commandPrefix)) throw new TypeError('Prefixo inválido');
    this.#prefix = commandPrefix;
    this.#replaceConnection = replaceConnection === true;
    this.#durableEvents = durableEvents === true;
    this.community = Object.freeze({
      permissions: (communityUuid, options) => this.getCommunityPermissions(communityUuid, options),
      operate: (communityUuid, permission, input, options) => this.communityOperation(communityUuid, permission, input, options),
      query: (communityUuid, permission, options) => this.communityQuery(communityUuid, permission, options),
      posts: Object.freeze({ list: ({ communityUuid, ...options } = {}) => this.listPosts(communityUuid, options) }),
      joinRequests: Object.freeze({
        list: ({ communityUuid, ...options } = {}) => this.listJoinRequests(communityUuid, options),
        approve: ({ communityUuid, requestUuid, ...options } = {}) => this.approveJoinRequest(communityUuid, requestUuid, options)
      })
    });
  }
  async #fetchResponse(url, options) {
    try {
      return await this.#fetch(url, options);
    } catch (error) {
      if (options.signal?.aborted || error?.name === 'AbortError' || error?.name === 'TimeoutError') throw error;
      throw new BotError('Falha de conexão com a API', 'network_error', 0);
    }
  }
  async #jsonResponse(res, signal) {
    let body;
    try { body = await res.json(); } catch (error) {
      if (signal?.aborted || error?.name === 'AbortError' || error?.name === 'TimeoutError') throw error;
      if (res.ok) throw new BotError('Resposta inválida da API', 'invalid_response', res.status);
    }
    if (!res.ok) {
      const error = new BotError(typeof body?.error === 'string' ? body.error : 'Erro da API', typeof body?.code === 'string' ? body.code : 'api_error', res.status);
      const retryAfter = res.headers?.get('retry-after');
      if (retryAfter) error.retryAfter = retryAfter;
      if (error.code === 'CHAT_SLOW_MODE_LIMIT') {
        if (Number.isSafeInteger(body?.retryAfterMs) && body.retryAfterMs > 0) error.retryAfterMs = body.retryAfterMs;
        if (['individual','collective','both'].includes(body?.scope)) error.scope = body.scope;
      }
      throw error;
    }
    return body;
  }
  async #request(path, { signal, body, method = 'GET' } = {}) {
    signal = signal || AbortSignal.timeout(15000);
    const res = await this.#fetchResponse(new URL(path, this.#base), { method, headers: { Authorization: 'Bearer ' + this.#apiKey, Accept: 'application/json', ...(body ? {'Content-Type':'application/json'} : {}) }, ...(body ? {body:JSON.stringify(body)} : {}), redirect: 'error', signal });
    return this.#jsonResponse(res, signal);
  }
  #id(value) {
    if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) throw new TypeError('UUID inválido');
    return encodeURIComponent(value);
  }
  async getDirectChats(options={}) { return (await this.listDirectChats(options)).items; }
  listDirectChats(options={}) { return this.#request(this.#pagePath('direct-chats',options),options); }
  async getGroups(options={}) { return (await this.listGroups(options)).items; }
  listGroups(options={}) { return this.#request(this.#pagePath('chats',options),options); }
  async getCommunities(options={}) { return (await this.listCommunities(options)).items; }
  listCommunities(options={}) { return this.#request(this.#pagePath('communities',options),options); }
  async getStickers(options={}) { return (await this.listStickers(options)).items; }
  listStickers(options={}) { return this.#request(this.#pagePath('stickers',options),options); }
  exit(uuid, type, {signal}={}) {
    if (type !== 'community' && type !== 'chat') throw new TypeError('Tipo inválido: use community ou chat');
    return this.#request((type === 'community' ? 'communities/' : 'chats/')+this.#id(uuid),{method:'DELETE',signal});
  }
  #pagePath(path, {limit, offset} = {}) {
    const query = new URLSearchParams();
    for (const [name, value, min, max] of [['limit',limit,1,100],['offset',offset,0,10000]]) {
      if (value === undefined) continue;
      if (!Number.isInteger(value) || value < min || value > max) throw new TypeError('Paginação inválida: '+name);
      query.set(name,String(value));
    }
    return query.toString() ? path+'?'+query : path;
  }
  listMessages(chat, options) { return this.#request(this.#pagePath('chats/'+this.#id(chat)+'/messages',options),options); }
  async downloadMedia(chat, media, {signal} = {}) {
    const url = new URL('chats/'+this.#id(chat)+'/media/'+this.#id(media), this.#base);
    signal = signal || AbortSignal.timeout(30000);
    const res = await this.#fetchResponse(url, {headers:{Authorization:'Bearer '+this.#apiKey,Accept:'image/*, audio/*, video/mp4'},redirect:'error',signal});
    if (!res.ok) return this.#jsonResponse(res, signal);
    const mime=(res.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
    const limit=(mime.startsWith('audio/')?10:15)*1024*1024;
    if (!['image/png','image/jpeg','image/webp','image/gif','audio/mp4','audio/ogg','audio/webm','audio/wav','audio/x-wav','video/mp4'].includes(mime)||Number(res.headers.get('content-length'))>limit||!res.body) {
      await res.body?.cancel();
      throw new BotError('Resposta de mídia inválida','invalid_media',res.status);
    }
    const reader=res.body.getReader(), chunks=[];
    let size=0;
    try {
      while (true) {
        const {value,done}=await reader.read(); if(done) break;
        size+=value.byteLength;
        if(size>limit) {await reader.cancel();throw new BotError('Mídia excede o limite','invalid_media',res.status);}
        chunks.push(Buffer.from(value));
      }
    } finally {reader.releaseLock();}
    if (!size) throw new BotError('Mídia vazia','invalid_media',res.status);
    return Buffer.concat(chunks,size);
  }

  sendSticker(chat, bytes, options={}) {
    return this.#sendMedia('sticker',chat,bytes,options);
  }
  saveAsSticker(bytes, options={}) {
    return this.#sendMedia('library',null,bytes,options);
  }
  sendImage(chat, bytes, options={}) {
    return this.#sendMedia('image',chat,bytes,options);
  }
  async sendStickerById(chat, sticker, {idempotencyKey=randomUUID(),replyToUuid='',signal}={}) {
    this.#id(sticker); this.#id(idempotencyKey);
    if(replyToUuid)this.#id(replyToUuid);
    const form=new FormData();
    form.append('sticker_uuid',sticker);
    form.append('idempotency_key',idempotencyKey);
    if(replyToUuid)form.append('reply_to_uuid',replyToUuid);
    return this.#uploadForm('chats/'+this.#id(chat)+'/stickers',form,signal);
  }
  sendAudio(chat, bytes, options={}) {
    return this.#sendMedia('audio',chat,bytes,options);
  }
  async #sendMedia(kind,chat,bytes,{idempotencyKey=randomUUID(),replyToUuid='',durationMs,signal}={}) {
    const audio=kind==='audio';
    const limit=(audio?10:15)*1024*1024;
    if (typeof bytes === 'string') {
      let encoded=bytes.trim();
      if (/^data:/i.test(encoded)) {
        const match=(audio?/^data:audio\/(?:mp4|m4a|x-m4a|webm|ogg|opus|wav|x-wav|wave)(?:;codecs=[a-z0-9._-]+)?;base64,([\s\S]*)$/i:/^data:(?:image\/(?:png|jpeg|webp|gif)|video\/mp4);base64,([\s\S]*)$/i).exec(encoded);
        if (!match || (kind==='image' && /^data:video\//i.test(encoded))) throw new TypeError('Data URL de mídia inválida');
        encoded=match[1];
      }
      encoded=encoded.replace(/\s/g,'');
      if (!encoded || encoded.length>Math.ceil(limit/3)*4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw new TypeError('Base64 inválido ou acima do limite');
      const decoded=Buffer.from(encoded,'base64');
      const canonical=decoded.toString('base64');
      if (encoded!==canonical && encoded!==canonical.replace(/=+$/,'')) throw new TypeError('Base64 inválido');
      bytes=decoded;
    }
    if (!(bytes instanceof Uint8Array) || !bytes.byteLength || bytes.byteLength>limit) throw new TypeError('Mídia deve ser um Buffer, Uint8Array ou Base64 de até '+(audio?10:15)+' MiB');
    const path=kind==='library'?'stickers':'chats/'+this.#id(chat)+(audio?'/audio':kind==='image'?'/images':'/stickers');
    this.#id(idempotencyKey);
    if (replyToUuid) this.#id(replyToUuid);
    const form=new FormData();
    form.append('file',new Blob([bytes]),kind);
    if(audio&&durationMs!==undefined){if(!Number.isInteger(durationMs)||durationMs<1000||durationMs>300000)throw new TypeError('durationMs deve estar entre 1000 e 300000');form.append('duration_ms',String(durationMs));}
    if(kind!=='library')form.append('idempotency_key',idempotencyKey);
    if(kind!=='library'&&replyToUuid)form.append('reply_to_uuid',replyToUuid);
    return this.#uploadForm(path,form,signal);
  }
  async #uploadForm(path,form,signal) {
    signal = signal || AbortSignal.timeout(45000);
    const res=await this.#fetchResponse(new URL(path,this.#base),{method:'POST',headers:{Authorization:'Bearer '+this.#apiKey,Accept:'application/json'},body:form,redirect:'error',signal});
    return this.#jsonResponse(res, signal);
  }
  sendMessage(chat,content,{idempotencyKey=randomUUID(),replyToUuid='',signal}={}) {
    return this.#request('chats/'+this.#id(chat)+'/messages',{method:'POST',signal,body:{content,idempotency_key:idempotencyKey,reply_to_uuid:replyToUuid}});
  }
  kickMember(chat,user,{reason,idempotencyKey=randomUUID(),signal}={}) {
    return this.#request('chats/'+this.#id(chat)+'/members/'+this.#id(user)+'/kick',{method:'POST',signal,body:{reason,idempotency_key:idempotencyKey}});
  }
  postAction(community,post,action,{reason,expectedRevision,idempotencyKey=randomUUID(),signal}={}) {
    if (!['disable','enable','review'].includes(action)) throw new TypeError('Ação inválida');
    return this.#request('communities/'+this.#id(community)+'/posts/'+this.#id(post)+'/'+action,{method:'POST',signal,body:{reason,expected_revision:expectedRevision,idempotency_key:idempotencyKey}});
  }
  on(type, handler) {
    if (typeof handler !== 'function') throw new TypeError('Handler inválido');
    const list = this.#handlers.get(type) || [];
    list.push(handler); this.#handlers.set(type, list);
    return this;
  }
  onMessage(handler) { return this.on('message', handler); }
  onMedia(handler) { return this.on('media', handler); }
  onAudio(handler) { return this.on('audio', handler); }
  onSticker(handler) { return this.on('sticker', handler); }
  onJoinRequest(handler) { return this.on('community.join_request.created', handler); }
  onPostCreated(handler) { return this.on('post.created', handler); }
  onPostUpdated(handler) { return this.on('post.updated', handler); }
  onPostDeleted(handler) { return this.on('post.deleted', handler); }
  onError(handler) { return this.on('error', handler); }
  onReady(handler) { return this.on('ready',handler); }
  onCommand(name, handler) {
    if (!/^[a-z0-9_-]{1,32}$/i.test(name) || typeof handler !== 'function') throw new TypeError('Comando inválido');
    this.#commands.set(name.toLowerCase(), handler);
    if (this.#commandLease && this.#socket) {
      clearTimeout(this.#commandTimer);
      const socket=this.#socket, lease=this.#commandLease;
      this.#commandTimer=setTimeout(()=>{this.#publishCommands(socket,lease);},150);
    }
    return this;
  }
  #publishCommands(socket, lease) {
    const publish=async()=>{
      if (!this.#running || this.#socket!==socket || this.#commandLease!==lease) return;
      try {
        await this.#request('commands',{method:'PUT',body:{lease_uuid:lease,prefix:this.#prefix,commands:[...this.#commands.keys()].slice(0,500)}});
      } catch (error) {
        if(this.#running && this.#socket===socket && this.#commandLease===lease) this.#report(error);
      }
    };
    this.#commandSync=this.#commandSync.then(publish,publish);
    return this.#commandSync;
  }
  async #dispatchOnce(frame) {
    const id = frame?.eventId;
    if (frame?.schemaVersion !== 1 || typeof id !== 'string' || !id) return this.#dispatch(frame);
    if (this.#seenEvents.has(id)) return;
    await this.#dispatch(frame);
    this.#seenEvents.set(id,true);
    if (this.#seenEvents.size > 2048) this.#seenEvents.delete(this.#seenEvents.keys().next().value);
  }
  async #dispatch(frame) {
    if (!frame || frame.schemaVersion !== 1) return;
    const ctx = { eventId: frame.eventId, scope: frame.scope, payload: frame.payload, occurredAt: frame.occurredAt, isPrivate: frame.type === 'message' && frame.payload?.is_private === true };
    if (frame.type === 'message') {
      ctx.message = frame.payload;
      if (ctx.message.media) {
        const media = ctx.message.media;
        ctx.message.media = {...media, download: options => this.downloadMedia(frame.scope.id,media.uuid,options)};
      }
      ctx.replyStickerById = (sticker, options={}) => this.sendStickerById(frame.scope.id,sticker,{...options,replyToUuid:frame.payload.uuid});
      ctx.replyImage = (bytes, options={}) => this.sendImage(frame.scope.id,bytes,{...options,replyToUuid:frame.payload.uuid});
      ctx.replyAudio = (bytes, options={}) => this.sendAudio(frame.scope.id,bytes,{...options,replyToUuid:frame.payload.uuid});
      ctx.replySticker = (bytes, options={}) => this.sendSticker(frame.scope.id,bytes,{...options,replyToUuid:frame.payload.uuid});
      ctx.reply = (content, options={}) => this.sendMessage(frame.scope.id,content,{...options,replyToUuid:frame.payload.uuid});
      if (ctx.message.media) {
        for (const handler of this.#handlers.get('media') || []) await handler(ctx);
        if (['audio','sticker'].includes(ctx.message.media.kind)) {
          for (const handler of this.#handlers.get(ctx.message.media.kind) || []) await handler(ctx);
        }
      }
      const text = frame.payload.body || '';
      if (text.startsWith(this.#prefix)) {
        const [name,...args] = text.slice(this.#prefix.length).trim().split(/\s+/);
        const handler = this.#commands.get(name.toLowerCase());
        if (handler) { await handler(args,ctx); return; }
      }
    }
    if (frame.type === 'community.join_request.created') {
      ctx.request = frame.payload;
      ctx.approve = (options = {}) => this.approveJoinRequest(frame.scope.id, frame.payload.uuid, {
        ...options, expectedRevision: frame.payload.created_at, idempotencyKey: options.idempotencyKey || frame.eventId
      });
    }
    if (frame.type.startsWith('post.')) ctx.post = frame.payload;
    for (const handler of this.#handlers.get(frame.type) || []) await handler(ctx);
  }
  #report(error) {
    for (const handler of this.#handlers.get('error') || []) {
      Promise.resolve().then(()=>handler(error)).catch(()=>{});
    }
  }
  run() {
    if (this.#running) return;
    this.#running = true;
    let backoff = 1000;
    let replace = this.#replaceConnection;
    const connect = () => {
      if (!this.#running) return;
      const url = new URL('events',this.#base);
      url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
      const socket = new WebSocket(url,{headers:{Authorization:'Bearer '+this.#apiKey,...(replace?{'X-ITA-Replace-Connection':'true'}:{}),...(this.#durableEvents?{'X-ITA-Event-Replay':'1'}:{})},followRedirects:false,handshakeTimeout:10000,maxPayload:262144});
      this.#socket = socket;
      let pending=0, rejected=false, durable=false, batchFailed=false;
      socket.on('message', raw => {
        if (!this.#running || this.#socket !== socket) return;
        let frame;
        try { frame=JSON.parse(raw.toString()); } catch { socket.close(1002); return; }
        if (frame.type==='ready') {
          backoff=1000; replace=false; durable=frame.eventAck===true;
          this.#commandLease=typeof frame.commandLease==='string' ? frame.commandLease : undefined;
          const lease=this.#commandLease;
          // Advertise only after the server confirms the live connection.
          // Older servers omit the capability; command dispatch still works.
          if(lease) this.#publishCommands(socket,lease);
          this.#eventChain=this.#eventChain.then(()=>{if(this.#running&&this.#socket===socket)return this.#dispatch(frame);}).catch(error=>this.#report(error));
          return;
        }
        if (frame.type==='checkpoint' && durable) {
          this.#eventChain=this.#eventChain.then(()=>{
            if (!batchFailed && this.#running && this.#socket===socket && socket.readyState===WebSocket.OPEN) {
              socket.send(JSON.stringify({type:'ack',token:frame.token}));
            }
          }).catch(error=>this.#report(error));
          return;
        }
        if (++pending>100) { socket.close(1013); return; }
        this.#eventChain=this.#eventChain.then(()=>{if(this.#running&&this.#socket===socket&&!batchFailed)return this.#dispatchOnce(frame);}).catch(error=>{this.#report(error);if(durable){batchFailed=true;socket.close(1013);}}).finally(()=>{pending--;});
      });
      socket.on('unexpected-response', (_request,response)=>{
        const status=response.statusCode;
        rejected=true;
        response.resume();
        if (status===401||status===403||status===409) this.#running=false;
        const message=status===409?'Já existe uma conexão ativa. Encerre a outra instância ou use replaceConnection: true para substituí-la.':'Conexão de eventos recusada';
        this.#report(new BotError(message,status===409?'stream_connected':'stream_rejected',status));
        socket.terminate();
      });
      socket.on('error',()=>{if(!rejected&&this.#running)this.#report(new BotError('Falha na conexão de eventos','stream_error',0));});
      socket.on('close', (code,reason)=>{
        if(this.#socket!==socket)return;
        this.#socket=undefined;this.#commandLease=undefined;clearTimeout(this.#commandTimer);
        if(code===1008){this.#running=false;this.#report(new BotError(reason.toString().includes('replaced')?'Conexão substituída por outra instância.':'Bot ou credencial restrita',reason.toString().includes('replaced')?'stream_replaced':'stream_restricted',403));}
        if(this.#running){this.#retry=setTimeout(connect,backoff+Math.floor(Math.random()*250));backoff=Math.min(backoff*2,30000);}
      });
    };
    connect();
  }
  close() {
    this.#running=false;clearTimeout(this.#retry);clearTimeout(this.#commandTimer);this.#commandLease=undefined;
    const socket=this.#socket;this.#socket=undefined;
    if(socket)socket.terminate();
  }
  me(options) { return this.#request('me', options); }
  getCommunityPermissions(communityUuid, options) {
    return this.#request('communities/'+this.#id(communityUuid)+'/permissions', options);
  }
  #communityOperationPath(communityUuid, permission) {
    if (typeof permission !== 'string' || !/^[a-z_]+\.[a-z_.]+$/.test(permission)) throw new TypeError('Permissão inválida');
    return 'communities/'+this.#id(communityUuid)+'/operations/'+encodeURIComponent(permission);
  }
  communityOperation(communityUuid, permission, input, {signal}={}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('Parâmetros inválidos');
    return this.#request(this.#communityOperationPath(communityUuid,permission),{method:'POST',signal,body:input});
  }
  communityQuery(communityUuid, permission, options) {
    return this.#request(this.#pagePath(this.#communityOperationPath(communityUuid,permission),options),options);
  }
  listJoinRequests(communityUuid, options) {
    return this.#request(this.#pagePath('communities/'+this.#id(communityUuid)+'/join-requests',options),options);
  }
  approveJoinRequest(communityUuid, requestUuid, {expectedRevision,idempotencyKey=randomUUID(),signal}={}) {
    if (typeof expectedRevision !== 'string' || !Number.isFinite(Date.parse(expectedRevision))) throw new TypeError('Revisão inválida');
    this.#id(idempotencyKey);
    return this.#request('communities/'+this.#id(communityUuid)+'/join-requests/'+this.#id(requestUuid)+'/approve',{
      method:'POST',signal,body:{expected_revision:expectedRevision,idempotency_key:idempotencyKey}
    });
  }
  listPosts(communityUuid, options) {
    if (typeof communityUuid !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(communityUuid)) throw new TypeError('UUID de comunidade inválido');
    return this.#request(this.#pagePath('communities/' + encodeURIComponent(communityUuid) + '/posts', options), options);
  }
}
module.exports = { Client, BotError };
