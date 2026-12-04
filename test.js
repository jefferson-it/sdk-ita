'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Client, BotError } = require('./index');
const key = 'ita_bot_' + 'a'.repeat(64);
test('auth and me', async () => {
  const client = new Client({ apiKey: key, fetch: async (url, opts) => {
    assert.equal(url.pathname, '/api/bot/v1/me');
    assert.equal(opts.headers.Authorization, 'Bearer ' + key);
    assert.equal(opts.redirect, 'error');
    return Response.json({ uuid: 'id', name: 'Bot', state: 'active' });
  } });
  assert.equal((await client.me()).name, 'Bot');
  assert.equal(JSON.stringify(client).includes(key), false);
});
test('posts scope and errors', async () => {
  const id = '00000000-0000-4000-8000-000000000001';
  const client = new Client({ apiKey: key, fetch: async url => {
    assert.equal(url.pathname, '/api/bot/v1/communities/' + id + '/posts');
    return Response.json({ code: 'permission_denied', error: 'Não autorizado' }, { status: 403 });
  } });
  await assert.rejects(client.community.posts.list({ communityUuid: id }), e => e instanceof BotError && e.statusCode === 403);
  assert.throws(() => client.listPosts('../me'));
});
test('reject insecure credentials and URLs', () => {
  assert.throws(() => new Client({ apiKey: 'invalid' }));
  assert.throws(() => new Client({ apiKey: key, baseURL: 'http://example.com' }));
});

test('websocket authenticates and dispatches commands without duplicate onMessage', async () => {
 const {WebSocketServer}=require('ws');
 const server=new WebSocketServer({port:0,host:'127.0.0.1'});
 await new Promise(resolve=>server.once('listening',resolve));
 const client=new Client({apiKey:key,baseURL:'http://127.0.0.1:'+server.address().port+'/api/bot/v1/'});
 let ordinary=0,ready=false;
 try {
  await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(new Error('timeout')),5000);
   client.onError(error=>{clearTimeout(timer);reject(error);});
   client.onReady(ctx=>{assert.equal(ctx.isPrivate,false);ready=true;});
   client.onMessage(()=>ordinary++);
   client.onCommand('ping',(args,ctx)=>{
    try {assert.deepEqual(args,['test']);assert.equal(ctx.message.body,'!ping test');assert.equal(ctx.isPrivate,false);assert.equal(ordinary,0);assert.equal(ready,true);clearTimeout(timer);resolve();}
    catch(error){clearTimeout(timer);reject(error);}
   });
   server.once('connection',(socket,req)=>{
    assert.equal(req.url,'/api/bot/v1/events');assert.equal(req.headers.authorization,'Bearer '+key);
    socket.send(JSON.stringify({type:'ready',schemaVersion:1}));
    socket.send(JSON.stringify({type:'message',schemaVersion:1,eventId:'test',scope:{kind:'chat',id:'chat'},payload:{uuid:'m',body:'!ping test'}}));
   });
   client.run();
  });
 } finally {client.close();for(const socket of server.clients)socket.terminate();await new Promise(resolve=>server.close(resolve));}
});

test('duplicate stream emits one informative error and stops',async()=>{
 const http=require('node:http');
 const server=http.createServer();
 let connections=0;
 server.on('upgrade',(_req,socket)=>{connections++;socket.end('HTTP/1.1 409 Conflict\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const client=new Client({apiKey:key,baseURL:'http://127.0.0.1:'+server.address().port+'/api/bot/v1/'});
 let errors=0;
 try{
  await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(new Error('timeout')),3000);
   client.onError(err=>{errors++;assert.equal(err.code,'stream_connected');clearTimeout(timer);resolve();});
   client.run();
  });
  await new Promise(resolve=>setTimeout(resolve,1400));
  assert.equal(connections,1);assert.equal(errors,1);
 }finally{client.close();await new Promise(resolve=>server.close(resolve));}
});

