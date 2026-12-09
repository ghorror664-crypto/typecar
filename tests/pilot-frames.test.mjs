import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
const req=createRequire(import.meta.url);
const compile=(url,resolve=req)=>{
 const source=ts.transpileModule(readFileSync(new URL(url,import.meta.url),'utf8'),{
   compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}
 }).outputText;
 const mod={exports:{}};
 new Function('require','module','exports',source)(resolve,mod,mod.exports);
 return mod.exports;
};
const rules=compile('../lib/pilot-rules.ts');
const {PilotMark}=compile('../lib/pilot-mark.tsx',id=>id==='./pilot-rules'?rules:req(id));
const markup=props=>renderToStaticMarkup(createElement(PilotMark,props));
test('all six frames use a circular perimeter and leave the showcase center open',()=>{
 for(const item of rules.frames.slice(1)){
  const html=markup({frame:item.id,medal:true,size:'hero'});
  assert.match(html,/viewBox="0 0 112 112" width="119" height="119"/);
  assert.match(html,/<circle class="pilot-round-rim" cx="56" cy="56" r="40" fill="none"/);
  assert.doesNotMatch(html,/<(?:rect|text|image)\b/);
 }
 assert.doesNotMatch(markup({frame:'rookie'}),/pilot-round-rim/);
});
test('photos are clipped to a circle both with and without a frame',()=>{
 const photoUrl='/api/pilot/photo/00000000-0000-4000-8000-000000000000?v=9';
 for(const item of rules.frames){
  const html=markup({frame:item.id,photoUrl});
  assert.match(html,/<clipPath [^>]+><circle cx="56" cy="56" r="(?:36\.75|40)"/);
  assert.match(html,/<image [^>]+clip-path=/);
 }
});

test('profile initials stay inside the avatar and preserve an earned circular frame',()=>{
 assert.equal(rules.pilotNameInitial('   Xushnud'),'X');
 assert.equal(rules.pilotNameInitial('🏁 aziz'),'A');
 assert.equal(rules.pilotNameInitial(''), 'P');
 const item=markup({frame:'wpm50',avatar:'bolt',initial:'X',size:'hero'});
 assert.match(item,/<text class="pilot-mark-initial"[^>]*>X<\/text>/);
 assert.match(item,/<circle class="pilot-round-rim"/);
 assert.doesNotMatch(markup({frame:'rookie',initial:'X'}),/pilot-round-rim/);
});

test('default showcase is a textured wooden ring with an empty center',()=>{
 const tile=markup({frame:'rookie',medal:true,size:'hero'});
 assert.match(tile,/<g class="pilot-wood-rim" data-material="wood">/);
 assert.match(tile,/<circle class="pilot-default-rim"[^>]+fill="none" stroke="url\(/);
 assert.match(tile,/<pattern [^>]+patternUnits="userSpaceOnUse"/);
 assert.doesNotMatch(tile,/<(?:rect|text|image)\b/);
 assert.doesNotMatch(markup({avatar:'bolt'}),/pilot-default-rim/);
 assert.doesNotMatch(markup({frame:'wpm30'}),/pilot-default-rim/);
});
