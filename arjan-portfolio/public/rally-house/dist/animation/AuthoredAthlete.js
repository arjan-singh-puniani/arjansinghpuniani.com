import { Vec3, rigidFrame, invertRigid, interpolateRigidFrame, compose, transformPoint, smoothstep } from '../rendering/Math3D.js';
import { inspectCharacterAsset } from './CharacterAssetIntake.js';
import { BONE, rigFromPose, skinMatrices, transportedFrame } from './CharacterSkin.js';
import { CAST_DESIGN } from '../content/CastDesign.js';
const castIds = ['coach', 'mika', 'nia', 'eala'];
const castTextures = castIds.flatMap(id => [`${id}-skin.webp`, `${id}-kit.webp`, `${id}-skirt.webp`]);
export const ATHLETE_REST_HAND = { palm: new Vec3(.22, .30, .02), fingers: new Vec3(0, -.3, 1), normal: new Vec3(-1, 0, 0) };
let athlete;
const root = new URL('../../assets/characters/taylor/', import.meta.url);
const digest = async (bytes) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), n => n.toString(16).padStart(2, '0')).join('');
/** Decode and verify the complete character before opening the club. Failed assets use startup recovery. */
export async function loadAuthoredAthlete() {
    const get = async (name) => { const r = await fetch(new URL(name, root)); if (!r.ok)
        throw Error(`Character asset unavailable: ${name}`); const bytes = await r.arrayBuffer(); if (bytes.byteLength > 8 * 1024 * 1024)
        throw Error('Character asset exceeds its runtime budget'); return bytes; };
    const [metadata, bytes] = await Promise.all([get('provenance.json'), get('taylor.glb')]);
    const meta = JSON.parse(new TextDecoder().decode(metadata));
    if (await digest(bytes) !== meta.sha256)
        throw Error('Character geometry checksum failed');
    const result = inspectCharacterAsset(bytes, [], meta), bind = {};
    const [bobMetadata, bobBytes] = await Promise.all([get('barbara-bob.json'), get('barbara-bob.glb')]);
    const bobMeta = JSON.parse(new TextDecoder().decode(bobMetadata));
    if (bobMeta.rigSha256 !== meta.sha256 || await digest(bobBytes) !== bobMeta.sha256)
        throw Error('Cast groom/body registration mismatch');
    const bob = inspectCharacterAsset(bobBytes, [], bobMeta);
    if (bob.primitives.length !== 1 || bob.primitives[0].materialSlot !== 'hair' || bob.primitives[0].albedo !== 'hair.webp' || bob.inverseBindMatrices.length !== result.inverseBindMatrices.length || bob.inverseBindMatrices.some((n, i) => Math.abs(n - result.inverseBindMatrices[i]) > 1e-6))
        throw Error('Unsupported cast groom registration');
    const [kitMetadata, kitBytes] = await Promise.all([get('eala-kit.json'), get('eala-kit.glb')]);
    const kitMeta = JSON.parse(new TextDecoder().decode(kitMetadata));
    if (kitMeta.rigSha256 !== meta.sha256 || await digest(kitBytes) !== kitMeta.sha256)
        throw Error('Tour kit/body registration mismatch');
    const tourKit = inspectCharacterAsset(kitBytes, [], kitMeta);
    if (tourKit.primitives.length !== 2 || ['skin', 'kit'].some(s => tourKit.primitives.filter(p => p.materialSlot === s && p.albedo === s + '.webp').length !== 1) || tourKit.inverseBindMatrices.length !== result.inverseBindMatrices.length || tourKit.inverseBindMatrices.some((n, i) => Math.abs(n - result.inverseBindMatrices[i]) > 1e-6))
        throw Error('Unsupported tour kit registration');
    const [headMetadata, headBytes] = await Promise.all([get('eala-head.json'), get('eala-head.glb')]);
    const headMeta = JSON.parse(new TextDecoder().decode(headMetadata));
    if (headMeta.rigSha256 !== meta.sha256 || headMeta.kitSha256 !== kitMeta.sha256 || headMeta.skinTextureSha256 !== meta.textures['eala-skin.webp'] || await digest(headBytes) !== headMeta.sha256)
        throw Error('Eala head/body registration mismatch');
    const ealaHead = inspectCharacterAsset(headBytes, [], headMeta);
    if (ealaHead.primitives.length !== 6 || ['skin', 'eyes', 'hair', 'visorBand', 'visorBrim', 'teeth'].some(s => ealaHead.primitives.filter(p => p.materialSlot === s).length !== 1) || ealaHead.primitives.some(p => p.albedo !== { skin: 'skin.webp', eyes: 'skin.webp', hair: 'hair.webp' }[p.materialSlot]) || ealaHead.inverseBindMatrices.length !== result.inverseBindMatrices.length || ealaHead.inverseBindMatrices.some((n, i) => Math.abs(n - result.inverseBindMatrices[i]) > 1e-6))
        throw Error('Unsupported Eala head registration');
    for (const key of [...Object.keys(BONE), 'forward', 'handDirectionL', 'handDirectionR', 'handForwardL', 'handForwardR', 'foreArmForwardL', 'foreArmForwardR', 'wristL', 'wristR']) {
        const value = meta.bind[key];
        if (!Array.isArray(value) || value.length !== 3 || !value.every(n => Number.isFinite(n) && Math.abs(n) < 4))
            throw Error('Invalid character bind pose');
        bind[key] = new Vec3(...value);
    }
    const spineRatio = (bind.spine.y - bind.pelvis.y) / (bind.chest.y - bind.pelvis.y), spineDepth = bind.spine.z - (bind.pelvis.z + (bind.chest.z - bind.pelvis.z) * spineRatio);
    if (!Number.isFinite(spineRatio) || spineRatio <= 0 || spineRatio >= 1 || !Number.isFinite(spineDepth) || Math.abs(spineDepth) > .15)
        throw Error('Invalid character spine registration');
    const neckRatio = (bind.neck.y - bind.chest.y) / (bind.head.y - bind.chest.y), neckDepth = bind.neck.z - (bind.chest.z + (bind.head.z - bind.chest.z) * neckRatio);
    if (!Number.isFinite(neckRatio) || neckRatio <= 0 || neckRatio >= 1 || !Number.isFinite(neckDepth) || Math.abs(neckDepth) > .15)
        throw Error('Invalid character neck registration');
    const armLengths = { upperArm: Vec3.sub(bind.upperArmL, bind.foreArmL).len(), forearm: Vec3.sub(bind.foreArmL, bind.handL).len(), wristForearm: Vec3.sub(bind.foreArmL, bind.wristL).len() };
    if (!Object.values(armLengths).every(n => Number.isFinite(n) && n > .2 && n < .6))
        throw Error('Invalid character arm lengths');
    const wristOffsets = {};
    for (const side of ['L', 'R']) {
        const hand = bind[`hand${side}`], frame = rigidFrame(hand, Vec3.add(hand, bind[`handDirection${side}`]), bind[`handForward${side}`]), offset = transformPoint(invertRigid(frame), bind[`wrist${side}`]);
        wristOffsets[side] = new Vec3(offset.x, offset.y, offset.z);
        if (!Number.isFinite(wristOffsets[side].len()) || wristOffsets[side].len() > .25)
            throw Error('Invalid character wrist registration');
    }
    const palmOffsets = {}, body = result.primitives.find(p => p.materialSlot === 'skin').geometry;
    for (const side of ['L', 'R']) {
        const centre = new Vec3(), wrist = bind[`wrist${side}`], direction = bind[`handDirection${side}`];
        let count = 0;
        for (let v = 0; v < body.positions.length / 3; v++) {
            if (![0, 1, 2, 3].some(j => body.boneIndices[v * 4 + j] === BONE[`hand${side}`] && body.boneWeights[v * 4 + j] > .99))
                continue;
            const point = new Vec3(...body.positions.subarray(v * 3, v * 3 + 3)), delta = Vec3.sub(point, wrist), along = Vec3.dot(delta, direction);
            if (along > .04 && along < .09 && delta.sub(direction.clone().scale(along)).len() < .04) {
                centre.add(point);
                count++;
            }
        }
        if (count < 8)
            throw Error('Missing authored palm contact surface');
        centre.scale(1 / count);
        const hand = bind[`hand${side}`], offset = transformPoint(invertRigid(rigidFrame(hand, Vec3.add(hand, direction), bind[`handForward${side}`])), centre);
        palmOffsets[side] = new Vec3(offset.x, offset.y, offset.z);
    }
    const images = new Map();
    await Promise.all([...new Set([...result.primitives.map(p => p.albedo).filter((s) => !!s), ...castTextures])].map(async (name) => {
        const data = await get(name);
        if (await digest(data) !== meta.textures[name])
            throw Error(`Character texture checksum failed: ${name}`);
        const url = URL.createObjectURL(new Blob([data], { type: 'image/webp' }));
        try {
            const image = new Image();
            image.src = url;
            await image.decode();
            if (image.naturalWidth > 2048 || image.naturalHeight > 2048)
                throw Error('Character texture exceeds its resolution budget');
            images.set(name, image);
        }
        finally {
            URL.revokeObjectURL(url);
        }
    }));
    if (!meta.gripSign || !['L', 'R'].every(s => Math.abs(meta.gripSign[s]) === 1))
        throw Error('Invalid character grip frame');
    const eyePart = result.primitives.find(p => p.materialSlot === 'eyes');
    if (!eyePart)
        throw Error('Missing character eyes');
    // Rotate each authored eyeball around its own centre before applying the head transform.
    const eyes = eyePart.geometry.positions, eyeCenters = new Float32Array(6);
    for (const side of [0, 1]) {
        const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
        for (let i = 0; i < eyes.length; i += 3) {
            if ((eyes[i] < 0 ? 0 : 1) !== side)
                continue;
            for (let axis = 0; axis < 3; axis++) {
                lo[axis] = Math.min(lo[axis], eyes[i + axis]);
                hi[axis] = Math.max(hi[axis], eyes[i + axis]);
            }
        }
        for (let axis = 0; axis < 3; axis++)
            eyeCenters[side * 3 + axis] = (lo[axis] + hi[axis]) / 2;
    }
    if (!eyeCenters.every(Number.isFinite))
        throw Error('Invalid character eye geometry');
    const looks = new Map();
    for (const id of castIds) {
        const { width = 1, height = 1, jaw = 1, noseProjection = 1, eyeScale = 1 } = CAST_DESIGN[id].head, center = bind.head, fuller = id !== 'eala';
        const source = id === 'eala' ? [ealaHead.primitives.find(p => p.materialSlot === 'skin'), tourKit.primitives.find(p => p.materialSlot === 'kit'), ...result.primitives.filter(p => ['skirt', 'shoes'].includes(p.materialSlot)), ...ealaHead.primitives.filter(p => p.materialSlot !== 'skin'), tourKit.primitives.find(p => p.materialSlot === 'skin')] : id === 'nia' ? result.primitives.map(p => p.materialSlot === 'hair' ? bob.primitives[0] : p) : result.primitives;
        const parts = source.map(part => {
            if (part.materialSlot === 'shoes')
                return part;
            const g = part.geometry;
            if (part.materialSlot.startsWith('visor'))
                return { ...part, geometry: { ...g, id: 'tennis-visor-' + part.materialSlot.slice(5).toLowerCase() + ':' + headMeta.sha256 } };
            const positions = g.positions.slice(), normals = g.normals.slice(), morphs = g.morphs?.map(d => d.slice()), morphNormals = g.morphNormals?.map(d => d.slice());
            for (let v = 0; v < positions.length / 3; v++) {
                const head = [0, 1, 2, 3].some(j => g.boneIndices[v * 4 + j] === BONE.head && g.boneWeights[v * 4 + j] > .99);
                // The source has a separate painted ponytail island; keep the scalp and face untouched.
                const tail = part.materialSlot === 'skin' && g.uvs[v * 2] > .5 && g.uvs[v * 2 + 1] > .8 && g.positions[v * 3 + 2] < -.075;
                let core = 0;
                for (let j = 0; j < 4; j++)
                    if ([0, 1, 2, 11, 13].includes(g.boneIndices[v * 4 + j]))
                        core += g.boneWeights[v * 4 + j];
                if (!head && core < .001)
                    continue;
                // shortcut: fitted to this verified body; refit the shaping when replacing the source mesh.
                const fit = (p, n) => {
                    if (head && id === 'eala')
                        return { p, n };
                    if (head && id === 'coach' && (tail || part.materialSlot === 'hair')) {
                        p = new Vec3(p.x * 1.05, 2.28 + (p.y - 2.15) * .35, -.11 + (p.z + .17) * .75);
                        n = new Vec3(n.x / 1.05, n.y / .35, n.z / .75).normalize();
                    }
                    else if (head && id === 'nia' && tail) {
                        // Retire the source tail inside the skull; preserve its topology and recorded morph contract.
                        p = new Vec3(p.x * .1, 2.30 + (p.y - 2.15) * .08, -.035 + (p.z + .17) * .1);
                        n = new Vec3(n.x / .1, n.y / .08, n.z / .1).normalize();
                    }
                    if (head && eyeScale !== 1) {
                        // Fit lids, eyeballs, brows and their expressions through the same field.
                        const eye = p.x < 0 ? 0 : 3, x = p.x - eyeCenters[eye], y = p.y - eyeCenters[eye + 1], s = eyeScale - 1;
                        const fade = (d, inner, outer) => { const t = Math.max(0, Math.min(1, (Math.abs(d) - inner) / (outer - inner))); return [1 - t * t * (3 - 2 * t), -Math.sign(d) * 6 * t * (1 - t) / (outer - inner)]; };
                        const [wx, dx] = fade(x, .025, .047), [wy, dy] = fade(y, .014, .050), [back, dz] = fade(Math.max(0, p.z), .12, .17), [mid, dm] = fade(p.x, .002, .024);
                        const w = wx * wy * (1 - back) * (1 - mid), gx = wy * (1 - back) * (dx * (1 - mid) - wx * dm), gy = wx * dy * (1 - back) * (1 - mid), gz = -wx * wy * dz * (1 - mid);
                        const a = 1 + s * (w + x * gx), b = s * x * gy, c = s * x * gz, d = s * y * gx, e = 1 + s * (w + y * gy), f = s * y * gz, det = a * e - b * d;
                        if (det < .5)
                            throw Error('Eye fit folds the authored surface');
                        const nx = (e * n.x - d * n.y) / det, ny = (a * n.y - b * n.x) / det;
                        p = new Vec3(p.x + s * x * w, p.y + s * y * w, p.z);
                        n = new Vec3(nx, ny, n.z - c * nx - f * ny).normalize();
                    }
                    const gauss = (at, spread) => { const d = (p.y - at) / spread, value = Math.exp(-d * d); return [value, -2 * d / spread * value]; };
                    const [cheek, cheekSlope] = gauss(center.y - .10, .09), [waist, waistSlope] = gauss(1.52, .16), [hip, hipSlope] = gauss(1.20, .17);
                    const hipGain = fuller ? .045 : -.025, sx = head ? width * (1 - (1 - jaw) * cheek) : 1 + core * (-.045 * waist + hipGain * hip), dx = head ? -width * (1 - jaw) * cheekSlope : core * (-.045 * waistSlope + hipGain * hipSlope), sy = head ? height : 1;
                    const rearGain = fuller ? .04 : -.05, sz = !head && p.z < 0 ? 1 + core * rearGain * hip : 1, dz = !head && p.z < 0 ? core * rearGain * hipSlope : 0;
                    // One smooth field fits the profile and every facial expression without separating oral surfaces.
                    const ny = p.y - center.y + .055, t = Math.max(0, Math.min(1, (p.z - center.z - .04) / .06)), front = t * t * (3 - 2 * t), field = head && noseProjection !== 1 ? (noseProjection - 1) * .08 * Math.exp(-((p.x / .035) ** 2) - ((ny / .036) ** 2)) : 0;
                    const nose = field * front, noseX = -2 * p.x / (.035 * .035) * nose, noseY = -2 * ny / (.036 * .036) * nose, noseZ = field * 6 * t * (1 - t) / .06;
                    // Shape the fictional adult cast and their clothing through one continuous field.
                    // Fade the fit before the armholes so the sleeve can slide past the torso.
                    const edge = Math.max(0, Math.min(1, (Math.abs(p.x) - .10) / .10)), blend = 1 - edge * edge * (3 - 2 * edge), slope = -Math.sign(p.x) * 6 * edge * (1 - edge) / .10;
                    const [chest, chestSlope] = gauss(1.78, .14), left = Math.exp(-(((p.x - .115) / .15) ** 2)), right = Math.exp(-(((p.x + .115) / .15) ** 2)), frontT = Math.max(0, Math.min(1, (p.z - .015) / .10)), frontWeight = frontT * frontT * (3 - 2 * frontT), gain = !head && fuller ? .62 * core : 0, amount = gain * blend, targetDepth = .12 + .14 * (left + right), gap = targetDepth - p.z;
                    const chestDepth = amount * chest * gap * frontWeight, chestX = gain * slope * chest * gap * frontWeight - 2 * amount * chest * .14 * ((p.x - .115) * left + (p.x + .115) * right) / (.15 * .15) * frontWeight, chestY = amount * chestSlope * gap * frontWeight, chestZ = amount * chest * (gap * 6 * frontT * (1 - frontT) / .10 - frontWeight);
                    const depthScale = sz + noseZ + chestZ;
                    if (depthScale < .25)
                        throw Error('Cast body fit folds the authored surface');
                    const nz = n.z / depthScale, nx = (n.x - (noseX + chestX) * nz) / sx;
                    return { p: new Vec3(p.x * sx, head ? center.y + (p.y - center.y) * height : p.y, p.z * sz + nose + chestDepth), n: new Vec3(nx, (n.y - p.x * dx * nx - (p.z * dz + noseY + chestY) * nz) / sy, nz).normalize() };
                };
                const i = v * 3, p = new Vec3(...g.positions.subarray(i, i + 3)), normal = new Vec3(...g.normals.subarray(i, i + 3)), base = fit(p, normal);
                positions.set([base.p.x, base.p.y, base.p.z], i);
                normals.set([base.n.x, base.n.y, base.n.z], i);
                for (let channel = 0; channel < (morphs?.length ?? 0); channel++) {
                    const delta = g.morphs[channel], dn = g.morphNormals?.[channel];
                    if ([0, 1, 2].every(k => delta[i + k] === 0 && (!dn || dn[i + k] === 0)))
                        continue;
                    const target = fit(p.clone().add(new Vec3(...delta.subarray(i, i + 3))), normal.clone().add(dn ? new Vec3(...dn.subarray(i, i + 3)) : new Vec3()));
                    morphs[channel].set([target.p.x - base.p.x, target.p.y - base.p.y, target.p.z - base.p.z], i);
                    morphNormals?.[channel].set([target.n.x - base.n.x, target.n.y - base.n.y, target.n.z - base.n.z], i);
                }
            }
            return { ...part, geometry: { ...g, id: g.id + ':' + id, positions, normals, morphs, morphNormals } };
        });
        const centers = eyeCenters.slice(), eyes = parts.find(p => p.materialSlot === 'eyes').geometry.positions;
        for (const side of [0, 1])
            for (let axis = 0; axis < 3; axis++) {
                let lo = Infinity, hi = -Infinity;
                for (let i = 0; i < eyes.length; i += 3)
                    if ((eyes[i] < 0 ? 0 : 1) === side) {
                        lo = Math.min(lo, eyes[i + axis]);
                        hi = Math.max(hi, eyes[i + axis]);
                    }
                centers[side * 3 + axis] = (lo + hi) / 2;
            }
        looks.set(id, { parts, eyeCenters: centers, skin: '#ffffff' });
    }
    bind.headUp = new Vec3(0, 1, 0);
    athlete = { looks, parts: result.primitives, bind: bind, images, gripSign: meta.gripSign, eyeCenters, neckRatio, neckDepth, spineRatio, spineDepth, armLengths: { ...armLengths, wristOffsets: { L: wristOffsets.R, R: wristOffsets.L }, palmOffsets: { L: palmOffsets.R, R: palmOffsets.L }, restPalm: ATHLETE_REST_HAND.palm } };
}
export const authoredArmLengths = () => athlete?.armLengths;
/** Advance once with the actor; rendering and replay only consume the result. */
export function advanceAuthoredHands(p, position, yaw, previous, dt, serving = false, hugWeight = 0, gripSign = athlete?.gripSign, style) {
    if (!gripSign)
        return;
    const rig = rigFromPose(p, position, yaw), result = {};
    const racketGrip = p.handedness === 'left' ? [p.handGripR, p.handRacketWeight] : [p.handRacketWeight, p.handGripL], origin = new Vec3(), racket = compose(origin, p.racketRot), c = Math.cos(yaw), s = Math.sin(yaw);
    const local = (v) => new Vec3(c * v.x - s * v.z, v.y, s * v.x + c * v.z);
    for (const [i, side] of ['L', 'R'].entries()) {
        const direction = Vec3.sub(rig[`hand${side}`], rig[`foreArm${side}`]), pole = Vec3.cross(Vec3.sub(rig[`foreArm${side}`], rig[`upperArm${side}`]), direction).scale(side === 'L' ? 1 : -1);
        let frame = rigidFrame(origin, direction, pole.len() > .001 ? pole : rig.forward), weight = Math.max(0, 1 - p.handRestWeight - p.handLapWeight - racketGrip[i]);
        // Keep a free stroke hand's roll when the elbow plane passes through straight.
        if (p.shot && racketGrip[i] < .001 && previous)
            frame = transportedFrame(rigidFrame(origin, previous[`handDirection${side}`], previous[`handForward${side}`]), origin, direction);
        // The tossing palm faces the court instead of carrying the previous racket-support roll.
        if (serving && side === (p.handedness === 'left' ? 'L' : 'R'))
            frame = rigidFrame(origin, style?.tossFingers ?? direction, style?.tossNormal ?? rig.forward);
        const add = (target, amount) => { if (amount > 0) {
            frame = interpolateRigidFrame(frame, target, amount / (weight + amount));
            weight += amount;
        } };
        const resting = !p.shot && !p.walking && p.handRestWeight > .5;
        const sign = side === 'L' ? -1 : 1;
        const restFingers = style?.restFingers ?? ATHLETE_REST_HAND.fingers;
        add(rigidFrame(origin, resting ? new Vec3(sign * restFingers.x, restFingers.y, restFingers.z) : direction, resting ? new Vec3(sign * ATHLETE_REST_HAND.normal.x, ATHLETE_REST_HAND.normal.y, ATHLETE_REST_HAND.normal.z) : new Vec3(-sign, 0, 0)), p.handRestWeight);
        add(rigidFrame(origin, new Vec3(0, 0, 1), new Vec3(0, 1, 0)), p.handLapWeight);
        add(rigidFrame(origin, new Vec3(-sign * .9, -.3, .1), new Vec3(0, 0, -1)), hugWeight);
        if (racketGrip[i] > .0001) {
            // The grip can roll around its shaft to follow the forearm without moving contact.
            const axis = local(Vec3.sub(p.racketHandleTop, p.racketGrip)).normalize().scale(gripSign[side]), fingers = new Vec3(frame[4], frame[5], frame[6]);
            fingers.sub(axis.clone().scale(Vec3.dot(fingers, axis)));
            if (fingers.len() < .1) {
                const width = transformPoint(racket, new Vec3((side === 'L' ? 1 : -1) * Math.cos(.8), 0, Math.sin(.8)));
                const fallback = local(new Vec3(width.x, width.y, width.z));
                fingers.set(fallback.x, fallback.y, fallback.z);
                fingers.sub(axis.clone().scale(Vec3.dot(fingers, axis)));
            }
            fingers.normalize();
            add(rigidFrame(origin, fingers, Vec3.cross(axis, fingers).normalize()), racketGrip[i]);
        }
        if (previous)
            frame = interpolateRigidFrame(rigidFrame(origin, previous[`handDirection${side}`], previous[`handForward${side}`]), frame, 1 - Math.exp(-12 * dt));
        // Smooth grip roll without letting the palm's width lag behind the moving shaft.
        if (p.shot && racketGrip[i] > .0001) {
            const axis = local(Vec3.sub(p.racketHandleTop, p.racketGrip)).normalize().scale(gripSign[side]), fingers = new Vec3(frame[4], frame[5], frame[6]);
            fingers.sub(axis.clone().scale(Vec3.dot(fingers, axis)));
            if (fingers.len() > .001)
                frame = interpolateRigidFrame(frame, rigidFrame(origin, fingers.normalize(), Vec3.cross(axis, fingers).normalize()), racketGrip[i]);
        }
        result[`handDirection${side}`] = new Vec3(frame[4], frame[5], frame[6]);
        result[`handForward${side}`] = new Vec3(frame[8], frame[9], frame[10]);
    }
    return result;
}
export function authoredAthleteMeshes(p, position, yaw, feet, time, identity = 'taylor') {
    if (!athlete)
        return;
    const rig = rigFromPose(p, position, yaw);
    // The compact rig's internal ratios distort this authored torso; retain its source landmarks.
    rig.spine = Vec3.lerp(rig.pelvis, rig.chest, athlete.spineRatio).add(rig.forward.clone().scale(athlete.spineDepth));
    rig.neck = Vec3.lerp(rig.chest, rig.head, athlete.neckRatio).add(rig.forward.clone().scale(athlete.neckDepth));
    rig.headUp ??= new Vec3(0, 1, 0);
    rig.headForward ??= new Vec3(Math.sin(p.headYaw - yaw), 0, Math.cos(p.headYaw - yaw));
    const hands = p.handDirectionL && p.handDirectionR && p.handForwardL && p.handForwardR ? p : advanceAuthoredHands(p, position, yaw, undefined, 0);
    for (const side of ['L', 'R']) {
        rig[`handDirection${side}`] = hands[`handDirection${side}`];
        rig[`handForward${side}`] = hands[`handForward${side}`];
        rig[`foreArmForward${side}`] = hands[`handForward${side}`];
    }
    const relaxedGrip = .18 * (1 - p.handRacketWeight) * (1 - p.handRestWeight), hugGrip = .22 * (p.hugWeight ?? 0), handGrip = [Math.max(p.handGripR, hugGrip, relaxedGrip), Math.max(p.handGripL, hugGrip, relaxedGrip)];
    for (const [i, side] of ['L', 'R'].entries()) {
        const f = feet[1 - i], angle = f.yaw - yaw;
        rig[`footForward${side}`] = new Vec3(Math.sin(angle) * Math.cos(f.pitch), -Math.sin(f.pitch), Math.cos(angle) * Math.cos(f.pitch));
        rig[`footUp${side}`] = new Vec3(Math.sin(angle) * Math.sin(f.pitch), Math.cos(f.pitch), Math.cos(angle) * Math.sin(f.pitch));
    }
    const bones = skinMatrices(rig, athlete.bind, smoothstep(0, .15, p.sp)), phase = (time + .47) % 3.75, blink = phase < .05 ? smoothstep(0, .05, phase) : 1 - smoothstep(.05, .18, phase);
    // Authored cast smiles move the lips; jaw opening belongs to speech/emotion, not smile strength.
    const smile = identity === 'eala' ? Math.max(0, Math.min(1, (p.face.smile - .14) / .64)) : p.face.smile;
    const expression = [smile, Math.min(1, p.face.mouthOpen + (athlete.looks.has(identity) ? 0 : Math.max(0, p.face.smile - .2) * .4)), Math.min(1, blink + p.face.squint * .35), p.face.browRaise];
    // Thigh pitch alone also occurs during a serve; retain the seated transition gate.
    // shortcut: seated/crouched correctives; use cloth simulation for unrestricted contact folds.
    const thighPitch = (side) => { const axis = Vec3.sub(rig[`shin${side}`], rig[`thigh${side}`]); return axis.z / Math.max(axis.len(), .00001); };
    const seated = p.seatedWeight ?? 0, crouch = (1 - seated) * smoothstep(.08, .34, athlete.bind.pelvis.y - rig.pelvis.y);
    const drape = [seated * smoothstep(.5, .99, (thighPitch('L') + thighPitch('R')) / 2), crouch, 0, 0];
    const sourceRig = { bind: athlete.bind, pose: rig };
    const textureId = identity, look = athlete.looks.get(identity), parts = look?.parts ?? athlete.parts;
    const meshes = parts.map(part => ({ poseRig: true, eyeCenters: part.materialSlot === 'eyes' ? (look?.eyeCenters ?? athlete.eyeCenters) : undefined, eyeYaw: part.materialSlot === 'eyes' ? p.eyeYaw ?? 0 : 0, skirt: part.materialSlot === 'skirt', rig: sourceRig, expression: part.materialSlot === 'skirt' ? drape : expression, handGrip, skin: part.geometry, boneMatrices: bones, position: new Vec3(position.x, 0, position.z), rotation: new Vec3(0, yaw, 0), color: part.materialSlot === 'teeth' ? '#eee6d7' : part.materialSlot === 'skin' && look ? look.skin : part.materialSlot === 'hair' ? (identity === 'eala' ? CAST_DESIGN.eala.head.hair : identity === 'nia' ? '#38353c' : '#65584f') : '#ffffff', material: part.materialSlot === 'skin' ? 'humanSkin' : part.materialSlot === 'eyes' ? 'iris' : part.materialSlot === 'teeth' ? 'ceramic' : ['hair', 'brows', 'lashes'].includes(part.materialSlot) ? 'groomedHair' : 'performanceKnit', diffuse: part.albedo ? athlete.images.get(look ? (part.materialSlot === 'skin' || part.materialSlot === 'eyes' ? `${textureId}-skin.webp` : part.materialSlot === 'kit' ? `${textureId}-kit.webp` : part.materialSlot === 'skirt' ? `${textureId}-skirt.webp` : part.albedo) : part.albedo) : undefined, alphaCutoff: part.alphaCutoff, doubleSided: part.doubleSided }));
    for (const mesh of meshes)
        if (mesh.skin.id.startsWith('tennis-visor-')) {
            mesh.color = '#f1f0e9';
            mesh.material = 'fabric';
        }
    return meshes;
}
