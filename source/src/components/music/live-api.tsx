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
export function useLiveQueue(){const [queue,setQueue]=useState<{session:{venue:string;submissions_open:boolean};songs:{id:string;title:string;channel_title:string;duration_seconds:number;status:string;started_at:string|null}[];ads?:{id:string;business_name:string;banner_url:string;destination_url:string}[];playback:{current_request_id:string|null;status:string}|null}|null>(null);const [error,setError]=useState("");useEffect(()=>{if(!API)return;let stopped=false,busy=false;async function refresh(){if(busy||stopped)return;busy=true;try{const data=await musicApi("/api/sessions/"+encodeURIComponent(sessionSlug())+"/queue");if(!stopped){setQueue(data);setError("");}}catch(e){if(!stopped){setQueue(null);setError(e instanceof Error?e.message:"Unavailable");}}finally{busy=false;}}void refresh();const timer=setInterval(()=>{if(!document.hidden)void refresh();},5000);window.addEventListener("focus",refresh);return()=>{stopped=true;clearInterval(timer);window.removeEventListener("focus",refresh);};},[]);return {queue,error};}
