import assert from 'node:assert/strict';
import {strokeReview,strokeChange} from '../dist/analysis/ServeSnapshots.js';
import {demonstration} from '../dist/analysis/LabDemonstrations.js';
import {value} from '../dist/analysis/MotionCapture.js';
import {playerSpec} from '../dist/content/PlayerAvatars.js';

for(const avatar of ['taylor','arjan'])for(const kind of ['serve','forehand']){
 const clip=demonstration(kind,playerSpec(avatar)),review=strokeReview(clip),moments=review.snapshots,contact=clip.frames.find(f=>f.contact);
 assert.deepEqual(moments.map(m=>m.phase),['load','contact','finish']);assert.equal(moments[1].frame,contact);
 assert(moments.every(m=>clip.frames.includes(m.frame)),'Phases retain actual recorded frames');
 assert(moments[0].frame.time<contact.time&&moments[2].frame.time>contact.time);
 assert(!strokeReview({...clip,frames:clip.frames.filter(f=>f.time>=contact.time)}).snapshots.some(m=>m.phase==='load'),'Missing setup stays missing');
 assert(!strokeReview({...clip,frames:clip.frames.filter(f=>f.time<=contact.time)}).snapshots.some(m=>m.phase==='finish'),'Missing finish stays missing');
 const broken=clip.frames.map(f=>({...f,time:f.time+(f.time>=contact.time ? .5 : 0)}));
 assert(!strokeReview({...clip,frames:broken}).snapshots.some(m=>m.phase==='load'),'A gap cannot be crossed');
 const offset=clip.frames.at(-1).time+1,second=clip.frames.map(f=>({...f,time:f.time+offset})),mixed={...clip,frames:[...clip.frames,...second]};
 assert(strokeReview(mixed).contact.time>offset,'Select the latest contact');
 assert.equal(strokeReview(mixed,contact.time).contact,contact,'An earlier shot remains selectable');
 assert.equal(strokeReview(mixed,-1),null,'Never invent a contact');
}
const serve=demonstration('serve',playerSpec('taylor')),forehand=demonstration('forehand',playerSpec('taylor'));
const offset=serve.frames.at(-1).time+1,later=forehand.frames.map(f=>({...f,time:f.time+offset}));
const mixed={...serve,kind:'championship',frames:[...serve.frames,...later]};
assert.equal(strokeReview(mixed).contact.state,'swingForehand','A recent groundstroke cannot show an earlier serve strip');
assert(strokeReview(mixed).frames.every(f=>f.state==='swingForehand'));
const truncated={...mixed,frames:mixed.frames.filter(f=>f.time<=strokeReview(mixed).contact.time)};
assert.equal(strokeReview(truncated).contact.state,'swingForehand','A partial shot cannot silently fall back to an older complete serve');
assert.equal(strokeReview(demonstration('gait',playerSpec('taylor'))),null);
console.log('Stroke review PASS: matching serve/groundstroke phases, earlier-shot selection, partial recordings and no borrowed phases across gaps.');

for(const kind of ['serve','forehand']){
 const review=strokeReview(demonstration(kind,playerSpec('taylor')));
 for(const joint of ['knee','elbow','hip','shoulder','ankle']){
  const line=strokeChange(review,joint),a=review.snapshots[0].frame,b=review.contact;
  const digits=joint==='ankle'?2:0,amount=Math.abs(Number(value(b,joint).toFixed(digits))-Number(value(a,joint).toFixed(digits))).toFixed(digits);
  assert(line.includes(`${amount}${joint==='ankle'?'cu':'°'}`)||Number(amount)===0,'Description uses the measured change, not an ideal range');
  assert.match(line,/from setup to contact/);assert.match(line,/into the finish/);
 }
 assert.equal(strokeChange({...review,snapshots:review.snapshots.filter(s=>s.phase==='contact')},'elbow'),null,'No invented comparison for a contact-only recording');
 const missing={...review,snapshots:review.snapshots.map(s=>({...s,frame:{...s.frame,pose:{...s.frame.pose,footR:{x:0,y:NaN,z:0}}}}))};
 assert.equal(strokeChange(missing,'ankle'),null,'Missing measurements abstain');
}
assert.equal(strokeChange(null,'elbow'),null);
