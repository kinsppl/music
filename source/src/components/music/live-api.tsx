"use client";
import {useEffect,useRef,useState} from "react";
const API=process.env.NEXT_PUBLIC_MUSIC_API_URL||"";
const SITE=process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY||"";
export const liveConfigured=Boolean(API);
export function sessionSlug(){return new URLSearchParams(location.search).get("session")||process.env.NEXT_PUBLIC_MUSIC_SESSION||"mel-lastman-square";}
export async function musicApi(path:string,body?:unknown){if(!API)throw new Error("Music service not configured");const r=await fetch(API+path,body?{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}:undefined);const d=await r.json();if(!r.ok)throw new Error(d.error||"Service unavailable");return d;}
type Turnstile={render:(el:HTMLElement,options:Record<string,unknown>)=>string;remove:(id:string)=>void;reset:(id:string)=>void};
export function Verification({onToken}:{onToken:(token:string)=>void}){
 const ref=useRef<HTMLDivElement>(null);const callback=useRef(onToken);
 useEffect(()=>{callback.current=onToken;},[onToken]);
 useEffect(()=>{let id:string|undefined;let disposed=false;const get=()=> (window as unknown as {turnstile?:Turnstile}).turnstile;
 if(!SITE)return;const mount=()=>{const ts=get();if(!disposed&&ts&&ref.current&&id===undefined)id=ts.render(ref.current,{sitekey:SITE,callback:(t:string)=>callback.current(t),"expired-callback":()=>callback.current(""),"error-callback":()=>callback.current("")});};
 if(!document.querySelector('script[src^="https://challenges.cloudflare.com/turnstile/"]')){const s=document.createElement("script");s.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";s.async=true;document.head.appendChild(s);}mount();const timer=setInterval(mount,250);return()=>{disposed=true;clearInterval(timer);if(id!==undefined)get()?.remove(id);};},[]);
 return <div ref={ref}>{!SITE?"Verification not configured":null}</div>;
}
type Queue={session:{venue:string;submissions_open:boolean};songs:{id:string;title:string;channel_title:string;duration_seconds:number;status:string;started_at:string|null}[];ads?:{id:string;business_name:string;banner_url:string;destination_url:string}[];playback:{current_request_id:string|null;status:string}|null};
type Snapshot={queue:Queue|null;error:string};
let snapshot:Snapshot={queue:null,error:""},inFlight=false;
const listeners=new Set<(s:Snapshot)=>void>();
let timer:ReturnType<typeof setInterval>|undefined;
async function refresh(){if(!API||inFlight||!listeners.size)return;inFlight=true;try{snapshot={queue:await musicApi("/api/sessions/"+encodeURIComponent(sessionSlug())+"/queue"),error:""};}catch(e){snapshot={queue:null,error:e instanceof Error?e.message:"Unavailable"};}finally{inFlight=false;for(const fn of listeners)fn(snapshot);}}
export function useLiveQueue(){const [value,setValue]=useState<Snapshot>({queue:null,error:""});useEffect(()=>{if(!API)return;listeners.add(setValue);setValue(snapshot);if(listeners.size===1){void refresh();timer=setInterval(()=>{if(!document.hidden)void refresh();},5000);window.addEventListener("focus",refresh);}return()=>{listeners.delete(setValue);if(!listeners.size){clearInterval(timer);window.removeEventListener("focus",refresh);}};},[]);return value;}
export function guestId(){try{let id=localStorage.getItem("kinsmusic_guest");if(!id){id=crypto.randomUUID();localStorage.setItem("kinsmusic_guest",id);}return id;}catch{return crypto.randomUUID();}}
