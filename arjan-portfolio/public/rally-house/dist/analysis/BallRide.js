import { Vec3 } from '../rendering/Math3D.js';
import { COURT } from '../tennis/CourtGeometry.js';
/** Derive the view only from recorded samples, so seeking never depends on playback history. */
export function ballRideView(clip, frame, index) {
    if (!frame.ball)
        return null;
    const current = frame.ball;
    let direction = new Vec3(0, 0, current.z >= 0 ? -1 : 1);
    const previous = clip.frames[index - 1];
    if (previous?.ball && frame.time - previous.time <= .15) {
        const d = Vec3.sub(current, previous.ball);
        d.y = 0;
        if (d.len() > .001)
            direction = d.normalize();
    }
    // A short forward sample keeps the horizon level, including through the top of a lob.
    for (let i = index + 1; i < clip.frames.length; i++) {
        const next = clip.frames[i];
        if (!next.ball || next.time - frame.time > .15)
            break;
        const delta = Vec3.sub(next.ball, current);
        delta.y = 0;
        if (delta.len() > .02) {
            direction = delta.normalize();
            break;
        }
    }
    const eye = current.clone().add(new Vec3(0, .18, 0));
    return { eye, target: eye.clone().add(direction.scale(3)).add(new Vec3(0, -1, 0)) };
}
/** Court coordinates are shared with tennis; SVG is only a projection of recorded positions. */
export function ballMapPoint(p) { return { x: 20 + (p.z + COURT.halfLength) / (2 * COURT.halfLength) * 280, y: 20 + (p.x - COURT.centerX + COURT.doublesHalfWidth) / (2 * COURT.doublesHalfWidth) * 130 }; }
export function ballMapPath(clip) {
    let path = '', previous;
    for (const frame of clip.frames) {
        if (!frame.ball) {
            previous = undefined;
            continue;
        }
        const p = ballMapPoint(frame.ball), connected = previous && frame.time - previous.time <= .15;
        path += `${connected ? 'L' : 'M'}${p.x.toFixed(2)} ${p.y.toFixed(2)} `;
        previous = frame;
    }
    return path;
}
/** Include misses outside the lines without changing the scale of court versus trajectory. */
export function ballMapBounds(clip) {
    let left = 0, top = 0, right = 320, bottom = 170;
    for (const frame of clip.frames) {
        if (!frame.ball)
            continue;
        const p = ballMapPoint(frame.ball);
        left = Math.min(left, p.x - 12);
        right = Math.max(right, p.x + 12);
        top = Math.min(top, p.y - 12);
        bottom = Math.max(bottom, p.y + 12);
    }
    return [left, top, right - left, bottom - top];
}
