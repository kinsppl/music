"use client";
import {useEffect,useRef,useState} from "react";
const API=process.env.NEXT_PUBLIC_MUSIC_API_URL||"";
const SUPABASE=process.env.NEXT_PUBLIC_SUPABASE_URL||"";
const ANON=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||"";
const SITE=process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY||"";
export const liveConfigured=Boolean(API);
export function sessionSlug(){return new URLSearchParams(location.search).get("session")||process.env.NEXT_PUBLIC_MUSIC_SESSION||"mel-lastman-square";}
export async function musicApi(path:string,body?:unknown,token?:string){if(!API)throw new Error("Music service not configured");const r=await fetch(API+path,body?{method:"POST",headers:{"content-type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},body:JSON.stringify(body)}:undefined);const d=await r.json();if(!r.ok)throw new Error(d.error||"Service unavailable");return d;}
type Turnstile={render:(el:HTMLElement,options:Record<string,unknown>)=>string;remove:(id:string)=>void;reset:(id:string)=>void};
export function Verification({onToken}:{onToken:(token:string)=>void}){
 const ref=useRef<HTMLDivElement>(null);const callback=useRef(onToken);
 useEffect(()=>{callback.current=onToken;},[onToken]);
 useEffect(()=>{let id:string|undefined;let disposed=false;const get=()=> (window as unknown as {turnstile?:Turnstile}).turnstile;
 if(!SITE)return;const mount=()=>{const ts=get();if(!disposed&&ts&&ref.current&&id===undefined)id=ts.render(ref.current,{sitekey:SITE,callback:(t:string)=>callback.current(t),"expired-callback":()=>callback.current(""),"error-callback":()=>callback.current("")});};
 if(!document.querySelector('script[src^="https://challenges.cloudflare.com/turnstile/"]')){const s=document.createElement("script");s.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";s.async=true;document.head.appendChild(s);}mount();const timer=setInterval(mount,250);return()=>{disposed=true;clearInterval(timer);if(id!==undefined)get()?.remove(id);};},[]);
 return <div ref={ref}>{!SITE?"Verification not configured":null}</div>;
}
type Queue={session:{id:string;venue:string;submissions_open:boolean};songs:{id:string;title:string;channel_title:string;duration_seconds:number;status:string;started_at:string|null;public_note?:string|null}[];history?:{id:string;title:string;channel_title:string;duration_seconds:number;finished_at:string;public_note?:string|null}[];ads?:{id:string;business_name:string;banner_url:string;destination_url:string}[];playback:{current_request_id:string|null;status:string}|null};
type Snapshot={queue:Queue|null;error:string};
let snapshot:Snapshot={queue:null,error:""},inFlight=false;
const listeners=new Set<(s:Snapshot)=>void>();
let timer:ReturnType<typeof setInterval>|undefined;
let socket:WebSocket|null=null, heartbeat:ReturnType<typeof setInterval>|undefined, subscribedSession="";
function disconnect(){clearInterval(heartbeat);const old=socket;socket=null;subscribedSession="";old?.close();}
function connect(id:string){if(!SUPABASE||!ANON||!id||!listeners.size||subscribedSession===id&&socket)return;disconnect();try{const u=new URL("/realtime/v1/websocket",SUPABASE);u.protocol="wss:";u.searchParams.set("apikey",ANON);u.searchParams.set("vsn","1.0.0");const ws=new WebSocket(u);socket=ws;subscribedSession=id;let ref=0;const send=(topic:string,event:string,payload:unknown)=>{if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify({topic,event,payload,ref:String(++ref)}));};ws.onopen=()=>{send("realtime:kinsmusic:"+id,"phx_join",{config:{broadcast:{self:false},presence:{key:""},postgres_changes:["song_requests","playback_state"].map(table=>({event:"*",schema:"kinsmusic",table,filter:"session_id=eq."+id}))},access_token:ANON});heartbeat=setInterval(()=>send("phoenix","heartbeat",{}),25000);};ws.onmessage=e=>{try{const msg=JSON.parse(e.data);if(msg.event==="postgres_changes")void refresh();}catch{}};ws.onclose=()=>{if(socket===ws){clearInterval(heartbeat);socket=null;subscribedSession="";}};ws.onerror=()=>ws.close();}catch{disconnect();}}

async function refresh(){if(!API||inFlight||!listeners.size)return;inFlight=true;try{snapshot={queue:await musicApi("/api/sessions/"+encodeURIComponent(sessionSlug())+"/queue"),error:""};if(snapshot.queue?.session.id)connect(snapshot.queue.session.id);}catch(e){snapshot={queue:null,error:e instanceof Error?e.message:"Unavailable"};}finally{inFlight=false;for(const fn of listeners)fn(snapshot);}}
export function useLiveQueue(){const [value,setValue]=useState<Snapshot>({queue:null,error:""});useEffect(()=>{if(!API)return;listeners.add(setValue);setValue(snapshot);if(listeners.size===1){void refresh();timer=setInterval(()=>{if(!document.hidden)void refresh();},5000);window.addEventListener("focus",refresh);}return()=>{listeners.delete(setValue);if(!listeners.size){clearInterval(timer);disconnect();window.removeEventListener("focus",refresh);}};},[]);return value;}
export function guestId(){try{let id=localStorage.getItem("kinsmusic_guest");if(!id){id=crypto.randomUUID();localStorage.setItem("kinsmusic_guest",id);}return id;}catch{return crypto.randomUUID();}}

export function useGuestAccount(){
 const [token,setToken]=useState("");
 useEffect(()=>{try{const hash=new URLSearchParams(location.hash.slice(1));const incoming=hash.get("access_token");if(incoming){sessionStorage.setItem("kinsmusic_guest_token",incoming);history.replaceState(null,"",location.pathname+location.search);}setToken(incoming||sessionStorage.getItem("kinsmusic_guest_token")||"");}catch{}},[]);
 function signIn(){if(!SUPABASE)return;const url=new URL("/auth/v1/authorize",SUPABASE);url.searchParams.set("provider","google");url.searchParams.set("redirect_to",location.href.split("#")[0]);location.assign(url.toString());}
 function signOut(){try{sessionStorage.removeItem("kinsmusic_guest_token");}catch{}setToken("");}
 return {token,signIn,signOut,configured:Boolean(SUPABASE&&ANON)};
}
