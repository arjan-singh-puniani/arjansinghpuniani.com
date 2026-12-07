import { describe, expect, it } from 'vitest';
import { ReplicationEngine } from '../src/simulation/engine';
import { chapters, prepareChapter, advanceChapter } from '../src/guide/chapters';

describe('guided reaction checkpoints', () => {
  it('starts still, ready for the student', () => {
    const engine = new ReplicationEngine();
    prepareChapter(engine, 0);
    advanceChapter(engine, 0, 10);
    expect(engine.time).toBe(0);
    expect(engine.paused).toBe(true);
  });
  for (let index = 1; index < chapters.length; index++) {
    it(`stops exactly after ${chapters[index].label}`, () => {
      const engine = new ReplicationEngine();
      engine.setHeld('cmg', true);
      prepareChapter(engine, index, true);
      expect(engine.held.size).toBe(0);
      expect(engine.time).toBeCloseTo(chapters[index].start);
      for (let i = 0; i < 1000; i++) advanceChapter(engine, index, 0.017);
      expect(engine.time).toBeCloseTo(chapters[index].end);
      expect(engine.paused).toBe(true);
      const tick = engine.tick;
      advanceChapter(engine, index, 100);
      expect(engine.tick).toBe(tick);
      if (index === chapters.length - 1) expect(engine.fragments[0].stage).toBe('MATURE_FRAGMENT');
    });
  }
  it('replay returns to the same molecular state; manual pause holds it', () => {
    const engine = new ReplicationEngine();
    prepareChapter(engine, 4, true);
    const initial = JSON.stringify(engine.fragments);
    advanceChapter(engine, 4, 2);
    engine.paused = true;
    const tick = engine.tick;
    advanceChapter(engine, 4, 2);
    expect(engine.tick).toBe(tick);
    prepareChapter(engine, 4);
    expect(JSON.stringify(engine.fragments)).toBe(initial);
  });
});
