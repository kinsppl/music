// Host-side orchestration; transport and player are injected.
export function createPlaybackController({player,advance,report=async()=>{}}) {
 let current=null, epoch=0, pending=null, stopped=false, revision=-1;
 async function sync(snapshot){
  if(stopped||!snapshot||!Number.isSafeInteger(snapshot.revision)||snapshot.revision<revision)return;
  revision=snapshot.revision;
  const song=snapshot.song;
  if(!song){if(current){current=null;epoch++;await player.stop();}return;}
  if(current?.id===song.id)return;
  const generation=++epoch;
  current={id:song.id,revision:snapshot.revision};
  try{await player.load(song.video_id,{ended:()=>finish(generation,'played'),error:()=>finish(generation,'failed')});}
  catch{await finish(generation,'failed');}
 }
 async function finish(generation,outcome){
  if(stopped||generation!==epoch||!current||pending===generation)return;
  pending=generation;
  const event=current;
  try{const next=await advance({requestId:event.id,revision:event.revision,outcome});if(!stopped&&generation===epoch)await sync(next);}
  catch(error){await report(error);}
  finally{if(pending===generation)pending=null;}
 }
 async function stop(){stopped=true;epoch++;current=null;await player.stop();}
 return {sync,stop};
}
