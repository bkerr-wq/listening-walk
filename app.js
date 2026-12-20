import { clock, makeEntry, report, loadEntries, putEntry, deleteEntry, audioExtension } from './data.js';
const $=id=>document.getElementById(id);
const form=$('form'), record=$('record'), save=$('save'), preview=$('audio-preview'), discard=$('discard');
let stream, recorder, interval, started, captured, clip, duration, draftUrl, pending=false, writing=false, viewVersion=0;
const entryUrls=new Set();
const MAX=60000, MIN=350;
const status=s=>{$('status').textContent=s};
const refresh=()=>{
  const listening=recorder?.state==='recording';
  record.disabled=pending || writing || !!clip;
  if (record.querySelector('[data-record-label]')) record.querySelector('[data-record-label]').textContent=listening?'Stop recording':'Record sound';
  else record.textContent=listening?'Stop recording':'Record sound';
  record.setAttribute('aria-pressed',String(listening));
  $('timer').textContent=clock(listening?performance.now()-started:(duration||0));
  discard.hidden=!clip;
  save.disabled=pending || !!recorder || writing;
};
function stopMic(){stream?.getTracks().forEach(t=>t.stop());stream=null;clearInterval(interval);}
function clearDraft(){
  preview.pause(); preview.removeAttribute('src'); preview.load(); preview.hidden=true;
  if(draftUrl) URL.revokeObjectURL(draftUrl);
  draftUrl=null;clip=null;duration=0;captured=null;
  refresh();
}
function stop(){
  if(recorder?.state!=='recording') return;
  duration=performance.now()-started;
  recorder.stop(); pending=true; refresh(); status('Finishing recording…');
}
record.addEventListener('click',async ()=>{
  if(recorder?.state==='recording'){stop();return;}
  if(pending||clip||writing) return;
  if(!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder){
    status('Recording isn’t available in this browser. Open in Safari or save a note instead.');return;
  }
  pending=true;refresh();status('Allow microphone access to record.');
  try{
    stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false},video:false});
    if(document.hidden){stopMic();pending=false;refresh();return;}
    recorder=new MediaRecorder(stream);
    const activeRecorder=recorder;
    const chunks=[];
    recorder.ondataavailable=e=>{if(e.data.size) chunks.push(e.data);};
    recorder.onerror=()=>{
      if(recorder!==activeRecorder)return;
      stopMic();recorder=null;pending=false;clearDraft();
      status('Recording stopped unexpectedly. You can still save a note.');
    };
    recorder.onstop=()=>{
      if(recorder!==activeRecorder)return;
      stopMic();recorder=null;pending=false;
      if(!duration)duration=performance.now()-started;
      const b=new Blob(chunks,{type:chunks[0]?.type||activeRecorder.mimeType||'audio/webm'});
      if(!b.size||duration<MIN){clearDraft();status('That clip was too short. Try recording again or save a note.');return;}
      clip=b;draftUrl=URL.createObjectURL(clip);preview.src=draftUrl;preview.hidden=false;
      status('Recording ready. Play it back or save it with your notes.');refresh();
    };
    captured=new Date().toISOString();started=performance.now();duration=0;
    recorder.start();
    pending=false;refresh();status('Recording… listen without disturbing wildlife.');
    interval=setInterval(()=>{if(performance.now()-started>=MAX)stop();else refresh();},125);
  }catch(e){
    stopMic();recorder=null;pending=false;refresh();
    status(e.name==='NotAllowedError'?'Microphone access was declined. You can still save a note.':'Couldn’t start the microphone. You can still save a note.');
  }
});
document.addEventListener('visibilitychange',()=>{if(document.hidden && recorder?.state==='recording') stop();});
window.addEventListener('pagehide',()=>{if(recorder?.state==='recording') stop();stopMic();});
discard.addEventListener('click',()=>{clearDraft();status('Recording discarded. Your notes are still here.');});
form.addEventListener('submit',async e=>{
  e.preventDefault();
  if(pending||recorder||writing)return;
  const values=Object.fromEntries(['place','habitat','weather','notes'].map(k=>[k,$(k).value]));
  const entry=makeEntry(values,clip,captured,duration);
  if(!entry){status('Record a sound or write something before saving.');return;}
  writing=true;refresh();
  try{await putEntry(entry);form.reset();clearDraft();status('Saved on this device.');await render();}
  catch{status('Couldn’t save to this device. Keep the app open and try again.');}
  finally{writing=false;refresh();}
});
const node=(tag,value,cls)=>{const el=document.createElement(tag);if(value)el.textContent=value;if(cls)el.className=cls;return el;};
function download(blob, name){
  const url=URL.createObjectURL(blob), a=node('a');
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function entryElement(e){
  const article=node('article',null,'entry');
  article.append(node('h3',e.place||'Untitled observation'));
  const when=new Date(e.createdAt).toLocaleString('en-AU',{dateStyle:'medium',timeStyle:'short'});
  article.append(node('p',[when,e.habitat,e.weather].filter(Boolean).join(' · '),'entry-meta'));
  if(e.notes) article.append(node('p',e.notes,'entry-notes'));
  const actions=node('div',null,'entry-actions');
  if(e.clip){
    const audio=node('audio');audio.controls=true;audio.preload='none';audio.setAttribute('aria-label','Play saved recording');
    const src=URL.createObjectURL(e.clip);entryUrls.add(src);audio.src=src;article.append(audio);
    const clipButton=node('button','Download audio');clipButton.type='button';
    clipButton.addEventListener('click',()=>download(e.clip,'listening-walk-'+e.id+'.'+audioExtension(e.clip.type)));
    actions.append(clipButton);
  }
  const del=node('button','Delete');del.type='button';
  del.addEventListener('click',async()=>{
    if(!confirm('Delete this observation and its recording from this device?'))return;
    try{await deleteEntry(e.id);await render();status('Observation deleted.');}catch{status('Couldn’t delete this observation.');}
  });
  actions.append(del);article.append(actions);return article;
}
async function render(){
  const version=++viewVersion;
  const entries=(await loadEntries()).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  if(version!==viewVersion)return;
  for(const url of entryUrls) URL.revokeObjectURL(url);
  entryUrls.clear();
  $('entries').replaceChildren(...(entries.length?entries.map(entryElement):[node('p','No observations yet. Your first one starts above.','empty')]));
  $('count').textContent=String(entries.length);
  $('export').disabled=!entries.length;
}
$('export').addEventListener('click',async()=>{
  try{
    const entries=await loadEntries();
    download(new Blob([JSON.stringify(report(entries),null,2)],{type:'application/json'}),'listening-walk-notes.json');
    status('Notes exported. Download recordings separately from each observation.');
  }catch{status('Couldn’t export observations.');}
});
const install=$('add-app');
if(install) install.addEventListener('click',()=>{
  if(install.tagName==='SUMMARY')return;
  const help=$('install-help');
  if(help){help.hidden=!help.hidden;install.setAttribute('aria-expanded',String(!help.hidden));}
  else alert('On iPhone, open in Safari, tap Share, then Add to Home Screen.');
});
if('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(()=>{});
refresh();
render().catch(()=>status('Device storage is unavailable. You can record and preview, but saving may not work.'));

