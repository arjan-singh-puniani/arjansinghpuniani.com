import { arjanNeckMatrices } from '../animation/ArjanAuthoredHead.js';
import { secondRacketHand, RACKET, RACKET_FRAME, racketMeshes } from '../animation/RacketGeometry.js';
import { Vec3, clamp, smoothstep, rigidFrame, interpolateRigidFrame, compose, transformPoint } from '../rendering/Math3D.js';
import { BONE, rigFromPose, skinMatrices } from '../animation/CharacterSkin.js';
export const LIMBS = [['shoulderL', 'elbowL'], ['elbowL', 'handL'], ['shoulderR', 'elbowR'], ['elbowR', 'handR'], ['shoulderL', 'shoulderR'], ['shoulderL', 'hipL'], ['shoulderR', 'hipR'], ['hipL', 'hipR'], ['hipL', 'kneeL'], ['kneeL', 'footL'], ['hipR', 'kneeR'], ['kneeR', 'footR']];
export const JOINT_KEYS = ['shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'handL', 'handR', 'hipL', 'hipR', 'kneeL', 'kneeR', 'footL', 'footR', 'pelvisCenter'];
export const FOCUS_KEYS = { knee: 'kneeR', hip: 'hipR', ankle: 'footR', shoulder: 'shoulderR', elbow: 'elbowR' };
export function focusKey(p, j) { return p.handedness === 'left' ? FOCUS_KEYS[j].slice(0, -1) + 'L' : FOCUS_KEYS[j]; }
export function measurementInfo(p, j) { const info = MEASUREMENTS[j]; return p.handedness === 'left' ? { ...info, name: info.name.replace('Right', 'Left') } : info; }
/** Matches AnatomyMotion's segment-angle convention; zero-length data abstain. */
export function angle(a, v, b) {
    const x = Vec3.sub(a, v), y = Vec3.sub(b, v), d = x.len() * y.len();
    if (!Number.isFinite(d) || d < 1e-9)
        return null;
    return Math.acos(clamp((x.x * y.x + x.y * y.y + x.z * y.z) / d, -1, 1)) * 180 / Math.PI;
}
export function jointTriplet(p, j) {
    const side = p.handedness === 'left' ? 'L' : 'R', shoulder = p[`shoulder${side}`], elbow = p[`elbow${side}`], hip = p[`hip${side}`], knee = p[`knee${side}`];
    if (j === 'knee')
        return [hip, knee, p[`foot${side}`]];
    if (j === 'elbow')
        return [shoulder, elbow, p[`wrist${side}`] ?? p[`hand${side}`]];
    if (j === 'hip')
        return [shoulder, hip, knee];
    if (j === 'shoulder')
        return [shoulder.clone().add(Vec3.sub(Vec3.lerp(p.hipL, p.hipR, .5), Vec3.lerp(p.shoulderL, p.shoulderR, .5))), shoulder, elbow];
    // The stylized rig has no independent heel/toe landmark. Do not invent ankle angles.
    return null;
}
export function metric(f, j) {
    const t = jointTriplet(f.pose, j);
    if (!t)
        return null;
    const value = angle(...t);
    return value === null ? null : j === 'knee' || j === 'elbow' ? 180 - value : value;
}
export const MEASUREMENTS = {
    knee: { name: 'Right knee bend', unit: '°', definition: 'Between thigh and shin. 0° = straight; 90° = a right-angle bend.', use: 'Compare leg bend before contact with the finish to see when the leg extends.' },
    elbow: { name: 'Right elbow bend', unit: '°', definition: 'Between upper arm and forearm. 0° = straight; 90° = a right-angle bend.', use: 'Compare the same arm at setup, contact and finish to see when it extends.' },
    hip: { name: 'Right hip angle', unit: '°', definition: 'The angle between torso and thigh. A straight standing line is about 180°.', use: 'Follow how the torso and thigh fold together through the movement.' },
    shoulder: { name: 'Right arm lift', unit: '°', definition: 'Upper arm relative to the torso: 0° points down along it; 90° is a right angle to it.', use: 'Follow the arm’s lift through preparation, contact and follow-through.' },
    ankle: { name: 'Right ankle height', unit: 'cu', definition: 'Height of the ankle joint above the court in club units, not an ankle bend angle.', use: 'Follow foot lift and return toward the court. This does not measure landing force.' },
};
/** Flexion uses the continuation of the upper segment, not the supplementary inside angle. */
export function measurementRays(p, j) {
    const t = jointTriplet(p, j);
    if (!t)
        return null;
    const [a, v, b] = t;
    return j === 'knee' || j === 'elbow' ? [v.clone().add(Vec3.sub(v, a)), v, b] : t;
}
export function value(f, j) { const n = j === 'ankle' ? (f.pose.handedness === 'left' ? f.pose.footL.y : f.pose.footR.y) : metric(f, j); return n !== null && Number.isFinite(n) ? n : null; }
export function detachedBody(items) {
    // Body parts share a pose palette; detach it once per frame, never once per part.
    const palettes = new Map();
    for (const m of items)
        if ('skin' in m && !palettes.has(m.boneMatrices))
            palettes.set(m.boneMatrices, m.boneMatrices.slice());
    return items.map(m => 'skin' in m
        ? { ...m, position: m.position.clone(), rotation: m.rotation?.clone(), boneMatrices: palettes.get(m.boneMatrices), scale: m.scale?.clone() }
        : { ...m, position: m.position.clone(), rotation: m.rotation?.clone(), scale: m.scale.clone() });
}
export function captureFrame(c, time, ball, contact = false, bounce = false) {
    const k = c.debugKinematics();
    return { actorId: c.id, actorName: c.spec.name, time, root: c.position.clone(), pose: c.analysisPose(), body: detachedBody(c.meshes()), ball: ball?.clone() ?? null, planted: [k.leftFootPlanted, k.rightFootPlanted], state: c.state, contact, bounce };
}
/** Bounded transient capture, never saved or uploaded. Contact frames bypass sampling throttling. */
export class MotionRecorder {
    capacity = 360;
    clip = { name: 'Your recent Championship', kind: 'championship', source: 'game-recording', frames: [] };
    time = 0;
    due = 0;
    contact = false;
    opponentContact = false;
    bounce = false;
    reset() { this.clip = { name: 'Your recent Championship', kind: 'championship', source: 'game-recording', frames: [] }; this.time = this.due = 0; this.contact = this.opponentContact = this.bounce = false; }
    markContact(side = 'player') { if (side === 'opponent')
        this.opponentContact = true;
    else
        this.contact = true; }
    markBounce() { this.bounce = true; }
    record(dt, c, ball, opponent) {
        if (!Number.isFinite(dt) || dt <= 0)
            return;
        this.time += dt;
        this.due += dt;
        if (this.due < 1 / 30 - 1e-8 && !this.contact && !this.opponentContact && !this.bounce)
            return;
        this.due = 0;
        const frame = captureFrame(c, this.time, ball, this.contact, this.bounce);
        // Capture the other athlete at the same instant; never substitute a live actor into a past rally.
        if (opponent)
            frame.opponent = captureFrame(opponent, this.time, ball, this.opponentContact, this.bounce);
        this.clip.frames.push(frame);
        this.contact = this.opponentContact = this.bounce = false;
        if (this.clip.frames.length > this.capacity)
            this.clip.frames.shift();
    }
}
const angleLerp = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
const rotationLerp = (a, b, t) => new Vec3(angleLerp(a?.x ?? 0, b?.x ?? 0, t), angleLerp(a?.y ?? 0, b?.y ?? 0, t), angleLerp(a?.z ?? 0, b?.z ?? 0, t));
// Facial expression variants keep their observed geometry until the next sample;
// they must not freeze the moving anatomical skin when the mouth changes.
function compatibleBody(a, b) { return a.body.length === b.body.length && a.body.every((part, i) => { const other = b.body[i]; return 'skin' in part ? 'skin' in other && part.poseRig === other.poseRig && (!part.poseRig || part.skin.id === other.skin.id) : !('skin' in other) && part.kind === other.kind && part.id === other.id; }); }
/** Continuous reconstruction between observed neighbours, exact at event/sample times. */
export function interpolateFrame(a, b, time) {
    const t = (time - a.time) / (b.time - a.time), root = Vec3.lerp(a.root, b.root, t), pose = { ...a.pose };
    for (const key of Object.keys(pose)) {
        const x = a.pose[key], y = b.pose[key];
        if (x instanceof Vec3 && y instanceof Vec3)
            pose[key] = key === 'racketRot' ? rotationLerp(x, y, t) : Vec3.lerp(x, y, t);
        else if (typeof x === 'number' && typeof y === 'number')
            pose[key] = key.endsWith('Yaw') ? angleLerp(x, y, t) : x + (y - x) * t;
    }
    if (a.pose.headPitch !== undefined || b.pose.headPitch !== undefined)
        pose.headPitch = (a.pose.headPitch ?? 0) * (1 - t) + (b.pose.headPitch ?? 0) * t;
    const racketObserved = [a, b].every(f => f.body.some(m => 'skin' in m && m.skin.id === RACKET_FRAME.id));
    let racketParts;
    if (racketObserved) {
        // Interpolate the held frame rigidly; separate endpoint chords shrink the shaft in slow motion.
        const frame = compose(new Vec3(), pose.racketRot), axis = new Vec3(frame[4], frame[5], frame[6]), length = Vec3.sub(a.pose.racketCenter, a.pose.racketGrip).len() * (1 - t) + Vec3.sub(b.pose.racketCenter, b.pose.racketGrip).len() * t;
        pose.racketCenter = pose.racketGrip.clone().add(axis.clone().scale(length));
        pose.racketHandleTop = pose.racketCenter.clone().add(axis.scale(RACKET.handleTopY));
        racketParts = racketMeshes(pose.racketCenter, pose.racketRot, length);
    }
    // Preserve an observed two-hand grip instead of shortening it along an interpolated chord.
    if (a.state === 'swingBackhand' && b.state === 'swingBackhand') {
        const dominant = a.pose.handedness === 'left' ? 'L' : 'R', support = dominant === 'L' ? 'R' : 'L';
        const stacked = (p) => Vec3.sub(p[`hand${support}`], secondRacketHand(p[`hand${dominant}`], Vec3.sub(p.racketHandleTop, p.racketGrip))).len() < .001;
        if (stacked(a.pose) && stacked(b.pose))
            pose[`hand${support}`] = secondRacketHand(pose[`hand${dominant}`], Vec3.sub(pose.racketHandleTop, pose.racketGrip));
    }
    pose.right.normalize();
    pose.forward.normalize();
    pose.face = { ...a.pose.face };
    for (const key of Object.keys(pose.face))
        pose.face[key] = a.pose.face[key] + (b.pose.face[key] - a.pose.face[key]) * t;
    let bones;
    const authored = new Map();
    const body = a.body.map((part, i) => {
        const other = b.body[i], attachment = 'skin' in part ? racketParts?.find(m => m.skin.id === part.skin.id) : undefined, position = attachment?.position ?? Vec3.lerp(part.position, other.position, t), rotation = attachment?.rotation ?? rotationLerp(part.rotation, other.rotation, t);
        if ('skin' in part && 'skin' in other) {
            let rig = part.rig, palette = part.boneMatrices;
            if (part.neckBlend && other.neckBlend && part.rig) {
                // Rebuild from the interpolated torso: rigid matrix interpolation loses its longitudinal bone scale.
                const source = authored.get(part.rig.bind);
                if (!source)
                    throw Error('Neck replay requires its observed body rig');
                rig = { bind: source.bind, pose: source.pose };
                palette = arjanNeckMatrices(position, rotation, { position: source.position, rotation: source.rotation, rig, boneMatrices: source.matrices });
            }
            if (part.poseRig && part.rig && other.rig) {
                let source = authored.get(part.rig.bind);
                if (!source) {
                    const local = rigFromPose(pose, root, rotation.y);
                    for (const key of ['spine', 'neck', 'headUp', 'headForward', 'handDirectionL', 'handDirectionR', 'handForwardL', 'handForwardR', 'foreArmForwardL', 'foreArmForwardR', 'footForwardL', 'footForwardR', 'footUpL', 'footUpR']) {
                        const x = part.rig.pose[key], y = other.rig.pose[key];
                        if (x && y)
                            local[key] = Vec3.lerp(x, y, t);
                    }
                    for (const side of ['L', 'R']) {
                        const x = part.rig.pose, y = other.rig.pose, dx = x[`handDirection${side}`], dy = y[`handDirection${side}`], fx = x[`handForward${side}`], fy = y[`handForward${side}`];
                        if (dx && dy && fx && fy) {
                            const origin = new Vec3(), frame = interpolateRigidFrame(rigidFrame(origin, dx, fx), rigidFrame(origin, dy, fy), t);
                            local[`handDirection${side}`] = new Vec3(frame[4], frame[5], frame[6]);
                            local[`handForward${side}`] = new Vec3(frame[8], frame[9], frame[10]);
                            local[`foreArmForward${side}`] = local[`handForward${side}`];
                        }
                    }
                    // Preserve the recorded twist policy; Arjan uses linear progress, unlike the other authored rig.
                    const stroke = part.rig.stroke !== undefined && other.rig.stroke !== undefined ? part.rig.stroke + (other.rig.stroke - part.rig.stroke) * t : smoothstep(0, .15, pose.sp);
                    source = { bind: part.rig.bind, pose: local, matrices: skinMatrices(local, part.rig.bind, stroke), position, rotation };
                    authored.set(part.rig.bind, source);
                    for (const side of ['L', 'R']) {
                        const bind = source.bind[`wrist${side}`];
                        if (bind) {
                            const wrist = transformPoint(source.matrices.subarray(BONE[`hand${side}`] * 16, BONE[`hand${side}`] * 16 + 16), bind), scale = part.scale && other.scale ? Vec3.lerp(part.scale, other.scale, t) : part.scale, world = transformPoint(compose(position, rotation, scale), new Vec3(wrist.x, wrist.y, wrist.z));
                            pose[`wrist${side === 'L' ? 'R' : 'L'}`] = new Vec3(world.x, world.y, world.z);
                        }
                    }
                }
                rig = { bind: source.bind, pose: source.pose };
                palette = source.matrices;
            }
            else if (part.poseRig) {
                bones ??= skinMatrices(rigFromPose(pose, root, rotation.y));
                palette = bones;
            }
            const expression = part.expression && other.expression ? part.expression.map((n, j) => n + (other.expression[j] - n) * t) : part.expression;
            const handGrip = part.handGrip && other.handGrip ? part.handGrip.map((n, j) => n + (other.handGrip[j] - n) * t) : part.handGrip;
            return { ...part, position, rotation, rig, expression, handGrip, eyeYaw: (part.eyeYaw ?? 0) + ((other.eyeYaw ?? 0) - (part.eyeYaw ?? 0)) * t, scale: attachment?.scale ?? (part.scale && other.scale ? Vec3.lerp(part.scale, other.scale, t) : part.scale), boneMatrices: palette };
        }
        if ('skin' in part || 'skin' in other)
            throw Error('Replay topology changed');
        return { ...part, position, rotation, scale: Vec3.lerp(part.scale, other.scale, t), alpha: (part.alpha ?? 1) + ((other.alpha ?? 1) - (part.alpha ?? 1)) * t };
    });
    // A facial topology change holds the nearer recorded opponent rather than making that athlete disappear.
    const opponent = a.opponent && b.opponent && compatibleBody(a.opponent, b.opponent) ? interpolateFrame(a.opponent, b.opponent, time) : (t < .5 ? a.opponent : b.opponent);
    return { actorId: a.actorId, actorName: a.actorName, time, root, pose, body, opponent, ball: a.ball && b.ball ? Vec3.lerp(a.ball, b.ball, t) : null, planted: [...a.planted], state: a.state, contact: false, bounce: false, interpolated: true };
}
/** One continuous pose owns avatar, overlay, hit targets, ball and measurements. Gaps remain missing. */
export class ReplayTimeline {
    clip;
    time = 0;
    playing = true;
    speed = 1;
    focus = 'knee';
    mode = 'combined';
    cachedTime = NaN;
    cachedFrame = null;
    constructor(clip) {
        this.clip = clip;
        this.load(clip);
    }
    get start() { return this.clip.frames[0]?.time ?? 0; }
    get end() { return this.clip.frames.at(-1)?.time ?? 0; }
    load(clip) {
        if (!clip.frames.length || clip.frames.some((f, i) => !Number.isFinite(f.time) || (i > 0 && f.time <= clip.frames[i - 1].time)))
            throw Error('Replay requires finite, strictly increasing samples');
        this.clip = clip;
        this.time = this.start;
        this.playing = true;
        this.cachedTime = NaN;
        this.cachedFrame = null;
    }
    seek(time) { if (Number.isFinite(time))
        this.time = clamp(time, this.start, this.end); }
    update(dt, contactSlowdown) {
        if (!this.playing || !Number.isFinite(dt) || dt <= 0)
            return;
        const near = contactSlowdown && this.clip.frames.some(f => f.contact && Math.abs(f.time - this.time) < .16);
        this.seek(this.time + Math.min(dt, .1) * this.speed * (near ? .22 : 1));
        if (this.time >= this.end)
            this.playing = false;
    }
    rightIndex() {
        let low = 0, high = this.clip.frames.length;
        while (low < high) {
            const mid = (low + high) >>> 1;
            if (this.clip.frames[mid].time < this.time)
                low = mid + 1;
            else
                high = mid;
        }
        return low;
    }
    index() {
        const low = this.rightIndex(), a = Math.max(0, low - 1), b = Math.min(low, this.clip.frames.length - 1);
        return Math.abs(this.clip.frames[a].time - this.time) <= Math.abs(this.clip.frames[b].time - this.time) ? a : b;
    }
    historyIndex() { const low = this.rightIndex(); return Math.min(this.clip.frames.length - 1, Math.max(0, this.clip.frames[low]?.time === this.time ? low : low - 1)); }
    get frame() {
        if (this.cachedTime === this.time)
            return this.cachedFrame;
        this.cachedTime = this.time;
        const low = this.rightIndex(), frames = this.clip.frames, a = frames[Math.max(0, low - 1)], b = frames[Math.min(low, frames.length - 1)];
        if (Math.abs(a.time - this.time) < 1e-9)
            return this.cachedFrame = a;
        if (Math.abs(b.time - this.time) < 1e-9)
            return this.cachedFrame = b;
        if (b.time - a.time <= .15 && compatibleBody(a, b))
            return this.cachedFrame = interpolateFrame(a, b, this.time);
        const nearest = frames[this.index()];
        return this.cachedFrame = Math.abs(nearest.time - this.time) <= .075 ? nearest : null;
    }
}
export function summary(clip) {
    let distance = 0, steps = 0, observedDuration = 0, hasGap = false;
    const times = [], stance = [0, 0], lastPlant = [null, null], strides = [];
    for (let i = 1; i < clip.frames.length; i++) {
        const a = clip.frames[i - 1], b = clip.frames[i];
        if (b.time - a.time > .15) {
            hasGap = true;
            lastPlant[0] = lastPlant[1] = null;
            continue;
        }
        observedDuration += b.time - a.time;
        distance += Math.hypot(b.root.x - a.root.x, b.root.z - a.root.z);
        for (let foot = 0; foot < 2; foot++) {
            if (a.planted[foot])
                stance[foot] += b.time - a.time;
            if (!a.planted[foot] && b.planted[foot]) {
                steps++;
                times.push(b.time);
                const p = foot ? b.pose.footR : b.pose.footL;
                if (lastPlant[foot])
                    strides.push(Math.hypot(p.x - lastPlant[foot].x, p.z - lastPlant[foot].z));
                lastPlant[foot] = p;
            }
        }
    }
    const duration = (clip.frames.at(-1)?.time ?? 0) - (clip.frames[0]?.time ?? 0);
    // Cadence is only meaningful for repeated locomotion foot contacts, not static stroke poses.
    const cadence = clip.kind === 'gait' && !hasGap && times.length > 2 ? 60 * (times.length - 1) / (times.at(-1) - times[0]) : null;
    return { distance, steps, duration, cadence, stance: stance.map(n => observedDuration ? 100 * n / observedDuration : 0), stride: strides.length ? strides.reduce((a, b) => a + b, 0) / strides.length : null, contacts: clip.frames.filter(f => f.contact).length, bounces: clip.frames.filter(f => f.bounce).length };
}
