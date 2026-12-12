/// <reference types="node" />
export interface BotIdentity { uuid: string; name: string; state: 'active'; bio?: string; photo_url?: string }
export interface Post { uuid: string; type: string; title: string; summary: string; body: string; updated_at: string; published_at: string | null }
export interface Page<T> { items: T[]; limit?: number; offset?: number; next_offset?: number | null }
export interface PostList extends Page<Post> { limit: number }
export interface HistoryMessage { uuid: string; sender_uuid: string; body: string; sent_at: string }
export interface BotGroup { uuid:string; name:string; community_uuid:string; bot_admin:boolean; read_messages:boolean; send_messages:boolean }
export interface BotCommunity { uuid:string; name:string; slug:string; photo_url:string; posts_read:boolean; moderate_posts:boolean; read_join_requests?:boolean; approve_join_requests?:boolean; permissions?:BotCommunityPermission[]; chat_count:number }
export interface BotSticker { uuid:string; mime_type:string; byte_size:number; width:number; height:number; created_at:string }
export interface BotExitResult { removed:boolean; chats_removed:number }
export interface RequestOptions { signal?: AbortSignal }
export interface PageOptions extends RequestOptions { limit?: number; offset?: number }
export interface ClientOptions { apiKey: string; baseURL?: string; fetch?: typeof globalThis.fetch; commandPrefix?: string; replaceConnection?: boolean; retryStreamConflict?: boolean; durableEvents?: boolean }
export class BotError extends Error { code: string; statusCode: number; retryAfter?: string; retryAfterMs?: number; scope?: 'individual'|'collective'|'both'; constructor(message: string, code: string, statusCode: number); }
export interface EventContext<T=unknown> { eventId: string; scope:{kind:'chat'|'community';id:string}; payload:T; occurredAt:string; readonly isPrivate:boolean }
export interface BotMedia { uuid:string; kind:'image'|'gif'|'audio'|'sticker'; duration_ms?:number; mime_type:string; width?:number; height?:number; byte_size:number; caption?:string; download(options?:RequestOptions):Promise<Buffer> }
export interface BotMessage { uuid:string;conversation_uuid:string;sender_uuid:string;body:string;sent_at:string;is_private?:boolean;reply_to_uuid?:string|null;media?:BotMedia }
export interface StickerOptions extends RequestOptions { idempotencyKey?:string; replyToUuid?:string }
export interface AudioOptions extends StickerOptions { durationMs?:number }
export interface AudioResult { uuid:string; sender_bot_uuid:string; media_uuid?:string; duration_ms?:number }
export interface ImageResult { uuid:string; sender_bot_uuid:string; media_uuid?:string }
export interface StickerResult { uuid:string; sender_bot_uuid:string; media_uuid?:string; sticker_uuid?:string }
export type ChatStatus = 'thinking'|'typing'|'idle';
export interface ChatStatusResult {state:ChatStatus;expires_in_ms:number}
export interface MessageContext extends EventContext<BotMessage> { message:BotMessage; setStatus(state:ChatStatus,options?:RequestOptions):Promise<ChatStatusResult>; replyStickerById(sticker:string,options?:StickerOptions):Promise<StickerResult>; replyImage(bytes:Uint8Array | string,options?:StickerOptions):Promise<ImageResult>; replyAudio(bytes:Uint8Array | string,options?:AudioOptions):Promise<AudioResult>; replySticker(bytes:Uint8Array | string,options?:StickerOptions):Promise<StickerResult>; reply(content:string, options?: RequestOptions & {idempotencyKey?:string}):Promise<{uuid:string}> }
export interface MemberRoles {user_uuid:string;global_role:string;community_uuid?:string;community_role:string|null;custom_roles:{uuid:string;name:string}[]}
export type BotCommunityPermission = 'members.roles.read'|'posts.media.read'|'comments.read'|'comments.write'|'posts.react'|'posts.read'|'posts.disable'|'posts.enable'|'posts.review'|'posts.pin'|'posts.feature'|'posts.unfeature'|'posts.feature_order'|'posts.warning'|'posts.notify'|'members.view'|'members.tags'|'members.warning'|'members.ban'|'members.unban'|'members.mute'|'members.unmute'|'members.join_requests.read'|'members.join_requests.approve'|'categories.create'|'categories.delete'|'categories.remove_posts'|'history.view'|'chats.disable'|'chats.enable'|'chats.feature'|'chats.unfeature'|'chats.notify'|'chats.warning'|'messages.delete'|'messages.warning'|'polls.close';
export interface CommunityPermissionResult { permissions: BotCommunityPermission[] }
export interface CommunityOperationInputs {
 'members.warning':{user_uuid:string;message:string};
 'members.ban':{user_uuid:string;reason:string};
 'members.unban':{user_uuid:string;reason?:string};
 'members.mute':{user_uuid:string;reason:string;duration:string};
 'members.unmute':{user_uuid:string;reason?:string};
 'members.tags':{user_uuid:string;action:'add'|'update'|'remove';tag_uuid?:string;name?:string;background?:string;transparent_background?:boolean};
 'posts.pin':{post_uuid:string;pinned:boolean};
 'posts.feature':{post_uuid:string;duration:'1'|'2'|'3'|'4'};
 'posts.unfeature':{post_uuid:string;reason?:string};
 'posts.feature_order':{items:{post_uuid:string;position:number}[]};
 'posts.warning':{post_uuid:string;user_uuid:string;message:string};
 'posts.notify':{post_uuid:string;title?:string;body:string};
 'categories.create':{name:string;icon?:string;caption?:string};
 'categories.delete':{uuid:string};
 'categories.remove_posts':{uuid:string};
 'chats.disable':{conversation_uuid:string;reason:string};
 'chats.enable':{conversation_uuid:string};
 'chats.feature':{conversation_uuid:string;duration:string};
 'chats.unfeature':{conversation_uuid:string;reason:string};
 'chats.notify':{conversation_uuid:string;title?:string;body:string};
 'chats.warning':{conversation_uuid:string;user_uuid:string;message:string};
 'messages.delete':{message_uuid:string;reason:string};
 'messages.warning':{message_uuid:string;user_uuid:string;message:string};
 'polls.close':{post_uuid:string};
}
export interface CommunityMemberRecord {uuid:string;username:string;role:string;status:string;joined_at:string;muted:boolean}
export interface CommunityHistoryRecord {uuid:string;actor_uuid:string;target_uuid:string;target_type:string;action:string;created_at:string}
export interface CommunityQueryResults {'members.view':CommunityMemberRecord;'history.view':CommunityHistoryRecord}
export interface JoinRequest { uuid:string; user_uuid:string; community_uuid:string; message:string; created_at:string }
export interface JoinApprovalOptions extends RequestOptions { expectedRevision:string; idempotencyKey?:string }
export interface JoinApprovalResult { status:'accepted'|'already_applied' }
export interface JoinRequestContext extends EventContext<JoinRequest> { request:JoinRequest; approve(options?:RequestOptions & {idempotencyKey?:string}):Promise<JoinApprovalResult> }
export interface PostContext extends EventContext<Post> { post:Post }
export class Client {
  constructor(options: ClientOptions);
  on(type:string,handler:(ctx:EventContext)=>unknown):this;
  onMedia(handler:(ctx:MessageContext & {message:BotMessage & {media:BotMedia}})=>unknown):this;
  onAudio(handler:(ctx:MessageContext & {message:BotMessage & {media:BotMedia & {kind:'audio'}}})=>unknown):this;
  onSticker(handler:(ctx:MessageContext & {message:BotMessage & {media:BotMedia & {kind:'sticker'}}})=>unknown):this;
  onMessage(handler:(ctx:MessageContext)=>unknown):this;
  onCommand(name:string,handler:(args:string[],ctx:MessageContext)=>unknown):this;
  onJoinRequest(handler:(ctx:JoinRequestContext)=>unknown):this;
  onPostCreated(handler:(ctx:PostContext)=>unknown):this;
  onPostUpdated(handler:(ctx:PostContext)=>unknown):this;
  onPostDeleted(handler:(ctx:EventContext<{uuid:string;community_uuid:string}>)=>unknown):this;
  onReady(handler:(ctx:EventContext)=>unknown):this;
  onDisconnect(handler:(event:{code:number})=>unknown):this;
  onError(handler:(error:Error)=>unknown):this;
  run():void;
  close():void;
  getDirectChats(options?:PageOptions):Promise<{uuid:string;last_message_at:string|null}[]>;
  listDirectChats(options?:PageOptions):Promise<Page<{uuid:string;last_message_at:string|null}>>;
  getGroups(options?:PageOptions):Promise<BotGroup[]>;
  listGroups(options?:PageOptions):Promise<Page<BotGroup>>;
  getCommunities(options?:PageOptions):Promise<BotCommunity[]>;
  listCommunities(options?:PageOptions):Promise<Page<BotCommunity>>;
  getStickers(options?:PageOptions):Promise<BotSticker[]>;
  listStickers(options?:PageOptions):Promise<Page<BotSticker>>;
  exit(uuid:string,type:'community'|'chat',options?:RequestOptions):Promise<BotExitResult>;
  me(options?: RequestOptions): Promise<BotIdentity>;
  downloadMedia(chat:string,media:string,options?:RequestOptions):Promise<Buffer>;
  listMessages(chat: string, options?: PageOptions): Promise<Page<HistoryMessage>>;
  sendAudio(chat:string,bytes:Uint8Array | string,options?:AudioOptions):Promise<AudioResult>;
  sendSticker(chat:string,bytes:Uint8Array | string,options?:StickerOptions):Promise<StickerResult>;
  sendStickerById(chat:string,sticker:string,options?:StickerOptions):Promise<StickerResult>;
  saveAsSticker(bytes:Uint8Array | string,options?:RequestOptions):Promise<Omit<BotSticker,'created_at'>>;
  sendImage(chat:string,bytes:Uint8Array | string,options?:StickerOptions):Promise<ImageResult>;
  lookupSupport(chat:string,message:string,kind:'plus'|'communities'|'mail_command'|'suggestion_command'|'secret_comment_lookup'|'secret_comment_publish',query?:string,options?:RequestOptions):Promise<{status?:string;uuid?:string;matches?:{uuid:string;title:string}[];post?:{uuid:string;type:string;title:string;summary:string;body:string;revision:string};submitted?:boolean;suggestion_id?:string;sent?:boolean;entries?:{name:string;mine:boolean;opened:boolean;mode:string}[];items?:{name:string;slug:string;member_count:number}[];monthly_cents?:number;monthly_rubies?:number;cash_bonus_rubies?:number;auto_renew?:boolean}>;
  markMessageRead(chat:string,message:string,options?:RequestOptions):Promise<{read:boolean}>;
  setChatStatus(chat:string,state:ChatStatus,options?:RequestOptions):Promise<ChatStatusResult>;
  sendMessage(chat:string,content:string,options?:RequestOptions & {idempotencyKey?:string;replyToUuid?:string}):Promise<{uuid:string;sender_bot_uuid?:string}>;
  kickMember(chat:string,user:string,options:RequestOptions & {reason:string;idempotencyKey?:string}):Promise<{removed:boolean}>;
  postAction(community:string,post:string,action:'disable'|'enable'|'review',options:RequestOptions & {reason:string;expectedRevision:string;idempotencyKey?:string}):Promise<{status:string}>;