test('image events, captions, and authenticated binary download', async () => {
 const {WebSocketServer}=require('ws');
 const server=new WebSocketServer({port:0,host:'127.0.0.1'});
 await new Promise(resolve=>server.once('listening',resolve));
 const chat='00000000-0000-4000-8000-000000000001', media='00000000-0000-4000-8000-000000000002';
 const bytes=Buffer.from([137,80,78,71,13,10,26,10]);
 const client=new Client({apiKey:key,baseURL:'http://127.0.0.1:'+server.address().port+'/api/bot/v1/',fetch:async(url,opts)=>{
   assert.equal(url.pathname,'/api/bot/v1/chats/'+chat+'/media/'+media);
   assert.equal(opts.headers.Authorization,'Bearer '+key);assert.equal(opts.redirect,'error');
   return new Response(bytes,{headers:{'content-type':'image/png','content-length':String(bytes.length)}});
 }});
 let seen=0, ordinary=0;
 try {
  await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(new Error('timeout')),5000);
   client.onError(error=>{clearTimeout(timer);reject(error);});
   client.onMedia(ctx=>{seen++;assert.equal(ctx.message.media.uuid,media);assert.equal(ctx.isPrivate,seen===2);});
   client.onMessage(ctx=>{ordinary++;assert.equal(ctx.message.body,'');assert.equal(ctx.isPrivate,false);});
   client.onCommand('fig',async(args,ctx)=>{
    assert.deepEqual(args,[]);assert.equal(ctx.isPrivate,true);assert.equal(seen,2);assert.equal(ordinary,1);
    assert.deepEqual(await ctx.message.media.download(),bytes);clearTimeout(timer);resolve();
   });
   server.once('connection',socket=>{
    for(const body of ['','!fig'])socket.send(JSON.stringify({type:'message',schemaVersion:1,scope:{kind:'chat',id:chat},payload:{uuid:'m',body,is_private:body==='!fig',media:{uuid:media,kind:'image',mime_type:'image/png',byte_size:bytes.length}}}));
   });
   client.run();
  });
 }finally{client.close();for(const socket of server.clients)socket.terminate();await new Promise(resolve=>server.close(resolve));}
});

test('media download refuses unauthorized and non-image responses',async()=>{
 const id='00000000-0000-4000-8000-000000000001';
 const denied=new Client({apiKey:key,fetch:async()=>Response.json({code:'permission_denied'},{status:403})});
 await assert.rejects(denied.downloadMedia(id,id),error=>error.code==='permission_denied'&&error.statusCode===403);
 const bad=new Client({apiKey:key,fetch:async()=>new Response('html',{headers:{'content-type':'text/html'}})});
 await assert.rejects(bad.downloadMedia(id,id),error=>error.code==='invalid_media');
});

test('sendSticker uploads bytes with reply and idempotency',async()=>{
 const chat='00000000-0000-4000-8000-000000000001',reply='00000000-0000-4000-8000-000000000002',request='00000000-0000-4000-8000-000000000003';
 const bytes=Buffer.from([137,80,78,71,13,10,26,10]);
 const client=new Client({apiKey:key,fetch:async(url,opts)=>{
  assert.equal(url.pathname,'/api/bot/v1/chats/'+chat+'/stickers');
  assert.equal(opts.method,'POST');assert.equal(opts.headers.Authorization,'Bearer '+key);
  assert.equal(opts.body.get('reply_to_uuid'),reply);assert.equal(opts.body.get('idempotency_key'),request);
  assert.deepEqual(Buffer.from(await opts.body.get('file').arrayBuffer()),bytes);
  return Response.json({uuid:'message',sender_bot_uuid:'bot'},{status:201});
 }});
 assert.equal((await client.sendSticker(chat,bytes,{replyToUuid:reply,idempotencyKey:request})).uuid,'message');
 await assert.rejects(client.sendSticker(chat,Buffer.alloc(0)),TypeError);
 const denied=new Client({apiKey:key,fetch:async()=>Response.json({code:'permission_denied'},{status:403})});
 await assert.rejects(denied.sendSticker(chat,bytes),e=>e.code==='permission_denied');
});


test('sendSticker accepts raw base64 and image/video data URLs, rejects malformed input',async()=>{
 const id='00000000-0000-4000-8000-000000000001';
 const bytes=Buffer.from([137,80,78,71,13,10,26,10]);
 const base64=bytes.toString('base64');
 let uploads=0;
 const client=new Client({apiKey:key,fetch:async(_,opts)=>{
  uploads++;
  assert.deepEqual(Buffer.from(await opts.body.get('file').arrayBuffer()),bytes);
  return Response.json({uuid:'message',sender_bot_uuid:'bot'},{status:201});
 }});
 for(const input of [bytes,new Uint8Array(bytes),base64,base64.replace(/=+$/,''),'data:image/png;base64,'+base64,'data:video/mp4;base64,'+base64]) await client.sendSticker(id,input);
 for(const input of ['','!!','A','AB==','AAAA=','data:text/plain;base64,'+base64,'https://example.com/image.png','A'.repeat(20*1024*1024+4)]) await assert.rejects(client.sendSticker(id,input),TypeError);
 assert.equal(uploads,6);
});

