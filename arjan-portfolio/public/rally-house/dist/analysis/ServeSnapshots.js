import { Vec3, compose } from '../rendering/Math3D.js';
import { metric, value, MEASUREMENTS } from './MotionCapture.js';
/** Inspect one observed stroke. Missing setup or finish stays missing, never borrowed from another shot. */
export function strokeReview(clip, contactTime) {
    const frames = clip.frames;
    for (let contact = frames.length - 1; contact >= 0; contact--) {
        if (!frames[contact].contact || (contactTime !== undefined && Math.abs(frames[contact].time - contactTime) > 1e-6))
            continue;
        const state = frames[contact].state;
        let start = contact, end = contact;
        while (start > 0 && frames[start - 1].state === state && frames[start].time - frames[start - 1].time <= .15 && frames[start - 1].pose.sp <= frames[start].pose.sp)
            start--;
        while (end + 1 < frames.length && frames[end + 1].state === state && frames[end + 1].time - frames[end].time <= .15 && frames[end + 1].pose.sp >= frames[end].pose.sp)
            end++;
        const moments = [];
        if (start < contact && frames[start].pose.sp <= .12) {
            const serve = state === 'serve', setback = (f) => Vec3.dot(Vec3.sub(f.pose.racketCenter, Vec3.lerp(f.pose.shoulderL, f.pose.shoulderR, .5)), frames[contact].pose.forward);
            const load = frames.slice(start, contact).reduce((a, b) => serve ? (metric(b, 'knee') ?? -Infinity) > (metric(a, 'knee') ?? -Infinity) ? b : a : setback(b) < setback(a) ? b : a);
            if (!serve || metric(load, 'knee') !== null)
                moments.push({ phase: 'load', title: serve ? 'Load' : 'Takeback', caption: serve ? 'Most recorded knee bend before contact' : 'Farthest recorded racket takeback before contact', frame: load });
        }
        moments.push({ phase: 'contact', title: 'Contact', caption: 'The recorded ball–racket contact', frame: frames[contact] });
        if (end > contact && frames[end].pose.sp >= .85) {
            const finish = frames.slice(contact + 1, end + 1).reduce((a, b) => Math.abs(b.pose.sp - .85) < Math.abs(a.pose.sp - .85) ? b : a);
            moments.push({ phase: 'finish', title: 'Finish', caption: 'The recorded follow-through', frame: finish });
        }
        return { frames: frames.slice(start, end + 1), snapshots: moments, contact: frames[contact] };
    }
    return null;
}
/** Describe only changes between observed phases, without grading technique. */
export function strokeChange(review, joint) {
    if (!review)
        return null;
    const names = { knee: 'Knee', elbow: 'Elbow', shoulder: 'Arm', hip: 'Hip angle', ankle: 'Ankle' };
    const changes = [];
    for (const [from, to, when] of [['load', 'contact', 'from setup to contact'], ['contact', 'finish', 'into the finish']]) {
        const a = review.snapshots.find(s => s.phase === from), b = review.snapshots.find(s => s.phase === to);
        if (!a || !b)
            continue;
        const start = value(a.frame, joint), end = value(b.frame, joint);
        if (start === null || end === null)
            continue;
        const digits = joint === 'ankle' ? 2 : 0, difference = Number(end.toFixed(digits)) - Number(start.toFixed(digits)), amount = Math.abs(difference).toFixed(digits), unit = MEASUREMENTS[joint].unit;
        const verb = joint === 'elbow' || joint === 'knee' ? (difference > 0 ? 'bends' : 'straightens') : joint === 'hip' ? (difference > 0 ? 'opens' : 'closes') : (difference > 0 ? 'rises' : 'lowers');
        changes.push(Number(amount) === 0 ? `${names[joint]} stays near ${end.toFixed(joint === 'ankle' ? 2 : 0)}${unit} ${when}.` : `${names[joint]} ${verb} by ${amount}${unit} ${when}.`);
    }
    return changes.length ? changes.join(' ') : null;
}
/** Same-stroke comparison of captured game motion; never substitutes an authored pro demo. */
export function compareStroke(clip, contactTime) {
    const shot = strokeReview(clip, contactTime);
    if (!shot)
        return null;
    const opponentFrames = clip.frames.flatMap(f => f.opponent ? [f.opponent] : []);
    const matching = opponentFrames.filter(f => f.contact && f.state === shot.contact.state).sort((a, b) => Math.abs(a.time - shot.contact.time) - Math.abs(b.time - shot.contact.time));
    const reference = matching.length ? strokeReview({ ...clip, frames: opponentFrames }, matching[0].time) : null;
    const measure = (review) => {
        const f = review.contact, p = f.pose, side = p.handedness === 'left' ? 'L' : 'R', shoulder = p[`shoulder${side}`], elbow = p[`elbow${side}`], wrist = p[`wrist${side}`] ?? p[`hand${side}`];
        const torso = Vec3.sub(Vec3.lerp(p.shoulderL, p.shoulderR, .5), p.pelvisCenter).len(), arm = Vec3.sub(shoulder, elbow).len() + Vec3.sub(elbow, wrist).len();
        const height = torso > 1e-6 ? (p.racketCenter.y - p.pelvisCenter.y) / torso : null;
        const complete = review.frames[0].pose.sp <= .12 && review.contact.time > review.frames[0].time && review.frames.every((f, i) => !i || f.time - review.frames[i - 1].time <= .15);
        let width = 0;
        if (complete)
            for (const frame of review.frames) {
                if (frame.time > f.time)
                    break;
                const pose = frame.pose, span = Vec3.sub(pose.shoulderR, pose.shoulderL), length = span.len();
                if (length > 1e-6)
                    width = Math.max(width, Math.abs(Vec3.dot(Vec3.sub(pose[`hand${side}`], Vec3.lerp(pose.shoulderL, pose.shoulderR, .5)), span.scale(1 / length))) / length);
            }
        return { height, reach: arm > 1e-6 ? Vec3.sub(shoulder, wrist).len() / arm : null, preparation: complete ? f.time - review.frames[0].time : null, takeback: complete ? width : null };
    };
    const own = measure(shot), other = reference ? measure(reference) : null;
    const heightName = (n) => n === null ? 'Unavailable' : n < -.55 ? 'Below the waist' : n < .15 ? 'Around waist height' : n < .7 ? 'Torso height' : n < 1.2 ? 'Shoulder height' : 'Overhead';
    const format = (v, digits, unit) => v === null ? 'Not recorded' : v.toFixed(digits) + unit;
    const rows = [
        { label: 'Contact height', own: heightName(own.height), other: other ? heightName(other.height) : '—' },
        { label: 'Recorded preparation', own: format(own.preparation, 2, ' s'), other: other ? format(other.preparation, 2, ' s') : '—' },
        { label: 'Hitting-arm reach', own: format(own.reach === null ? null : own.reach * 100, 0, '%'), other: other ? format(other.reach === null ? null : other.reach * 100, 0, '%') : '—' },
        { label: 'Takeback width', own: format(own.takeback, 2, ' shoulders'), other: other ? format(other.takeback, 2, ' shoulders') : '—' }
    ];
    const comparable = !!other && own.height !== null && other.height !== null && Math.abs(own.height - other.height) < .35;
    const opponentName = opponentFrames[0]?.actorName ?? 'Opponent';
    const insight = !reference ? `No matching ${shot.contact.state === 'serve' ? 'serve' : shot.contact.state === 'swingBackhand' ? 'backhand' : shot.contact.state === 'volley' ? 'volley' : 'forehand'} from ${opponentName} is recorded yet. You can still watch their recorded contacts, or play another point.` : !comparable ? 'These contacts were at different heights. Look at ball height first; the arm-reach difference is not a technique score.' : own.preparation !== null && other.preparation !== null ? `${shot.contact.actorName ?? 'This player'}’s recorded setup lasted ${own.preparation.toFixed(2)} s; ${reference.contact.actorName ?? 'the opponent'} used ${other.preparation.toFixed(2)} s. Replay the takebacks and compare when the turn begins.` : 'Setup is incomplete in this recording. Compare contact and finish; preparation time remains unavailable.';
    return { shot, reference, opponentName, opponentContact: opponentFrames.filter(f => f.contact).at(-1), own, other, rows, comparable, insight };
}
/** Captured racket orientation and outbound ball samples, not an inferred technique diagnosis. */
export function shotTrace(clip, contactTime) {
    const review = strokeReview(clip, contactTime);
    if (!review)
        return null;
    const contact = review.contact, index = clip.frames.indexOf(contact), flight = [];
    let ending = 'missing';
    if (contact.ball) {
        flight.push(contact);
        for (let i = index + 1; i < clip.frames.length; i++) {
            const f = clip.frames[i];
            if (!f.ball || f.time - clip.frames[i - 1].time > .15)
                break;
            flight.push(f);
            if (f.contact || f.opponent?.contact) {
                ending = 'return';
                break;
            }
            if (f.bounce) {
                ending = 'bounce';
                break;
            }
        }
    }
    const forward = new Vec3(0, 0, contact.root.z < 0 ? 1 : -1), right = Vec3.cross(forward, new Vec3(0, 1, 0));
    const rotation = compose(new Vec3(), contact.pose.racketRot), facing = new Vec3(rotation[8], rotation[9], rotation[10]);
    if (Vec3.dot(facing, forward) < 0)
        facing.scale(-1);
    const next = flight.slice(1).find(f => Vec3.sub(f.ball, contact.ball).len() > .02), direction = next ? Vec3.sub(next.ball, contact.ball).normalize() : null;
    const angle = (v) => Math.hypot(v.x, v.z) > 1e-6 ? Math.atan2(Vec3.dot(v, right), Vec3.dot(v, forward)) * 180 / Math.PI : null;
    const before = review.frames.filter(f => f.time < contact.time).at(-1), after = review.frames.find(f => f.time > contact.time);
    const rise = before && after ? (after.pose.racketCenter.y - before.pose.racketCenter.y) / (after.time - before.time) : null;
    return { review, flight, ending, direction, facing, exitAngle: direction ? angle(direction) : null, faceAngle: angle(facing), rise };
}
