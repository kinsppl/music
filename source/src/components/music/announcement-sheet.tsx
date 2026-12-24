"use client";
import {useState} from "react";
import {Verification,musicApi,sessionSlug} from "./live-api";
import {BottomSheetTile} from "./bottom-sheet";
type Preview={id:string;capability:string;audio:string};
function AnnouncementForm(){
 const [message,setMessage]=useState(""),[token,setToken]=useState(""),[preview,setPreview]=useState<Preview|null>(null),[busy,setBusy]=useState(false),[status,setStatus]=useState(""),[verification,setVerification]=useState(0),[submitted,setSubmitted]=useState(false);
 const length=[...message].length;
 async function generate(){
 if(busy||!token||!message.trim()||length>200)return;
 setBusy(true);setStatus("Creating your voice preview…");
 try{setPreview(await musicApi("/api/sessions/"+encodeURIComponent(sessionSlug())+"/announcements/preview",{message,token}));setStatus("Listen before submitting.");}
 catch(e){setStatus(e instanceof Error?e.message:"Preview unavailable");}
 finally{setToken("");setVerification(v=>v+1);setBusy(false);}
 }
 async function submit(){
 if(!preview||busy||submitted)return;
 setBusy(true);setStatus("Sending for approval…");
 try{await musicApi("/api/sessions/"+encodeURIComponent(sessionSlug())+"/announcements/submit",{id:preview.id,capability:preview.capability});setSubmitted(true);setStatus("Submitted. Waiting for host approval.");}
 catch(e){setStatus(e instanceof Error?e.message:"Submission unavailable");}
 finally{setBusy(false);}
 }
 return <section className="flex flex-col gap-3">
 <h2 className="text-xl font-semibold text-ink">Voice announcement</h2>
 <p className="text-sm text-muted">Share a short message between songs. Your host reviews it before it plays.</p>
 <label className="text-sm font-medium text-ink" htmlFor="announcement-message">Your message</label>
 <textarea id="announcement-message" rows={3} maxLength={200} disabled={busy||submitted} value={message} onChange={e=>{setMessage(e.target.value);setPreview(null);setStatus("");}} placeholder="Happy birthday, Sarah! This next song is for you." className="w-full rounded-xl border border-line bg-white p-3 text-ink"/>
 <p className="text-right text-xs text-muted">{length}/200</p>
 {!preview&&!submitted&&<><Verification key={verification} onToken={setToken}/><button type="button" disabled={busy||!token||!message.trim()||length>200} onClick={()=>void generate()} className="b primary big w-full disabled:opacity-50">Preview voice</button></>}
 {preview&&<audio controls preload="metadata" className="w-full" src={"data:audio/mpeg;base64,"+preview.audio}/>}
 {preview&&!submitted&&<button type="button" disabled={busy} onClick={()=>void submit()} className="b primary big w-full disabled:opacity-50">Submit for approval</button>}
 <p role="status" aria-live="polite" className="text-sm text-body">{status}</p>
 {submitted&&<button type="button" className="filter-pill lit-pill h-11 px-5 text-[15px] font-semibold" onClick={()=>{setSubmitted(false);setPreview(null);setMessage("");setStatus("");}}>Write another message</button>}
 </section>;
}
export function AnnouncementTile(){return <BottomSheetTile label="Send a voice announcement" className="filter-pill lit-pill h-11 px-5 text-[15px] font-semibold w-full cursor-pointer" sheet={<AnnouncementForm/>}>Send a voice announcement</BottomSheetTile>;}