test('sendAudio accepts bytes and base64, with duration and reply',async()=>{
 const id='00000000-0000-4000-8000-000000000001';
 const bytes=Buffer.from('test audio');
 let uploads=0;
 const client=new Client({apiKey:key,fetch:async(url,opts)=>{
  uploads++;
  assert.equal(url.pathname,'/api/bot/v1/chats/'+id+'/audio');
  assert.equal(opts.headers.Authorization,'Bearer '+key);
  assert.equal(opts.body.get('reply_to_uuid'),id);
  assert.equal(opts.body.get('duration_ms'),'2000');
  assert.deepEqual(Buffer.from(await opts.body.get('file').arrayBuffer()),bytes);
  return Response.json({uuid:'message',duration_ms:2000},{status:201});
 }});
 for(const input of [bytes,bytes.toString('base64'),'data:audio/webm;codecs=opus;base64,'+bytes.toString('base64')]) {
  assert.equal((await client.sendAudio(id,input,{replyToUuid:id,durationMs:2000})).duration_ms,2000);
 }
 await assert.rejects(client.sendAudio(id,bytes,{durationMs:5}),TypeError);
 await assert.rejects(client.sendAudio(id,'data:image/png;base64,'+bytes.toString('base64')),TypeError);
 await assert.rejects(client.sendAudio(id,Buffer.alloc(10*1024*1024+1)),TypeError);
 assert.equal(uploads,3);
});

test('bot inventory and self exit contracts', async () => {
 const id='00000000-0000-4000-8000-000000000001';
 const seen=[];
 const bot=new Client({apiKey:key,fetch:async(url,opts)=>{
  assert.equal(opts.headers.Authorization,'Bearer '+key);
  seen.push([opts.method,url.pathname]);
  return Response.json(opts.method==='DELETE'?{removed:true,chats_removed:1}:{items:[{uuid:id}]});
 }});
 for(const method of ['getGroups','getCommunities','getStickers']) assert.deepEqual(await bot[method](),[{uuid:id}]);
 assert.deepEqual(await bot.exit(id,'chat'),{removed:true,chats_removed:1});
 await bot.exit(id,'community');
 assert.throws(()=>bot.exit(id,'user'),TypeError);
 assert.throws(()=>bot.exit('../me','chat'),TypeError);
 assert.deepEqual(seen,[['GET','/api/bot/v1/chats'],['GET','/api/bot/v1/communities'],['GET','/api/bot/v1/stickers'],['DELETE','/api/bot/v1/chats/'+id],['DELETE','/api/bot/v1/communities/'+id]]);
});

test('list opt-in direct chats',async()=>{
 const id='00000000-0000-4000-8000-000000000001';
 const bot=new Client({apiKey:key,fetch:async(url,opts)=>{
  assert.equal(url.pathname,'/api/bot/v1/direct-chats');
  assert.equal(opts.method,'GET');
  return Response.json({items:[{uuid:id,last_message_at:null}]});
 }});
 assert.deepEqual(await bot.getDirectChats(),[{uuid:id,last_message_at:null}]);
});

test('live command manifest publishes prefix and registered commands, including additions',async()=>{
 const {WebSocketServer}=require('ws');
 const server=new WebSocketServer({port:0,host:'127.0.0.1'});
 await new Promise(resolve=>server.once('listening',resolve));
 const lease='00000000-0000-4000-8000-000000000001';
 const calls=[];
 let complete;
 const done=new Promise(resolve=>{complete=resolve;});
 const client=new Client({apiKey:key,commandPrefix:'!!',baseURL:'http://127.0.0.1:'+server.address().port+'/api/bot/v1/',fetch:async(url,opts)=>{
   assert.equal(url.pathname,'/api/bot/v1/commands');assert.equal(opts.method,'PUT');
   assert.equal(opts.headers.Authorization,'Bearer '+key);
   calls.push(JSON.parse(opts.body));
   if(calls.length===2)complete();
   return Response.json({registered:calls.at(-1).commands.length});
 }});
 let timer;
 try{
  client.onCommand('PING',()=>{}).onCommand('echo',()=>{});
  client.onReady(()=>client.onCommand('status',()=>{}));
  server.once('connection',socket=>socket.send(JSON.stringify({type:'ready',schemaVersion:1,commandLease:lease})));
  client.run();
  await Promise.race([done,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('manifest timeout')),3000);})]);
  assert.deepEqual(calls,[{lease_uuid:lease,prefix:'!!',commands:['ping','echo']},{lease_uuid:lease,prefix:'!!',commands:['ping','echo','status']}]);
 }finally{clearTimeout(timer);client.close();for(const socket of server.clients)socket.terminate();await new Promise(resolve=>server.close(resolve));}
});


