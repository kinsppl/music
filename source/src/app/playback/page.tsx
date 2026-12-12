"use client";
import {useEffect,useRef,useState} from "react";
type Song={id:string;video_id:string;title:string;public_note?:string|null};
type State={current_request_id:string|null;revision:number;status:string};
type Queue={session:{id:string};songs:Song[];playback:State|null};
type Player={loadVideoById:(id:string)=>void;playVideo:()=>void;pauseVideo:()=>void;stopVideo:()=>void;destroy:()=>void};
type YTApi={Player:new(element:HTMLElement,options:Record<string,unknown>)=>Player};
declare global {interface Window {YT?:YTApi;onYouTubeIframeAPIReady?:()=>void}}
const API=process.env.NEXT_PUBLIC_MUSIC_API_URL||"";
const SUPABASE=process.env.NEXT_PUBLIC_SUPABASE_URL||"";
const ANON=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||"";
async function request(path:string,body?:unknown,token?:string){
 const r=await fetch(API+path,{method:body?"POST":"GET",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const data=await r.json();if(!r.ok)throw new Error(data.error||"Request failed");return data;
}
export default function Playback(){
 const [slug,setSlug]=useState(""),[token,setToken]=useState(""),[active,setActive]=useState(false),[message,setMessage]=useState("Sign in and enter the session name."),[title,setTitle]=useState("");
 const element=useRef<HTMLDivElement>(null),player=useRef<Player|null>(null),controller=useRef(""),session=useRef(""),state=useRef<State|null>(null),loaded=useRef<string|null>(null),busy=useRef(false),running=useRef(false);
 useEffect(()=>{controller.current=crypto.randomUUID();const params=new URLSearchParams(location.hash.slice(1));const t=params.get("access_token");if(t){sessionStorage.setItem("music_host_token",t);history.replaceState(null,"",location.pathname+location.search);}setToken(t||sessionStorage.getItem("music_host_token")||"");setSlug(new URLSearchParams(location.search).get("session")||"");},[]);
 function signIn(){if(!SUPABASE||!ANON){setMessage("Google sign-in is not configured.");return;}const u=new URL("/auth/v1/authorize",SUPABASE);u.searchParams.set("provider","google");u.searchParams.set("redirect_to",location.href.split("#")[0]);location.assign(u.toString());}
 async function command(action:string,outcome?:string){
 const s=state.current;const response=await request("/api/host/sessions/"+session.current+"/playback",{action,controller_id:controller.current,revision:s?.revision??0,finished_id:s?.current_request_id??null,...(outcome?{outcome}:{})},token);state.current=response.playback;return response.playback as State;
 }
 useEffect(()=>{
 if(!active)return;let disposed=false;let speechTimer:ReturnType<typeof setTimeout>|undefined;let completion:{id:string;outcome:string}|null=null;running.current=true;let timer:ReturnType<typeof setInterval>|undefined,heartbeat:ReturnType<typeof setInterval>|undefined;
 async function tick(){if(disposed||busy.current)return;busy.current=true;try{
 const q:Queue=await request("/api/sessions/"+encodeURIComponent(slug)+"/queue");
 if(disposed)return;session.current=q.session.id;state.current=q.playback;
 if(completion){if(state.current?.current_request_id===completion.id){await command("advance",completion.outcome);completion=null;return;}completion=null;}
 if(!state.current?.current_request_id&&q.songs.some(s=>s.id!==loaded.current)){await command("advance");return;}
 const song=q.songs.find(s=>s.id===state.current?.current_request_id);
 if(song&&player.current&&loaded.current!==song.id){loaded.current=song.id;setTitle(song.title);window.speechSynthesis?.cancel();clearTimeout(speechTimer);
 const play=()=>{clearTimeout(speechTimer);if(!disposed&&loaded.current===song.id)player.current?.loadVideoById(song.video_id);};
 if(song.public_note&&window.speechSynthesis){let started=false;const once=()=>{if(started)return;started=true;play();};player.current.stopVideo();const speech=new SpeechSynthesisUtterance(song.public_note);speech.onend=once;speech.onerror=once;speechTimer=setTimeout(once,15000);window.speechSynthesis.speak(speech);}else play();}
 if(!song&&loaded.current){loaded.current=null;player.current?.stopVideo();setTitle("");}
 setMessage(song?"Playback active":"Waiting for requests");
 }catch(e){setMessage(String(e));player.current?.pauseVideo();}finally{busy.current=false;}}
 async function finish(outcome:string){if(disposed||!loaded.current)return;completion={id:loaded.current,outcome};void tick();}
 async function begin(){try{
 if(!API||!SUPABASE||!ANON)throw new Error("Services not configured");
 const q:Queue=await request("/api/sessions/"+encodeURIComponent(slug)+"/queue");if(disposed)return;session.current=q.session.id;state.current=q.playback;await command("claim");
 if(disposed){await command("release");return;}
 const initialize=()=>{if(disposed||!element.current||!window.YT)return;const mount=document.createElement("div");element.current.replaceChildren(mount);player.current=new window.YT.Player(mount,{width:"100%",height:240,playerVars:{playsinline:1,origin:location.origin},events:{onReady:()=>void tick(),onStateChange:(event:{data:number})=>{if(event.data===0)void finish("played");},onError:()=>void finish("failed"),onAutoplayBlocked:()=>setMessage("Tap Play to enable audio.")}});};
 if(window.YT?.Player)initialize();else{window.onYouTubeIframeAPIReady=initialize;if(!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')){const script=document.createElement("script");script.src="https://www.youtube.com/iframe_api";document.head.appendChild(script);}}
 timer=setInterval(()=>void tick(),2500);
 heartbeat=setInterval(()=>{if(!busy.current&&!disposed){busy.current=true;void command("heartbeat").catch(e=>{setMessage(String(e));setActive(false);}).finally(()=>{busy.current=false;});}},15000);
 }catch(e){setMessage(String(e));setActive(false);}}
 void begin();return()=>{disposed=true;clearTimeout(speechTimer);window.speechSynthesis?.cancel();running.current=false;clearInterval(timer);clearInterval(heartbeat);player.current?.destroy();player.current=null;loaded.current=null;if(session.current)void command("release").catch(()=>{});};
 // The active session and token are fixed for each playback run.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[active,slug,token]);
 return <main className="mx-auto max-w-lg space-y-4 p-6"><h1 className="text-2xl font-bold">Kinsmusic playback</h1><p>{message}</p>{!token?<button onClick={signIn}>Sign in with Google</button>:<button disabled={active} onClick={()=>{sessionStorage.removeItem("music_host_token");setToken("");}}>Sign out</button>}<label className="block">Session name<input className="block border p-2" value={slug} disabled={active} onChange={e=>setSlug(e.target.value)}/></label><button disabled={!token||!slug} onClick={()=>setActive(v=>!v)}>{active?"Stop playback":"Start playback"}</button><div ref={element}/><p>{title}</p><button disabled={!active} onClick={()=>player.current?.playVideo()}>Play</button><button disabled={!active} onClick={()=>player.current?.pauseVideo()}>Pause</button></main>;
}
