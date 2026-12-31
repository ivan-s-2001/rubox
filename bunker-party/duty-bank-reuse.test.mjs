import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {assertDutyPlanCompatibility} from './duty-bank-reuse.mjs';
const id=s=>createHash('sha256').update(s).digest('hex');
const plan={renders:[{id:id('Привет.'),text:'Привет.'}],segments:[{id:id('Привет.'),text:'Привет.',audioId:id('Привет.'),renderText:'Привет.',pauseMs:220}]};
const idx={clips:[{id:plan.renders[0].id}],segments:structuredClone(plan.segments)};
test('reuse only exact current plan, including timing and audio target',()=>{
 assert.equal(assertDutyPlanCompatibility(plan,idx),true);
 for(const change of [i=>i.segments[0].pauseMs=0,i=>i.segments[0].audioId='0'.repeat(64),i=>i.segments[0].renderText='Пока.',i=>i.segments.pop(),i=>i.clips.pop(),i=>i.clips.push(i.clips[0])]){const i=structuredClone(idx);change(i);assert.throws(()=>assertDutyPlanCompatibility(plan,i));}
});
