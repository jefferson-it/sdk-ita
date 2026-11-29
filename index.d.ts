/// <reference types="node" />
export interface BotIdentity { uuid: string; name: string; state: 'active'; bio?: string; photo_url?: string }
export interface Post { uuid: string; type: string; title: string; summary: string; body: string; updated_at: string; published_at: string | null }
export interface PostList { items: Post[]; limit: number }
export interface BotGroup { uuid:string; name:string; community_uuid:string; bot_admin:boolean; read_messages:boolean; send_messages:boolean }
export interface BotCommunity { uuid:string; name:string; slug:string; photo_url:string; posts_read:boolean; moderate_posts:boolean; chat_count:number }
export interface BotSticker { uuid:string; mime_type:string; byte_size:number; width:number; height:number; created_at:string }
export interface BotExitResult { removed:boolean; chats_removed:number }
export interface RequestOptions { signal?: AbortSignal }
export interface ClientOptions { apiKey: string; baseURL?: string; fetch?: typeof globalThis.fetch; commandPrefix?: string; replaceConnection?: boolean }
export class BotError extends Error { code: string; statusCode: number; constructor(message: string, code: string, statusCode: number); }
export interface EventContext<T=unknown> { eventId: string; scope:{kind:'chat'|'community';id:string}; payload:T; occurredAt:string; readonly isPrivate:boolean }
export interface BotMedia { uuid:string; kind:'image'|'gif'; mime_type:string; width?:number; height?:number; byte_size:number; caption?:string; download(options?:RequestOptions):Promise<Buffer> }
export interface BotMessage { uuid:string;conversation_uuid:string;sender_uuid:string;body:string;sent_at:string;is_private?:boolean;reply_to_uuid?:string|null;media?:BotMedia }
export interface StickerOptions extends RequestOptions { idempotencyKey?:string; replyToUuid?:string }
export interface AudioOptions extends StickerOptions { durationMs?:number }
export interface AudioResult { uuid:string; sender_bot_uuid:string; media_uuid?:string; duration_ms?:number }
export interface StickerResult { uuid:string; sender_bot_uuid:string; media_uuid?:string; sticker_uuid?:string }
export interface MessageContext extends EventContext<BotMessage> { message:BotMessage; replyAudio(bytes:Uint8Array | string,options?:AudioOptions):Promise<AudioResult>; replySticker(bytes:Uint8Array | string,options?:StickerOptions):Promise<StickerResult>; reply(content:string, options?: RequestOptions & {idempotencyKey?:string}):Promise<{uuid:string}> }
export interface PostContext extends EventContext<Post> { post:Post }
export class Client {
  constructor(options: ClientOptions);
  on(type:string,handler:(ctx:EventContext)=>unknown):this;
  onMedia(handler:(ctx:MessageContext & {message:BotMessage & {media:BotMedia}})=>unknown):this;
  onMessage(handler:(ctx:MessageContext)=>unknown):this;
  onCommand(name:string,handler:(args:string[],ctx:MessageContext)=>unknown):this;
  onPostCreated(handler:(ctx:PostContext)=>unknown):this;
  onPostUpdated(handler:(ctx:PostContext)=>unknown):this;
  onPostDeleted(handler:(ctx:EventContext<{uuid:string;community_uuid:string}>)=>unknown):this;
  onReady(handler:(ctx:EventContext)=>unknown):this;
  onError(handler:(error:Error)=>unknown):this;
  run():void;
  close():void;
  getDirectChats(options?:RequestOptions):Promise<{uuid:string;last_message_at:string|null}[]>;
  getGroups(options?:RequestOptions):Promise<BotGroup[]>;
  getCommunities(options?:RequestOptions):Promise<BotCommunity[]>;
  getStickers(options?:RequestOptions):Promise<BotSticker[]>;
  exit(uuid:string,type:'community'|'chat',options?:RequestOptions):Promise<BotExitResult>;
  me(options?: RequestOptions): Promise<BotIdentity>;
  downloadMedia(chat:string,media:string,options?:RequestOptions):Promise<Buffer>;
  listMessages(chat: string, options?: RequestOptions): Promise<{items:{uuid:string;sender_uuid:string;body:string;sent_at:string}[]}>;
  sendAudio(chat:string,bytes:Uint8Array | string,options?:AudioOptions):Promise<AudioResult>;
  sendSticker(chat:string,bytes:Uint8Array | string,options?:StickerOptions):Promise<StickerResult>;
  sendMessage(chat:string,content:string,options?:RequestOptions & {idempotencyKey?:string;replyToUuid?:string}):Promise<{uuid:string;sender_bot_uuid?:string}>;
  kickMember(chat:string,user:string,options:RequestOptions & {reason:string;idempotencyKey?:string}):Promise<{removed:boolean}>;
  postAction(community:string,post:string,action:'disable'|'enable'|'review',options:RequestOptions & {reason:string;expectedRevision:string;idempotencyKey?:string}):Promise<{status:string}>;

  listPosts(communityUuid: string, options?: RequestOptions): Promise<PostList>;
  readonly community: { posts: { list(options: RequestOptions & { communityUuid: string }): Promise<PostList> } };
}
