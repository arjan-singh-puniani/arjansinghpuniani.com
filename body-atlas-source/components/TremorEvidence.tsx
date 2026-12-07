import { sourceHealth, tremorClaims, tremorDimensions, tremorSources, tremorVersion } from '@/lib/tremor-lab';

export function LearningSources({ ids }: { ids:string[] }) {
  return <ul className="lab-citations">{ids.map(id=>{
    const source = tremorSources.find(s=>s.id===id);
    return source ? <li key={id}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.identifier} · {source.date}</a><span>{source.kind} · {source.locator}</span></li> : <li key={id}>Unresolved reference: {id}</li>;
  })}</ul>;
}

export function TremorClaim({ id }: { id:string }) {
  const claim = tremorClaims.find(c=>c.id===id);
  if (!claim) return null;
  return <article className="lab-claim"><h3>{claim.title}</h3><p>{claim.text}</p><p className="lab-limit">{claim.limit}</p><LearningSources ids={claim.sources} /></article>;
}

export function TremorComparison() {
  return <div className="tremor-comparison" role="region" aria-label="Essential-tremor evidence comparison" id="tremor-comparison" tabIndex={-1}>
    <div className="lab-table-scroll" tabIndex={0}>
      <table><caption>Two historical decisions, different mechanisms. Shared anatomy does not establish equivalent outcomes or current labeling.</caption>
        <thead><tr><th scope="col">Question</th><th scope="col">Activa · P960009</th><th scope="col">ExAblate · P150038</th></tr></thead>
        <tbody>{tremorDimensions.map(d=><tr key={d.label}><th scope="row">{d.label}<LearningSources ids={d.sources} /></th><td>{d.dbs}</td><td>{d.fus}</td></tr>)}</tbody>
      </table>
    </div>
    <ul className="lab-mobile-comparison" aria-label="Paired device evidence">
      {tremorDimensions.map(d=><li key={d.label}><h3>{d.label}</h3><dl><dt>Activa · P960009</dt><dd>{d.dbs}</dd><dt>ExAblate · P150038</dt><dd>{d.fus}</dd></dl><LearningSources ids={d.sources}/></li>)}
    </ul>
    <p className="lab-limit">Source version {tremorVersion}. Primary-source inspection with AI assistance; independent review pending.</p>
  </div>;
}

export function TremorSourceLedger({ now }: { now?:number }) {
  return <section className="lab-section" aria-labelledby="lab-sources"><h2 id="lab-sources">Inspect the source trail</h2>
    <p>Source version {tremorVersion}. Primary-source inspection with AI assistance; independent clinical and anatomical review is pending. A successful retrieval checks source identity and bytes, not the correctness of every claim. Recheck reminders use a 90-day operational interval.</p>
    {tremorSources.map(s=><details className="lab-source" key={s.id}><summary>{s.title} · {s.date}</summary>
      <p><a href={s.url} target="_blank" rel="noopener noreferrer">Open {s.identifier}</a> · {s.kind}</p><p>{s.locator}</p><p>{s.scope}</p>
      <p>{now ? sourceHealth(s,now) : 'Checking recorded retrieval age…'}. Last recorded retrieval: {s.checkedAt ? new Date(s.checkedAt).toLocaleString('en-US',{timeZone:'America/Los_Angeles',timeZoneName:'short'}) : 'not verified'}.</p>
      <p>Recorded response SHA-256: <code>{s.sha256 || 'not recorded'}</code></p>
      {s.checkUrl && <p><a href={s.checkUrl} target="_blank" rel="noopener noreferrer">Machine-readable retrieval endpoint</a> · the reader link above opens the human-facing source.</p>}
    </details>)}
  </section>;
}
