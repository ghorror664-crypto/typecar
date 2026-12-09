import test from 'node:test';
import assert from 'node:assert/strict';
import {correctPrefix,readReplay,replayPosition} from '../app/replay.mjs';

const course = () => 'salom';
const record = {length:15,seed:0,duration:3230,accuracy:100,samples:[[0,1],[110,2],[3000,3],[3110,4],[3230,5]]};
test('preserves a real pause and finish time across saved replay',()=>{
 const run=readReplay(JSON.stringify(record),course);
 assert.deepEqual(run,record);
 for (const [t,p] of [[-1,0],[0,1],[170,2],[2999,2],[3000,3],[3229,4],[3230,5],[5000,5]]) {
   assert.equal(replayPosition(run.samples,t),p);
 }
});
test('rewinds real correct-progress after a deletion',()=>{
 assert.equal(replayPosition([[0,1],[100,2],[200,1],[500,2]],299),1);
 assert.equal(correctPrefix("saXom","salom"),2);
});
test('rejects missing, damaged, out-of-order and unfinished records',()=>{
 for (const raw of [null,'{',...[
   {accuracy:101},{samples:[[80,1],[7,2],[3230,5]]},{samples:[[0,1],[3230,6]]},
   {samples:[[0,1],[3230,4]]},{samples:[[0,1],[3200,5]]},{seed:-1}
 ].map(change=>JSON.stringify({...record,...change}))]) assert.equal(readReplay(raw,course),null);
});
