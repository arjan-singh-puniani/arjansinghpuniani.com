import { Vec3, clamp, rigidFrame, transformPoint, multiply, invertRigid } from '../rendering/Math3D.js';
import { secondRacketHand, supportRacketHand } from './RacketGeometry.js';
export const TAYLOR_BODY = { pelvisHeight: 1.245, strokePelvisFloor: .86, torsoScale: 1.20, headScale: .62, upperArm: .425, forearm: .415, thigh: .56, shin: .55 };
const smooth = (t) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
// Two-bone IK uses the law of cosines to place the elbow/knee; the pole picks its bend plane.
function joint(a, b, first, second, pole, fallback) {
    const delta = Vec3.sub(b, a), d = Math.max(.0001, delta.len()), axis = delta.scale(1 / d), stretch = Math.max(1, d / (first + second - .001));
    const l = first * stretch, r = second * stretch, along = (l * l + d * d - r * r) / (2 * d), height = Math.sqrt(Math.max(0, l * l - along * along));
    const bend = Vec3.sub(pole, a);
    bend.sub(axis.clone().scale(Vec3.dot(bend, axis)));
    if (bend.len() < .001) {
        bend.set(fallback.x, fallback.y, fallback.z);
        bend.sub(axis.clone().scale(Vec3.dot(bend, axis)));
    }
    if (bend.len() < .001) {
        bend.set(1, 0, 0);
        bend.sub(axis.clone().scale(Vec3.dot(bend, axis)));
    }
    return a.clone().add(axis.scale(along)).add(bend.normalize().scale(height));
}
/** Retarget the authoritative pose, including its world-space constraints.
 * The existing bind mesh is deformed by this same pose in live play and replay. */
