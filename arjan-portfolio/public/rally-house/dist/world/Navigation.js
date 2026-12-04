import { Vec3 } from '../rendering/Math3D.js';
import { COURT } from '../tennis/CourtGeometry.js';
const clearance = .22;
// Leave room for the serving stance and racket behind each baseline;
// pedestrians must not skim the player while routing around a live court.
const courtHalfWidth = COURT.doublesHalfWidth + 1, courtHalfDepth = COURT.baselineDepth + 1.15;
export class Navigation {
    padding;
    cell = .5;
    minX = -12.5;
    maxX = 12.5;
    minZ = -9.5;
    maxZ = 9.5;
    obstacles = [];
    courtReserved = () => false;
    limitStep = (_start, _target, step) => step;
    looseObstacles = () => [];
    constructor(obstacles = [], padding = clearance) {
        this.padding = padding;
        this.obstacles = obstacles;
    }
    isBlocked(x, z, padding = this.padding) { if (x < this.minX || x > this.maxX || z < this.minZ || z > this.maxZ)
        return true; return this.obstacles.some(o => { const c = Math.cos(o.rotation ?? 0), s = Math.sin(o.rotation ?? 0), dx = x - o.x, dz = z - o.z; return o.radius !== undefined ? Math.hypot(dx, dz) < o.radius + padding : Math.abs(c * dx - s * dz) < o.w / 2 + padding && Math.abs(s * dx + c * dz) < o.d / 2 + padding; }); }
    snap(v, min) { return Math.round((v - min) / this.cell); }
    world(ix, iz) { return new Vec3(this.minX + ix * this.cell, 0, this.minZ + iz * this.cell); }
    path(start, end) {
        if (![start.x, start.z, end.x, end.z].every(Number.isFinite))
            return [];
        if (this.isBlocked(end.x, end.z))
            return [];
        // Keep shoulder room on ordinary walks; authored close interactions retain their reachable approach.
        if (this.padding === clearance) {
            const roomy = new Navigation(this.obstacles, .38);
            roomy.minX = this.minX;
            roomy.maxX = this.maxX;
            roomy.minZ = this.minZ;
            roomy.maxZ = this.maxZ;
            roomy.cell = this.cell;
            if (!roomy.isBlocked(start.x, start.z) && !roomy.isBlocked(end.x, end.z)) {
                const route = roomy.path(start, end);
                if (route.length)
                    return route;
            }
        }
        if (this.clearSegment(start, end))
            return [new Vec3(end.x, 0, end.z)];
        const anchor = (p) => { const x = this.snap(p.x, this.minX), z = this.snap(p.z, this.minZ), options = []; for (let dx = -2; dx <= 2; dx++)
            for (let dz = -2; dz <= 2; dz++) {
                const w = this.world(x + dx, z + dz);
                if (this.clearSegment(p, w))
                    options.push({ x: x + dx, z: z + dz, d: Vec3.sub(p, w).len() });
            } return options.sort((a, b) => a.d - b.d)[0]; };
        const first = anchor(start), last = anchor(end);
        if (!first || !last)
            return [];
        const sx = first.x, sz = first.z, ex = last.x, ez = last.z;
        const key = (x, z) => `${x},${z}`;
        const open = [{ x: sx, z: sz, f: 0 }], came = new Map(), g = new Map([[key(sx, sz), 0]]);
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
        // A search revisits the same grid edges; cache only within this request so moved furniture is never stale.
        const nodes = new Map(), edges = new Map();
        const node = (x, z) => { const k = key(x, z); let n = nodes.get(k); if (!n) {
            const point = this.world(x, z);
            n = { point, blocked: this.isBlocked(point.x, point.z) };
            nodes.set(k, n);
        } return n; };
        const clearEdge = (x, z, nx, nz) => { const a = key(x, z), b = key(nx, nz), k = a < b ? `${a}:${b}` : `${b}:${a}`; let clear = edges.get(k); if (clear === undefined) {
            clear = this.clearSegment(node(x, z).point, node(nx, nz).point);
            edges.set(k, clear);
        } return clear; };
        let guard = 0;
        while (open.length && guard++ < 12000) {
            open.sort((a, b) => a.f - b.f);
            const cur = open.shift();
            if (cur.x === ex && cur.z === ez) {
                const out = [];
                let k = key(ex, ez);
                while (k !== key(sx, sz)) {
                    const [x, z] = k.split(',').map(Number);
                    out.push(this.world(x, z));
                    k = came.get(k) ?? key(sx, sz);
                }
                out.reverse();
                out.unshift(this.world(sx, sz));
                out.push(new Vec3(end.x, 0, end.z));
                return this.simplify(out, start);
            }
            for (const [dx, dz] of dirs) {
                const nx = cur.x + dx, nz = cur.z + dz;
                if (node(nx, nz).blocked || !clearEdge(cur.x, cur.z, nx, nz))
                    continue;
                if (dx && dz && (node(cur.x + dx, cur.z).blocked || node(cur.x, cur.z + dz).blocked))
                    continue;
                const ng = (g.get(key(cur.x, cur.z)) ?? Infinity) + Math.hypot(dx, dz);
                const nk = key(nx, nz);
                if (ng < (g.get(nk) ?? Infinity)) {
                    came.set(nk, key(cur.x, cur.z));
                    g.set(nk, ng);
                    const h = Math.hypot(ex - nx, ez - nz);
                    const old = open.find(v => v.x === nx && v.z === nz);
                    if (old)
                        old.f = ng + h;
                    else
                        open.push({ x: nx, z: nz, f: ng + h });
                }
            }
        }
        return [];
    }
    /** Occupied courts stay clear; idle courts are ordinary walkable floor. */
    onCourt(p) { return Math.abs(p.x - COURT.centerX) < courtHalfWidth && Math.abs(p.z) < courtHalfDepth; }
    clubPath(start, end) {
        if (!this.courtReserved())
            return this.path(start, end);
        if (this.onCourt(end)) {
            if (this.onCourt(start))
                return this.path(start, end);
            // Reverse a safe exit so a trolley/board visit cannot cut across the whole live court.
            const exit = this.clubPath(end, start);
            return exit.length ? [...exit.slice(0, -1).reverse(), new Vec3(end.x, 0, end.z)] : [];
        }
        // isBlocked expands obstacles by clearance; use exactly onCourt's bounds.
        const outside = new Navigation([...this.obstacles, { x: COURT.centerX, z: 0, w: 2 * (courtHalfWidth - clearance), d: 2 * (courtHalfDepth - clearance) }]);
        if (!this.onCourt(start))
            return outside.path(start, end);
        const exits = [new Vec3(COURT.centerX - courtHalfWidth - .25, 0, start.z), new Vec3(COURT.centerX + courtHalfWidth + .25, 0, start.z), new Vec3(start.x, 0, -courtHalfDepth - .25), new Vec3(start.x, 0, courtHalfDepth + .25)];
        const length = (r) => r.reduce((n, p, i) => n + Vec3.sub(p, i ? r[i - 1] : start).len(), 0);
        const routes = exits.flatMap(exit => { const first = this.path(start, exit), last = outside.path(exit, end); return first.length && last.length ? [{ path: [...first, ...last], inside: length(first) }] : []; });
        // Clear the nearest edge first, even when crossing the live court would be a shorter trip.
        return routes.sort((a, b) => a.inside - b.inside || length(a.path) - length(b.path))[0]?.path ?? [];
    }
    clearSegment(a, b, padding = this.padding) {
        // The segment tests include both endpoints; only room bounds need a separate check.
        if (a.x < this.minX || a.x > this.maxX || a.z < this.minZ || a.z > this.maxZ || b.x < this.minX || b.x > this.maxX || b.z < this.minZ || b.z > this.maxZ)
            return false;
        const dx = b.x - a.x, dz = b.z - a.z;
        for (const o of this.obstacles) {
            if (o.radius !== undefined) {
                // Round props need round clearance; box corners can trap a walker beside a cone.
                const length2 = dx * dx + dz * dz;
                const t = length2 ? Math.max(0, Math.min(1, ((o.x - a.x) * dx + (o.z - a.z) * dz) / length2)) : 0;
                if (Math.hypot(a.x + dx * t - o.x, a.z + dz * t - o.z) < o.radius + padding)
                    return false;
                continue;
            }
            let enter = 0, leave = 1;
            const c = Math.cos(o.rotation ?? 0), s = Math.sin(o.rotation ?? 0), ax = a.x - o.x, az = a.z - o.z;
            const x = c * ax - s * az, z = s * ax + c * az, vx = c * dx - s * dz, vz = s * dx + c * dz, hw = o.w / 2 + padding, hd = o.d / 2 + padding;
            // Slab intersections stay scalar: A* checks thousands of these per route.
            if (Math.abs(vx) < 1e-9) {
                if (x <= -hw || x >= hw)
                    continue;
            }
            else {
                const first = (-hw - x) / vx, last = (hw - x) / vx;
                enter = Math.max(enter, Math.min(first, last));
                leave = Math.min(leave, Math.max(first, last));
            }
            if (Math.abs(vz) < 1e-9) {
                if (z <= -hd || z >= hd)
                    continue;
            }
            else {
                const first = (-hd - z) / vz, last = (hd - z) / vz;
                enter = Math.max(enter, Math.min(first, last));
                leave = Math.min(leave, Math.max(first, last));
            }
            if (enter <= leave)
                return false;
        }
        return true;
    }
    simplify(path, start) {
        const out = [];
        let anchor = start, index = 0;
        while (index < path.length) {
            let far = index;
            for (let i = path.length - 1; i > index; i--)
                if (this.clearSegment(anchor, path[i])) {
                    far = i;
                    break;
                }
            out.push(path[far]);
            anchor = path[far];
            index = far + 1;
        }
        return out;
    }
}