test('new media methods send only expected library reference or file',async()=>{
 const chat='00000000-0000-4000-8000-000000000001',id='00000000-0000-4000-8000-000000000002';
 const calls=[];
 const client=new Client({apiKey:'ita_bot_'+'a'.repeat(64),fetch:async(url,options)=>{
  calls.push([url.pathname,options.body]);
  return new Response(JSON.stringify({uuid:id}),{status:201});
 }});
 await client.saveAsSticker(Buffer.from([1,2,3]));
 await client.sendStickerById(chat,id,{idempotencyKey:id});
 await client.sendImage(chat,Buffer.from([1,2,3]));
 assert.equal(calls[0][0],'/api/bot/v1/stickers');
 assert.equal(calls[0][1].has('file'),true);
 assert.equal(calls[1][0],'/api/bot/v1/chats/'+chat+'/stickers');
 assert.equal(calls[1][1].get('sticker_uuid'),id);
 assert.equal(calls[1][1].has('file'),false);
 assert.equal(calls[2][0],'/api/bot/v1/chats/'+chat+'/images');
 assert.equal(calls[2][1].has('file'),true);
});

test('pagination preserves arrays and supports bounded history queries', async()=>{
 const id='00000000-0000-4000-8000-000000000001';
 const client=new Client({apiKey:key,fetch:async(url,opts)=>{
  assert.equal(url.searchParams.get('limit'),'2');
  assert.equal(url.searchParams.get('offset'),'4');
  assert.ok(opts.signal);
  return Response.json({items:[],limit:2,offset:4,next_offset:6});
 }});
 assert.equal((await client.listMessages(id,{limit:2,offset:4})).next_offset,6);
 assert.equal((await client.community.posts.list({communityUuid:id,limit:2,offset:4})).next_offset,6);
 assert.throws(()=>client.listMessages(id,{limit:101}));
 assert.throws(()=>client.listPosts(id,{offset:-1}));
});

test('extended media download validates allowed types and limits',async()=>{
 const id='00000000-0000-4000-8000-000000000001';
 for(const mime of ['audio/ogg','audio/wav','video/mp4']){
  const bytes=Buffer.from([1,2,3]);
  const c=new Client({apiKey:key,fetch:async()=>new Response(bytes,{headers:{'content-type':mime}})});
  assert.deepEqual(await c.downloadMedia(id,id),bytes);
 }
 const c=new Client({apiKey:key,fetch:async()=>new Response('x',{headers:{'content-type':'audio/ogg','content-length':String(10*1024*1024+1)}})});
 await assert.rejects(c.downloadMedia(id,id),e=>e.code==='invalid_media');
});

test('durable checkpoint waits for handler and deduplicates repeated event ids',async()=>{
 const {WebSocketServer}=require('ws');
 const server=new WebSocketServer({port:0,host:'127.0.0.1'});
 await new Promise(resolve=>server.once('listening',resolve));
 const client=new Client({apiKey:key,baseURL:'http://127.0.0.1:'+server.address().port+'/api/bot/v1/'});
 let calls=0, complete=false;
 try{
  await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(new Error('checkpoint timeout')),5000);
   client.onError(e=>{clearTimeout(timer);reject(e);});
   client.onMessage(async()=>{calls++;await new Promise(r=>setTimeout(r,30));complete=true;});
   server.once('connection',(socket,req)=>{
    try{assert.equal(req.headers['x-ita-event-replay'],'1');}catch(e){clearTimeout(timer);reject(e);return;}
    socket.send(JSON.stringify({type:'ready',schemaVersion:1,eventAck:true}));
    const frame=JSON.stringify({type:'message',schemaVersion:1,eventId:'repeat',scope:{kind:'chat',id:'chat'},payload:{uuid:'m',body:'hello'}});
    socket.send(frame);socket.send(frame);
    socket.send(JSON.stringify({type:'checkpoint',schemaVersion:1,token:'checkpoint'}));
    socket.on('message',raw=>{try{assert.deepEqual(JSON.parse(raw),{type:'ack',token:'checkpoint'});assert.equal(calls,1);assert.equal(complete,true);clearTimeout(timer);resolve();}catch(e){clearTimeout(timer);reject(e);}});
   });
   client.run();
  });
 }finally{client.close();for(const socket of server.clients)socket.terminate();await new Promise(resolve=>server.close(resolve));}
});

