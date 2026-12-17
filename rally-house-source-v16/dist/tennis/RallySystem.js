import { COURT_MIN_X, COURT_MAX_X } from './CourtGeometry.js';
import { Vec3, clamp, smoothstep } from '../rendering/Math3D.js';
import { BallPhysics, solveLaunch } from './BallPhysics.js';
import { CHAMPIONSHIP_CONTACT_FEEL, CHAMPIONSHIP_TUNING } from './ChampionshipTuning.js';
const fract = (v) => v - Math.floor(v);
const hash = (n) => fract(Math.sin(n * 12.9898 + 78.233) * 43758.5453);
export class RallySystem {
    north;
    south;
    ball = new BallPhysics();
    enabled = true;
    rallyCount = 0;
    bestRally = 0;
    sessionHits = 0;
    score = {};
    errors = {};
    cue = '';
    flightHitter = null;
    hitter = 0;
    shotTimer = .4;
    shotCount = 0;
    trail = [];
    trailSpeed = 0;
    impactBurst = 0;
    pending = null;
    lastContact = null;
    lastContactFrame = null;
    waitingForReceiver = false;
    callbacks;
    netRipple = 0;
    lastOutcome = 'clean';
    constructor(north, south, callbacks = {}) {
        this.north = north;
        this.south = south;
        this.callbacks = callbacks;
        this.north.face(this.south.position);
        this.south.face(this.north.position);
    }
    start() { this.sessionHits = 0; this.score = { [this.north.id]: 0, [this.south.id]: 0 }; this.errors = { [this.north.id]: 0, [this.south.id]: 0 }; this.bestRally = 0; this.enabled = true; this.rallyCount = 0; this.ball.active = false; this.shotTimer = .16; this.waitingForReceiver = false; this.pending = null; this.trail = []; this.trailSpeed = 0; this.impactBurst = 0; this.lastContact = null; this.lastContactFrame = null; this.hitter = 0; this.north.setAnimation('ready'); this.south.setAnimation('ready'); }
    stop() { this.enabled = false; this.ball.active = false; this.trail = []; this.trailSpeed = 0; this.impactBurst = 0; this.lastContact = null; this.lastContactFrame = null; this.pending = null; this.waitingForReceiver = false; this.north.clearCourtMove(); this.south.clearCourtMove(); this.north.setLook(undefined); this.south.setLook(undefined); }
    stagedBall(p) {
        const remaining = Math.max(.001, p.contactAt - p.captureAt), t = clamp((p.hitter.animTime - p.captureAt) / remaining, 0, 1), live = p.hitter.racketContactPoint(), planned = p.contactTarget ?? live;
        const contact = Vec3.lerp(planned, live, smoothstep(.70, 1, t));
        if (p.state === 'serve') {
            return p.hitter.serveBallPoint();
        }
        if (p.incomingStart) {
            const q = Vec3.lerp(p.incomingStart, contact, t);
            q.y -= .5 * this.ball.gravity * remaining * remaining * t * (1 - t);
            return q;
        }
        return contact.clone();
    }
    update(dt) {
        if (!this.enabled)
            return;
        this.impactBurst = Math.max(0, this.impactBurst - dt * 4.8);
        this.netRipple = Math.max(0, this.netRipple - dt * 3.8);
        if (this.pending) {
            const p = this.pending;
            if (p.state === 'serve' && !p.impactStarted && p.hitter.state !== 'serve') {
                this.finishError('miss');
                return;
            }
            if (!p.captured && p.hitter.animTime >= p.captureAt) {
                p.incomingStart = this.ball.position.clone();
                p.captureAt = Math.max(0, p.hitter.animTime - dt);
                this.ball.active = false;
                p.captured = true;
            }
            if (!p.released && p.captured) {
                if (!p.impactStarted) {
                    const staged = this.stagedBall(p), frame = p.hitter.racketContactFrame(), gap = Vec3.sub(staged, frame.center).len();
                    // The independent serve toss must meet the live string bed before launch.
                    const contactWindow = p.hitter.animTime >= p.contactAt - .025;
                    if (contactWindow && gap <= (p.state === 'serve' ? .055 : .12)) {
                        p.impactStarted = true;
                        p.latchRemaining = CHAMPIONSHIP_CONTACT_FEEL[p.outcome === 'frame' ? 'frame' : 'clean'].dwell;
                        this.flightHitter = p.hitter;
                        this.sessionHits++;
                        this.callbacks.onShot?.(p.evidence);
                        this.lastContact = frame.center.clone();
                        this.lastContactFrame = { rotation: frame.rotation.clone(), horizontal: frame.horizontal.clone(), vertical: frame.vertical.clone() };
                        p.hitter.notifyRacketImpact(p.outcome === 'frame' ? 'frame' : p.outcome === 'net' ? 'net' : 'clean');
                        this.impactBurst = 1;
                        this.lastOutcome = p.outcome;
                        this.waitingForReceiver = false;
                        // Sound and visual burst begin on the same authoritative contact event.
                        this.callbacks.onHit?.(p.outcome === 'frame' ? 'frame' : 'clean', solveLaunch(frame.center, p.target, p.flight, this.ball.gravity).len());
                        if (p.state === 'serve')
                            this.releaseBall(p, frame.center);
                    }
                }
                else {
                    p.latchRemaining -= dt;
                    if (p.latchRemaining <= 0) {
                        this.releaseBall(p, p.hitter.racketContactFrame().center);
                    }
                }
            }
            if (p.hitter.animTime >= p.duration) {
                if (!p.impactStarted) {
                    this.finishError('miss');
                    return;
                }
                this.recover(p);
                if (p.released)
                    this.pending = null;
            }
        }
        if (this.ball.active) {
            this.north.setLook(this.ball.position);
            this.south.setLook(this.ball.position);
            const ev = this.ball.update(dt), speed = this.ball.velocity.len();
            this.trailSpeed = speed;
            if (speed > 4.2) {
                this.trail.unshift(this.ball.position.clone());
                if (this.trail.length > 18)
                    this.trail.pop();
            }
            else if (this.trail.length)
                this.trail.pop();
            if (ev.bounced) {
                this.callbacks.onBounce?.();
                if (this.ball.bounces === 1)
                    this.waitingForReceiver = true;
            }
            if (ev.net) {
                this.callbacks.onNet?.();
                this.netRipple = 1;
                this.finishError('net');
                return;
            }
            if (!this.pending || this.pending.released) {
                const receiver = this.hitter === 0 ? this.south : this.north, front = (this.ball.position.z - receiver.position.z) * -Math.sign(receiver.position.z);
                const inward = this.ball.velocity.z * Math.sign(receiver.position.z) > .1, arrival = front / Math.max(.1, Math.abs(this.ball.velocity.z));
                const stroke = this.strokeFor(receiver, this.ball.position), lead = receiver.shotContactTime(stroke);
                // Begin the unit turn while the ball is still in free flight; only assist the final approach.
                if (inward && front > .40 && arrival <= lead + .025 && Math.abs(this.ball.position.x - receiver.position.x) < 1.50) {
                    if (this.pending) {
                        this.recover(this.pending);
                        this.pending = null;
                    }
                    let height = this.ball.position.y + this.ball.velocity.y * lead + .5 * this.ball.gravity * lead * lead;
                    const landing = this.ball.firstLanding(), bounceAt = landing ? (landing.z - this.ball.position.z) / this.ball.velocity.z : Infinity;
                    if (bounceAt < lead) {
                        const after = lead - bounceAt, up = -(this.ball.velocity.y + this.ball.gravity * bounceAt) * this.ball.restitution;
                        height = this.ball.radius + up * after + .5 * this.ball.gravity * after * after;
                    }
                    receiver.setIncomingContact(new Vec3(this.ball.position.x + this.ball.velocity.x * lead, height, receiver.position.z - Math.sign(receiver.position.z) * .75));
                    this.waitingForReceiver = false;
                    this.hitter = 1 - this.hitter;
                    this.prepareHit(this.ball.position);
                }
            }
            if (!this.ball.active && this.waitingForReceiver) {
                this.waitingForReceiver = false;
                this.finishError(this.lastOutcome === 'long' ? 'long' : 'frame');
            }
            else if (!this.ball.active && !this.waitingForReceiver && this.lastOutcome === 'long')
                this.finishError('long');
            return;
        }
        if (this.pending)
            return;
        this.shotTimer -= dt;
        if (this.shotTimer <= 0)
            this.prepareHit(null);
    }
    finishError(kind) {
        const striker = this.flightHitter ?? (this.hitter === 0 ? this.north : this.south);
        const receiver = striker === this.north ? this.south : this.north;
        const lastHitter = kind === 'net' || kind === 'long' || kind === 'miss' ? striker : receiver;
        lastHitter.setEmotion(kind === 'net' ? 'frustrated' : 'disappointed', .8);
        lastHitter.trigger('reactMiss');
        const other = lastHitter === this.north ? this.south : this.north;
        this.score[other.id] = (this.score[other.id] ?? 0) + 1;
        this.errors[lastHitter.id] = (this.errors[lastHitter.id] ?? 0) + 1;
        this.callbacks.onPoint?.(other.id, lastHitter.id, kind);
        other.setEmotion('attentive', .55);
        this.callbacks.onMiss?.(lastHitter.id, kind);
        this.rallyCount = 0;
        this.waitingForReceiver = false;
        this.pending = null;
        this.ball.active = false;
        this.trail = [];
        this.trailSpeed = 0;
        this.shotTimer = .72;
    }
    releaseBall(p, point) {
        p.released = true;
        this.ball.launch(point, p.target, p.flight);
        this.trail = [];
        this.trailSpeed = this.ball.velocity.len();
        if (p.outcome === 'clean' || p.outcome === 'frame') {
            this.rallyCount++;
            this.bestRally = Math.max(this.bestRally, this.rallyCount);
            this.callbacks.onRally?.(this.rallyCount);
        }
    }
    outcomeFor(hitter, state) {
        if (state === 'serve' && this.shotCount === 0)
            return 'clean';
        const skill = clamp(hitter.tennisSkill() - Math.min(.08, this.sessionHits * .0008), .35, .98), r = hash(this.shotCount * 3.71 + hitter.id.length * 5.13);
        const errorChance = .025 + (1 - skill) * .21;
        if (r > errorChance)
            return 'clean';
        const kind = hash(this.shotCount * 8.11 + hitter.id.charCodeAt(0));
        return kind < .42 ? 'frame' : kind < .72 ? 'net' : 'long';
    }
    recover(p) {
        if (p.hitter.state === p.state) {
            p.hitter.setAnimation('ready');
            p.hitter.clearShotIntent();
            p.hitter.moveOnCourt(new Vec3(1, 0, p.hitter.position.z < 0 ? -5 : 5), p.receiver.position, false);
        }
    }
    strokeFor(hitter, incoming) {
        if (!incoming)
            return 'serve';
        if (hitter.practiceCue === 'preparation')
            return 'swingForehand';
        if (this.shotCount % 7 === 5)
            return 'volley';
        return (incoming.x - hitter.position.x) * Math.sign(hitter.position.z) * hitter.handednessSign < 0 ? 'swingBackhand' : 'swingForehand';
    }
    prepareHit(incoming) {
        const hitter = this.hitter === 0 ? this.north : this.south, receiver = this.hitter === 0 ? this.south : this.north;
        const side = this.hitter === 0 ? -1 : 1;
        const pattern = [-.92, .62, -.34, 1.00, .18, -.72, .48, .86, -.12];
        let targetX = clamp(1 + pattern[this.shotCount % pattern.length], COURT_MIN_X + .3, COURT_MAX_X - .3);
        const receiverZ = receiver.position.z;
        let targetDepth = receiverZ + side * (1.85 + ((this.shotCount % 3) - 1) * .18);
        let flight = .79 + (this.shotCount % 4) * .04;
        const state = this.strokeFor(hitter, incoming);
        if (receiver.practiceCue === 'rhythm')
            flight += .12;
        const outcome = this.outcomeFor(hitter, state);
        if (outcome === 'frame') {
            targetX = clamp(targetX + (hash(this.shotCount + 4) > .5 ? .85 : -.85), COURT_MIN_X - .2, COURT_MAX_X + .2);
            flight *= 1.03;
        }
        if (outcome === 'net') {
            targetDepth = side < 0 ? 1.6 : -1.6;
            flight = .39;
        }
        if (outcome === 'long') {
            targetDepth = receiverZ - side * 2.75;
            flight = .84;
        }
        const target = new Vec3(targetX, .11, targetDepth);
        const receiveX = clamp(targetX + (receiver.practiceCue === 'spacing' ? .40 : (this.shotCount % 2 ? .22 : -.18)), COURT_MIN_X + .3, COURT_MAX_X - .3), receiveZ = receiver.position.z < 0 ? -5 : 5;
        receiver.moveOnCourt(new Vec3(receiveX, 0, receiveZ), hitter.position);
        receiver.setLook(hitter.position);
        receiver.setEmotion('focused', .8);
        hitter.face(target);
        hitter.setLook(receiver.position);
        hitter.triggerShot(state, target);
        const kin = hitter.debugKinematics(), contactAt = hitter.shotContactTime(state), duration = hitter.shotDuration(state);
        const evidence = { who: hitter.id, stroke: state, preparation: clamp((contactAt - .24) / .15, 0, 1), spacing: incoming && kin.contactTarget ? clamp(1 - Vec3.sub(incoming, kin.contactTarget).len() / 1.5, 0, 1) : .75, recovery: clamp(1 - Math.abs(hitter.position.x - 1) / 2.8, 0, 1), clean: outcome === 'clean' };
        this.pending = { evidence, hitter, receiver, state, target, flight, contactAt, duration, released: false, impactStarted: false, latchRemaining: 0, outcome, incomingStart: incoming?.clone() ?? null, contactTarget: kin.contactTarget?.clone() ?? null, captureAt: state === 'serve' ? 0 : Math.max(0, contactAt - .10), captured: state === 'serve' || !this.ball.active };
        this.shotCount++;
    }
    meshes() {
        const m = [], diameter = CHAMPIONSHIP_TUNING.ballVisualDiameter;
        if (this.pending && this.pending.captured && !this.pending.released) {
            const p = this.pending;
            if (p.impactStarted) {
                const frame = p.hitter.racketContactFrame();
                // The same ball flattens briefly along the live string-bed normal.
                m.push({ kind: 'sphere', position: frame.center.clone(), rotation: frame.rotation.clone(), scale: new Vec3(diameter * 1.15, diameter * 1.15, diameter * .38), color: '#d5df58', unlit: true, noShadow: true });
            }
            else {
                const q = this.stagedBall(p);
                m.push({ kind: 'sphere', position: q, scale: new Vec3(diameter, diameter, diameter), color: '#cbdc55', unlit: true });
            }
        }
        if (this.ball.active) {
            const glow = clamp((this.trailSpeed - 3.8) / 7.5, 0, 1);
            for (let i = this.trail.length - 1; i >= 0; i--) {
                const q = this.trail[i], life = 1 - i / Math.max(1, this.trail.length), size = .025 + .045 * life, alpha = (.045 + .30 * life) * (.45 + .55 * glow);
                m.push({ kind: 'sphere', position: q.clone(), scale: new Vec3(size, size, size), color: '#b7e34a', alpha, unlit: true, noShadow: true });
            }
            const squash = this.ball.position.y < .14 ? .82 : 1;
            m.push({ kind: 'sphere', position: this.ball.position.clone(), scale: new Vec3(diameter / squash, diameter * squash, diameter / squash), color: '#cbdc55', unlit: true }, { kind: 'sphere', position: new Vec3(this.ball.position.x, .025, this.ball.position.z), scale: new Vec3(.23, .024, .14), color: '#435448', alpha: .14, unlit: true, noShadow: true });
        }
        if (this.impactBurst > 0 && this.lastContact && this.lastContactFrame) {
            const q = this.lastContact, t = 1 - this.impactBurst, ring = .30 + t * .31, frame = this.lastContactFrame;
            // Cream pop first, tennis-green echo second. Both lie in the actual string-bed plane.
            m.push({ kind: 'torus', position: q.clone(), rotation: frame.rotation.clone(), scale: new Vec3(ring * 1.05, ring * 1.18, .15), color: '#fff0c8', alpha: .62 * this.impactBurst, unlit: true, noShadow: true }, { kind: 'torus', position: q.clone(), rotation: frame.rotation.clone(), scale: new Vec3(ring * .72, ring * .82, .10), color: '#bce453', alpha: .44 * this.impactBurst, unlit: true, noShadow: true });
            m.push({ kind: 'sphere', position: q.clone(), scale: new Vec3(.16 + .05 * this.impactBurst, .16 + .05 * this.impactBurst, .16 + .05 * this.impactBurst), color: '#fff7dc', alpha: .52 * this.impactBurst, unlit: true, noShadow: true });
            const spread = .30 + t * .32, axes = [frame.horizontal.clone(), frame.horizontal.clone().scale(-1), frame.vertical.clone(), frame.vertical.clone().scale(-1)];
            for (let i = 0; i < axes.length; i++) {
                const pos = q.clone().add(axes[i].scale(spread * (i < 2 ? 1 : .88))), size = .065 + .026 * this.impactBurst;
                m.push({ kind: 'sphere', position: pos, scale: new Vec3(size, size, size), color: i % 2 ? '#c9e85d' : '#fff0c8', alpha: .68 * this.impactBurst, unlit: true, noShadow: true });
            }
        }
        if (this.netRipple > 0) {
            for (let i = 0; i < 5; i++) {
                const x = -2.2 + i * 1.55, phase = (1 - this.netRipple) * 5 + i * .6;
                m.push({ kind: 'roundBox', position: new Vec3(x, .55, Math.sin(phase) * .045 * this.netRipple), scale: new Vec3(.025, .68, .025), color: '#ede6d7', alpha: .32 * this.netRipple, unlit: true });
            }
        }
        return m;
    }
}
