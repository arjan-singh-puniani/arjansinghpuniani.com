import { Vec3 } from '../rendering/Math3D.js';
/** Floor cones are lightweight bodies; furniture and tennis physics keep their existing ownership. */
// shortcut: upright floor proxies only; add height, rotation and mesh contacts before enabling tabletop props.
export class LooseProps {
    bodies = [];
    previous = new WeakMap();
    actors = [];
    constructor(staticMeshes) {
        for (let i = staticMeshes.length - 1; i >= 0; i--) {
            const mesh = staticMeshes[i];
            if (!mesh.id?.startsWith('loose-cone-'))
                continue;
            this.bodies.push({ mesh, radius: Math.max(mesh.scale.x, mesh.scale.z) / 2, velocity: new Vec3() });
            staticMeshes.splice(i, 1);
        }
    }
    limitStep(start, target, step, nav) {
        const length = Math.hypot(target.x - start.x, target.z - start.z);
        if (!length || !step)
            return step;
        const nx = (target.x - start.x) / length, nz = (target.z - start.z) / length;
        // Check the whole touching chain before admitting a step into a pile against a wall.
        const canPush = (body, goal, moves, chain) => {
            if (chain.has(body) || !nav.clearSegment(body.mesh.position, goal, body.radius))
                return false;
            // A bystander is a solid boundary too; a bump must not push the cone through their feet.
            if (this.actors.some(a => a.position !== start && Math.hypot(goal.x - a.position.x, goal.z - a.position.z) < body.radius + .34 && Math.hypot(goal.x - a.position.x, goal.z - a.position.z) < Math.hypot(body.mesh.position.x - a.position.x, body.mesh.position.z - a.position.z) - 1e-6))
                return false;
            moves.set(body, goal);
            const next = new Set(chain).add(body);
            for (const other of this.bodies) {
                if (other === body)
                    continue;
                const p = moves.get(other) ?? other.mesh.position, dx = p.x - goal.x, dz = p.z - goal.z, d = Math.hypot(dx, dz), r = body.radius + other.radius;
                if (d >= r)
                    continue;
                const ux = d > 1e-6 ? dx / d : nx, uz = d > 1e-6 ? dz / d : nz;
                if (!canPush(other, new Vec3(goal.x + ux * (r + .001), p.y, goal.z + uz * (r + .001)), moves, next))
                    return false;
            }
            return true;
        };
        for (const body of this.bodies) {
            const p = body.mesh.position, radius = body.radius + .34, dx = p.x - start.x, dz = p.z - start.z, before = Math.hypot(dx, dz), after = Math.hypot(dx - nx * step, dz - nz * step);
            if (after >= radius || after >= before)
                continue;
            const ux = after > 1e-6 ? (dx - nx * step) / after : nx, uz = after > 1e-6 ? (dz - nz * step) / after : nz;
            const pushed = new Vec3(start.x + nx * step + ux * radius, p.y, start.z + nz * step + uz * radius);
            if (canPush(body, pushed, new Map(), new Set()))
                continue;
            // A cone pinned against a solid stops the approaching body instead of disappearing into either surface.
            const along = dx * nx + dz * nz, perpendicular = dx * dx + dz * dz - along * along;
            step = Math.min(step, Math.max(0, along - Math.sqrt(Math.max(0, radius * radius - perpendicular)) - .001));
        }
        return step;
    }
    update(dt, actors, nav) {
        if (!(dt > 0))
            return;
        this.actors = actors;
        const paths = actors.map(actor => { const end = actor.position.clone(), saved = this.previous.get(actor), start = saved && Vec3.sub(end, saved).len() < 1 ? saved : end; this.previous.set(actor, end); return { start, end }; });
        // Small substeps sweep walking contacts and prevent a fast cone crossing a thin furniture leg.
        const count = Math.ceil(Math.min(dt, .25) * 120), h = Math.min(dt, .25) / count;
        const move = (body, dx, dz) => {
            if (dx === 0 && dz === 0)
                return;
            const p = body.mesh.position, next = new Vec3(p.x + dx, p.y, p.z + dz);
            if (nav.clearSegment(p, next, body.radius)) {
                p.x = next.x;
                p.z = next.z;
                return;
            }
            // Slide along a solid face; the blocked component loses its energy instead of tunnelling.
            next.set(p.x + dx, p.y, p.z);
            if (nav.clearSegment(p, next, body.radius))
                p.x = next.x;
            else
                body.velocity.x = 0;
            next.set(p.x, p.y, p.z + dz);
            if (nav.clearSegment(p, next, body.radius))
                p.z = next.z;
            else
                body.velocity.z = 0;
        };
        for (let step = 1; step <= count; step++) {
            for (const body of this.bodies) {
                move(body, body.velocity.x * h, body.velocity.z * h);
                for (const path of paths) {
                    const x = path.start.x + (path.end.x - path.start.x) * step / count, z = path.start.z + (path.end.z - path.start.z) * step / count;
                    const dx = body.mesh.position.x - x, dz = body.mesh.position.z - z, distance = Math.hypot(dx, dz), radius = body.radius + .34;
                    if (distance >= radius)
                        continue;
                    const vx = (path.end.x - path.start.x) / dt, vz = (path.end.z - path.start.z) / dt, speed = Math.hypot(vx, vz);
                    const nx = distance > 1e-6 ? dx / distance : speed > 1e-6 ? vx / speed : 1, nz = distance > 1e-6 ? dz / distance : speed > 1e-6 ? vz / speed : 0;
                    move(body, nx * (radius - distance + .001), nz * (radius - distance + .001));
                    const impulse = Math.max(0, vx * nx + vz * nz - body.velocity.x * nx - body.velocity.z * nz) * 1.12;
                    body.velocity.x += nx * impulse;
                    body.velocity.z += nz * impulse;
                }
            }
            // Equal-mass cone contacts transfer the closing impulse, with deliberately low restitution.
            for (let pass = 0; pass < this.bodies.length; pass++) {
                let touching = false;
                for (let i = 0; i < this.bodies.length; i++)
                    for (let j = i + 1; j < this.bodies.length; j++) {
                        const a = this.bodies[i], b = this.bodies[j], dx = b.mesh.position.x - a.mesh.position.x, dz = b.mesh.position.z - a.mesh.position.z, d = Math.hypot(dx, dz), radius = a.radius + b.radius;
                        if (d >= radius)
                            continue;
                        touching = true;
                        const nx = d > 1e-6 ? dx / d : 1, nz = d > 1e-6 ? dz / d : 0, half = (radius - d + .001) / 2;
                        move(a, -nx * half, -nz * half);
                        move(b, nx * half, nz * half);
                        // If furniture absorbed one half of the correction, the free cone takes the remainder.
                        let gap = Math.max(0, radius - Math.hypot(b.mesh.position.x - a.mesh.position.x, b.mesh.position.z - a.mesh.position.z));
                        if (gap > 0)
                            move(a, -nx * (gap + .001), -nz * (gap + .001));
                        gap = Math.max(0, radius - Math.hypot(b.mesh.position.x - a.mesh.position.x, b.mesh.position.z - a.mesh.position.z));
                        if (gap > 0)
                            move(b, nx * (gap + .001), nz * (gap + .001));
                        const closing = (a.velocity.x - b.velocity.x) * nx + (a.velocity.z - b.velocity.z) * nz;
                        if (closing > 0) {
                            const impulse = closing * .6;
                            a.velocity.x -= nx * impulse;
                            a.velocity.z -= nz * impulse;
                            b.velocity.x += nx * impulse;
                            b.velocity.z += nz * impulse;
                        }
                    }
                if (!touching)
                    break;
            }
            for (const body of this.bodies) {
                body.velocity.scale(Math.exp(-5 * h));
                if (body.velocity.len() < .015)
                    body.velocity.set(0, 0, 0);
            }
        }
    }
    meshes() { return this.bodies.map(body => body.mesh); }
}