test('HTTP errors and cancellation retain useful status and semantics', async () => {
  const unavailable = new Client({apiKey:key,fetch:async()=>new Response('unavailable',{status:503})});
  await assert.rejects(unavailable.me(), e=>e instanceof BotError && e.code==='api_error' && e.statusCode===503);
  const limited = new Client({apiKey:key,fetch:async()=>Response.json({code:'rate_limited'},{status:429,headers:{'Retry-After':'20'}})});
  await assert.rejects(limited.me(), e=>e.statusCode===429 && e.retryAfter==='20');
  const disconnected = new Client({apiKey:key,fetch:async()=>{throw new TypeError('private network details');}});
  await assert.rejects(disconnected.me(), e=>e.code==='network_error' && !e.message.includes('private network details'));
  const controller = new AbortController();
  controller.abort();
  const cancelled = new Client({apiKey:key,fetch:async(_url,opts)=>{opts.signal.throwIfAborted();}});
  await assert.rejects(cancelled.me({signal:controller.signal}), e=>e.name==='AbortError');
});

test('community join requests: list, approval and event context',async()=>{
 const {WebSocketServer}=require('ws');
 const server=new WebSocketServer({port:0,host:'127.0.0.1'});
 await new Promise(resolve=>server.once('listening',resolve));
 const cid='00000000-0000-4000-8000-000000000001',rid='00000000-0000-4000-8000-000000000002',eid='00000000-0000-4000-8000-000000000003';
 const at='2026-12-03T12:00:00.123456Z',request={uuid:rid,user_uuid:rid,community_uuid:cid,message:'XYZ',created_at:at};
 const bot=new Client({apiKey:key,baseURL:'http://127.0.0.1:'+server.address().port+'/api/bot/v1/',fetch:async(url,opts)=>{
  if(opts.method==='GET'){assert.equal(url.pathname,'/api/bot/v1/communities/'+cid+'/join-requests');return Response.json({items:[request]});}
  assert.equal(url.pathname,'/api/bot/v1/communities/'+cid+'/join-requests/'+rid+'/approve');
  assert.deepEqual(JSON.parse(opts.body),{expected_revision:at,idempotency_key:eid});
  return Response.json({status:'accepted'});
 }});
 try{
  assert.deepEqual((await bot.community.joinRequests.list({communityUuid:cid})).items,[request]);
  assert.throws(()=>bot.approveJoinRequest(cid,rid,{expectedRevision:'invalid'}));
  await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(new Error('timeout')),3000);
   bot.onError(e=>{clearTimeout(timer);reject(e);});
   bot.onJoinRequest(async ctx=>{try{assert.equal(ctx.request.message,'XYZ');assert.equal((await ctx.approve()).status,'accepted');clearTimeout(timer);resolve();}catch(e){clearTimeout(timer);reject(e);}});
   server.once('connection',socket=>socket.send(JSON.stringify({type:'community.join_request.created',schemaVersion:1,eventId:eid,scope:{kind:'community',id:cid},payload:request})));
   bot.run();
  });
 }finally{bot.close();for(const socket of server.clients)socket.terminate();await new Promise(resolve=>server.close(resolve));}
});

test('shared community privileges are queried and applied by canonical permission code',async()=>{
 const cid='00000000-0000-4000-8000-000000000001';
 const uid='00000000-0000-4000-8000-000000000002';
 const bot=new Client({apiKey:key,fetch:async(url,opts)=>{
  if(url.pathname.endsWith('/permissions'))return Response.json({permissions:['members.warning']});
  if(url.pathname.endsWith('/operations/members.warning')){
   assert.equal(opts.method,'POST');
   assert.deepEqual(JSON.parse(opts.body),{user_uuid:uid,message:'Aviso'});
   return Response.json({status:'warned'});
  }
  if(url.pathname.endsWith('/operations/members.view')){
   assert.equal(url.searchParams.get('limit'),'10');
   return Response.json({items:[],next_offset:null});
  }
  throw new Error('unexpected route');
 }});
 assert.deepEqual((await bot.community.permissions(cid)).permissions,['members.warning']);
 assert.equal((await bot.community.operate(cid,'members.warning',{user_uuid:uid,message:'Aviso'})).status,'warned');
 assert.deepEqual((await bot.community.query(cid,'members.view',{limit:10})).items,[]);
 assert.throws(()=>bot.communityOperation(cid,'../roles',{}));
});