  getMemberRoles(communityUuid:string,userUuid:string,options?:RequestOptions):Promise<MemberRoles>;
  getChatMemberRoles(chatUuid:string,userUuid:string,options?:RequestOptions):Promise<MemberRoles>;
  getCommunityPermissions(communityUuid:string,options?:RequestOptions):Promise<CommunityPermissionResult>;
  communityOperation<K extends keyof CommunityOperationInputs>(communityUuid:string,permission:K,input:CommunityOperationInputs[K],options?:RequestOptions):Promise<Record<string,unknown>>;
  communityQuery<K extends keyof CommunityQueryResults>(communityUuid:string,permission:K,options?:PageOptions):Promise<Page<CommunityQueryResults[K]>>;
  listJoinRequests(communityUuid:string,options?:PageOptions):Promise<Page<JoinRequest>>;
  approveJoinRequest(communityUuid:string,requestUuid:string,options:JoinApprovalOptions):Promise<JoinApprovalResult>;
  listPosts(communityUuid: string, options?: PageOptions): Promise<PostList>;
  /** Exclusive to Guaraná credentials with official.posts.read; other bots receive HTTP 403. */
  readonly official: {
    readonly posts: {
      list(options?: PageOptions): Promise<PostList>;
      get(postUuid:string, options?:RequestOptions):Promise<Post>;
      listMedia(postUuid:string, options?:RequestOptions):Promise<{items:OfficialPostMedia[]}>;
      downloadMedia(postUuid:string, mediaUuid:string, options?:RequestOptions):Promise<Buffer>;
      listComments(postUuid:string, options?:PageOptions):Promise<Page<OfficialComment>>;
    };
    readonly reports: { submit(postUuid:string, options:RequestOptions & {category:ReportCategory;reason:string;expectedRevision:string}):Promise<{uuid:string;status:'pending'|'already_submitted'}> };
    readonly presence: { heartbeat(options?:RequestOptions):Promise<{ok:boolean;expires_in:number}>; setEmotion(state:'online'|'busy'|'onDuty', emotion:string, options?:RequestOptions):Promise<{ok:boolean}> };
    readonly commentDrafts: {
      claim(options?:RequestOptions):Promise<{job:null|{uuid:string;lease:string;tone:'natural'|'humorado'|'acolhedor'|'institucional';instruction:string;post:{uuid:string;type:string;title:string;summary:string;body?:string;revision:string}}}>;
      finish(id:string,lease:string,content:string,options?:RequestOptions):Promise<{status:'ready'|'failed'}>;
    };
    readonly mentions: {activity(parentUuid:string,options?:RequestOptions & {lease?:string}):Promise<{active:boolean;lease?:string}>;list(options?:RequestOptions):Promise<{items:{post_uuid:string;parent_uuid:string;type:string;title:string;summary:string;body:string;mention:string}[]}>};
    readonly interactions: { comment(postUuid:string, content:string, options?:RequestOptions & {parentUuid?:string;idempotencyKey?:string;mentionOnly?:boolean}):Promise<{uuid:string;status:'created'|'already_created'}> };
    readonly events: { poll(options?:RequestOptions & {cursor?:string}):Promise<{items:{event_id:string;type:'post.created'|'post.updated';post_uuid:string;occurred_at:string}[];next_cursor:string}> };
    readonly faq: { list(options?:RequestOptions & {language?:'pt'|'pt-BR'|'en'|'en-US'|'es'|'es-419'}):Promise<{items:OfficialFAQItem[]}> };
  };
  getPost(communityUuid:string, postUuid:string, options?:RequestOptions):Promise<Post>;
  listPostMedia(communityUuid:string,postUuid:string,options?:RequestOptions):Promise<{items:OfficialPostMedia[]}>;
  downloadPostMedia(communityUuid:string,postUuid:string,mediaUuid:string,options?:RequestOptions):Promise<Buffer>;
  listComments(communityUuid:string,postUuid:string,options?:PageOptions):Promise<Page<OfficialComment>>;
  commentPost(communityUuid:string,postUuid:string,content:string,options?:BotCommentOptions):Promise<BotCommentResult>;
  replyComment(communityUuid:string,postUuid:string,parentUuid:string,content:string,options?:BotCommentOptions):Promise<BotCommentResult>;
  reactToPost(communityUuid:string,postUuid:string,value:string,options?:RequestOptions):Promise<{value:string}>;
  removeReaction(communityUuid:string,postUuid:string,options?:RequestOptions):Promise<{value:string}>;
  pollCommentEvents(communityUuid:string,options?:RequestOptions & {cursor?:string}):Promise<BotCommentEventsPage>;
  readonly community: { members:{roles(options:RequestOptions & {communityUuid:string;userUuid:string}):Promise<MemberRoles>}; permissions:Client["getCommunityPermissions"]; operate:Client["communityOperation"]; query:Client["communityQuery"]; posts: { list(options: PageOptions & { communityUuid: string }): Promise<PostList>; get(options: RequestOptions & {communityUuid:string;postUuid:string}):Promise<Post>; listMedia(options:RequestOptions & {communityUuid:string;postUuid:string}):Promise<{items:OfficialPostMedia[]}>; downloadMedia(options:RequestOptions & {communityUuid:string;postUuid:string;mediaUuid:string}):Promise<Buffer>; listComments(options:PageOptions & {communityUuid:string;postUuid:string}):Promise<Page<OfficialComment>>; comment(options:BotCommentOptions & {communityUuid:string;postUuid:string;content:string}):Promise<BotCommentResult>; react(options:RequestOptions & {communityUuid:string;postUuid:string;value:string}):Promise<{value:string}> }; commentEvents:{poll(options:RequestOptions & {communityUuid:string;cursor?:string}):Promise<BotCommentEventsPage>}; joinRequests:{list(options:PageOptions & {communityUuid:string}):Promise<Page<JoinRequest>>; approve(options:JoinApprovalOptions & {communityUuid:string;requestUuid:string}):Promise<JoinApprovalResult>} };
}

export interface OfficialPostMedia {uuid:string;mime_type:'image/png'|'image/jpeg'|'image/webp'|'image/gif';size_bytes:number;width:number|null;height:number|null}
export interface OfficialComment {uuid:string;parent_uuid:string|null;content:string;created_at:string;updated_at:string}
export type ReportCategory = 'spam'|'harassment'|'hate_speech'|'sexual_content'|'violence'|'copyright'|'child_safety'|'grooming'|'inappropriate'|'misinformation'|'other';
export interface OfficialFAQItem {id:string;category:string;question:string;answer:string}

export interface BotCommentOptions extends RequestOptions {parentUuid?:string;idempotencyKey?:string}
export interface BotCommentResult {uuid:string;status:'created'|'already_created'}
export interface BotCommentEventsPage {items:{event_id:string;type:'comment.created';post_uuid:string;comment_uuid:string;occurred_at:string}[];next_cursor:string}
