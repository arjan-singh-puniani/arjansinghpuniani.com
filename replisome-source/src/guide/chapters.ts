import { ReplicationEngine } from '../simulation/engine';

// These are the first fragment's fixed-step reaction boundaries.
export const chapters = [
  { label: 'Meet the fork', actor: 'cmg', start: 0, end: 0, title: 'One fork. Two ways to copy.', text: 'The original DNA opens at the fork. Each exposed strand becomes a template for a new strand.', result: '', look: 'Follow one lagging-strand fragment from its starter to a continuous backbone.' },
  { label: 'Open DNA', actor: 'cmg', start: 0, end: 1.1, title: 'Open the double helix.', text: 'CMG helicase separates the original strands. Pol ε copies the leading strand continuously as the fork opens.', result: 'Two templates are exposed. The lagging copy needs a starter before it can grow.', look: 'Find the purple CMG where the double helix splits.' },
  { label: 'Make a starter', actor: 'alpha', start: 1.1, end: 4.1, title: 'Give the fragment a start.', text: 'Pol α–primase makes a short RNA primer, then adds a little DNA. This starter supplies a free 3′ end for further DNA synthesis.', result: 'A short RNA–DNA starter is ready. It is not yet a complete fragment.', look: 'Watch the mint starter form beside Pol α–primase.' },
  { label: 'Load the clamp', actor: 'rfc', start: 4.1, end: 5.3, title: 'Attach the sliding clamp.', text: 'RFC loads the PCNA ring at the starter’s 3′ end. PCNA helps the next polymerase stay attached to DNA.', result: 'PCNA is loaded. The starter can now be handed to Pol δ.', look: 'Follow RFC and the gold PCNA ring at the starter.' },
  { label: 'Copy the fragment', actor: 'delta', start: 5.3, end: 11.1, title: 'Follow the growing end.', text: 'Pol δ travels with PCNA as it extends the fragment. New DNA grows 5′→3′, away from this fork along the lagging template.', result: 'The copy reaches the preceding fragment. Its RNA primer still needs to be replaced.', look: 'Follow the blue Pol δ and gold clamp along the DNA.' },
  { label: 'Replace the primer', actor: 'fen1', start: 11.1, end: 13.5, title: 'Replace the RNA starter.', text: 'Pol δ displaces the preceding RNA primer and FEN1 cuts the short flap. DNA replaces the RNA in this simplified pathway.', result: 'The RNA is replaced with DNA. A nick—a missing backbone bond—remains.', look: 'Watch FEN1 where the two fragments meet.' },
  { label: 'Seal the nick', actor: 'ligase', start: 13.5, end: 15.4, title: 'Make the backbone continuous.', text: 'DNA ligase I seals the nick between adjacent DNA pieces after primer processing.', result: 'One Okazaki fragment is complete. This sequence repeats as more template opens.', look: 'Watch the amber nick marker disappear.' },
] as const;

export function prepareChapter(engine: ReplicationEngine, index: number, play = false) {
  engine.held.clear();
  engine.seek(chapters[index].start);
  engine.mode = 'watch';
  engine.paused = !play || index === 0;
}

export function advanceChapter(engine: ReplicationEngine, index: number, seconds: number) {
  const end = chapters[index].end;
  engine.advance(Math.max(0, Math.min(seconds, end - engine.time)));
  if (engine.time + 1e-8 >= end) engine.paused = true;
}
