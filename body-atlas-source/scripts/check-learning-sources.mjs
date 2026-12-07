import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

const file = new URL('../public/learning/tremor-sources.json', import.meta.url);
const ledger = JSON.parse(await readFile(file, 'utf8'));
export function validSource(source, bytes) {
  const text = bytes.toString('utf8');
  if (/\.pdf$/i.test(source.url)) {
    if (bytes.subarray(0,5).toString() !== '%PDF-' || !text.includes('%%EOF') || bytes.length<1000) return false;
    const extracted = execFileSync('pdftotext',['-','-'],{input:bytes,maxBuffer:15_000_000}).toString().replace(/\s/g,'').toUpperCase();
    return extracted.includes(source.identifier.split(' ')[0]);
  }
  if (source.id === 'elias-2016') return text.includes('<PMID') && text.includes('27557301') && text.includes('8.3');
  if (source.id === 'et-trial') {
    try { return JSON.parse(text).protocolSection.identificationModule.nctId === 'NCT01827904'; } catch { return false; }
  }
  if (source.id === 'hra-brain') return text.includes('HBM929.XKCL.339') && text.includes('CC BY 4.0');
  return text.includes('Approval Order Statement') && text.includes(source.identifier.split('/')[0]) &&
    (source.id !== 'exablate-s037' || text.includes('S037'));
}
if (process.argv.includes('--self-test')) {
  for (const source of ledger.sources) assert.equal(validSource(source, Buffer.from('<html>Access denied</html>')), false);
  assert.equal(validSource({id:'et-trial'},Buffer.from('{"protocolSection":{"identificationModule":{"nctId":"NCT00000000"}}}')),false);
  assert.equal(validSource({id:'et-trial'},Buffer.from('{broken')),false);
  assert.equal(validSource({url:'https://example.test/wrong.pdf'},Buffer.from('%PDF-')),false);
  console.log('Rejected blocked, mismatched and malformed sources.');
} else {
  const record = process.argv.includes('--record');
  assert.ok(!record || ledger.sources.every(s=>!s.sha256), 'Existing checksums are immutable. Review changes in a new source-ledger version.');
  const results = [];
  for (const source of ledger.sources) {
    try {
      const bytes = execFileSync('curl',['--silent','--show-error','--fail','--location','--user-agent','Mozilla/5.0','--max-time','25','--max-filesize','15000000',source.checkUrl || source.url],{maxBuffer:15_000_000});
      assert.ok(validSource(source,bytes),'Identity/content check failed');
      const sha256 = createHash('sha256').update(bytes).digest('hex');
      const changed = !!source.sha256 && sha256 !== source.sha256;
      const stale = !!source.checkedAt && Date.now()-Date.parse(source.checkedAt)>90*86400000;
      if (record) Object.assign(source,{sha256,bytes:bytes.length,checkedAt:new Date().toISOString()});
      results.push({id:source.id,status:changed?'changed':stale?'recheck-due':'retrieved',sha256,bytes:bytes.length});
    } catch(error) { results.push({id:source.id,status:'unverifiable',reason:error.message.slice(0,180)}); }
  }
  console.log(JSON.stringify(results,null,2));
  if (record && results.every(r=>r.status==='retrieved')) await writeFile(file,JSON.stringify(ledger,null,2)+'\n');
  if (results.some(r=>r.status!=='retrieved')) process.exitCode=1;
}