export function adultTaylorPose(source, root, yaw, constraints) {
    const sideSign = constraints.handedness === 'left' ? -1 : 1;
    const arms = constraints.armLengths ?? TAYLOR_BODY, stroke = clamp(constraints.strokeWeight ?? 0, 0, 1);
    const wristOffset = { L: new Vec3(), R: new Vec3() }, fullWristOffset = { L: new Vec3(), R: new Vec3() }, palmOffset = { L: new Vec3(), R: new Vec3() };
    let forearm = arms.forearm, hasWrist = false;
    const fitted = constraints.armLengths;
    if (fitted?.wristOffsets && fitted.wristForearm && source.handDirectionL && source.handDirectionR && source.handForwardL && source.handForwardR) {
        // Reach, clearance and IK must agree on the wrist while the palm owns the grip.
        const c = Math.cos(yaw), s = Math.sin(yaw), wristWeight = Math.max(stroke, constraints.restWeight ?? 0, constraints.affection?.kind === 'hug' ? constraints.affection.weight : 0);
        for (const side of ['L', 'R']) {
            const anatomicalSide = sideSign < 0 ? (side === 'L' ? 'R' : 'L') : side, assetSide = anatomicalSide === 'L' ? 'R' : 'L';
            const offset = transformPoint(rigidFrame(new Vec3(), source[`handDirection${assetSide}`], source[`handForward${assetSide}`]), fitted.wristOffsets[anatomicalSide]);
            fullWristOffset[side] = new Vec3(c * offset.x + s * offset.z, offset.y, -s * offset.x + c * offset.z);
            wristOffset[side] = fullWristOffset[side].clone().scale(wristWeight);
            if ((constraints.restWeight || constraints.affection?.kind === 'hug') && fitted.palmOffsets) {
                const palm = transformPoint(rigidFrame(new Vec3(), source[`handDirection${assetSide}`], source[`handForward${assetSide}`]), fitted.palmOffsets[anatomicalSide]);
                palmOffset[side] = new Vec3(c * palm.x + s * palm.z, palm.y, -s * palm.x + c * palm.z);
            }
        }
        forearm += (fitted.wristForearm - forearm) * wristWeight;
        hasWrist = true;
    }
    const armEnd = (side, palm) => Vec3.add(palm, wristOffset[side]);
    const p = { ...source, face: { ...source.face } };
    for (const [key, v] of Object.entries(source))
        if (v instanceof Vec3)
            p[key] = v.clone();
    const oldShoulder = Vec3.lerp(source.shoulderL, source.shoulderR, .5), seat = constraints.seatWeight ?? (constraints.sitting ? 1 : 0), standingY = TAYLOR_BODY.pelvisHeight + (source.pelvisCenter.y - .79) * 1.5, pelvisY = standingY + (source.pelvisCenter.y - standingY) * seat;
    p.seatedWeight = seat;
    const horizontal = (v, sx, sz = 1) => { const dx = v.x - root.x, dz = v.z - root.z, s = Math.sin(yaw), c = Math.cos(yaw), x = (c * dx - s * dz) * sx, z = (s * dx + c * dz) * sz; return new Vec3(root.x + c * x + s * z, v.y, root.z - s * x + c * z); };
    const torso = (v) => { const out = horizontal(v, .80); out.y = pelvisY + (v.y - source.pelvisCenter.y) * TAYLOR_BODY.torsoScale; return out; };
    p.pelvisCenter = torso(source.pelvisCenter);
    p.torsoCenter = torso(source.torsoCenter);
    p.shoulderL = torso(source.shoulderL);
    p.shoulderR = torso(source.shoulderR);
    // The compact bind's broad shoulders suit the original stylized avatar.
    // An adult human needs a narrower shoulder girdle; solve the arms from these
    // real landmarks so skin, contact and tracking agree on the new proportion.
    if (constraints.human) {
        const center = Vec3.lerp(p.shoulderL, p.shoulderR, .5), scale = constraints.shoulderScale ?? .83;
        for (const side of ['L', 'R']) {
            const delta = Vec3.sub(p[`shoulder${side}`], center);
            delta.x *= scale;
            delta.z *= scale;
            p[`shoulder${side}`] = center.clone().add(delta);
        }
    }
    if (constraints.folded) {
        const right = new Vec3(-Math.cos(p.torsoYaw) * sideSign, 0, Math.sin(p.torsoYaw) * sideSign), center = Vec3.lerp(p.shoulderL, p.shoulderR, .5);
        p.shoulderL = center.clone().add(right.clone().scale(-.284));
        p.shoulderR = center.clone().add(right.scale(.284));
    }
    const shoulder = Vec3.lerp(p.shoulderL, p.shoulderR, .5);
    p.head = horizontal(source.head, .80);
    p.head.y = shoulder.y + (source.head.y - oldShoulder.y) * .82 - (constraints.human ? .065 : 0);
    for (const side of ['L', 'R']) {
        const key = `hip${side}`;
        p[key] = horizontal(source[key], .90);
        p[key].y = pelvisY + (source[key].y - source.pelvisCenter.y) * 1.20;
    }
    // The cast can shift weight at rest; Arjan explicitly keeps his pelvis and shoulders centered.
    // Feet retain their anchors and the knees/arms are solved below. This same
    // stance is recorded and analysed, rather than being a visual-only offset.
    if (constraints.human && constraints.restWeight && !constraints.squareRest) {
        const w = clamp(constraints.restWeight, 0, 1), right = new Vec3(-Math.cos(yaw) * sideSign, 0, Math.sin(yaw) * sideSign);
        for (const key of ['pelvisCenter', 'hipL', 'hipR'])
            p[key].add(right.clone().scale(.060 * w));
        p.torsoCenter.add(right.clone().scale(.006 * w));
        for (const key of ['shoulderL', 'shoulderR', 'head'])
            p[key].add(right.clone().scale(-.007 * w));
        p.shoulderL.y += .007 * w;
        p.shoulderR.y -= .007 * w;
    }
    // Stroke hands follow the torso scale; resting hands drop toward the waist.
    const arm = (v) => { const out = horizontal(v, .78), dy = v.y - oldShoulder.y, down = constraints.human ? 2.55 + (TAYLOR_BODY.torsoScale - 2.55) * stroke : 2.30, scale = down - (down - 1.20) * smooth((dy + .10) / .25); out.y = shoulder.y + dy * scale; return out; };
    const groundstroke = constraints.human ? constraints.groundstrokeWeight ?? 0 : 0;
    p.handL = Vec3.lerp(arm(source.handL), source.handL, Math.max(constraints.leftWorld, groundstroke * (constraints.backhandWeight ?? 0)));
    p.handR = Vec3.lerp(arm(source.handR), source.handR, Math.max(constraints.rightWorld, groundstroke));
    // The skinned body must carry the ready clip's hip hinge, not just its vertical load.
    if (constraints.human && constraints.readyWeight) {
        const forward = new Vec3(Math.sin(p.torsoYaw), 0, Math.cos(p.torsoYaw)).scale(source.lean + (constraints.courtLean?.z ?? 0));
        forward.add(new Vec3(-Math.cos(yaw) * sideSign, 0, Math.sin(yaw) * sideSign).scale(constraints.courtLean?.x ?? 0));
        const angle = forward.len() * constraints.readyWeight, c = Math.cos(angle), s = Math.sin(angle);
        forward.normalize();
        const hinge = (v) => { const d = Vec3.sub(v, p.pelvisCenter), depth = Vec3.dot(d, forward); return v.clone().add(forward.clone().scale(d.y * s + depth * (c - 1))).add(new Vec3(0, d.y * (c - 1) - depth * s, 0)); };
        for (const key of ['torsoCenter', 'shoulderL', 'shoulderR', 'head'])
            p[key] = hinge(p[key]);
        for (const side of ['L', 'R'])
            p[`hand${side}`] = Vec3.lerp(hinge(p[`hand${side}`]), p[`hand${side}`], side === 'L' ? constraints.leftWorld : constraints.rightWorld);
    }
    const bodyKeys = ['pelvisCenter', 'torsoCenter', 'shoulderL', 'shoulderR', 'head', 'hipL', 'hipR'];
    // Reach by hinging the upper body as one shape, not shearing shoulders away from the waist.
    const hingeTorso = (shift) => {
        const center = Vec3.lerp(p.shoulderL, p.shoulderR, .5), forward = new Vec3(Math.sin(p.torsoYaw), 0, Math.cos(p.torsoYaw));
        const from = rigidFrame(p.pelvisCenter, center, forward), to = rigidFrame(p.pelvisCenter, center.clone().add(shift), forward), rotation = multiply(to, invertRigid(from));
        for (const key of ['torsoCenter', 'shoulderL', 'shoulderR', 'head']) {
            const v = transformPoint(rotation, p[key]);
            p[key] = new Vec3(v.x, v.y, v.z);
        }
        if (p.chest) {
            const v = transformPoint(rotation, p.chest);
            p.chest = new Vec3(v.x, v.y, v.z);
        }
    };
    if (groundstroke) {
        // Balance the longer frame over the support feet instead of folding the wrist into the torso.
        const balance = .18 * groundstroke * Math.sin(Math.PI * source.sp) ** 2 * (2 * (constraints.backhandWeight ?? 0) - 1), shift = new Vec3(-Math.cos(yaw) * balance * sideSign, 0, Math.sin(yaw) * balance * sideSign);
        for (const key of bodyKeys)
            p[key].add(shift);
        if (p.chest)
            p.chest.add(shift);
    }
    // Loading and exact hand contact share one vertical budget. Applying each
    // solve's full drop independently could seat a standing player on the floor.
    const lower = (dy) => {
        const available = constraints.human && constraints.posture && !constraints.sitting ? Math.max(0, p.pelvisCenter.y - root.y - TAYLOR_BODY.strokePelvisFloor) : Infinity;
        for (const key of bodyKeys)
            p[key].y -= Math.min(dy, available);
        if (p.chest)
            p.chest.y -= Math.min(dy, available);
    };
    // A long step lowers the pelvis to respect leg length while a planted foot
    // remains a world-space anchor. Sitting uses the actual seat height.
    if (!constraints.sitting) {
        let drop = 0;
        for (const side of ['L', 'R']) {
            const walk = constraints.walk;
            let load = 1;
            if (walk?.planted && !walk.planted[side === 'L' ? 0 : 1]) {
                const phase = ((walk.phase / (Math.PI * 2) + (side === 'R' ? .5 : 0)) % 1 + 1) % 1, swing = clamp((phase - walk.stance) / (1 - walk.stance), 0, 1);
                load = 1 - smooth(swing / .20) + smooth((swing - .80) / .20);
            }
            // An airborne receiving foot must not pull the pelvis down.
            if (constraints.human && constraints.readyWeight)
                load *= 1 - constraints.readyWeight * smooth((p[`foot${side}`].y - root.y - .11) / .025);
            const hip = p[`hip${side}`], foot = p[`foot${side}`], h = Math.hypot(hip.x - foot.x, hip.z - foot.z), vertical = Math.sqrt(Math.max(.01, (TAYLOR_BODY.thigh + TAYLOR_BODY.shin - .001) ** 2 - h * h));
            drop = Math.max(drop, (hip.y - foot.y - vertical) * load);
        }
        lower(Math.max(0, drop));
    }
    // Load the adult body toward the known contact before the short hand-contact
    // window. Rebuilding the free hand goals from the loaded shoulders prevents
    // both a one-frame crouch and hands floating above the descending body.
    if (constraints.human && constraints.posture && constraints.posture.weight > 0) {
        const load = constraints.posture, weight = load.weight, originalL = p.shoulderL.clone(), originalR = p.shoulderR.clone(), offsetL = Vec3.sub(arm(source.handL), originalL), offsetR = Vec3.sub(arm(source.handR), originalR);
        const target = load.left ? Vec3.lerp(armEnd('R', load.right), armEnd('L', load.left), .5) : armEnd('R', load.right), centre = Vec3.lerp(originalL, originalR, .5), toward = Vec3.sub(target, centre);
        toward.y = 0;
        const distance = toward.len(), lean = distance > .34 ? toward.scale(Math.min(.24, distance - .34) / distance) : new Vec3();
        let drop = 0;
        for (const [start, end] of [[originalR, armEnd('R', load.right)], ...(load.left ? [[originalL, armEnd('L', load.left)]] : [])]) {
            const shifted = start.clone().add(lean), horizontal = Math.hypot(end.x - shifted.x, end.z - shifted.z), vertical = Math.sqrt(Math.max(.04, (arms.upperArm + forearm - .003) ** 2 - horizontal * horizontal));
            drop = Math.max(drop, shifted.y - end.y - vertical);
        }
        lower(clamp(drop, 0, .65) * weight);
        if (groundstroke && constraints.rigidReach)
            hingeTorso(lean.clone().scale(weight));
        else {
            for (const key of ['shoulderL', 'shoulderR', 'head'])
                p[key].add(lean.clone().scale(weight));
            p.torsoCenter.add(lean.clone().scale(weight * .6));
        }
        p.handL = Vec3.lerp(Vec3.lerp(p.shoulderL.clone().add(offsetL), source.handL, constraints.leftWorld), p.handL, groundstroke * (constraints.backhandWeight ?? 0));
        p.handR = Vec3.lerp(Vec3.lerp(p.shoulderR.clone().add(offsetR), source.handR, constraints.rightWorld), p.handR, groundstroke);
    }
    // Carry the loading hand with the torso so the head cannot move into the fixed racket path.
    if (constraints.human && constraints.serve?.roll) {
        const angle = constraints.serve.roll, c = Math.cos(angle), s = Math.sin(angle), right = new Vec3(-Math.cos(yaw) * sideSign, 0, Math.sin(yaw) * sideSign);
        for (const key of ['torsoCenter', 'shoulderL', 'shoulderR', 'head', 'handL', 'handR']) {
            const v = p[key], d = Vec3.sub(v, p.pelvisCenter), x = Vec3.dot(d, right), weight = key === 'handL' ? 1 - constraints.leftWorld : key === 'handR' ? constraints.serve.load : 1;
            v.add(right.clone().scale((x * (c - 1) - d.y * s) * weight));
            v.y += (x * s + d.y * (c - 1)) * weight;
        }
    }
    // Apply the authored serve hinge to the visible torso, with the hitting hand anchored at impact.
    if (constraints.human && constraints.serve?.lean) {
        const a = constraints.serve.lean, c = Math.cos(a), s = Math.sin(a), forward = new Vec3(Math.sin(yaw), 0, Math.cos(yaw));
        for (const key of ['torsoCenter', 'shoulderL', 'shoulderR', 'head', 'handL', 'handR']) {
            const v = p[key], d = Vec3.sub(v, p.pelvisCenter), depth = Vec3.dot(d, forward), weight = key === 'handL' ? 1 - constraints.leftWorld : key === 'handR' ? constraints.serve.load : 1;
            v.add(forward.clone().scale((d.y * s + depth * (c - 1)) * weight));
            v.y += (d.y * (c - 1) - depth * s) * weight;
        }
    }
    const affection = constraints.affection;
    if (affection && affection.weight > 0) {
        const w = affection.weight, toward = Vec3.sub(affection.target, root);
        toward.y = 0;
        toward.normalize();
        const hugging = affection.kind === 'hug', right = new Vec3(-toward.z, 0, toward.x), lean = toward.clone().scale((hugging ? .14 : .16) * w);
        if (hugging)
            p.hugWeight = w;
        for (const key of ['shoulderL', 'shoulderR', 'head'])
            p[key].add(lean);
        p.torsoCenter.add(lean.clone().scale(.5));
        p.headYaw = yaw + (hugging ? -.35 : affection.upper ? .09 : -.09) * w;
        if (hugging) {
            // Share the lean with the pelvis instead of hinging a rigid upper body from the waist.
            for (const key of ['pelvisCenter', 'hipL', 'hipR'])
                p[key].add(toward.clone().scale(.06 * w));
            p.torsoCenter.add(toward.clone().scale(.03 * w));
            for (const key of ['shoulderL', 'shoulderR', 'head'])
                p[key].add(right.clone().scale(.06 * w));
            const settle = smooth((w - .4) / .6);
            p.torsoCenter.add(right.clone().scale(.03 * w));
            p.head.add(right.clone().scale(.05 * w)).add(toward.clone().scale(.06 * settle));
            p.headYaw = yaw - .60 * w - .20 * settle;
            p.headPitch = (source.headPitch ?? 0) - .08 * w;
            p.face.squint = Math.max(p.face.squint, .7 * w);
            p.chest = Vec3.lerp(p.shoulderL, p.shoulderR, .5);
        }
        for (const side of ['L', 'R']) {
            const sign = side === 'L' ? -1 : 1, goal = hugging && affection.back ? affection.back[side].clone() : affection.target.clone().add(right.clone().scale(sign * .25)).add(toward.clone().scale(.04));
            if (!hugging || !affection.back)
                goal.y = shoulder.y - (hugging ? (side === 'R' ? .16 : .34) : affection.upper ? .08 : .30);
            if (hugging) {
                goal.sub(palmOffset[side]);
                p[`shoulder${side}`].add(toward.clone().scale(.05 * w));
            }
            p[`hand${side}`] = Vec3.lerp(p[`hand${side}`], goal, w).add(right.clone().scale(hugging ? sign * .12 * Math.sin(Math.PI * w) : 0));
        }
        p.face.smile = Math.max(p.face.smile, .45 * w);
    }
    const forward = new Vec3(Math.sin(yaw), 0, Math.cos(yaw)), torsoForward = new Vec3(Math.sin(p.torsoYaw), 0, Math.cos(p.torsoYaw)), torsoRight = new Vec3(-Math.cos(p.torsoYaw) * sideSign, 0, Math.sin(p.torsoYaw) * sideSign);
    // Reaching shoulder blades must not drag the sternum and jersey after them.
    if (constraints.armLengths && affection?.kind !== 'hug')
        p.chest = Vec3.lerp(p.shoulderL, p.shoulderR, .5);
    // Forward protraction follows a one-arm reach or the release of the two-handed turn.
    if (constraints.human && stroke) {
        const center = Vec3.lerp(p.shoulderL, p.shoulderR, .5);
        for (const side of ['L', 'R']) {
            const x = Vec3.dot(Vec3.sub(p[`hand${side}`], center), torsoRight) * (side === 'L' ? -1 : 1), reach = Vec3.dot(Vec3.sub(p[`hand${side}`], p[`shoulder${side}`]), torsoForward);
            const forwardWeight = 1 - (constraints.backhandWeight ?? 0) * (1 - smooth((source.sp - .42) / .25));
            p[`shoulder${side}`].add(torsoForward.clone().scale(.18 * stroke * Math.max(smooth((.10 - x) / .30), .85 * smooth((reach - .25) / .30) * forwardWeight)));
        }
    }
    // A constrained low ball or prop is reached with the body, rather than by
    // stretching a forearm through the floor. The hand keeps ownership of contact.
    for (const [side, weight] of [['R', constraints.rightWorld], ['L', constraints.leftWorld]]) {
        if (weight < .001)
            continue;
        const hand = armEnd(side, p[`hand${side}`]), start = p[`shoulder${side}`], reach = arms.upperArm + forearm - .003, delta = Vec3.sub(hand, start);
        if (delta.len() <= reach)
            continue;
        const horizontalLength = Math.hypot(delta.x, delta.z), vertical = Math.sqrt(Math.max(.04, reach * reach - horizontalLength * horizontalLength));
        const drop = clamp(start.y - hand.y - vertical, 0, .76);
        lower(drop * weight);
        const remaining = Vec3.sub(hand, p[`shoulder${side}`]), distance = remaining.len();
        // Release reach correction with contact ownership instead of snapping it off at the cutoff.
        if (distance > reach) {
            const hinge = remaining.scale(Math.min(.65, (distance - reach + .008)) * weight / distance);
            if (groundstroke && constraints.rigidReach) {
                hingeTorso(hinge);
                // Move the body with any remaining reach; stretching just the shoulders changes torso length.
                const gap = Vec3.sub(hand, p[`shoulder${side}`]), excess = Math.max(0, gap.len() - reach);
                const shift = gap.normalize().scale(excess * weight);
                for (const key of bodyKeys)
                    p[key].add(shift);
                p.chest?.add(shift);
            }
            else {
                p.shoulderL.add(hinge);
                p.shoulderR.add(hinge);
                p.head.add(hinge);
                p.chest?.add(hinge);
                p.torsoCenter.add(hinge.clone().scale(.6));
            }
        }
    }
    const heelRise = constraints.squareRest && constraints.restWeight ? Math.min(p.footPitchL ?? 0, p.footPitchR ?? 0) : 0;
    if (heelRise > 0) {
        // Carry the body over the balls of both feet; the existing leg solve retains bone lengths.
        const lift = .105 * (Math.cos(heelRise) - 1) + .20 * Math.sin(heelRise), travel = .20 * (1 - Math.cos(heelRise)) + .105 * Math.sin(heelRise), advance = travel * Math.cos(.10);
        let settle = 0;
        for (const side of ['L', 'R']) {
            const foot = p[`foot${side}`], hip = p[`hip${side}`], angle = p[`footYaw${side}`] ?? yaw;
            const x = foot.x + Math.sin(angle) * travel - hip.x - Math.sin(yaw) * advance, z = foot.z + Math.cos(angle) * travel - hip.z - Math.cos(yaw) * advance;
            settle = Math.max(settle, hip.y - foot.y - Math.sqrt(Math.max(.01, (TAYLOR_BODY.thigh + TAYLOR_BODY.shin - .001) ** 2 - x * x - z * z)));
        }
        const shift = new Vec3(Math.sin(yaw) * advance, lift - settle, Math.cos(yaw) * advance);
        for (const key of bodyKeys)
            p[key].add(shift);
        p.chest?.add(shift);
    }
    for (const side of ['R', 'L']) {
        const walk = constraints.human ? constraints.walk : undefined, walkingSoft = walk ? .012 + .018 * smooth(((side === 'L' ? -1 : 1) * Math.cos(walk.phase) + 1) / 2) : 0;
        const hip = p[`hip${side}`];
        // Release the heel after the body-height/contact solve, so shoe roll cannot lift the shoulders.
        const pitch = p[`footPitch${side}`] ?? 0, recover = p[`footRecovery${side}`] ?? 0;
        if (pitch > 0 || recover > 0) {
            const foot = p[`foot${side}`], angle = p[`footYaw${side}`] ?? yaw;
            // shortcut: toe lever fits the current shoes; refit it when footwear geometry changes.
            const lever = heelRise > 0 ? .20 : .28, height = heelRise > 0 ? .105 : .11, toeForward = heelRise > 0 ? new Vec3(Math.sin(angle), 0, Math.cos(angle)) : forward;
            const toe = (p[`footPivot${side}`] ?? foot).clone().add(toeForward.clone().scale(lever)).add(new Vec3(0, -height, 0)), depth = lever * Math.cos(pitch) - height * Math.sin(pitch);
            foot.set(toe.x - Math.sin(angle) * depth, toe.y + height * Math.cos(pitch) + lever * Math.sin(pitch), toe.z - Math.cos(angle) * depth);
            foot.add(new Vec3(-Math.cos(yaw) * (side === 'R' ? -.06 : .06) * recover * sideSign + Math.sin(yaw) * .16 * recover, .055 * Math.sin(Math.PI * recover) ** 2, Math.sin(yaw) * (side === 'R' ? -.06 : .06) * recover * sideSign + Math.cos(yaw) * .16 * recover));
        }
        // Recovery steps change the legs after the calibrated body/contact solve, so the racket and ball retain their trajectory.
        if (constraints.courtFeet) {
            const w = constraints.courtFeet.weight;
            p[`foot${side}`] = Vec3.lerp(p[`foot${side}`], constraints.courtFeet.feet[side === 'L' ? 0 : 1], w);
            p[`footPitch${side}`] = (p[`footPitch${side}`] ?? 0) * (1 - w);
            p[`footRecovery${side}`] = (p[`footRecovery${side}`] ?? 0) * (1 - w);
            const from = p[`footYaw${side}`] ?? yaw, to = constraints.courtFeet.yaws[side === 'L' ? 0 : 1];
            p[`footYaw${side}`] = from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * w;
        }
        // An airborne leg recovers toward the body; it cannot drag the planted body down.
        if (walk?.planted && !walk.planted[side === 'L' ? 0 : 1] || constraints.human && constraints.readyWeight && p[`foot${side}`].y > root.y + .115) {
            const foot = p[`foot${side}`], delta = Vec3.sub(foot, hip), reach = TAYLOR_BODY.thigh + TAYLOR_BODY.shin - .001, horizontal = Math.hypot(delta.x, delta.z), limit = Math.sqrt(Math.max(0, reach * reach - delta.y * delta.y));
            if (horizontal > limit) {
                foot.x = hip.x + delta.x * limit / horizontal;
                foot.z = hip.z + delta.z * limit / horizontal;
            }
        }
        const foot = p[`foot${side}`], kneePole = Vec3.lerp(hip, foot, .5).add(forward.clone().scale(.5));
        p[`knee${side}`] = joint(hip, foot, TAYLOR_BODY.thigh, TAYLOR_BODY.shin, kneePole, forward);
        if (walk) {
            const sign = side === 'L' ? -1 : 1, swing = Math.cos(walk.phase) * walk.swing, goal = p[`shoulder${side}`].clone().add(torsoRight.clone().scale(sign * .015)).add(new Vec3(0, -(arms.upperArm + arms.forearm - walkingSoft) + Math.abs(swing) * .035, 0)).add(torsoForward.clone().scale(sign * swing));
            p[`hand${side}`] = Vec3.lerp(p[`hand${side}`], goal, walk.weight);
        }
        const world = side === 'L' ? constraints.leftWorld : constraints.rightWorld;
        if (constraints.human && seat > 0 && !affection) {
            const goal = Vec3.lerp(p[`hip${side}`], p[`knee${side}`], .60).add(new Vec3(0, .23, 0));
            p[`hand${side}`] = Vec3.lerp(p[`hand${side}`], goal, seat * (1 - world));
        }
        if (constraints.human && constraints.restWeight) {
            const fitted = !!constraints.armLengths, waist = Vec3.lerp(p.pelvisCenter, Vec3.lerp(p.shoulderL, p.shoulderR, .5), fitted ? .3 : 0);
            waist.y = p.pelvisCenter.y;
            const contact = constraints.armLengths?.restPalm, goal = waist.add(torsoRight.clone().scale((side === 'L' ? -1 : 1) * (contact?.x ?? (fitted ? .225 : .278)))).add(torsoForward.clone().scale(contact?.z ?? (fitted ? .02 : .10))).add(new Vec3(0, contact?.y ?? (fitted ? .22 : .18), 0)).sub(palmOffset[side]);
            if (constraints.squareRest) {
                // Seat the palms lower on the hips so the elbows open downward instead of flaring at the waist.
                goal.add(torsoRight.clone().scale(side === 'L' ? -.045 : .045)).add(new Vec3(0, -.06, 0)).add(torsoForward.clone().scale(-.035));
                // Leave the fingers outside the shorts as the wider stance opens the garment silhouette.
                const relaxed = p[`shoulder${side}`].clone().add(torsoRight.clone().scale(side === 'L' ? -.17 : .17)).add(new Vec3(0, -.79, 0)).add(torsoForward.clone().scale(.025));
                goal.scale(source.handRestWeight).add(relaxed.scale(1 - source.handRestWeight));
            }
            p[`hand${side}`] = Vec3.lerp(p[`hand${side}`], goal, constraints.restWeight * (1 - world));
        }
        const shoulder = p[`shoulder${side}`], hand = p[`hand${side}`];
        // Reserve the fingers' width and length when routing free stroke hands around the chest.
        if (constraints.human && world < .999 && !affection) {
            const endpoint = armEnd(side, hand), t = clamp((endpoint.y - p.pelvisCenter.y) / (shoulder.y - p.pelvisCenter.y), 0, 1), center = Vec3.lerp(p.pelvisCenter, Vec3.lerp(p.shoulderL, p.shoulderR, .5), t), d = Vec3.sub(endpoint, center), x = Vec3.dot(d, torsoRight), z = Vec3.dot(d, torsoForward), rx = stroke > 0 ? .40 : t < .4 ? .27 : .30, rz = .265, inside = x * x / (rx * rx) + z * z / (rz * rz);
            const normal = !constraints.posture && hand.y > p.pelvisCenter.y + .08 && hand.y < shoulder.y - .12 && inside < 1 ? 1 : 0;
            const route = stroke > 0 ? smooth((hand.y - p.pelvisCenter.y + .18) / .12) * (1 - smooth((hand.y - shoulder.y - .02) / .16)) * smooth((rx + .12 - Math.abs(x)) / .10) : 0;
            const edge = Math.sqrt(Math.max(0, 1 - x * x / (rx * rx))) * rz, across = stroke > 0 ? smooth((.10 - x * (side === 'L' ? -1 : 1)) / .30) : 0, front = edge + (rz - edge) * across + .17 * route, weight = Math.max(normal * (1 - smooth(((constraints.restWeight ?? 0) - .8) / .2)), route);
            if (weight > 0)
                hand.add(torsoForward.clone().scale(Math.max(0, front - z) * weight * (1 - world)));
        }
        if (world < .999) {
            const d = Vec3.sub(armEnd(side, hand), shoulder), distance = d.len(), reach = arms.upperArm + forearm - .003;
            if (distance > reach)
                p[`hand${side}`] = shoulder.clone().add(d.normalize().scale(reach)).sub(wristOffset[side]);
            // The compact serve wind-up can place a hand almost on its shoulder,
            // folding a full-length adult forearm back through the upper arm.
            if (constraints.human && distance < .19)
                p[`hand${side}`] = shoulder.clone().add((distance > .001 ? d.normalize() : torsoForward.clone()).scale(.19)).sub(wristOffset[side]);
        }
        // Supporting hands follow the final grip, through both retargeting and state blends.
        if (side === 'L' && constraints.human && (constraints.readyWeight || constraints.backhandWeight)) {
            const ready = (constraints.readyWeight ?? 0) * (1 - world) * (1 - (constraints.restWeight ?? 0)), backhand = constraints.backhandWeight ?? 0;
            const throat = Vec3.sub(supportRacketHand(source.racketGrip, source.racketCenter), source.racketGrip), stack = secondRacketHand(p.handR, Vec3.sub(source.racketHandleTop, source.racketGrip));
            p.handL.scale(Math.max(0, 1 - ready - backhand)).add(p.handR.clone().add(throat).scale(ready)).add(stack.scale(backhand));
        }
        // Keep clearance while settling, then let resting hands contact the hips.
        // shortcut: fitted to this authored skirt; derive per-garment bounds if its silhouette changes.
        if (constraints.armLengths && !stroke && !seat && !affection && world < .999 && (walk || constraints.restWeight)) {
            const hand = p[`hand${side}`], sign = side === 'L' ? -1 : 1, height = hand.y - p.pelvisCenter.y, clearance = (walk ? .44 : .53) * smooth((.38 - height) / .16) * (1 - smooth(((constraints.restWeight ?? 0) - .8) / .2)), outside = Vec3.dot(Vec3.sub(hand, p.pelvisCenter), torsoRight) * sign;
            if (outside < clearance)
                hand.add(torsoRight.clone().scale(sign * (clearance - outside) * (1 - world)));
        }
        // Garment clearance widens the hand path; retain a soft elbow instead of stretching it straight.
        if (walk && world < .999) {
            const hand = p[`hand${side}`], reach = arms.upperArm + arms.forearm - walkingSoft, horizontal = Math.hypot(hand.x - shoulder.x, hand.z - shoulder.z);
            hand.y = Math.max(hand.y, shoulder.y - Math.sqrt(Math.max(.01, reach * reach - horizontal * horizontal)));
        }
        // The old compact/feline elbow target can pass through the shoulder/wrist
        // axis after retargeting. A body-relative human pole keeps elbows down and
        // outside the ribcage, with posterior loading rather than a reversed fold.
        let pole = walk ? shoulder.clone().add(torsoRight.clone().scale(side === 'L' ? -.035 : .035)).add(new Vec3(0, -.28, 0)).add(torsoForward.clone().scale(-.16)) : constraints.human ? shoulder.clone().add(torsoRight.clone().scale(side === 'L' ? -.24 : .24)).add(new Vec3(0, -.28, 0)).add(torsoForward.clone().scale(constraints.posture ? -.16 : -.16 + .34 * smooth((Vec3.dot(Vec3.sub(p[`hand${side}`], shoulder), torsoForward) - .04) / .16))) : arm(source[`elbow${side}`]).add(forward.clone().scale(.04));
        if (constraints.squareRest && constraints.restWeight) {
            const hipPole = shoulder.clone().add(torsoRight.clone().scale(side === 'L' ? -.24 : .24)).add(new Vec3(0, -.42, 0)).add(torsoForward.clone().scale(-.16));
            const relaxedPole = shoulder.clone().add(torsoRight.clone().scale(side === 'L' ? -.035 : .035)).add(new Vec3(0, -.28, 0)).add(torsoForward.clone().scale(-.16));
            pole = Vec3.lerp(pole, Vec3.lerp(relaxedPole, hipPole, source.handRestWeight), constraints.restWeight);
        }
        if (constraints.human && constraints.armLengths && constraints.restWeight) {
            const restPole = shoulder.clone().add(torsoRight.clone().scale(side === 'L' ? -.20 : .20)).add(new Vec3(0, -.48, 0)).add(torsoForward.clone().scale(-.40));
            pole = Vec3.lerp(pole, restPole, constraints.restWeight);
        }
        // Competing ready/stroke guides share one blend instead of attenuating twice.
        if (constraints.human) {
            const ready = clamp(constraints.readyWeight ?? 0, 0, 1), mixed = pole.clone().scale(Math.max(0, 1 - ready - stroke));
            if (ready) {
                const support = side === 'L' && constraints.armLengths ? (source.handRacketWeight ?? 0) : 0;
                // Lift the supporting elbow toward the throat grip to clear the jersey.
                const readyPole = shoulder.clone().add(torsoRight.clone().scale((side === 'L' ? -1 : 1) * (.24 - .19 * support))).add(new Vec3(0, -.55 + .43 * support, 0)).add(torsoForward.clone().scale(.24 + .09 * support));
                mixed.add(readyPole.scale(ready));
            }
            if (stroke) {
                const center = Vec3.lerp(p.shoulderL, p.shoulderR, .5), x = Vec3.dot(Vec3.sub(p[`hand${side}`], center), torsoRight) * (side === 'L' ? -1 : 1), across = Math.max(smooth((.10 - x) / .30), side === 'R' ? groundstroke * (constraints.backhandWeight ?? 0) : 0), low = smooth((shoulder.y - p[`hand${side}`].y - .08) / .16);
                // Open the elbow during the forward swing before gathering across the chest.
                const outside = shoulder.clone().add(torsoRight.clone().scale(side === 'L' ? -.24 : .24)).add(new Vec3(0, -.28 - .27 * low, 0)).add(torsoForward.clone().scale(-.16)), front = shoulder.clone().add(torsoForward.clone().scale(.85)).add(torsoRight.clone().scale((side === 'L' ? -.22 : .22) * low)).add(new Vec3(0, -(.42 - .25 * groundstroke * (constraints.backhandWeight ?? 0) * (side === 'R' ? 1 : 0)) * low, 0));
                const guide = shoulder.clone().add(torsoForward.clone().scale(.60)).add(torsoRight.clone().scale(side === 'L' ? -.20 : .20)).add(new Vec3(0, -.32 + .08 * (constraints.backhandWeight ?? 0), 0));
                mixed.add(Vec3.lerp(Vec3.lerp(outside, front, across), guide, smooth((source.sp - .42) / .25) * groundstroke).scale(stroke));
            }
            pole = mixed;
        }
        // IK's pole chooses the bend direction, not the wrist endpoint or limb length.
        // Keep the loaded elbow beside the shoulder; load fades to zero into impact.
        if (constraints.human && side === 'R' && constraints.serve) {
            const load = constraints.serve.load, follow = constraints.serve.follow;
            pole = Vec3.lerp(pole, shoulder.clone().add(torsoRight.clone().scale(.60)).add(torsoForward.clone().scale(-.25)).add(new Vec3(0, .04, 0)), load * stroke);
            // A forward recovery guide keeps the elbow plane from flipping as the throwing arm comes down.
            pole = Vec3.lerp(pole, shoulder.clone().add(torsoRight.clone().scale(.60)).add(torsoForward.clone().scale(.55)).add(new Vec3(0, -.36, 0)), follow * stroke);
        }
        const endpoint = armEnd(side, p[`hand${side}`]), reach = arms.upperArm + forearm - .001, delta = Vec3.sub(endpoint, shoulder), excess = delta.len() - reach;
        if (stroke && constraints.human && excess > 0) {
            // A small shoulder reach preserves the wrist endpoint without stretching the sleeve.
            const shift = delta.normalize().scale(Math.min(excess, .07 * stroke));
            shoulder.add(shift);
            pole.add(shift);
        }
        p[`elbow${side}`] = joint(shoulder, endpoint, arms.upperArm, forearm, pole, forward);
    }
    if (hasWrist)
        for (const side of ['L', 'R'])
            p[`wrist${side}`] = Vec3.add(p[`hand${side}`], fullWristOffset[side]);
    p.racketGrip = p.handR.clone();
    p.racketCenter = p.handR.clone().add(Vec3.sub(source.racketCenter, source.racketGrip));
    p.racketHandleTop = p.handR.clone().add(Vec3.sub(source.racketHandleTop, source.racketGrip));
    return p;
}
