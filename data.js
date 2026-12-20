export function clock(ms) {
  const s = Math.max(0, Math.floor(ms/1000));
  return [Math.floor(s/60), s%60].map(n=>String(n).padStart(2,'0')).join(':');
}
export function makeEntry(fields, clip, capturedAt, durationMs, now = new Date()) {
  const clean = {};
  for (const name of ['place','habitat','weather','notes']) clean[name] = String(fields[name] || '').trim();
  if (!(clip instanceof Blob && clip.size) && !Object.values(clean).some(Boolean)) return null;
  return {id: crypto.randomUUID(), createdAt: capturedAt || now.toISOString(), ...clean,
    clip: clip instanceof Blob && clip.size ? clip : null, durationMs: clip?.size ? Math.max(0, durationMs || 0) : 0};
}
export function report(entries) {
  return {format:'listening-walk-v1',entries:entries.map(({clip,...entry})=>({...entry,hasRecording:!!clip}))};
}
const open=()=>new Promise((resolve,reject)=>{
  const req=indexedDB.open('listening-walk-v1',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('observations',{keyPath:'id'});
  req.onerror=()=>reject(req.error); req.onsuccess=()=>resolve(req.result);
});
async function tx(mode, op) {
  const db=await open();
  try { return await new Promise((resolve,reject)=>{
    const t=db.transaction('observations',mode), req=op(t.objectStore('observations'));
    t.onabort=t.onerror=()=>reject(t.error || req.error || new Error('Storage unavailable'));
    t.oncomplete=()=>resolve(req.result);
  }); } finally {db.close();}
}
export const loadEntries=()=>tx('readonly',s=>s.getAll());
export const putEntry=e=>tx('readwrite',s=>s.put(e));
export const deleteEntry=id=>tx('readwrite',s=>s.delete(id));
export function audioExtension(type='') {
  return /mp4|aac/i.test(type) ? 'm4a' : /ogg/i.test(type) ? 'ogg' : /wav/i.test(type) ? 'wav' : /mpeg/i.test(type) ? 'mp3' : 'webm';
}

