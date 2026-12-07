import { useEffect, useRef } from 'react';
import { ArrowRight, RotateCcw, ChevronLeft, Play, Pause } from 'lucide-react';
import { ReplicationEngine } from '../simulation/engine';
import { chapters } from './chapters';

type Props = {
  engine: ReplicationEngine;
  index: number;
  onChapter: (index: number, play?: boolean) => void;
  onToggle: () => void;
  onExplore: () => void;
  onPlay: () => void;
};

export default function GuidePanel({ engine, index, onChapter, onToggle, onExplore, onPlay }: Props) {
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => { if (body.current) body.current.scrollTop = 0; }, [index]);
  const chapter = chapters[index];
  const done = index > 0 && engine.time + 1e-8 >= chapter.end;
  const running = !engine.paused;
  return (
    <aside className="guide-panel" aria-label="Guided replication tour">
      <div className="tour-progress" role="group" aria-label={`Step ${index + 1} of ${chapters.length}: ${chapter.label}`}>
        <span>{index + 1} / {chapters.length}</span>
        <ol>
          {chapters.map((c, i) => (
            <li key={c.label} aria-current={index === i ? 'step' : undefined} className={i < index ? 'complete' : ''}>
              <span className="sr-only">{c.label}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="tour-body" ref={body} tabIndex={0} role="region" aria-label="Current tour explanation">
        <h1>{chapter.title}</h1>
        <p>{chapter.text}</p>
        {index === 0 && (
          <dl className="tour-strands">
            <div><dt>Leading strand</dt><dd>Copied continuously by Pol ε.</dd></div>
            <div><dt>Lagging strand</dt><dd>Built in fragments. Follow one through this tour.</dd></div>
          </dl>
        )}
        {!done && <p className="tour-look">{chapter.look}</p>}
        <div className="tour-result" role="status">
          <p>{done ? chapter.result : index === 0
            ? 'Each reaction stops at a checkpoint. Continue when you’re ready.'
            : running ? 'Watching this handoff. It will stop at the checkpoint.'
            : 'Ready to watch. You can pause the reaction at any point.'}</p>
        </div>
      </div>
      <div className="tour-actions">
        {done && index === chapters.length - 1 ? (
          <button className="primary" onClick={onExplore}>Explore the machine <ArrowRight size={16} /></button>
        ) : (
          <button className="primary" onClick={() => index === 0 || done ? onChapter(index + 1, true) : onToggle()}>
            {index === 0 ? 'Start the tour' : done
              ? `Next: ${chapters[index + 1].label.toLowerCase()}`
              : running ? 'Pause reaction' : 'Watch reaction'}
            {running ? <Pause size={16} /> : index === 0 || done ? <ArrowRight size={16} /> : <Play size={16} />}
          </button>
        )}
        <div className="tour-secondary">
          <button disabled={index === 0} onClick={() => onChapter(index - 1)}><ChevronLeft size={14} /> Back</button>
          {index > 0 && <button onClick={() => onChapter(index, true)}><RotateCcw size={13} /> Replay</button>}
          {done && index === chapters.length - 1 && <button onClick={onPlay}>Build it yourself <ArrowRight size={13} /></button>}
        </div>
      </div>
      {!(done && index === chapters.length - 1) && <button className="tour-skip" onClick={onExplore}>Take control <ArrowRight size={12} /></button>}
    </aside>
  );
}
