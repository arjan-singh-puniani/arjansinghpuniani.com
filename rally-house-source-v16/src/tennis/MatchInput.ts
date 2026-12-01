import { clamp } from '../rendering/Math3D.js';
import { CHAMPIONSHIP_TUNING } from './ChampionshipTuning.js';

export type MatchShot = 'drive' | 'lob';

export interface MatchMovementIntent {
  x: number;
  z: number;
}

/**
 * MatchInput turns keyboard and touch events into a small, frame-rate-independent
 * intent model. It never moves a Character directly. InteractiveMatchSystem is
 * the sole consumer of these values, which keeps DOM/input behavior separate
 * from tennis simulation.
 */
export class MatchInput {
  private readonly heldKeys = new Set<string>();
  private touchMovement: MatchMovementIntent = { x: 0, z: 0 };
  private swingAge = Number.POSITIVE_INFINITY;
  private swingQueued = false;
  private swingAim = 0;
  private direction = 0;
  private directionAge = 0;
  private swingShape = 0;
  private swingShot: MatchShot = 'drive';

  enabled = false;

  setEnabled(enabled: boolean) {
    if (this.enabled === enabled) return;

    this.enabled = enabled;

    if (!enabled) {
      this.reset();
    }
  }

  update(dt: number) {
    if (!this.enabled || !Number.isFinite(dt) || dt <= 0) return;

    this.syncDirection();
    if (this.direction) this.directionAge = Math.min(.45, this.directionAge + dt);

    if (this.swingQueued) {
      this.swingAge += dt;

      if (this.swingAge > CHAMPIONSHIP_TUNING.swingBufferSeconds) {
        this.clearSwing();
      }
    }
  }

  handleKeyDown(event: KeyboardEvent) {
    if (!this.enabled) return false;

    const key = event.key.toLowerCase();
    const handled =
      key === 'w' ||
      key === 'a' ||
      key === 's' ||
      key === 'd' ||
      key.startsWith('arrow') ||
      key === ' ' || key === 'q';

    if (!handled) return false;

    event.preventDefault();

    if (key === ' ' || key === 'q') {
      if (!event.repeat) this.queueSwing(key === 'q' ? 'lob' : 'drive');
      return true;
    }

    this.heldKeys.add(key);
    this.syncDirection();
    return true;
  }

  handleKeyUp(event: KeyboardEvent) {
    if (!this.enabled) return false;

    const key = event.key.toLowerCase();
    const handled =
      key === 'w' ||
      key === 'a' ||
      key === 's' ||
      key === 'd' ||
      key.startsWith('arrow');

    if (!handled) return false;

    event.preventDefault();
    this.heldKeys.delete(key);
    this.syncDirection();
    return true;
  }

  queueSwing(shot: MatchShot = 'drive') {
    if (!this.enabled) return;

    this.swingQueued = true;
    this.swingAge = 0;
    this.syncDirection();
    this.swingAim = this.movement().x;
    // Capture the hold with aim: moving to recover cannot charge or redirect this shot.
    this.swingShape = this.currentSwingShape();
    // Shot choice and aim form one command; recovery movement cannot rewrite it.
    this.swingShot = shot;
  }

  hasBufferedSwing() {
    return this.enabled && this.swingQueued;
  }

  /**
   * Returns how long ago the player pressed swing.
   * InteractiveMatchSystem uses this to judge the actual button timing rather
   * than the later frame on which a buffered command becomes actionable.
   */
  bufferedSwingAge() {
    return this.hasBufferedSwing() ? this.swingAge : Number.POSITIVE_INFINITY;
  }

  bufferedSwingAim() {
    return this.hasBufferedSwing() ? this.swingAim : 0;
  }

  /** Read the same hold used by queueSwing without advancing or consuming input. */
  currentSwingShape() {
    return this.enabled ? this.directionAge / .45 * Math.abs(this.movement().x) : 0;
  }

  bufferedSwingShape() {
    return this.hasBufferedSwing() ? this.swingShape : 0;
  }

  bufferedSwingShot(): MatchShot {
    return this.hasBufferedSwing() ? this.swingShot : 'drive';
  }

  consumeSwing() {
    if (!this.hasBufferedSwing()) return false;

    this.clearSwing();
    return true;
  }

  setTouchMovement(x: number, z: number) {
    if (!this.enabled) return;
    this.touchMovement = {
      x: Number.isFinite(x) ? clamp(x, -1, 1) : 0,
      z: Number.isFinite(z) ? clamp(z, -1, 1) : 0,
    };
    this.syncDirection();
  }

  // Releasing, reversing, or opposing directions starts a fresh hold; key repeat does not.
  private syncDirection() {
    const x = this.movement().x;
    const direction = Math.abs(x) > .18 ? Math.sign(x) : 0;
    if (direction !== this.direction) this.directionAge = 0;
    this.direction = direction;
  }

  movement(): MatchMovementIntent {
    if (!this.enabled) return { x: 0, z: 0 };

    let x = this.touchMovement.x;
    let z = this.touchMovement.z;

    if (this.heldKeys.has('a') || this.heldKeys.has('arrowleft')) x -= 1;
    if (this.heldKeys.has('d') || this.heldKeys.has('arrowright')) x += 1;
    if (this.heldKeys.has('w') || this.heldKeys.has('arrowup')) z -= 1;
    if (this.heldKeys.has('s') || this.heldKeys.has('arrowdown')) z += 1;

    const length = Math.hypot(x, z);
    if (length > 1) {
      x /= length;
      z /= length;
    }

    return { x, z };
  }

  reset() {
    this.direction = 0;
    this.directionAge = 0;
    this.heldKeys.clear();
    this.touchMovement = { x: 0, z: 0 };
    this.clearSwing();
  }

  private clearSwing() {
    this.swingQueued = false;
    this.swingAge = Number.POSITIVE_INFINITY;
    this.swingAim = 0;
    this.swingShot = 'drive';
    this.swingShape = 0;
  }
}
