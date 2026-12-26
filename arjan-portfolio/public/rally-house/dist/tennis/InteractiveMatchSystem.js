import { COURT, COURT_MIN_X, COURT_MAX_X } from './CourtGeometry.js';
import { Vec3, clamp, smoothstep } from '../rendering/Math3D.js';
import { BallPhysics, solveLaunch } from './BallPhysics.js';
import { SERVE_TIMING } from './ServeToss.js';
import { BallTrail } from './BallTrail.js';
import { CHAMPIONSHIP_TUNING, CHAMPIONSHIP_CONTACT_FEEL } from './ChampionshipTuning.js';
const COURT_CENTER_X = COURT.centerX;
const PLAYER_BASELINE_Z = COURT.baselineDepth;
const SINGLES_MIN_X = COURT_MIN_X;
const SINGLES_MAX_X = COURT_MAX_X;
const PLAYABLE_MIN_Z = -COURT.halfLength;
const PLAYABLE_MAX_Z = COURT.halfLength;
function fract(value) {
    return value - Math.floor(value);
}
/** Deterministic pseudo-random value. Replays remain reproducible for QA. */
function hash(seed) {
    return fract(Math.sin(seed * 12.9898 + 78.233) * 43758.5453);
}
/**
 * InteractiveMatchSystem owns one live point at a time.
 *
 * It intentionally reuses Rally House's Character racket solver and BallPhysics
 * rather than implementing a second visual tennis model. The ball is only
 * launched after the staged ball reaches the live racket string-bed frame.
 */
