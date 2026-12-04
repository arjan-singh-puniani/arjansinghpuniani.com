import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { familyById, recordById } from '../lib/atlas';
import { isTremorPair, preQuestions, postQuestions, scoreLab, sourceHealth, tremorClaims, tremorDimensions, tremorEvidenceMarkdown, tremorSources } from '../lib/tremor-lab';

test('learning and research share exact original identifiers, not supplements or duplicate pairs',()=>{
  assert.equal(familyById('activa')?.regulatoryIds[0],'FDA:P960009:');
  assert.equal(familyById('exablate')?.regulatoryIds[0],'FDA:P150038:');
  assert.equal(recordById('FDA:P960009:')?.decisionDate,'1997-07-31');
  assert.equal(recordById('FDA:P150038:')?.decisionDate,'2016-07-11');
  assert.ok(isTremorPair(['P150038','P960009']));
  for(const pair of [[],['P960009','P960009'],['P150038','P960009S007'],['P150038','P960009','P100026']]) assert.equal(isTremorPair(pair),false);
});
test('all material claims, dimensions and feedback trace to dated located primary references',()=>{
  const ids = new Set(tremorSources.map(s=>s.id));
  assert.equal(ids.size,tremorSources.length);
  for(const item of [...tremorClaims,...tremorDimensions,...preQuestions,...postQuestions]) {
    assert.ok(item.sources.length); for(const id of item.sources) assert.ok(ids.has(id),id);
  }
  for(const source of tremorSources) {
    assert.match(source.url,/^https:\/\//); assert.match(source.date,/^\d{4}-\d{2}-\d{2}$/);
    assert.ok(source.locator.length>10); assert.ok(source.scope.length>10);
    assert.match(source.sha256||'',/^[a-f0-9]{64}$/); assert.ok(Date.parse(source.checkedAt||''));
  }
  const manifest = JSON.parse(readFileSync('public/anatomy/manifest.json','utf8'));
  const hash = createHash('sha256').update(readFileSync('public/anatomy/brain.glb')).digest('hex');
  assert.ok(JSON.stringify(manifest).includes(hash));
  assert.match(readFileSync('public/anatomy/HRA-BRAIN-SOURCE.md','utf8'),/CC BY 4.0/);
});
test('missing, invalid or skipped responses are not recorded as successful practice',()=>{
  assert.deepEqual(scoreLab(preQuestions,{}),{answered:0,correct:0,total:2});
  assert.deepEqual(scoreLab(preQuestions,{'pre-target':1,'pre-evidence':2}),{answered:2,correct:2,total:2});
  assert.equal(scoreLab(preQuestions,{'pre-target':99,'pre-evidence':-1}).answered,0);
  for(const q of [...preQuestions,...postQuestions]) assert.ok(q.correct>=0 && q.correct<q.choices.length);
  const source=tremorSources[0], checked=Date.parse(source.checkedAt!);
  assert.match(sourceHealth(source,checked+91*86400000),/recheck due/i);
  assert.match(sourceHealth({...source,sha256:undefined},checked),/not verified/i);
  assert.match(sourceHealth(source,checked),/expert review pending/i);
});
test('exports retain source scope and checksums; source checker rejects false successes',()=>{
  const brief=tremorEvidenceMarkdown();
  for(const source of tremorSources) {assert.ok(brief.includes(source.url));assert.ok(brief.includes(source.sha256!));assert.ok(brief.includes(source.locator));}
  for(const text of ['8.3','sham, not DBS','P150038/S037','VIM is not','NCT01827904','current labeling']) assert.ok(brief.includes(text),text);
  assert.match(execFileSync(process.execPath,['scripts/check-learning-sources.mjs','--self-test']).toString(),/Rejected/);
});
test('the static export digest detects changed learning-source data',()=>{
  assert.match(execFileSync(process.execPath,['scripts/check-export.mjs','--self-test']).toString(),/learning-source checks passed/);
});
