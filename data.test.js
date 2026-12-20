import test from 'node:test';
import assert from 'node:assert/strict';
import {clock,makeEntry,report,audioExtension} from './data.js';
test('no empty observation',()=>assert.equal(makeEntry({},null),null));
test('notes-only observation',()=>assert.equal(makeEntry({notes:' frogs '},null).notes,'frogs'));
test('audio-only observation retains blob and time',()=>{
  const blob = new Blob(['test'],{type:'audio/mp4'});
  const entry=makeEntry({},blob,'2026-12-20T00:00:00Z',1234);
  assert.equal(entry.clip,blob); assert.equal(entry.durationMs,1234); assert.equal(entry.createdAt,'2026-12-20T00:00:00Z');
});
test('metadata export explicitly excludes recorded bytes',()=>{
  const entry = makeEntry({},new Blob(['secret']));
  const exported = report([entry]).entries[0];
  assert.equal('clip' in exported,false); assert.equal(exported.hasRecording,true);
  assert.equal(JSON.stringify(exported).includes('secret'),false);
});
test('duration and playable download type',()=>{assert.equal(clock(61500),'01:01');assert.equal(audioExtension('audio/mp4;codecs=mp4a'),'m4a');assert.equal(audioExtension('audio/webm'),'webm');});