export class InteractiveMatchSystem {
    player;
    opponent;
    opponentProfile;
    input;
    callbacks;
    ball = new BallPhysics();
    enabled = false;
    rallyLength = 0;
    bestRally = 0;
    playerHitPraise = 0;
    lastPlayerQuality = 'clean';
    lastPlayerShot = 'drive';
    playerReturns = 0;
    playerLobs = 0;
    movementX = 0;
    movementZ = 0;
    priorPlayerSpeed = 1;
    priorOpponentSpeed = 1;
    matchClaimed = false;
    bouncePulse = 0;
    bouncePosition = new Vec3();
    landingTarget = null;
    server = 'player';
    receiver = 'opponent';
    flightHitter = null;
    pending = null;
    pointResolved = false;
    pointResultAge = 0;
    pointEnd = null;
    firstBounceSeen = false;
    shotSequence = 0;
    opponentServeDelay = 0;
    opponentReadDelay = 0;
    playerLaneMemory = 0;
    trail = new BallTrail();
    trailSpeed = 0;
    impactBurst = 0;
    impactAge = 1;
    impactQuality = 'clean';
    lastContact = null;
    lastContactFrame = null;
    constructor(player, opponent, opponentProfile, input, callbacks = {}) {
        this.player = player;
        this.opponent = opponent;
        this.opponentProfile = opponentProfile;
        this.input = input;
        this.callbacks = callbacks;
        this.ball.restitution = CHAMPIONSHIP_TUNING.ballRestitution;
    }
    startPoint(server) {
        this.landingTarget = null;
        if (!this.matchClaimed) {
            this.priorPlayerSpeed = this.player.getCourtSpeedScale();
            this.priorOpponentSpeed = this.opponent.getCourtSpeedScale();
            this.matchClaimed = true;
        }
        this.player.matchCompetitor = this.opponent.matchCompetitor = true;
        this.player.racketStowed = this.opponent.racketStowed = false;
        this.player.socialProp = this.opponent.socialProp = null;
        this.opponent.setCourtSpeedScale(this.opponentProfile.movementSpeed);
        this.movementX = this.movementZ = 0;
        this.bouncePulse = 0;
        this.playerHitPraise = 0;
        this.server = server;
        this.receiver = server === 'player' ? 'opponent' : 'player';
        this.flightHitter = null;
        this.pending = null;
        this.pointResolved = false;
        this.pointResultAge = 0;
        this.firstBounceSeen = false;
        this.rallyLength = 0;
        this.ball.active = false;
        this.trail.reset();
        this.trailSpeed = 0;
        this.impactBurst = 0;
        this.impactAge = 1;
        this.lastContact = null;
        this.lastContactFrame = null;
        this.opponentServeDelay = server === 'opponent' ? CHAMPIONSHIP_TUNING.opponentServeReadSeconds + this.opponentProfile.serveCadence : 0;
        this.opponentReadDelay = 0;
        this.enabled = true;
        // Match movement uses the existing court locomotion path. Resetting both
        // players to ready gives point-to-point transitions a consistent baseline.
        this.player.clearCourtMove();
        this.opponent.clearCourtMove();
        this.player.clearShotIntent();
        this.opponent.clearShotIntent();
        this.player.setAnimation('ready');
        this.opponent.setAnimation('ready');
        this.player.face(this.opponent.position);
        this.opponent.face(this.player.position);
    }
    stop() {
        this.pointEnd = null;
        this.landingTarget = null;
        if (this.matchClaimed) {
            this.player.setCourtSpeedScale(this.priorPlayerSpeed);
            this.opponent.setCourtSpeedScale(this.priorOpponentSpeed);
        }
        this.matchClaimed = false;
        this.player.matchCompetitor = this.opponent.matchCompetitor = false;
        this.movementX = this.movementZ = 0;
        this.bouncePulse = 0;
        this.playerHitPraise = 0;
        this.enabled = false;
        this.ball.active = false;
        this.pending = null;
        this.trail.reset();
        this.trailSpeed = 0;
        this.impactBurst = 0;
        this.impactAge = 1;
        this.player.clearCourtMove();
        this.opponent.clearCourtMove();
        this.player.clearShotIntent();
        this.opponent.clearShotIntent();
        this.player.setLook(undefined);
        this.opponent.setLook(undefined);
    }
    update(dt) {
        if (!this.enabled || !Number.isFinite(dt) || dt <= 0) {
            return;
        }
        if (this.pointResolved) {
            const before = this.pointResultAge;
            this.pointResultAge += dt;
            if (before < CHAMPIONSHIP_TUNING.pointReactionSeconds && this.pointResultAge >= CHAMPIONSHIP_TUNING.pointReactionSeconds) {
                // A stopped steering input must not turn baseline recovery into a crawl.
                this.player.setCourtSpeedScale(CHAMPIONSHIP_TUNING.playerMaxCourtSpeedScale);
                this.player.moveOnCourt(new Vec3(COURT_CENTER_X, 0, PLAYER_BASELINE_Z), this.opponent.position, false);
                this.opponent.moveOnCourt(new Vec3(COURT_CENTER_X, 0, -this.opponentProfile.courtDepth), this.player.position, false);
            }
            return;
        }
        this.input.update(dt);
        this.playerHitPraise = Math.max(0, this.playerHitPraise - dt);
        this.bouncePulse = Math.max(0, this.bouncePulse - dt * 3);
        this.impactAge += dt;
        this.impactBurst = Math.max(0, 1 - this.impactAge / CHAMPIONSHIP_CONTACT_FEEL[this.impactQuality].duration);
        this.updatePlayerMovement(dt);
        if (this.pending) {
            this.updatePendingContact(dt);
        }
        if (this.ball.active) {
            this.updateBall(dt);
            return;
        }
        // A pending swing temporarily owns the visual ball. Do not start another
        // shot until that contact has either released the ball or resolved a miss.
        if (this.pending)
            return;
        if (this.rallyLength === 0 && this.flightHitter === null) {
            this.updateServe(dt);
        }
    }
    updateServe(dt) {
        if (this.server === 'player') {
            if (!this.input.hasBufferedSwing())
                return;
            const aim = this.input.bufferedSwingAim();
            this.input.consumeSwing();
            this.prepareShot('player', 'serve', 'clean', aim);
            return;
        }
        this.opponentServeDelay -= dt;
        if (this.opponentServeDelay <= 0) {
            const quality = this.aiQuality(true);
            this.prepareShot('opponent', 'serve', quality);
        }
    }
    updatePlayerMovement(dt) {
        const serving = this.pending?.hitter === this.player && this.pending.stroke === 'serve';
        if (serving && this.player.animTime < this.pending.contactAt + (this.pending.duration - this.pending.contactAt) * SERVE_TIMING.landingFraction) {
            this.movementX = this.movementZ = 0;
            this.player.clearCourtMove();
            return;
        }
        const intent = this.input.movement();
        const moving = Math.hypot(intent.x, intent.z) > .01;
        const reversing = intent.x * this.movementX + intent.z * this.movementZ < 0;
        const rate = reversing ? CHAMPIONSHIP_TUNING.movementReverseSharpness : moving ? CHAMPIONSHIP_TUNING.movementAcceleration : CHAMPIONSHIP_TUNING.movementDeceleration;
        const k = 1 - Math.exp(-rate * dt);
        this.movementX += (intent.x - this.movementX) * k;
        this.movementZ += (intent.z - this.movementZ) * k;
        const strength = Math.hypot(this.movementX, this.movementZ);
        if (strength < .025) {
            this.player.clearCourtMove();
            if (!this.pending || this.pending.hitter !== this.player)
                this.player.setAnimation('ready');
            return;
        }
        this.player.setCourtSpeedScale(CHAMPIONSHIP_TUNING.playerMaxCourtSpeedScale * strength);
        const striking = this.pending?.hitter === this.player && this.pending.stroke !== 'serve' && !this.pending.released;
        // Fast steering stays live through the stroke, but a forward chase may not
        // carry the body through its own planted string-bed contact.
        const contactZ = striking ? this.pending?.contactTarget?.z : undefined;
        const frontLimit = contactZ === undefined ? .9 : Math.min(COURT.baselineDepth, Math.max(.9, contactZ + .48));
        this.player.steerOnCourt(new Vec3(clamp(this.player.position.x + this.movementX / strength * .8, SINGLES_MIN_X + .15, SINGLES_MAX_X - .15), 0, clamp(this.player.position.z + this.movementZ / strength * .8, frontLimit, COURT.baselineDepth)), this.opponent.position);
    }
    /** Meet the ball ahead of the body, not at the baseline under our feet. */
    timeToStrikePlane(character) {
        const plane = character.position.z - Math.sign(character.position.z) * .65;
        return (plane - this.ball.position.z) / this.ball.velocity.z;
    }
    get playerReturnReach() {
        // The opening exchange teaches timing; later returns also require court positioning.
        return this.rallyLength < CHAMPIONSHIP_TUNING.assistContacts
            ? CHAMPIONSHIP_TUNING.assistPlayerReturnReach : CHAMPIONSHIP_TUNING.playerReturnReach;
    }
    /** An edge HUD cue shares the physical return window with the input consumer. */
    playerCue() {
        if (this.pending?.side === 'player' && this.pending.stroke === 'serve' && !this.pending.released)
            return 'serving';
        if (this.playerHitPraise > 0)
            return this.lastPlayerQuality === 'perfect' ? 'sweet' : this.lastPlayerQuality === 'clean' ? 'nice' : 'saved';
        if (this.enabled && !this.pending && this.ball.active && this.receiver === 'player' && this.input.hasBufferedSwing())
            return 'queued';
        if (!this.enabled || this.pending || !this.ball.active || this.receiver !== 'player')
            return 'none';
        const t = this.timeToStrikePlane(this.player);
        return t > -CHAMPIONSHIP_TUNING.returnLateGraceSeconds && t < CHAMPIONSHIP_TUNING.returnCueLeadSeconds && Math.abs(this.ball.position.x - this.player.position.x) < this.playerReturnReach ? 'swing' : 'none';
    }
    /** Read-only presentation of the command that owns the next contact. */
    shotControl() {
        if (!this.enabled || !this.input.enabled || this.pointResolved || this.rallyLength === 0)
            return null;
        const pending = this.pending?.side === 'player' ? this.pending : null;
        if (pending?.released || pending?.stroke === 'serve' || (!pending && this.receiver !== 'player'))
            return null;
        const buffered = this.input.hasBufferedSwing();
        const aim = pending ? pending.aim : buffered ? this.input.bufferedSwingAim() : this.input.movement().x;
        return {
            direction: Math.abs(aim) <= .18 ? 'auto' : aim < 0 ? 'left' : 'right',
            amount: pending ? pending.topspin : buffered ? this.input.bufferedSwingShape() : this.input.currentSwingShape(),
            shot: pending ? pending.shot : buffered ? this.input.bufferedSwingShot() : 'drive',
            locked: !!pending || buffered,
        };
    }
    /** HUD reads completed contacts; pressing a button alone never earns progress. */
    shotLesson() {
        return { returns: this.playerReturns, lobs: this.playerLobs, lastShot: this.lastPlayerShot };
    }
    updateBall(dt) {
        this.player.setLook(this.ball.position);
        this.opponent.setLook(this.ball.position);
        // Consume the player's current intention before advancing the ball. A late
        // press must not lose another whole frame of its already narrow distance.
        if (this.receiver === 'player' && !this.pending) {
            this.tryPlayerReturn();
            if (this.pending) {
                this.updatePendingContact(0);
                if (!this.ball.active)
                    return;
            }
        }
        const beforeActive = this.ball.active;
        const event = this.ball.update(dt);
        const speed = this.ball.velocity.len();
        this.trailSpeed = speed;
        this.trail.update(this.ball.position, dt);
        if (event.net) {
            this.callbacks.onNet?.();
            this.resolvePoint(this.otherSide(this.flightHitter ?? this.server), 'net');
            return;
        }
        if (event.bounced) {
            this.landingTarget = this.ball.position.clone();
            this.bouncePosition = this.ball.position.clone();
            this.bouncePulse = 1;
            this.callbacks.onBounce?.();
            if (!this.firstBounceSeen && !this.inSinglesCourt(this.ball.position)) {
                const reason = this.ball.position.z < PLAYABLE_MIN_Z || this.ball.position.z > PLAYABLE_MAX_Z
                    ? 'long'
                    : 'wide';
                this.resolvePoint(this.otherSide(this.flightHitter ?? this.server), reason);
                return;
            }
            if (!this.firstBounceSeen) {
                this.firstBounceSeen = true;
            }
            else {
                // Two legal bounces means the striker won the point.
                this.resolvePoint(this.flightHitter ?? this.server, 'doubleBounce');
                return;
            }
        }
        if (this.receiver === 'player') {
            this.tryPlayerReturn();
        }
        else {
            this.positionOpponent(dt);
            this.tryOpponentReturn();
        }
        // BallPhysics also deactivates balls that leave its broad simulation bounds.
        // If that occurs before a return, score the point instead of leaving the
        // championship state waiting forever for an inactive ball.
        if (beforeActive && !this.ball.active && !this.pending && !this.pointResolved) {
            const striker = this.flightHitter ?? this.server;
            const winner = this.firstBounceSeen ? striker : this.otherSide(striker);
            const reason = this.firstBounceSeen ? 'miss' : 'long';
            this.resolvePoint(winner, reason);
        }
    }
    canVolley(arrival) {
        // Prepare across the net, but the punch must meet a rally ball on our side; serves must bounce.
        if (this.rallyLength <= 1 || this.player.position.z - .65 <= this.ball.radius || arrival < 0)
            return false;
        const height = this.ball.position.y + this.ball.velocity.y * arrival - .5 * this.ball.gravity * arrival * arrival;
        const gap = Math.abs(this.ball.position.x + this.ball.velocity.x * arrival - this.player.position.x);
        return height >= .85 && height <= 1.65 && gap <= .70;
    }
    tryPlayerReturn() {
        if (this.pending || !this.input.hasBufferedSwing())
            return;
        const velocityZ = this.ball.velocity.z;
        if (velocityZ <= 0.05)
            return;
        const timeToPlayer = this.timeToStrikePlane(this.player);
        if (!this.firstBounceSeen && !this.canVolley(timeToPlayer))
            return;
        const stroke = !this.firstBounceSeen || timeToPlayer < .13 ? 'volley' : this.strokeFor(this.player);
        const contactAt = this.player.shotContactTime(stroke);
        // Do not consume a buffered press until the ball can plausibly meet the
        // player's racket during this animation. Slightly early inputs remain alive
        // through MatchInput's buffer instead of disappearing.
        const inFront = this.player.position.z - this.ball.position.z;
        if (timeToPlayer < -CHAMPIONSHIP_TUNING.returnLateGraceSeconds ||
            timeToPlayer > contactAt + CHAMPIONSHIP_TUNING.returnEarlyLeadSeconds ||
            inFront < .12)
            return;
        const lateralGap = Math.abs(this.ball.position.x - this.player.position.x);
        if (lateralGap > this.playerReturnReach)
            return;
        const pressAge = this.input.bufferedSwingAge();
        const timingAtPress = timeToPlayer + pressAge;
        const timingError = timingAtPress - contactAt;
        const quality = this.playerQuality(timingError, lateralGap);
        const aim = this.input.bufferedSwingAim();
        const shot = this.input.bufferedSwingShot();
        const shape = this.input.bufferedSwingShape();
        this.input.consumeSwing();
        this.prepareShot('player', stroke, quality, aim, shot, shape);
    }
    tryOpponentReturn() {
        if (this.pending)
            return;
        const landing = this.landingTarget ?? this.ball.firstLanding();
        if (!this.firstBounceSeen && (!landing || !this.inSinglesCourt(landing)))
            return;
        const velocityZ = this.ball.velocity.z;
        if (velocityZ >= -0.05)
            return;
        const contactAt = this.opponent.shotContactTime(this.strokeFor(this.opponent));
        const timeToOpponent = this.timeToStrikePlane(this.opponent);
        // Reaction time is represented by waiting longer before committing to the
        // stroke. Better opponents therefore prepare closer to the ideal animation
        // lead without receiving impossible movement or teleportation.
        const reactionPenalty = this.opponentProfile.reaction * 0.45;
        const commitThreshold = contactAt + 0.1 - reactionPenalty;
        if (timeToOpponent <= 0.05 || timeToOpponent > commitThreshold)
            return;
        const lateralGap = Math.abs(this.ball.position.x + this.ball.velocity.x * timeToOpponent - this.opponent.position.x);
        const reach = .85 + this.opponentProfile.contactWindow * 0.65;
        if (lateralGap > reach)
            return;
        const quality = this.aiQuality(false);
        this.prepareShot('opponent', this.strokeFor(this.opponent), quality);
    }
    positionOpponent(dt) {
        if (this.pending?.side === 'opponent')
            return;
        this.opponentReadDelay -= dt;
        if (this.opponentReadDelay > 0)
            return;
        // Read periodically, then commit to walking there. No continuous perfect tracking.
        this.opponentReadDelay = .16 + this.opponentProfile.reaction;
        const landing = this.landingTarget ?? this.ball.firstLanding();
        const depth = Math.min(COURT.baselineDepth, Math.max(this.recoveryDepth(), Math.abs(landing?.z ?? 3) + 2.1));
        const time = (-depth + .65 - this.ball.position.z) / this.ball.velocity.z;
        const error = (hash(this.shotSequence * 13.7 + this.rallyLength) * 2 - 1) * (1 - this.opponentProfile.anticipation) * .6;
        const intercept = this.ball.position.x + this.ball.velocity.x * Math.max(0, time) * this.opponentProfile.anticipation + error;
        const forehandSide = Math.sign(this.opponent.position.z) * this.opponent.handednessSign;
        const spacing = (intercept - this.opponent.position.x) * forehandSide < -.25 ? -.45 : .50;
        // Arrive beside the ball, leaving room for the real racket instead of centering the chest under it.
        const x = clamp(intercept - forehandSide * spacing, SINGLES_MIN_X, SINGLES_MAX_X);
        this.opponent.steerOnCourt(new Vec3(x, 0, -depth), this.player.position);
    }
    recoveryDepth() {
        // Pressure players take time away; a deep lob makes them visibly retreat.
        return this.rallyLength >= CHAMPIONSHIP_TUNING.assistContacts && this.opponentProfile.style === 'pressure'
            ? 5.4 : this.opponentProfile.courtDepth;
    }
    prepareShot(side, stroke, quality, aim, shot = 'drive', shape = 0) {
        if (this.pending || this.pointResolved)
            return;
        if (stroke === 'serve')
            this.pointEnd = null;
        const hitter = side === 'player' ? this.player : this.opponent;
        const receiver = side === 'player' ? this.opponent : this.player;
        const contactAt = hitter.shotContactTime(stroke);
        const duration = hitter.shotDuration(stroke);
        const arrival = this.timeToStrikePlane(hitter);
        const lead = stroke !== 'serve' && Number.isFinite(arrival) ? clamp(arrival, .10, contactAt) : contactAt;
        const predictedContact = this.predictedIncomingContact(lead, hitter);
        // Directional holds shape drives only; contact timing, serves and lobs retain their rules.
        const shaped = side === 'player' && stroke !== 'serve' && shot === 'drive';
        const topspin = shaped && quality !== 'frame' ? clamp(shape, 0, 1) * (quality === 'defensive' ? .5 : 1) : side === 'opponent' && !this.opponentDrop() ? this.opponentProfile.style === 'variety' ? .72 : this.opponentProfile.style === 'lefty' ? .48 : 0 : 0;
        const placedAim = shaped && aim !== undefined && Math.abs(aim) > .18
            ? Math.sign(aim) * (.18 + (Math.abs(aim) - .18) * (.70 + .30 * topspin)) : aim;
        const target = this.targetFor(side, quality, placedAim, shot);
        if (topspin)
            target.z += .35 * topspin;
        // Clean drives leave with intent; low or stretched contacts retain their safer recovery arc.
        const drivePace = shaped ? (.12 * topspin + (quality === 'perfect' ? .06 : quality === 'clean' ? .05 : 0)) * smoothstep(.75, 1.1, predictedContact.y) : 0;
        const flightTime = this.flightTimeFor(side, quality, shot) - drivePace;
        if (stroke !== 'serve') {
            hitter.setIncomingContact(predictedContact);
        }
        hitter.face(target);
        hitter.setLook(receiver.position);
        hitter.triggerShot(stroke, target, lead);
        const contactTarget = hitter.debugKinematics().contactTarget?.clone() ?? null;
        // Short preparation still leaves only the last tenth of a second staged.
        const captureAt = stroke === 'serve' ? 0 : Math.max(hitter.animTime, contactAt - .10);
        this.pending = {
            hitter,
            receiver,
            side,
            stroke,
            quality,
            shot,
            target,
            flightTime,
            topspin,
            aim: aim ?? this.input.movement().x,
            contactAt,
            duration,
            captureAt,
            incomingStart: stroke === 'serve' ? null : this.ball.position.clone(),
            contactTarget,
            captured: stroke === 'serve',
            impactStarted: false,
            released: false,
            recoveryStarted: false,
            latchRemaining: 0,
            normalDirection: 1,
        };
        if (stroke === 'serve') {
            this.ball.active = false;
        }
    }
    updatePendingContact(dt) {
        const pending = this.pending;
        if (!pending)
            return;
        const groundstroke = pending.stroke === 'swingForehand' || pending.stroke === 'swingBackhand';
        if (pending.stroke === 'serve' && !pending.impactStarted && pending.hitter.state !== 'serve') {
            this.resolvePoint(this.otherSide(pending.side), 'miss');
            return;
        }
        if (!pending.captured && (this.firstBounceSeen || pending.stroke === 'volley') && pending.hitter.animTime >= pending.captureAt) {
            pending.incomingStart = this.ball.position.clone();
            // Physics has not advanced this step; align its snapshot to the prior animation clock.
            pending.captureAt = Math.max(0, pending.hitter.animTime - dt);
            this.ball.active = false;
            pending.captured = true;
        }
        if (!pending.released) {
            if (!pending.impactStarted) {
                const staged = this.stagedBall(pending);
                const frame = pending.hitter.racketContactFrame();
                const gap = Vec3.sub(staged, frame.center).len();
                const contactWindow = pending.hitter.animTime >= pending.contactAt - 0.025;
                // The serve toss must reach the strings, rather than triggering on the wider return-assist radius.
                if (pending.captured && contactWindow && gap <= (pending.stroke === 'serve' ? .055 : .12)) {
                    if (pending.side === 'player' && groundstroke && (pending.quality === 'perfect' || pending.quality === 'clean')) {
                        // Judge arrival at the actual strike, so running into position can still earn the drive.
                        const reach = Math.hypot(frame.center.x - pending.hitter.position.x, frame.center.z - pending.hitter.position.z);
                        const quality = reach > 1.25 ? 'defensive' : pending.quality === 'perfect' && (reach > 1.05 || reach < .5) ? 'clean' : pending.quality;
                        if (quality !== pending.quality) {
                            pending.flightTime += this.flightTimeFor('player', quality, pending.shot) - this.flightTimeFor('player', pending.quality, pending.shot);
                            pending.target.z = this.targetFor('player', quality, pending.aim, pending.shot).z + .35 * pending.topspin;
                            pending.quality = quality;
                        }
                    }
                    pending.impactStarted = true;
                    const feel = CHAMPIONSHIP_CONTACT_FEEL[pending.quality];
                    pending.latchRemaining = pending.stroke === 'serve' ? 0 : feel.dwell;
                    this.flightHitter = pending.side;
                    this.receiver = this.otherSide(pending.side);
                    this.firstBounceSeen = false;
                    this.rallyLength += 1;
                    this.bestRally = Math.max(this.bestRally, this.rallyLength);
                    this.lastContact = frame.center.clone();
                    this.lastContactFrame = {
                        rotation: frame.rotation.clone(),
                        horizontal: frame.horizontal.clone(),
                        vertical: frame.vertical.clone(),
                    };
                    pending.normalDirection = Vec3.dot(Vec3.sub(pending.target, frame.center), frame.normal) >= 0 ? 1 : -1;
                    pending.hitter.notifyRacketImpact(pending.quality, pending.normalDirection);
                    if (pending.stroke !== 'serve')
                        pending.hitter.holdRacketContact(feel.hold);
                    this.impactAge = 0;
                    this.impactQuality = pending.quality;
                    this.impactBurst = 1;
                    if (pending.side === 'player') {
                        this.playerHitPraise = .42;
                        this.lastPlayerQuality = pending.quality;
                        this.lastPlayerShot = pending.shot;
                        if (pending.stroke !== 'serve') {
                            this.playerReturns++;
                            if (pending.shot === 'lob')
                                this.playerLobs++;
                        }
                    }
                    this.callbacks.onHit?.(pending.quality, pending.side, clamp((pending.target.x - frame.center.x) / 4, -1, 1), solveLaunch(frame.center, pending.target, pending.flightTime, this.ball.gravity).len(), pending.shot);
                    this.callbacks.onRallyContact?.(pending.side, pending.quality);
                    if (pending.stroke === 'serve')
                        this.releaseBall(pending, frame.center);
                }
            }
            else {
                pending.latchRemaining -= dt;
                if (pending.latchRemaining <= 0) {
                    const frame = pending.hitter.racketContactFrame();
                    this.releaseBall(pending, frame.center);
                }
            }
        }
        // A visibly completed swing that never reached the ball is a real miss.
        if (pending.hitter.animTime >= pending.duration &&
            !pending.impactStarted &&
            !this.pointResolved) {
            this.resolvePoint(this.otherSide(pending.side), 'miss');
            return;
        }
        // Keep the contact extension planted, then recover through the finish with the existing foot solver.
        if (pending.side === 'opponent' && pending.released && !pending.recoveryStarted && pending.hitter.state === pending.stroke && pending.hitter.animTime >= (groundstroke ? pending.contactAt + .12 : pending.duration)) {
            pending.recoveryStarted = true;
            pending.hitter.steerOnCourt(new Vec3(pending.hitter.position.x + (COURT_CENTER_X + this.playerLaneMemory * .35 - pending.hitter.position.x) * this.opponentProfile.recovery, 0, -this.recoveryDepth()), pending.receiver.position);
        }
        if (pending.hitter.animTime >= pending.duration && pending.released) {
            if (pending.hitter.state === pending.stroke) {
                pending.hitter.setAnimation('ready');
                pending.hitter.clearShotIntent();
                // Player steering survives the stroke; no automatic walk to center.
            }
            this.pending = null;
        }
    }
    releaseBall(pending, point) {
        pending.released = true;
        this.ball.launch(point, pending.target, pending.flightTime, pending.topspin);
        this.landingTarget = this.ball.firstLanding();
        this.trail.reset();
        this.trailSpeed = this.ball.velocity.len();
        if (pending.side === 'player') {
            this.opponentReadDelay = this.opponentProfile.reaction;
            // Bounded learning can be wrong-footed: it cannot know the next queued input.
            this.playerLaneMemory = this.playerLaneMemory * .7 + clamp((pending.target.x - COURT_CENTER_X) / COURT.singlesHalfWidth, -1, 1) * .3;
        }
    }
    stagedBall(pending) {
        const frame = pending.hitter.racketContactFrame();
        const liveContact = frame.center;
        if (pending.impactStarted) {
            return liveContact.clone().add(frame.normal.clone().scale(pending.hitter.racketStringOffset() + pending.normalDirection * .035));
        }
        const plannedContact = pending.contactTarget ?? liveContact;
        const remaining = Math.max(0.001, pending.contactAt - pending.captureAt);
        const progress = clamp((pending.hitter.animTime - pending.captureAt) / remaining, 0, 1);
        if (pending.stroke === 'serve') {
            return pending.hitter.serveBallPoint();
        }
        const incoming = pending.incomingStart ?? plannedContact;
        const contact = Vec3.lerp(plannedContact, liveContact, smoothstep(0.72, 1, progress));
        // A ball keeps travelling into contact; easing its position made it hover before the strings.
        const ball = Vec3.lerp(incoming, contact, progress);
        ball.y -= .5 * this.ball.gravity * remaining * remaining * progress * (1 - progress);
        return ball;
    }
    predictedIncomingContact(contactAt, hitter) {
        if (!this.ball.active) {
            return new Vec3(hitter.position.x, 1.05, hitter.position.z - 0.25);
        }
        // Forecast with the same bounce/topspin physics instead of extrapolating through the floor.
        const forecast = Object.assign(new BallPhysics(), this.ball, { position: this.ball.position.clone(), velocity: this.ball.velocity.clone() });
        let remaining = clamp(contactAt, .08, .42);
        while (remaining > .000001 && forecast.active) {
            const step = Math.min(remaining, 1 / 60);
            forecast.update(step);
            remaining -= step;
        }
        return forecast.position;
    }
    strokeFor(character) {
        if (!this.ball.active)
            return 'serve';
        const arrival = clamp(this.timeToStrikePlane(character), 0, .42);
        const localX = (this.ball.position.x + this.ball.velocity.x * arrival - character.position.x) * Math.sign(character.position.z) * character.handednessSign;
        return localX < -0.12 ? 'swingBackhand' : 'swingForehand';
    }
    playerQuality(timingError, lateralGap) {
        const error = Math.abs(timingError);
        const spacingPenalty = Math.max(0, lateralGap - 1.05) * 0.055;
        const adjusted = error + spacingPenalty;
        if (adjusted <= CHAMPIONSHIP_TUNING.perfectWindowSeconds)
            return 'perfect';
        if (adjusted <= CHAMPIONSHIP_TUNING.cleanWindowSeconds)
            return 'clean';
        if (adjusted <= CHAMPIONSHIP_TUNING.defensiveWindowSeconds)
            return 'defensive';
        // An intentional return in the generous physical window stays playable.
        // Timing rewards power and feedback; it does not randomly spray a novice's ball out.
        return 'defensive';
    }
    aiQuality(serve) {
        const seed = this.shotSequence * 7.13 +
            this.opponentProfile.id.length * 11.7 +
            (serve ? 3.1 : 0);
        const roll = hash(seed);
        const precision = this.opponentProfile.contactWindow * 0.42 +
            this.opponentProfile.aimAccuracy * 0.34 +
            this.opponentProfile.anticipation * 0.24;
        this.shotSequence += 1;
        if (!serve) {
            const arrival = this.timeToStrikePlane(this.opponent), lead = this.opponent.shotContactTime(this.strokeFor(this.opponent));
            const reach = .85 + this.opponentProfile.contactWindow * .65;
            const spacing = Math.abs(this.ball.position.x + this.ball.velocity.x * Math.max(0, arrival) - this.opponent.position.x) / reach;
            const height = this.predictedIncomingContact(arrival, this.opponent).y;
            // Forced errors come from late or stretched contacts; comfortable returns never become random mishits.
            if (spacing > .92 || arrival < lead * .45)
                return 'frame';
            if (spacing > .72 || arrival < lead * (1 - .35 * precision) || height < .45 || height > 1.65)
                return 'defensive';
            return roll < precision * .17 ? 'perfect' : 'clean';
        }
        if (roll < precision * 0.17)
            return 'perfect';
        if (roll < precision * 0.78)
            return 'clean';
        if (roll < 0.94 - this.opponentProfile.riskTolerance * 0.08)
            return 'defensive';
        return 'frame';
    }
    opponentDrop() {
        return this.opponentProfile.style === 'variety' && this.rallyLength >= CHAMPIONSHIP_TUNING.assistContacts && this.player.position.z > 5.6 && this.shotSequence % 3 === 2;
    }
    targetFor(side, quality, aim = this.input.movement().x, shot = 'drive') {
        const direction = side === 'player' ? -1 : 1;
        const receiver = side === 'player' ? this.opponent : this.player;
        const assisted = side === 'opponent' && this.rallyLength < CHAMPIONSHIP_TUNING.assistContacts;
        const seed = this.shotSequence * 4.37 + (side === 'player' ? 2.1 : 9.3) + this.rallyLength * 1.7;
        const spread = side === 'player' ? CHAMPIONSHIP_TUNING.playerPlacementSpread : assisted ? CHAMPIONSHIP_TUNING.assistOpponentSpread : .55 + this.opponentProfile.angleBias * .9;
        const variation = (hash(seed) * 2 - 1) * spread;
        // Bounce BEFORE the receiver's strike zone. Baseline-targeting made the
        // old first return effectively impossible, because the ball bounced at the feet.
        let x = clamp(receiver.position.x + variation, SINGLES_MIN_X + .75, SINGLES_MAX_X - .75);
        let depth = quality === 'perfect' ? 3.25 : quality === 'clean' ? 2.95 : 2.25;
        if (assisted) {
            x = clamp(receiver.position.x + .20 + variation, SINGLES_MIN_X + .4, SINGLES_MAX_X - .4);
            depth = clamp(receiver.position.z - 2.3, 1.5, 3.1);
        }
        if (side === 'opponent' && !assisted && quality !== 'defensive') {
            // After the opening exchange, attack the open half instead of feeding the stationary player.
            const openSide = receiver.position.x > COURT_CENTER_X + .25 ? -1 : receiver.position.x < COURT_CENTER_X - .25 ? 1 : hash(seed + 31) < .5 ? -1 : 1;
            const width = COURT.singlesHalfWidth * (.55 + this.opponentProfile.angleBias * .4);
            x = clamp(COURT_CENTER_X + openSide * width + variation * .15, SINGLES_MIN_X + .35, SINGLES_MAX_X - .35);
            if (this.opponentProfile.style === 'retriever')
                depth = 3.5;
            if (this.opponentProfile.id === 'sinner')
                depth = 3.9;
            if (this.opponentProfile.style === 'variety')
                depth = this.opponentDrop() ? 1.15 : 3.8;
            if (this.opponentProfile.style === 'lefty') {
                // Build pressure into the backhand corner, then use the court that opens.
                const pinned = Math.abs(receiver.position.x - COURT_CENTER_X) > COURT.singlesHalfWidth * .3;
                const backhandSide = -receiver.handednessSign * Math.sign(receiver.position.z);
                x = clamp(COURT_CENTER_X + (pinned ? openSide : backhandSide) * width + variation * .15, SINGLES_MIN_X + .35, SINGLES_MAX_X - .35);
                depth = 3.65;
            }
        }
        if (side === 'player') {
            // Keep the opening serve forgiving; placed returns can use the open sideline.
            // A lob trades sharp angles and pace for height, depth and recovery time.
            const margin = this.rallyLength === 0 || shot === 'lob' ? .6 : .3;
            if (Math.abs(aim) > .18)
                x = clamp(COURT_CENTER_X + aim * (COURT.singlesHalfWidth - margin) + variation * .2, SINGLES_MIN_X + margin, SINGLES_MAX_X - margin);
            if (shot === 'lob')
                depth = quality === 'defensive' ? 3.6 : 4.4;
            // A balanced rally drive passes the service box and pushes the receiver back.
            else if (this.rallyLength > 0)
                depth = quality === 'perfect' ? 4.6 : quality === 'clean' ? 4.15 : depth;
        }
        if (quality === 'frame') {
            x += (hash(seed + 18.4) - .5) * 2.1;
            depth = hash(seed + 9) > .85 ? COURT.halfLength + .45 : 2.15;
        }
        return new Vec3(x, this.ball.radius, direction * depth);
    }
    flightTimeFor(side, quality, shot = 'drive') {
        if (side === 'player' && shot === 'lob')
            return 1.48;
        if (side === 'opponent' && this.rallyLength < CHAMPIONSHIP_TUNING.assistContacts)
            return this.rallyLength === 0 ? CHAMPIONSHIP_TUNING.assistOpponentServeFlightSeconds : CHAMPIONSHIP_TUNING.assistOpponentFlightSeconds;
        if (side === 'opponent' && this.opponentDrop())
            return 1.08;
        const power = side === 'opponent' ? this.opponentProfile.power : .78;
        const patience = side === 'opponent' && this.opponentProfile.style === 'retriever' ? .12 : 0;
        return (quality === 'perfect' ? .96 : quality === 'clean' ? 1.02 : 1.14) - (power - .75) * .12 + patience;
    }
    inSinglesCourt(position) {
        return (position.x >= SINGLES_MIN_X &&
            position.x <= SINGLES_MAX_X &&
            position.z >= PLAYABLE_MIN_Z &&
            position.z <= PLAYABLE_MAX_Z);
    }
    resolvePoint(winner, reason) {
        if (this.pointResolved)
            return;
        const position = this.visibleBallPosition() ?? this.ball.position.clone();
        // An unreturned ball is useful at its last bounce, not where it leaves the runoff.
        const mark = reason === 'miss' && this.firstBounceSeen ? this.bouncePosition.clone() : position.clone();
        this.pointEnd = { mark, reason };
        this.pointResolved = true;
        this.pointResultAge = 0;
        this.impactBurst = 0;
        this.impactAge = 1;
        this.player.clearShotIntent();
        this.opponent.clearShotIntent();
        this.player.clearCourtMove();
        this.opponent.clearCourtMove();
        this.landingTarget = null;
        this.ball.active = false;
        this.pending = null;
        this.trail.reset();
        this.input.reset();
        const winnerCharacter = winner === 'player' ? this.player : this.opponent;
        const loserCharacter = winner === 'player' ? this.opponent : this.player;
        winnerCharacter.setEmotion('pleased', 0.75);
        loserCharacter.setEmotion(reason === 'net' ? 'frustrated' : 'disappointed', 0.75);
        if (reason === 'winner' || this.rallyLength >= 6) {
            winnerCharacter.trigger('celebrate');
        }
        else {
            loserCharacter.trigger('reactMiss');
        }
        this.callbacks.onPoint?.(winner, reason, this.rallyLength);
    }
    otherSide(side) {
        return side === 'player' ? 'opponent' : 'player';
    }
    /** Same authoritative visible ball for rendering and detached replay capture. */
    visibleBallPosition() {
        if (this.pending && this.pending.captured && !this.pending.released)
            return this.stagedBall(this.pending);
        if (this.ball.active)
            return this.ball.position.clone();
        return this.enabled && !this.pointResolved && !this.pending && this.rallyLength === 0 && this.flightHitter === null
            ? (this.server === 'player' ? this.player : this.opponent).serveTossPoint() : null;
    }
    meshes(reducedMotion = false) {
        const meshes = [];
        if (this.enabled && this.pointEnd) {
            const { mark, reason } = this.pointEnd, net = reason === 'net';
            if (net)
                meshes.push({ id: 'point-end', kind: 'torus', position: mark.clone(),
                    scale: new Vec3(.44, .44, .065), color: '#fff4bd', alpha: .9, unlit: true, noShadow: true });
            else
                for (let side = -1; side <= 1; side += 2)
                    meshes.push({ id: 'point-end', kind: 'roundBox',
                        position: new Vec3(mark.x, .12, mark.z), rotation: new Vec3(0, side * Math.PI / 4, 0),
                        scale: new Vec3(.52, .018, .065), color: '#fff4bd', unlit: true, noShadow: true });
        }
        if (this.enabled && !this.pointResolved && this.server === 'player' && this.rallyLength === 0 && !this.ball.active && this.input.enabled) {
            // Preview the same target the serve consumes, then keep it locked through the toss.
            const target = this.pending?.stroke === 'serve' ? this.pending.target : !this.pending
                ? this.targetFor('player', 'clean', this.input.hasBufferedSwing() ? this.input.bufferedSwingAim() : this.input.movement().x) : null;
            if (target) {
                meshes.push({ id: 'serve-aim', kind: 'torus', position: new Vec3(target.x, .116, target.z),
                    rotation: new Vec3(Math.PI / 2, 0, 0), scale: new Vec3(.62, .62, .065), color: '#fff4bd', alpha: .85, unlit: true, noShadow: true });
                meshes.push({ kind: 'sphere', position: new Vec3(target.x, .118, target.z), scale: new Vec3(.08, .012, .08), color: '#fff4bd', unlit: true, noShadow: true });
            }
        }
        // Only the incoming player's flight gets a cue. It predicts the actual
        // bounce; it never moves the player or creates a successful return.
        const landing = this.landingTarget;
        if (this.ball.active && this.receiver === 'player' && landing && this.inSinglesCourt(landing) && !this.pending?.captured) {
            meshes.push({ id: 'incoming-landing', kind: 'torus', position: new Vec3(landing.x, .116, landing.z),
                rotation: new Vec3(Math.PI / 2, 0, 0), scale: new Vec3(CHAMPIONSHIP_TUNING.landingCueScale, CHAMPIONSHIP_TUNING.landingCueScale, .065),
                color: '#fff4bd', alpha: CHAMPIONSHIP_TUNING.landingCueOpacity, unlit: true, noShadow: true });
        }
        const visible = this.visibleBallPosition();
        if (visible && !this.pending && !this.ball.active)
            meshes.push({ kind: 'sphere', id: 'match-ball', position: visible.clone(), scale: new Vec3(CHAMPIONSHIP_TUNING.ballVisualDiameter, CHAMPIONSHIP_TUNING.ballVisualDiameter, CHAMPIONSHIP_TUNING.ballVisualDiameter), color: '#f5ff7a', unlit: true, noShadow: true });
        if (visible) {
            meshes.push({ kind: 'sphere', position: new Vec3(visible.x, .108, visible.z), scale: new Vec3(.18, .015, .18), color: '#152c23', alpha: .48, unlit: true, noShadow: true });
            meshes.push({ kind: 'sphere', position: visible.clone(), scale: new Vec3(CHAMPIONSHIP_TUNING.ballHaloDiameter, CHAMPIONSHIP_TUNING.ballHaloDiameter, CHAMPIONSHIP_TUNING.ballHaloDiameter), color: '#fffbc3', alpha: .09, unlit: true, noShadow: true });
        }
        if (this.bouncePulse > 0 && !reducedMotion)
            meshes.push({ kind: 'torus', position: new Vec3(this.bouncePosition.x, .12, this.bouncePosition.z), rotation: new Vec3(Math.PI / 2, 0, 0), scale: new Vec3(.3 + (1 - this.bouncePulse) * .5, .3 + (1 - this.bouncePulse) * .5, .045), color: '#fff4bd', alpha: this.bouncePulse * .6, unlit: true, noShadow: true });
        if (this.pending && this.pending.captured && !this.pending.released) {
            const ball = this.stagedBall(this.pending);
            const scale = this.pending.impactStarted
                ? new Vec3(CHAMPIONSHIP_TUNING.ballVisualDiameter * 1.15, CHAMPIONSHIP_TUNING.ballVisualDiameter * 1.15, CHAMPIONSHIP_TUNING.ballVisualDiameter * .38)
                : new Vec3(CHAMPIONSHIP_TUNING.ballVisualDiameter, CHAMPIONSHIP_TUNING.ballVisualDiameter, CHAMPIONSHIP_TUNING.ballVisualDiameter);
            meshes.push({
                kind: 'sphere',
                id: 'match-ball',
                position: ball,
                rotation: this.pending.hitter.racketContactFrame().rotation,
                scale,
                color: '#f5ff7a', emission: .45,
                unlit: true,
                noShadow: this.pending.impactStarted,
            });
        }
        if (this.ball.active) {
            meshes.push(...this.trail.meshes(this.ball.position, reducedMotion));
            const age = (1 - this.bouncePulse) / 3;
            const diameter = CHAMPIONSHIP_TUNING.ballVisualDiameter;
            const squash = !reducedMotion && this.bouncePulse > 0 && age < .055;
            const stretch = reducedMotion ? 1 : 1 + Math.min(.32, this.trailSpeed * .015);
            const velocity = this.ball.velocity;
            const rotation = squash ? new Vec3() : new Vec3(Math.atan2(Math.hypot(velocity.x, velocity.z), velocity.y), Math.atan2(velocity.x, velocity.z), 0);
            const scale = squash ? new Vec3(diameter * 1.28, diameter * .58, diameter * 1.28)
                : new Vec3(diameter / Math.sqrt(stretch), diameter * stretch, diameter / Math.sqrt(stretch));
            meshes.push({
                kind: 'sphere',
                id: 'match-ball',
                position: this.ball.position.clone(),
                rotation, scale,
                color: '#f5ff7a', emission: .45,
                unlit: true,
            });
        }
        if (!reducedMotion && this.impactBurst > 0 && this.lastContact && this.lastContactFrame) {
            const frame = this.lastContactFrame;
            const feel = CHAMPIONSHIP_CONTACT_FEEL[this.impactQuality];
            const age = 1 - this.impactBurst;
            const release = 1 - (1 - age) * (1 - age);
            const expansion = .18 + release * .48 * feel.flare;
            const color = this.impactQuality === 'perfect' ? '#fff1b7' : this.impactQuality === 'frame' ? '#d9b7a4' : '#dcf781';
            const count = this.impactQuality === 'perfect' ? 8 : this.impactQuality === 'clean' ? 5 : 3;
            for (let i = 0; i < count; i++) {
                const angle = i * Math.PI * 2 / count;
                const spark = this.lastContact.clone()
                    .add(frame.horizontal.clone().scale(Math.cos(angle) * (.10 + release * .52 * feel.flare)))
                    .add(frame.vertical.clone().scale(Math.sin(angle) * (.10 + release * .52 * feel.flare)));
                const size = .055 * (.5 + this.impactBurst * .5) * feel.flare;
                meshes.push({ kind: 'sphere', position: spark, scale: new Vec3(size, size, size), color: i % 2 ? '#fff5d0' : color, alpha: this.impactBurst * .85, unlit: true, noShadow: true });
            }
            meshes.push({
                kind: 'torus',
                position: this.lastContact.clone(),
                rotation: frame.rotation.clone(),
                scale: new Vec3(expansion, expansion * 1.08, 0.13),
                color,
                alpha: Math.min(.85, this.impactBurst * .72 * feel.flare),
                unlit: true,
                noShadow: true,
            });
            meshes.push({
                kind: 'torus',
                position: this.lastContact.clone(),
                rotation: frame.rotation.clone(),
                scale: new Vec3(expansion * 0.68, expansion * 0.74, 0.09),
                color: '#bce453',
                alpha: Math.min(0.6, 0.42 * this.impactBurst),
                unlit: true,
                noShadow: true,
            });
        }
        return meshes;
    }
}
