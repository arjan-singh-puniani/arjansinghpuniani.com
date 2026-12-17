import { Vec3, clamp, smoothstep } from '../rendering/Math3D.js';
/** One owner for each shoe: world-space support, then a continuous airborne arc. */
export class WalkCycle {
    phase = 0;
    feet = [new Vec3(), new Vec3()];
    planted = [true, true];
    yaws = [0, 0];
    starts = [new Vec3(), new Vec3()];
    targets = [new Vec3(), new Vec3()];
    active = false;
    initialFeet;
    initialYaws;
    swingPhase = [.55, .55];
    settleAge = 0;
    settleHeights = null;
    reset(feet, yaws) { this.settleHeights = null; this.active = false; this.initialFeet = feet ? [feet[0].clone(), feet[1].clone()] : undefined; this.initialYaws = yaws ? [...yaws] : undefined; }
    settle(dt) {
        if (!this.active || dt <= 0)
            return false;
        // A stopped root still needs a timed landing; preserve the support footprint rather than chasing the old stride target.
        if (!this.settleHeights) {
            this.settleHeights = this.feet.map(foot => foot.y);
            this.settleAge = 0;
        }
        this.settleAge += dt;
        const t = smoothstep(0, .16, this.settleAge);
        let landed = false;
        for (let i = 0; i < 2; i++) {
            this.feet[i].y = this.settleHeights[i] + (.11 - this.settleHeights[i]) * t;
            if (t === 1 && !this.planted[i]) {
                this.planted[i] = true;
                landed = true;
            }
        }
        return landed;
    }
    update(position, yaw, distance, stride, shape = { halfWidth: .17, lift: .075, stance: .55 }, direction, sideSign = 1) {
        // With no travel, keep the in-flight target; a zero direction would teleport the receiving shoe.
        if (this.active && distance === 0)
            return false;
        if (this.settleHeights) {
            // Restart from the settled footprint so an almost finished step cannot snap to its target.
            if (direction)
                this.phase = this.phase < .5 ? 0 : .5;
            else {
                // Start with the trailing shoe; keeping it planted for another half-stride stretches the rear leg.
                const leftBehind = (this.feet[0].x - this.feet[1].x) * Math.sin(yaw) + (this.feet[0].z - this.feet[1].z) * Math.cos(yaw) <= 0;
                this.phase = leftBehind ? shape.stance : (shape.stance + .5) % 1;
            }
            for (let i = 0; i < 2; i++) {
                const phase = (this.phase + i * .5) % 1;
                this.starts[i] = this.feet[i].clone();
                this.targets[i] = this.feet[i].clone();
                this.swingPhase[i] = phase;
                this.planted[i] = phase < shape.stance;
            }
            this.settleHeights = null;
        }
        const lateral = direction ? (-Math.cos(yaw) * direction.x + Math.sin(yaw) * direction.z) * sideSign : 0;
        // A gathering court shoe passes behind the lead shoe instead of through its ankle.
        const local = (side, forward) => { const gather = side * lateral < 0 ? -.12 * Math.abs(lateral) : 0; return new Vec3(position.x - Math.cos(yaw) * side * sideSign + (direction?.x ?? Math.sin(yaw)) * forward + Math.sin(yaw) * gather, .11, position.z + Math.sin(yaw) * side * sideSign + (direction?.z ?? Math.cos(yaw)) * forward + Math.cos(yaw) * gather); };
        if (!this.active) {
            const seeded = !!this.initialFeet;
            this.yaws = this.initialYaws ?? [yaw, yaw];
            this.initialYaws = undefined;
            this.phase = this.initialFeet ? 0 : .25;
            this.feet = this.initialFeet ?? [local(-shape.halfWidth, .04), local(shape.halfWidth, .04)];
            this.initialFeet = undefined;
            this.planted = [true, true];
            this.active = true;
            if (seeded && distance === 0)
                return false;
        }
        this.phase = (this.phase + distance / stride) % 1;
        let landed = false;
        for (let i = 0; i < 2; i++) {
            const phase = (this.phase + i * .5) % 1, stance = phase < shape.stance;
            if (stance) {
                if (!this.planted[i]) {
                    this.feet[i] = this.targets[i].clone();
                    landed = true;
                }
                this.planted[i] = true;
            }
            else {
                if (this.planted[i]) {
                    this.starts[i] = this.feet[i].clone();
                    this.swingPhase[i] = direction ? Math.min(phase, shape.stance) : phase;
                    this.targets[i] = local(i === 0 ? -shape.halfWidth : shape.halfWidth, stride * (1 - phase + shape.stance / 2));
                }
                this.planted[i] = false;
                const travel = direction ? Math.atan2(direction.x, direction.z) - yaw : 0;
                const targetYaw = yaw + clamp(Math.atan2(Math.sin(travel), Math.cos(travel)), -.55, .55) * Math.abs(lateral);
                const angle = Math.atan2(Math.sin(targetYaw - this.yaws[i]), Math.cos(targetYaw - this.yaws[i]));
                this.yaws[i] += direction ? clamp(angle, -distance * 2, distance * 2) : angle * Math.min(1, distance * 24);
                this.targets[i] = local(i === 0 ? -shape.halfWidth : shape.halfWidth, stride * (1 - phase + shape.stance / 2));
                const t = clamp((phase - this.swingPhase[i]) / (1 - this.swingPhase[i]), 0, 1);
                this.feet[i] = Vec3.lerp(this.starts[i], this.targets[i], smoothstep(0, 1, t));
                this.feet[i].y = .11 + (this.starts[i].y - .11) * (1 - smoothstep(0, 1, t)) + shape.lift * Math.sin(Math.PI * t) ** 2;
            }
        }
        return landed;
    }
}
