"use client";
import { tr , useLang } from "@/lib/i18n";
import {useEffect,useRef,useState} from "react";
import { hasConsent } from "@/components/music/consent";
import { cleanTitle } from "@/lib/format";
import { countStep } from "@/lib/visits";
const API=process.env.NEXT_PUBLIC_MUSIC_API_URL||"";
const SUPABASE=process.env.NEXT_PUBLIC_SUPABASE_URL||"";
const ANON=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||"";
const SITE=process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY||"";
export const liveConfigured=Boolean(API);
export function sessionSlug(){return new URLSearchParams(location.search).get("session")||process.env.NEXT_PUBLIC_MUSIC_SESSION||"mel-lastman-square";}
export async function musicApi(path:string,body?:unknown,token?:string){if(!API)throw new Error("Music service not configured");const r=await fetch(API+path,body?{method:"POST",headers:{"content-type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},body:JSON.stringify(body)}:/* Never wait forever for an answer: a phone that lost its signal for a moment would stop asking. */{signal:AbortSignal.timeout?.(8000)});const d=await r.json();if(!r.ok)throw new Error(d.error||"Service unavailable");if(body)countApi(path,body as Record<string,unknown>);return cleanTitles(d);}
/** Which of the counted steps a successful call was (for the Telegram summaries). A move up uses the requests address too, but is not a new request. */
function countApi(path:string,body:Record<string,unknown>){if(path==="/api/music/search")countStep("search");else if(path==="/api/donations/checkout")countStep("support");else if(/\/requests$/.test(path)&&!body.priority_id){countStep("request");if(body.note)countStep("voice");}else if(/\/requests\/[^/]+\/note$/.test(path))countStep("voice");}
/** Song titles from YouTube, shown without "(Official Music Video)", "[Lyrics]", @handles and the like. */
function cleanTitles<T>(v:T):T{if(Array.isArray(v))return v.map(cleanTitles) as T;if(v&&typeof v==="object"){const src=v as Record<string,unknown>;const o:Record<string,unknown>={};for(const k in src){const x=src[k];o[k]=k==="title"&&typeof x==="string"&&("video_id" in src||"channel_title" in src)?cleanTitle(x):cleanTitles(x);}return o as T;}return v;}
type Turnstile={render:(el:HTMLElement,options:Record<string,unknown>)=>string;remove:(id:string)=>void;reset:(id:string)=>void};
/** Cloudflare's "are you a person" check. Quiet: shows only if Cloudflare wants a tap, in the light theme, and hides again once it passes (the pass is kept). */
export function Verification({onToken,quiet=false}:{onToken:(token:string)=>void;quiet?:boolean}){useLang();
 const ref=useRef<HTMLDivElement>(null);const [passed,setPassed]=useState(false);const callback=useRef((t:string)=>{setPassed(Boolean(t));onToken(t);});
 useEffect(()=>{callback.current=(t:string)=>{setPassed(Boolean(t));onToken(t);};},[onToken]);
 useEffect(()=>{let id:string|undefined;let disposed=false;const get=()=> (window as unknown as {turnstile?:Turnstile}).turnstile;
 if(!SITE)return;const mount=()=>{const ts=get();if(!disposed&&ts&&ref.current&&id===undefined)id=ts.render(ref.current,{sitekey:SITE,callback:(t:string)=>callback.current(t),"expired-callback":()=>callback.current(""),"error-callback":()=>callback.current(""),...(quiet?{appearance:"interaction-only",theme:"light"}:{})});};
 if(!document.querySelector('script[src^="https://challenges.cloudflare.com/turnstile/"]')){const s=document.createElement("script");s.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";s.async=true;document.head.appendChild(s);}const timer=setInterval(()=>{mount();if(id!==undefined||disposed)clearInterval(timer);},250);mount();return()=>{disposed=true;clearInterval(timer);if(id!==undefined)get()?.remove(id);};},[quiet]);
 return <div ref={ref} className={quiet&&passed?"hidden":undefined}>{!SITE?"Verification not configured":null}</div>;
}
type Queue={session:{id:string;venue:string;submissions_open:boolean;place?:string|null;place_lat?:number|null;place_lng?:number|null;place_updated_at?:string|null};songs:{id:string;title:string;channel_title:string;duration_seconds:number;status:string;started_at:string|null;public_note?:string|null;thumbnail_url?:string|null;video_id?:string|null;announcement_text?:string|null}[];defaults?:{id:string;title:string;channel_title:string;duration_seconds:number;status:string;started_at?:null;thumbnail_url?:string|null;video_id?:string|null;public_note?:null}[];history?:{id:string;title:string;channel_title:string;duration_seconds:number;finished_at:string;public_note?:string|null}[];ads?:{id:string;business_name:string;banner_url:string;destination_url:string}[];playback:{current_request_id:string|null;status:string;paused_at?:string|null}|null;songs_since_ad?:number};
type Snapshot={queue:Queue|null;error:string};
let snapshot:Snapshot={queue:null,error:""},inFlight=false;
/** Checks that failed in a row. A short gap keeps the queue on screen (and the music on); only after 6 (about 30 seconds) does the page say it is unavailable. */
let missed=0;
const listeners=new Set<(s:Snapshot)=>void>();
let timer:ReturnType<typeof setInterval>|undefined;
let socket:WebSocket|null=null, heartbeat:ReturnType<typeof setInterval>|undefined, subscribedSession="";
function disconnect(){clearInterval(heartbeat);const old=socket;socket=null;subscribedSession="";old?.close();}
function connect(id:string){if(!SUPABASE||!ANON||!id||!listeners.size||subscribedSession===id&&socket)return;disconnect();try{const u=new URL("/realtime/v1/websocket",SUPABASE);u.protocol="wss:";u.searchParams.set("apikey",ANON);u.searchParams.set("vsn","1.0.0");const ws=new WebSocket(u);socket=ws;subscribedSession=id;let ref=0;const send=(topic:string,event:string,payload:unknown)=>{if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify({topic,event,payload,ref:String(++ref)}));};ws.onopen=()=>{send("realtime:kinsmusic:"+id,"phx_join",{config:{broadcast:{self:false},presence:{key:""},postgres_changes:["song_requests","playback_state"].map(table=>({event:"*",schema:"kinsmusic",table,filter:"session_id=eq."+id}))},access_token:ANON});heartbeat=setInterval(()=>send("phoenix","heartbeat",{}),25000);};ws.onmessage=e=>{try{const msg=JSON.parse(e.data);if(msg.event==="postgres_changes")void refresh();}catch{}};ws.onclose=()=>{if(socket===ws){clearInterval(heartbeat);socket=null;subscribedSession="";}};ws.onerror=()=>ws.close();}catch{disconnect();}}

let lastJson="";
/** How far this phone's clock is from the server's, so every phone plays the same second of a song. */
let serverSkew=0;
export function serverNow(){return Date.now()+serverSkew;}
/** Asks for the queue again right away (for example when a song ends). */
export function refreshQueue(){void refresh();}
/** While this phone is playing the music, keep checking the queue even when the page is in the background, so the next song is ready. */
let alwaysPoll=false;
export function setAlwaysPoll(on:boolean){alwaysPoll=on;}
// Nothing from YouTube (the queue's titles and pictures) loads until the guest accepts the Privacy Policy and Terms.
if(typeof window!=="undefined")window.addEventListener("kinsmusic:consent",()=>{if(hasConsent())void refresh();});
async function refresh(){if(!API||inFlight||!listeners.size||!hasConsent())return;inFlight=true;const before=snapshot;try{const sent=Date.now();const q=await musicApi("/api/sessions/"+encodeURIComponent(sessionSlug())+"/queue");if(typeof q?.now==="string"){const t=Date.parse(q.now);if(Number.isFinite(t))serverSkew=t-(sent+Date.now())/2;delete q.now;}missed=0;snapshot={queue:q,error:""};if(snapshot.queue?.session.id)connect(snapshot.queue.session.id);}catch(e){missed+=1;if(!before.queue||missed>=6)snapshot={queue:null,error:e instanceof Error?e.message:"Unavailable"};}finally{inFlight=false;const json=JSON.stringify(snapshot);if(json===lastJson){snapshot=before;}else{lastJson=json;for(const fn of listeners)fn(snapshot);}}}
export function useLiveQueue(){const [value,setValue]=useState<Snapshot>({queue:null,error:""});useEffect(()=>{if(!API)return;listeners.add(setValue);setValue(snapshot);if(listeners.size===1){void refresh();timer=setInterval(()=>{if(!document.hidden||alwaysPoll)void refresh();},5000);window.addEventListener("focus",refresh);}return()=>{listeners.delete(setValue);if(!listeners.size){clearInterval(timer);disconnect();window.removeEventListener("focus",refresh);}};},[]);return value;}
export function guestId(){try{let id=localStorage.getItem("kinsmusic_guest");if(!id){id=crypto.randomUUID();localStorage.setItem("kinsmusic_guest",id);}return id;}catch{return crypto.randomUUID();}}

export function useGuestAccount(){
 const [token,setToken]=useState("");
 useEffect(()=>{try{const hash=new URLSearchParams(location.hash.slice(1));const incoming=hash.get("access_token");if(incoming){sessionStorage.setItem("kinsmusic_guest_token",incoming);localStorage.setItem("kinsmusic_signed_up","1");history.replaceState(null,"",location.pathname+location.search);}setToken(incoming||sessionStorage.getItem("kinsmusic_guest_token")||"");}catch{}},[]);
 function signIn(){if(!SUPABASE)return;const url=new URL("/auth/v1/authorize",SUPABASE);url.searchParams.set("provider","google");url.searchParams.set("redirect_to",location.href.split("#")[0]);location.assign(url.toString());}
 function signOut(){try{sessionStorage.removeItem("kinsmusic_guest_token");}catch{}setToken("");}
 return {token,signIn,signOut,configured:Boolean(SUPABASE&&ANON)};
}

const MINE="kinsmusic_my_requests";
/** Remembers a request this phone sent, so the queue can mark it as the guest's own. */
const VOICES="kinsmusic_my_voices";
const MOVED="kinsmusic_moved_up";
const PENDING_MOVE="kinsmusic_pending_move_up";
/** Remembers the voice message a guest sent with a request, so they can see it while it is reviewed. */
export function rememberVoice(id:string,text:string){try{const map=JSON.parse(localStorage.getItem(VOICES)||"{}") as Record<string,string>;map[id]=text;localStorage.setItem(VOICES,JSON.stringify(map));window.dispatchEvent(new Event(MINE));}catch{}}
export function rememberRequest(id:string){try{const list=JSON.parse(localStorage.getItem(MINE)||"[]") as string[];if(!list.includes(id))list.push(id);localStorage.setItem(MINE,JSON.stringify(list.slice(-20)));window.dispatchEvent(new Event(MINE));}catch{}}
/** The guest's own requests on this phone, and moving one of them up after the partner banners. */
export function useMyRequests(){
 const account=useGuestAccount();
 const [mine,setMine]=useState<string[]>([]);const [voices,setVoices]=useState<Record<string,string>>({});const [moved,setMoved]=useState<string[]>([]);const [moveUpLeft,setMoveUpLeft]=useState<number|null>(null);const [token,setToken]=useState("");const [round,setRound]=useState(0);const tokenRef=useRef("");
 useEffect(()=>{const read=()=>{try{setMine(JSON.parse(localStorage.getItem(MINE)||"[]"));setVoices(JSON.parse(localStorage.getItem(VOICES)||"{}"));setMoved(JSON.parse(localStorage.getItem(MOVED)||"[]"));}catch{}};read();window.addEventListener(MINE,read);return()=>window.removeEventListener(MINE,read);},[]);
 useEffect(()=>{tokenRef.current=token;},[token]);
 // Signed in: today's free move ups, counted on the server.
 useEffect(()=>{if(!account.token||!API)return;musicApi("/api/extras/allowance",{guest_id:guestId()},account.token).then(d=>setMoveUpLeft(typeof d.move_up_left==="number"?d.move_up_left:0)).catch(()=>setMoveUpLeft(0));},[account.token]);
 function markMoved(id:string){try{const list=JSON.parse(localStorage.getItem(MOVED)||"[]") as string[];if(!list.includes(id))list.push(id);localStorage.setItem(MOVED,JSON.stringify(list.slice(-20)));window.dispatchEvent(new Event(MINE));}catch{}}
 async function moveUp(id:string,session?:string,check?:string){if(check)tokenRef.current=check;if(!tokenRef.current)throw new Error(tr("common.oneMoment"));try{await musicApi("/api/sessions/"+encodeURIComponent(sessionSlug())+"/requests",{priority_id:id,token:tokenRef.current,guest_id:guestId(),...(session?{priority_session:session}:{})},account.token||undefined);markMoved(id);if(!session)setMoveUpLeft(v=>v===null?v:Math.max(0,v-1));void refresh();}finally{setToken("");setRound(v=>v+1);}}
 // Paying $1 for a move up: Stripe's page, then back here, where the move up is finished.
 async function payMoveUp(id:string,check=""){sessionStorage.setItem(PENDING_MOVE,id);const d=await musicApi("/api/priority/checkout",{priority_id:id,guest_id:guestId(),return_url:location.href.split("#")[0],token:check},account.token||undefined);location.assign(d.url);}
 useEffect(()=>{try{const url=new URL(location.href);const paid=url.searchParams.get("priority_session");const id=sessionStorage.getItem(PENDING_MOVE);if(!paid||!id)return;url.searchParams.delete("priority_session");history.replaceState(null,"",url.pathname+url.search);sessionStorage.removeItem(PENDING_MOVE);const tryMove=()=>{if(tokenRef.current)void moveUp(id,paid).catch(()=>{});else setTimeout(tryMove,300);};tryMove();}catch{}
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 return {mine,voices,moved,moveUp,payMoveUp,moveUpLeft,signedIn:Boolean(account.token),signIn:account.signIn,verification:API?<Verification key={round} quiet onToken={setToken}/>:null};
}
