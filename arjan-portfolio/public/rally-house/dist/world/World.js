import { displayRacketMeshes } from '../animation/RacketGeometry.js';
import { COURT, COURT_POST_MIN_X, COURT_POST_MAX_X } from '../tennis/CourtGeometry.js';
import { Vec3, smoothstep } from '../rendering/Math3D.js';
import { palette } from '../content/content.js';
import { Navigation } from './Navigation.js';
import { DECOR_BY_ID, rotatedFootprint } from '../content/DecorCatalog.js';
import { ObjectIdentity, rayBox } from './ObjectIdentity.js';
import { AuthoredObjects, authorObjectTargets } from './AuthoredObjects.js';
import { PERFORMANCE_STATION, stationMeshes } from './PerformanceStation.js';
import { LooseProps } from './LooseProps.js';
import { courtDetails } from './CourtDetail.js';
export class World {
    courtDetails = courtDetails();
    meshes = [];
    objects = [];
    nav;
    weather = 'clear';
    placements = [];
    identity;
    authored;
    looseProps;
    currentMinute = 0;
    reducedObjectMotion = false;
    decorState = () => undefined;
    fixtureVisibility = new WeakMap();
    /** Reversible cutaway of the same fixtures, including overhead court inspection. */
    presentationMeshes(camera, target, dt, clearCourt = false) {
        const delta = Vec3.sub(camera, target), elevation = Math.atan2(delta.y, Math.hypot(delta.x, delta.z));
        const closeCourt = delta.len() < 25 && Math.abs(target.x - COURT.centerX) < COURT.doublesHalfWidth && Math.abs(target.z) < COURT.halfLength;
        const opacity = clearCourt || closeCourt ? 0 : smoothstep(.42, .65, elevation), k = 1 - Math.exp(-Math.max(0, dt) * 7);
        return this.meshes.map(m => {
            if (m.id !== 'court-pendant')
                return m;
            const prior = this.fixtureVisibility.get(m) ?? 1, next = prior + (opacity - prior) * k;
            this.fixtureVisibility.set(m, next);
            return { ...m, alpha: (m.alpha ?? 1) * next };
        });
    }
    updateObjects(dt, minute, reducedMotion) { this.currentMinute = minute; this.reducedObjectMotion = reducedMotion; return this.authored.update(dt, reducedMotion); }
    /** Eye-level visibility: a low bench or net blocks feet, not an adult's view. */
    canSee(a, b) {
        const origin = new Vec3(a.x, 1.7, a.z), end = new Vec3(b.x, 1.7, b.z), dir = Vec3.sub(end, origin), distance = dir.len();
        if (distance < .001)
            return true;
        dir.normalize();
        const solids = [[-12.85, 2.22, 0, .34, 4.55, 19.7], [12.85, 2.22, 0, .34, 4.55, 19.7], [0, 2.22, -9.75, 26, 4.55, .34],
            [9.2, 1.10, -7.6, 4.45, 2.05, .46], [10.8, .96, 6.7, 1.85, 1.92, .58], [11.35, .95, .3, .72, 1.90, 3.3], [11.3, 1, -5.975, .92, 2, 4.42]];
        return !solids.some(([x, y, z, w, h, d]) => { const hit = rayBox(origin, dir, { centre: new Vec3(x, y, z), size: new Vec3(w, h, d) }); return hit !== null && hit < distance; });
    }
    rainSeed = Array.from({ length: 78 }, (_, i) => ({ x: ((i * 47) % 250) / 10 - 12.5, z: -9.78 - ((i * 13) % 8) / 20, y: 1 + ((i * 59) % 60) / 10 }));
    wallHeights = { west: 4.55, east: .48 };
    interactionFx = new Map();
    constructor() {
        const obstacles = [
            // Ordinary circulation goes around the posts, including travel to the far baseline.
            { x: COURT.centerX, z: 0, w: COURT_POST_MAX_X - COURT_POST_MIN_X + .12, d: .16 }, { x: -9, z: 4.8, w: 3.5, d: 1.2 }, { x: -9, z: -5.8, w: 4.4, d: 1.35 }, { x: 8.6, z: 5.6, w: 3.8, d: 1.8 }, { x: 9.2, z: -4.6, w: 3.8, d: 1.7 }, { x: -7.5, z: .2, w: 1.7, d: 1.4 }, { x: 10.2, z: 3.9, w: 1.7, d: 1.3 }, { x: 6.7, z: -6.3, w: 1.7, d: 1.0 }, { x: -8.05, z: 1.6, w: 1.0, d: 2.7 }, { x: -11.2, z: -2.2, w: 1.1, d: 1.1 }, { x: -11.5, z: -.95, w: 1.0, d: 1.1 }, { x: -10.35, z: 6.35, w: 1.9, d: 1.25 }, { x: -10.35, z: 8.05, w: 1.9, d: 1.25 }, { x: -9.0, z: 7.2, w: 1.0, d: 1.0 }, { x: 11.35, z: .3, w: 1.2, d: 3.5 }, { x: 10.42, z: .05, w: 1.0, d: 3.2 }, { x: -2.6, z: 8.35, w: 3.2, d: 1.2 }, { x: 1.0, z: 8.35, w: 3.2, d: 1.2 }, { x: 4.6, z: 8.35, w: 3.2, d: 1.2 }, { x: -4.8, z: 7.9, w: .9, d: .9 }, { x: 5.6, z: 7.9, w: .9, d: .9 }, { x: -1.4, z: -8.3, w: 2.5, d: 1.0 }
        ];
        this.nav = new Navigation(obstacles);
        this.build();
        // Surface contacts are distinct from floor centres used by navigation/selection.
        const contacts = {
            reception: new Vec3(-8.35, 1.30, 5.22), cafe: new Vec3(-8.08, 1.47, -5.57),
            proshop: new Vec3(9.2, 1.74, -3.24), bonsai: new Vec3(10.0, 2.35, 3.72),
            water: new Vec3(-5.5, 1.43, 5.68), machine: new Vec3(-7.15, .78, .05),
            journal: new Vec3(6.95, .67, 4.52), lounge: new Vec3(8.5, .70, 5.8),
        };
        for (const object of this.objects)
            object.interactionPoint = contacts[object.id];
        authorObjectTargets(this.objects);
        this.objects.push(PERFORMANCE_STATION);
        this.meshes.push(...stationMeshes());
        this.nav.obstacles.push({ x: -3.8, z: -8.35, w: 1.7, d: .75 });
        this.identity = new ObjectIdentity(this.objects);
        this.authored = new AuthoredObjects(this.meshes, this.identity);
        this.looseProps = new LooseProps(this.meshes);
        this.nav.limitStep = (start, target, step) => this.looseProps.limitStep(start, target, step, this.nav);
        // Navigation adds .22 clearance; the extra .12 matches the .34 character contact radius.
        this.nav.looseObstacles = () => this.looseProps.bodies.map(b => ({ x: b.mesh.position.x, z: b.mesh.position.z, w: 2 * (b.radius + .12), d: 2 * (b.radius + .12), radius: b.radius + .12 }));
        // The wall display includes projecting shelves and hanging handles. Its
        // physical footprint must keep circulating members out of that assembly.
        this.nav.obstacles.push({ x: 9.2, z: -7.35, w: 4.5, d: 1.05 });
        // Large floor pots and the court bench occupy circulation, independently of selection proxies.
        for (const o of this.objects.filter(o => o.kind === 'plant'))
            this.nav.obstacles.push({ x: o.position.x, z: o.position.z, w: .75, d: .75 });
        this.nav.obstacles.push({ x: 6.5, z: 4.8, w: 2.22, d: .8 }, { x: 6.54, z: 2.85, w: 1.62, d: .48 }, { x: 6.0, z: 1.95, w: .70, d: .70 }, { x: -1.25, z: 8.0, w: .86, d: .86 });
        // Floor fixtures need physical footprints even when they already have a clickable selection box.
        this.nav.obstacles.push({ x: -5.5, z: 5.9, w: 1.25, d: .85 }, { x: 10.7, z: 7.1, w: .55, d: .55 }, { x: -6.4, z: -7, w: .55, d: .55 }, { x: -8.35, z: 8.45, w: .55, d: .55 });
    }
    interactionPoint(id, origin, kind) {
        const contact = this.objects.find(o => o.id === id)?.interactionPoint;
        if (contact)
            return contact.clone();
        const height = { bounce: .95, cafe: 1.05, bonsai: 1.45, stringing: 1.34, water: 1.28, training: .78, bell: 1.30, comfort: .70, lamp: 1.35, paper: 1.15, leaves: 1.5, clock: 2.75, sketch: 2.05, read: 1.4 };
        return new Vec3(origin.x, height[kind], origin.z);
    }
    triggerInteraction(kind, duration = 1.35, position) {
        this.interactionFx.set(kind, { until: performance.now() / 1000 + duration, position: position?.clone() });
    }
    add(kind, x, y, z, sx, sy, sz, color, rotY = 0, alpha = 1, unlit = false, id, material) { this.meshes.push({ kind, position: new Vec3(x, y, z), rotation: new Vec3(0, rotY, 0), scale: new Vec3(sx, sy, sz), color, alpha, unlit, id, material }); }
    rb(x, y, z, sx, sy, sz, color, rotY = 0, alpha = 1, unlit = false, id, material) { this.add('roundBox', x, y, z, sx, sy, sz, color, rotY, alpha, unlit, id, material); }
    shadow(_x, _z, _sx, _sz, _a = .055) { }
    shelf(x, y, z, w, color = palette.woodDark) { this.rb(x, y, z, w, .10, .55, color); }
    book(x, y, z, c, rot = 0) { this.rb(x, y, z, .18, .58, .36, c, rot); }
    build() {
        // Layered architectural plinth and cutaway walls.
        this.add('box', 0, -.22, 0, 26, .44, 20, '#fff0dd');
        this.add('box', 0, -.48, 0, 26.7, .22, 20.7, '#dec5a8');
        this.add('box', 0, -.61, 0, 27.25, .11, 21.15, '#c9ad8b');
        this.rb(0, 2.22, -9.75, 26, 4.55, .34, '#dbe7d1');
        this.rb(0, .22, -9.45, 25.2, .24, .20, '#7fa28a');
        // Side walls are camera-aware cutaways and are emitted dynamically.
        // Floor inlays share the gait ground plane; raised slabs bury the shoes.
        this.add('box', COURT.centerX, -.0325, 0, COURT.doublesHalfWidth * 2 + .8, .07, COURT.halfLength * 2 + .55, palette.court, 0, 1, false, undefined, 'court');
        this.add('box', -8.8, -.0225, 0, 6.3, .05, 18.5, '#f8ead6', 0, 1, false, undefined, 'stone');
        this.add('box', 8.9, -.0225, 0, 6.0, .05, 18.5, '#f5e6d2', 0, 1, false, undefined, 'stone');
        for (let z = -8; z <= 8; z += 2)
            this.add('box', -8.8, .0035, z, 6.0, .001, .025, '#dfc8ae', 0, .30, true);
        for (let x = -11; x <= -6; x += 1.5)
            this.add('box', x, .0035, 0, .022, .001, 18.1, '#e4ceb7', 0, .22, true);
        // Court lines.
        const line = (x, z, w, d) => this.add('box', x, .005, z, w, .0005, d, palette.line, 0, 1, false, 'court-line');
        for (const sign of [-1, 1]) {
            line(COURT.centerX + sign * COURT.doublesHalfWidth, 0, .045, COURT.halfLength * 2);
            line(COURT.centerX + sign * COURT.singlesHalfWidth, 0, .045, COURT.halfLength * 2);
            line(COURT.centerX, sign * COURT.halfLength, COURT.doublesHalfWidth * 2, .055);
            line(COURT.centerX, sign * COURT.serviceDistance, COURT.singlesHalfWidth * 2, .045);
        }
        line(COURT.centerX, 0, .045, COURT.serviceDistance * 2);
        // Fine net, bound tape and anchored tension hardware are cached in four
        // material batches; their top follows the actual ball collision plane.
        line(COURT.centerX, -COURT.halfLength + .10, .045, .20);
        line(COURT.centerX, COURT.halfLength - .10, .045, .20);
        // Statement window: layered panes, trim, soft curtains and a rounded top hint.
        this.rb(-1.3, 2.42, -9.50, 5.1, 2.55, .06, '#a9d8d7', 0, .78, true, undefined, 'glass');
        this.add('sphere', -1.3, 3.38, -9.47, 5.0, 1.75, .09, '#c0e0dc', 0, .58, true, undefined, 'glass');
        for (const x of [-3.76, -1.3, 1.16])
            this.rb(x, 2.58, -9.43, .075, 2.75, .07, '#f4ecdc');
        this.rb(-1.3, 2.58, -9.42, 5.18, .075, .07, '#f4ecdc');
        // Opaque folded linen, with a fine brass rail and deep window reveal.
        for (const centre of [-4.16, 1.56])
            for (let i = 0; i < 5; i++)
                this.add('cylinder', centre + (i - 2) * .10, 2.45, -9.25, .13, 2.65, .16, '#e7c9ac', 0, 1, false, undefined, 'fabric');
        this.rb(-1.3, 3.92, -9.26, 6.55, .055, .07, '#a78758', 0, 1, false, undefined, 'metal');
        this.rb(-1.3, 1.10, -9.32, 5.35, .13, .40, '#d5bd98', 0, 1, false, undefined, 'stone');
        // Wall art, framed snapshots and a little club clock.
        const art = [[-9.8, 2.85, '#d8a37c'], [-8.45, 2.28, '#79937c'], [7.15, 2.78, '#c98572'], [8.55, 2.28, '#d9bd73']];
        for (const [x, y, c] of art) {
            this.rb(x, y, -9.40, .86, 1.04, .09, '#f6edde');
            this.rb(x, y, -9.33, .58, .75, .06, c);
        }
        // The clock’s authored parts are dynamic and are never placed in the static cache.
        // Warm string lights, deliberately sparse.
        for (let i = 0; i < 10; i++) {
            const x = -10.7 + i * 2.25, y = 3.76 - Math.sin(i * .72) * .18;
            this.add('sphere', x, y, -9.12, .13, .13, .13, '#e9ca88', 0, 1, true);
            if (i < 9)
                this.rb(x + 1.12, y + .03, -9.12, 2.22, .018, .018, '#6a756c', 0, .42, true);
        }
        // Lounge rug and shadow anchors.
        this.rb(8.5, .003, 5.65, 4.65, .002, 3.05, '#ead7c2');
        for (let i = 0; i < 7; i++)
            this.rb(6.45 + i * .70, .0045, 5.65, .10, .001, 2.72, i % 2 ? '#dfa990' : '#a8c5a4', 0, .30, true);
        this.shadow(-9, 4.8, 3.1, 1.15);
        this.shadow(-9.1, -5.8, 3.8, 1.2);
        this.shadow(8.5, 5.8, 3.6, 1.45);
        this.shadow(9.2, -4.5, 3.3, 1.35);
        this.shadow(-7.5, .2, 1.5, 1.0);
        this.shadow(10.2, 3.9, 1.45, 1.0);
        // Reception: softened desk, monitor, ledger, tiny bell and pin board.
        this.rb(-9.0, .55, 4.8, 3.4, 1.1, 1.12, palette.wood, 0, 1, false, undefined, 'wood');
        this.rb(-9.0, 1.13, 4.8, 3.55, .11, 1.25, '#c99c72', 0, 1, false, undefined, 'wood');
        this.rb(-9.70, 1.38, 4.55, .82, .50, .09, '#f7f0e2', -.08);
        this.rb(-8.25, 1.22, 4.55, .52, .08, .72, '#f0e5d3');
        this.rb(-10.85, 2.36, -9.30, 1.85, 1.25, .10, '#8b9b84');
        for (let i = 0; i < 5; i++)
            this.add('sphere', -11.45 + (i % 3) * .52, 2.56 - Math.floor(i / 3) * .46, -9.18, .12, .12, .12, [palette.peach, palette.gold, palette.blue][i % 3], 0, 1, true);
        this.objects.push({ id: 'reception', label: 'Front desk', kind: 'reception', position: new Vec3(-9, 0, 4.8), radius: 2.2, description: 'Bookings, greetings, and the club’s calm command center.' });
        // Cabinet joinery belongs to the front desk's existing semantic assembly.
        for (let i = 0; i < 12; i++)
            this.rb(-10.49 + i * .27, .57, 5.367, .025, .94, .014, '#95623e', 0, 1, false, undefined, 'wood');
        // A shaded desk lamp: an actual practical source for the reception island.
        this.add('cylinder', -8.8, 1.65, 4.8, .045, 1.04, .045, '#64513a', 0, 1, false, undefined, 'metal');
        this.add('cone', -8.8, 2.26, 4.8, .56, .40, .56, '#cd9b6b', 0, 1, false, undefined, 'fabric');
        // Matcha bar: cups, stools, shelf, tea tins, hanging menu.
        this.rb(-9.1, .55, -5.8, 4.35, 1.1, 1.28, palette.woodDark, 0, 1, false, undefined, 'wood');
        this.rb(-9.1, 1.14, -5.8, 4.45, .11, 1.38, '#d0a47b', 0, 1, false, undefined, 'wood');
        this.rb(-9.82, 1.48, -5.64, .88, .56, .68, '#78a28a');
        for (const x of [-8.62, -8.08, -7.54]) {
            this.add('cylinder', x, 1.474, -5.57, .125, .008, .125, '#65804a', 0, 1, false, undefined, 'ceramic');
            this.add('torus', x, 1.472, -5.57, .18, .18, .13, '#fff5e7', 0, 1, false, undefined, 'ceramic');
            this.meshes[this.meshes.length - 1].rotation = new Vec3(Math.PI / 2, 0, 0);
            this.add('cylinder', x, 1.33, -5.57, .16, .28, .16, '#fff5e7', 0, 1, false, undefined, 'ceramic');
            this.add('torus', x + .12, 1.34, -5.57, .16, .16, .12, '#fff5e7', 0, 1, false, undefined, 'ceramic');
        }
        for (const x of [-10.15, -9.15, -8.15]) {
            this.add('cylinder', x, .45, -4.70, .62, .12, .62, '#ac7d59');
            this.add('cylinder', x, .23, -4.70, .14, .47, .14, '#705744');
            // Keep the seat footprint beside its geometry so café detours cannot walk through it.
            this.nav.obstacles.push({ x, z: -4.70, w: .62, d: .62, radius: .31 });
        }
        this.shelf(-9.2, 2.15, -9.20, 4.1);
        for (let i = 0; i < 5; i++) {
            this.add('cylinder', -10.55 + i * .65, 2.47, -9.02, .34, .44, .34, [palette.sage, palette.gold, palette.peach, '#91a8a0', '#c68a6e'][i]);
        }
        this.rb(-6.62, 2.58, -9.33, 2.65, 1.15, .08, '#f2e6d4');
        this.rb(-6.62, 2.58, -9.26, 2.30, .82, .06, '#7e957f');
        this.objects.push({ id: 'cafe', label: 'Matcha nook', kind: 'cafe', position: new Vec3(-9.1, 0, -5.8), radius: 2.5, description: 'Warm cups, little rituals, and half the club’s best conversations.' });
        this.add('cylinder', -8.8, 3.12, -5.4, .024, 1.25, .024, '#514b40', 0, 1, false, undefined, 'metal');
        this.add('cone', -8.8, 2.53, -5.4, .74, .34, .74, '#b88054', 0, 1, false, undefined, 'metal');
        this.add('cylinder', 9.2, 3.12, -4.6, .024, 1.25, .024, '#514b40', 0, 1, false, undefined, 'metal');
        this.add('cone', 9.2, 2.45, -4.6, .64, .32, .64, '#c19460', 0, 1, false, undefined, 'metal');
        // Training nook: a rounder ball machine, cones and floor ladder.
        this.add('sphere', -7.5, .72, .2, 1.02, .92, .92, '#6f9477');
        this.add('sphere', -7.45, .84, -.02, .62, .48, .48, '#96b19b');
        this.add('cylinder', -7.8, .25, .50, .16, .5, .16, '#56685a');
        this.add('cylinder', -7.2, .25, .50, .16, .5, .16, '#56685a');
        this.add('sphere', -7.1, .82, -.12, .11, .11, .11, '#e7c568', 0, 1, true);
        for (let i = 0; i < 4; i++)
            this.add('cone', -6.9 + i * .55, .18, 1.45, .28, .36, .28, i % 2 ? palette.peach : palette.gold, 0, 1, false, `loose-cone-training-${i}`);
        for (let i = 0; i < 5; i++) {
            this.rb(-10.6 + i * .62, .0045, .8, .05, .001, 1.1, '#d3bd91', 0, .65, true);
        }
        this.objects.push({ id: 'machine', label: 'Ball machine', kind: 'training', position: new Vec3(-7.5, 0, .2), radius: 1.3, description: 'A quiet rhythm machine for finding timing without pressure.' });
        // Water station and towel rail.
        this.rb(-5.5, .60, 5.9, 1.22, 1.2, .76, '#eee7d9');
        this.add('cylinder', -5.5, 1.35, 5.9, .28, .42, .28, palette.blue);
        this.add('torus', -5.5, 1.43, 5.68, .23, .23, .10, '#eef1e7');
        this.rb(-4.82, .96, 6.0, .08, 1.25, .06, '#638270');
        for (let i = 0; i < 3; i++)
            this.rb(-4.52, .75 + i * .24, 6.0, .52, .13, .12, [palette.paper, palette.peach, palette.sageLight][i]);
        this.objects.push({ id: 'water', label: 'Water station', kind: 'water', position: new Vec3(-5.5, 0, 5.9), radius: 1.0, description: 'Cold water, clean towels, no hydration mini-game required.' });
        // Lounge: rounded sectional, cushions, low table, bookcase and magazine stack.
        this.rb(8.5, .48, 5.8, 3.75, .78, 1.48, '#8fb292', 0, 1, false, undefined, 'fabric');
        this.rb(8.5, .96, 6.35, 3.75, .88, .38, '#7fa285', 0, 1, false, undefined, 'fabric');
        this.rb(7.7, .92, 5.58, .82, .45, .28, palette.peach, .10, 1, false, undefined, 'fabric');
        this.rb(9.0, .92, 5.58, .82, .45, .28, palette.gold, -.08, 1, false, undefined, 'fabric');
        this.add('cylinder', 6.9, .38, 4.55, 1.38, .28, 1.38, '#aa7c5c', 0, 1, false, undefined, 'wood');
        this.add('cylinder', 6.9, .62, 4.55, .12, .5, .12, '#6f5948', 0, 1, false, undefined, 'wood');
        this.book(6.72, .59, 4.56, '#7b9990', .16);
        this.book(6.95, .62, 4.52, '#d39a78', -.08);
        this.rb(10.8, .96, 6.7, 1.85, 1.92, .58, '#9b7559', 0, 1, false, undefined, 'wood');
        for (let y = .46; y < 1.56; y += .52)
            this.shelf(10.8, y, 6.36, 1.58, '#c99a75');
        for (let i = 0; i < 8; i++)
            this.book(10.28 + (i % 4) * .34, .72 + Math.floor(i / 4) * .54, 6.06, [palette.peach, palette.sage, palette.blue, palette.gold][i % 4], (i % 2) * .04 - .02);
        this.objects.push({ id: 'lounge', label: 'Player lounge', kind: 'lounge', position: new Vec3(8.5, 0, 5.8), radius: 2.7, description: 'A soft place to watch, talk, recover, or simply let the club happen around you.' });
        this.objects.push({ id: 'journal', label: 'Club journal', kind: 'paper', position: new Vec3(6.9, 0, 4.55), radius: .65, description: 'Pages softened by years of post-match conversations.' });
        this.objects.push({ id: 'historyShelf', label: 'Club history', kind: 'trophy', position: new Vec3(4.25, 0, -8.8), radius: .75, description: 'Small victories kept where everyone can see them.' });
        this.shelf(4.25, 1.06, -9.12, .82);
        this.add('cylinder', 4.25, 1.25, -9.10, .12, .35, .12, '#cba964');
        this.add('cone', 4.25, 1.49, -9.10, .38, .28, .38, '#d7b773');
        // Signature bonsai corner: a windswept miniature tree on a low crafted cabinet.
        this.rb(10.2, .55, 3.9, 1.72, 1.1, 1.24, palette.woodDark, 0, 1, false, undefined, 'wood');
        this.addBonsai(10.2, 3.9, 1.05, 'windswept', 1.08, '#8f6657');
        this.add('cylinder', 11.35, .36, 4.35, .75, .20, .75, '#ac7f5f', 0, 1, false, undefined, 'wood');
        this.objects.push({ id: 'bonsai', label: 'Bonsai corner', kind: 'bonsai', position: new Vec3(10.2, 0, 3.9), radius: 1.6, description: 'The quietest coach in the academy. Somehow Leo takes it seriously.' });
        // Pro shop frames share the playing racket, including paint, strings and ARJAN lettering.
        this.rb(9.2, 1.10, -7.6, 4.45, 2.05, .46, '#caa17d', 0, 1, false, undefined, 'wood');
        this.shelf(9.2, 2.18, -7.33, 4.03, '#8a654d');
        this.shelf(9.2, 1.16, -7.33, 4.03, '#8a654d');
        for (let i = 0; i < 5; i++)
            this.meshes.push(...displayRacketMeshes(new Vec3(7.7 + i * .72, 2.43, -7.02), new Vec3(), 1.55));
        this.rb(9.2, .78, -3.4, 2.25, 1.52, 1.28, '#9d765b', 0, 1, false, undefined, 'wood');
        this.add('sphere', 9.2, 1.66, -3.4, .82, .12, .82, '#667a6c');
        for (let i = 0; i < 3; i++) {
            this.rb(7.4 + i * .72, .34, -5.8, .54, .26, .90, [palette.peach, '#879e88', palette.gold][i]);
            this.add('sphere', 7.4 + i * .72, .57, -5.8, .36, .18, .48, '#eee7d9');
        }
        for (let i = 0; i < 4; i++) {
            this.rb(11.3, 1.0, -7.7 + i * 1.15, .92, 2.0, .97, '#a9b4a1');
            this.add('sphere', 10.82, 1.0, -7.7 + i * 1.15, .08, .08, .08, '#6a756b', 0, 1, true);
        }
        this.objects.push({ id: 'proshop', label: 'Pro shop & stringing', kind: 'equipment', position: new Vec3(9.2, 0, -4.5), radius: 2.6, description: 'Frames, grips, fresh strings, and a satisfyingly mechanical stringing bench.' });
        // Court benches, baskets, towel and score flip cards.
        this.rb(6.5, .40, 4.8, 2.22, .30, .68, palette.wood, 0, 1, false, undefined, 'wood');
        this.rb(6.5, .76, 5.08, 2.22, .67, .20, palette.woodDark, 0, 1, false, undefined, 'wood');
        this.add('cylinder', 6.0, .36, 1.95, .70, .58, .70, '#85725d');
        for (let i = 0; i < 8; i++)
            this.add('sphere', 5.78 + (i % 3) * .22, .72 + Math.floor(i / 3) * .16, 1.95, .17, .17, .17, '#d6c35f', 0, 1, true);
        this.rb(6.72, 1.05, 5.02, .72, .50, .09, '#f0e8d8');
        this.rb(6.42, 1.05, 4.94, .21, .27, .04, '#6f8d74');
        this.rb(6.75, 1.05, 4.94, .21, .27, .04, '#d49a78');
        this.objects.push({ id: 'court', label: 'Main court', kind: 'court', position: new Vec3(1, 0, 0), radius: 6.8, description: 'The heart of Rally House: one court, long rallies, and enough room to notice the details.' });
        // Plants, lamps and little crafted clutter.
        this.addPlant(-11.1, -7.2, 1.1);
        this.addPlant(11.2, -1.5, .9);
        this.addPlant(7.0, 7.3, 1.0);
        this.addPlant(-5.75, -7.5, .72);
        this.addLamp(-6.4, -7.0);
        this.addLamp(10.7, 7.1);
        // Rally House's bonsai motif repeats at different scales instead of becoming generic houseplant spam.
        this.addBonsai(-8.22, 4.48, .34, 'pine', 1.18, '#d7b4a0'); // reception desk
        this.addBonsai(-10.58, -8.91, .31, 'cascade', 2.22, '#8ca5a0'); // matcha shelf
        this.addBonsai(7.06, 4.58, .30, 'maple', .70, '#d5a08a'); // lounge table
        this.addBonsai(10.62, -7.04, .27, 'flower', 2.23, '#c8b08d'); // pro-shop shelf
        // Cozy floor islands and small storytelling clusters reduce the unused perimeter floor without touching playable court space.
        this.rb(-9.05, .003, 2.70, 3.45, .002, 1.65, '#d9c6ad', -.02, .92, false, undefined, 'fabric');
        for (let i = 0; i < 5; i++)
            this.rb(-10.48 + i * .72, .0045, 2.70, .32, .001, 1.43, i % 2 ? '#c89279' : '#829a87', 0, .20, true);
        this.rb(-8.82, .003, -3.35, 3.60, .002, 1.42, '#c7b49d', .015, .78, false, undefined, 'fabric');
        this.rb(9.35, .003, -1.05, 3.10, .002, 1.25, '#d9c9b4', -.01, .75, false, undefined, 'fabric');
        // Reception shoe-and-bag cubbies, a tiny domestic detail borrowed from real clubs.
        this.rb(-11.08, .48, 6.52, 1.32, .96, .72, '#b88966', 0, 1, false, undefined, 'wood');
        for (let y = .28; y < .78; y += .25)
            this.rb(-11.08, y, 6.12, 1.10, .055, .50, '#80604a', 0, 1, false, undefined, 'wood');
        for (let i = 0; i < 3; i++) {
            this.rb(-11.42 + i * .34, .30, 6.12, .26, .14, .42, [palette.blue, palette.peach, palette.sage][i], .08 * (i - 1), 1, false, undefined, 'fabric');
        }
        // A court-side rack-and-towel vignette gives the clean court a human edge without intruding into play.
        this.rb(6.54, .24, 2.85, 1.62, .12, .48, '#a97b5b', 0, 1, false, undefined, 'wood');
        for (let i = 0; i < 3; i++)
            this.meshes.push(...displayRacketMeshes(new Vec3(6.05 + i * .48, .99, 2.83)));
        this.rb(7.35, .34, 3.02, .55, .16, .62, palette.paper, .08, 1, false, undefined, 'fabric');
        // Club board with sticky-note rhythm.
        this.rb(3.55, 2.58, -9.42, 2.8, 1.18, .10, '#a7aba0');
        this.rb(3.55, 2.58, -9.34, 2.63, 1.02, .055, '#f4f3e8');
        for (let i = 0; i < 3; i++)
            this.rb(3.55 + i * .45, 2.83, -9.23, .34, .22, .025, [palette.paper, palette.gold, palette.peach][i], (i - 1) * .025, 1, true);
        this.rb(3.55, 1.98, -9.23, 2.68, .055, .17, '#989d92');
        this.rb(3.5, 2.03, -9.17, .28, .025, .04, '#416775');
        this.objects.push({ id: 'clubBoard', label: 'Club whiteboard', kind: 'board', position: new Vec3(3.55, 0, -7.8), radius: 1.6, description: 'Read the club scrapbook, or leave a small crosscourt sketch in the clean corner.' });
        this.buildFloorProgram();
        this.buildClubDetails();
    }
    buildFloorProgram() {
        const t = palette.terracotta, pe = palette.peach, bl = palette.blue, pk = palette.pink, mi = palette.mint, gd = palette.gold;
        for (const px of [-1.3, 3.7]) {
            const first = this.meshes.length;
            const noCast = () => { this.meshes[this.meshes.length - 1].noShadow = true; };
            for (const rz of [-1.15, 1.15]) {
                this.add('cylinder', px, 4.33, rz, .04, .66, .04, '#8d968c', 0, 1, false, undefined, 'metal');
                noCast();
            }
            this.rb(px, 4.03, 0, 3.5, .20, .62, '#b9ad96', 0, 1, false, undefined, 'metal');
            noCast();
            this.rb(px, 3.93, 0, 3.34, .07, .50, '#8f8570', 0, 1, false, undefined, 'metal');
            noCast();
            this.rb(px, 3.86, 0, 3.16, .11, .34, '#f0c98a', 0, 1, true, undefined, 'glass');
            this.rb(px, 3.83, 0, 3.24, .05, .42, '#e8b877', 0, .45, true, undefined, 'glass');
            for (let i = first; i < this.meshes.length; i++)
                this.meshes[i].id = 'court-pendant';
        }
        this.add('box', -9.3, .003, 1.6, 3.5, .002, 4.3, '#8fb0b3', 0, 1, false, undefined, 'fabric');
        this.add('box', -9.3, .0045, 1.6, 3.1, .001, 3.9, '#9dbcbd', 0, 1, false, undefined, 'fabric');
        for (let i = 0; i < 3; i++)
            this.add('cylinder', -10.55, .19 + i * .001, .15 + i * .62, .34, 1.5, .34, [t, pe, pk][i], Math.PI / 2, 1, false, undefined, 'fabric');
        this.rb(-8.05, .30, 1.6, .62, .52, 2.5, palette.wood, 0, 1, false, undefined, 'wood');
        for (let i = 0; i < 3; i++)
            this.rb(-8.05, .62, .75 + i * .85, .56, .14, .52, [palette.paper, mi, pe][i], 0, 1, false, undefined, 'fabric');
        this.add('cylinder', -9.9, .33, 3.35, .46, .62, .46, '#7d8a7e', 0, 1, false, undefined, 'ceramic');
        this.rb(-11.82, 1.75, 1.6, .10, 2.3, 3.2, '#cfdcdb', 0, .92, false, undefined, 'glass');
        this.rb(-11.74, 1.75, 1.6, .06, 2.0, 2.9, '#e6eeec', 0, .55, true, undefined, 'glass');
        this.objects.push({ id: 'warmup', label: 'Warm-up bay', kind: 'training', position: new Vec3(-9.3, 0, 1.6), radius: 2.3, description: 'Mats, a mirror, and the five quiet minutes that decide how the next hour goes.' });
        this.add('cylinder', -11.2, .55, -2.2, .62, 1.1, .62, '#b8c6c2', 0, 1, false, undefined, 'ceramic');
        this.add('cylinder', -11.2, 1.30, -2.2, .54, .52, .54, '#8fa8b0', 0, .85, false, undefined, 'glass');
        this.rb(-11.2, .12, -2.2, .95, .22, .95, '#6f7c75', 0, 1, false, undefined, 'metal');
        this.rb(-11.5, .78, -.95, .62, 1.55, .72, palette.woodDark, 0, 1, false, undefined, 'wood');
        for (let i = 0; i < 3; i++)
            this.rb(-11.5, .38 + i * .42, -.95, .54, .20, .62, [palette.paper, '#eae2d2', palette.paper][i], 0, 1, false, undefined, 'fabric');
        for (let i = 0; i < 5; i++)
            this.add('cylinder', -10.72, .95, -2.75 + i * .055, .13, .16, .13, '#f3ece0', 0, 1, false, undefined, 'fabric');
        this.rb(-10.75, .30, -3.5, .55, .60, .55, '#7f8c84', 0, 1, false, undefined, 'metal');
        this.objects.push({ id: 'westWater', label: 'Water & towels', kind: 'water', position: new Vec3(-10.2, 0, -2.2), radius: 1.5, description: 'Cold water, folded towels, and a bin that somebody quietly empties every evening.' });
        this.add('box', -9.6, .003, 7.2, 3.6, .002, 3.3, '#c9907a', 0, 1, false, undefined, 'fabric');
        this.add('box', -9.6, .0045, 7.2, 3.15, .001, 2.9, '#d69c85', 0, 1, false, undefined, 'fabric');
        for (const [cz, col] of [[6.35, t], [8.05, pe]]) {
            this.rb(-10.35, .42, cz, 1.15, .60, 1.15, col, 0, 1, false, undefined, 'fabric');
            this.rb(-10.88, .80, cz, .20, .86, 1.15, col, 0, 1, false, undefined, 'fabric');
            this.rb(-10.35, .70, cz, .98, .20, .98, '#f0e3d2', 0, 1, false, undefined, 'fabric');
        }
        this.add('cylinder', -9.0, .33, 7.2, .72, .62, .72, palette.woodDark, 0, 1, false, undefined, 'wood');
        this.add('cylinder', -9.0, .70, 7.2, .80, .12, .80, palette.wood, 0, 1, false, undefined, 'wood');
        this.add('cylinder', -9.05, .83, 7.15, .22, .22, .22, mi, 0, 1, false, undefined, 'ceramic');
        this.add('cylinder', -8.35, 1.05, 8.45, .09, 2.1, .09, '#5e6b61', 0, 1, false, undefined, 'metal');
        this.add('cone', -8.35, 2.20, 8.45, .86, .66, .86, pe, 0, 1, true, undefined, 'fabric');
        this.add('cylinder', -11.15, .55, 8.6, .42, 1.1, .42, '#8d9a90', 0, 1, false, undefined, 'ceramic');
        for (let i = 0; i < 3; i++)
            this.add('cylinder', -11.15, 1.15, 8.6, .10, 1.3, .10, [bl, t, gd][i], 0, 1, false, undefined, 'wood');
        this.objects.push({ id: 'lobby', label: 'Entrance lounge', kind: 'lounge', position: new Vec3(-9.6, 0, 7.2), radius: 2.4, description: 'Where people land before they become players, and linger after they stop being one.' });
        this.rb(11.35, .95, .3, .72, 1.90, 3.3, palette.woodDark, 0, 1, false, undefined, 'wood');
        for (let i = 0; i < 4; i++)
            this.rb(11.30, .40 + i * .48, .3, .62, .09, 3.1, palette.wood, 0, 1, false, undefined, 'wood');
        for (let i = 0; i < 8; i++)
            this.rb(11.24, .53 + Math.floor(i / 2) * .48, -.85 + (i % 2) * 1.35, .52, .22, .62, [palette.paper, mi, pe, '#d9d2c2'][i % 4], 0, 1, false, undefined, 'fabric');
        for (let i = 0; i < 3; i++)
            this.rb(10.42, .72, -1.05 + i * 1.15, .52, .80, .86, [bl, t, gd][i], 0, 1, false, undefined, 'fabric');
        this.rb(10.42, 1.18, -1.05, .10, .30, .70, '#5e6b61', 0, 1, false, undefined, 'metal');
        this.add('cylinder', 10.15, .30, 2.05, .62, .60, .62, '#8d7b64', 0, 1, false, undefined, 'ceramic');
        this.rb(11.80, 1.70, 2.6, .08, 2.2, 1.5, '#d8e0dd', 0, .92, false, undefined, 'glass');
        this.objects.push({ id: 'gearWall', label: 'Gear wall', kind: 'equipment', position: new Vec3(10.1, 0, .3), radius: 2.2, description: 'Shoes, bags, and the shelf Leo pretends he is not looking at again.' });
        // E. Spectator row. Three distinct seating objects instead of cloned benches.
        this.rb(-3.9, .40, 8.22, 3.35, .30, .78, palette.wood, 0, 1, false, undefined, 'wood');
        this.rb(-3.9, .78, 8.56, 3.35, .68, .20, palette.woodDark, 0, 1, false, undefined, 'wood');
        this.rb(-3.9, .60, 8.22, 3.00, .14, .62, pe, 0, 1, false, undefined, 'fabric');
        for (const ex of [-5.42, -2.38])
            this.rb(ex, .20, 8.22, .16, .42, .72, palette.woodDark, 0, 1, false, undefined, 'wood');
        this.add('cylinder', -1.25, .34, 8.0, .20, .64, .20, '#6d7a70', 0, 1, false, undefined, 'metal');
        this.add('cylinder', -1.25, .68, 8.0, .86, .09, .86, palette.wood, 0, 1, false, undefined, 'wood');
        this.add('cylinder', -1.37, .80, 7.95, .21, .20, .21, pk, 0, 1, false, undefined, 'ceramic');
        this.rb(-1.09, .76, 8.07, .34, .06, .26, palette.paper, .3, 1, false, undefined, 'matte');
        this.rb(4.55, .34, 8.00, 2.35, .58, .86, palette.wood, 0, 1, false, undefined, 'wood');
        this.rb(4.55, .76, 8.00, 2.10, .12, .62, mi, 0, 1, false, undefined, 'fabric');
        this.rb(4.05, .98, 8.00, .16, .64, .72, palette.woodDark, 0, 1, false, undefined, 'wood');
        for (const hx of [-4.8, 5.6]) {
            this.add('cylinder', hx, .34, 7.9, .72, .62, .72, '#8a765f', 0, 1, false, undefined, 'wood');
            for (let i = 0; i < 6; i++)
                this.add('sphere', hx + ((i % 2) - .5) * .28, .72 + Math.floor(i / 2) * .13, 7.9, .18, .18, .18, '#d9c661', 0, 1, true);
        }
        this.rb(6.9, .95, 8.5, .10, 1.85, .10, '#59645c', 0, 1, false, undefined, 'metal');
        this.rb(7.55, .95, 8.5, .10, 1.85, .10, '#59645c', 0, 1, false, undefined, 'metal');
        this.rb(7.22, 1.62, 8.5, .95, .70, .09, palette.paper, 0, 1, false, undefined, 'matte');
        this.rb(7.22, 1.62, 8.44, .78, .52, .05, palette.sageDark, 0, 1, false, undefined, 'matte');
        this.addPlant(-6.3, 8.5, .92);
        this.addPlant(9.0, 8.4, .86);
        this.objects.push({ id: 'spectatorRow', label: 'Spectator row', kind: 'court', position: new Vec3(1, 0, 7.6), radius: 3.4, description: 'A long backed bench, a low side perch, two ball hoppers, and the best seat in the club for a long rally.' });
        this.rb(-1.4, .52, -8.3, 2.3, .92, .78, palette.wood, 0, 1, false, undefined, 'wood');
        this.rb(-1.4, 1.02, -8.3, 2.4, .10, .88, palette.woodDark, 0, 1, false, undefined, 'wood');
        for (let i = 0; i < 5; i++)
            this.meshes.push(...displayRacketMeshes(new Vec3(-2.2 + i * .40, 1.72, -8.3), new Vec3(0, 0, (i - 2) * .07)));
        for (const wx of [-2.25, -.55])
            this.add('cylinder', wx, .09, -8.6, .20, .18, .20, '#4e5a52', Math.PI / 2, 1, false, undefined, 'metal');
        for (let i = 0; i < 4; i++)
            this.add('cone', .35 + i * .34, .16, -8.45, .30, .32, .30, [pe, gd, t, pe][i], 0, 1, false, `loose-cone-equipment-${i}`, 'fabric');
        this.objects.push({ id: 'equipment', label: 'Equipment trolley', kind: 'training', position: new Vec3(-1.4, 0, -7.5), radius: 1.9, description: 'Spare frames, a cone stack, and whatever the last session forgot to put back.' });
    }
    buildClubDetails() {
        // Small signs of use reuse cached static transforms and stay off navigation paths.
        const ink = '#416b58', paper = '#f2e7d2', wood = '#8a644d';
        const mark = (x, y, w, h) => this.rb(x, y, -9.19, w, h, .012, ink, 0, 1, false, undefined, 'matte');
        for (const x of [2.37, 3.00])
            mark(x, 2.58, .018, .70);
        for (const y of [2.23, 2.93])
            mark(2.685, y, .65, .018);
        mark(2.685, 2.58, .65, .022);
        mark(2.685, 2.58, .016, .40);
        for (const y of [2.38, 2.78])
            mark(2.685, y, .65, .016);
        // Two chalk rally paths and their contact dots make the whiteboard a real practice sketch.
        for (let i = 0; i < 6; i++) {
            this.add('sphere', 2.46 + i * .08, 2.34 + i * .075, -9.17, .025, .025, .012, '#ba8061', 0, 1, true);
            this.add('sphere', 2.91 - i * .07, 2.36 + i * .07, -9.17, .022, .022, .012, ink, 0, 1, true);
        }
        for (let row = 0; row < 2; row++) {
            mark(3.67, 2.65 - row * .12, .42, .012);
            mark(4.29, 2.65 - row * .12, .42, .012);
            this.add('sphere', 3.37, 2.65 - row * .12, -9.17, .045, .045, .018, [palette.peach, palette.sage, palette.gold][row], 0, 1, true);
        }
        // Grip tape, a tennis-ball tube and folded kit belong to the equipment worktop.
        for (let i = 0; i < 2; i++) {
            this.add('torus', 8.43 + i * .23, 1.56, -3.31, .18, .18, .18, i ? paper : '#49645b', 0, 1, false, undefined, 'fabric');
            this.meshes.at(-1).rotation = new Vec3(Math.PI / 2, 0, 0);
        }
        this.add('cylinder', 9.94, 1.79, -3.46, .19, .46, .19, '#d7b55a', 0, 1, false, undefined, 'metal');
        this.add('cylinder', 9.94, 2.03, -3.46, .21, .025, .21, paper, 0, 1, false, undefined, 'metal');
        this.rb(8.55, 1.56, -3.75, .50, .045, .30, paper, .12, 1, false, undefined, 'fabric');
        for (let i = 0; i < 3; i++)
            this.rb(8.55, 1.586, -3.85 + i * .10, .46, .006, .012, '#b3a58c', .12, 1, false, undefined, 'fabric');
        // A prepared tea tray and used saucer give the café a worked-in surface.
        this.rb(-10.64, 1.22, -5.71, .70, .055, .49, wood, 0, 1, false, undefined, 'wood');
        for (const x of [-10.86, -10.47]) {
            this.add('cylinder', x, 1.27, -5.71, .23, .035, .23, paper, 0, 1, false, undefined, 'ceramic');
            this.add('sphere', x, 1.31, -5.71, .16, .065, .14, '#c69b64', 0, 1, false, undefined, 'matte');
        }
        this.rb(-9.94, 1.22, -6.18, .35, .022, .23, paper, .08, 1, false, undefined, 'fabric');
        this.rb(-9.92, 1.24, -6.18, .22, .015, .025, '#65796d', .08, 1, false, undefined, 'metal');
        // Court-side personal kit stays on the bench and its existing footprint.
        this.rb(5.84, .59, 4.80, .52, .075, .42, paper, .08, 1, false, undefined, 'fabric');
        for (let i = 0; i < 3; i++)
            this.rb(5.84, .63, 4.67 + i * .09, .50, .006, .018, '#89a29b', .08, 1, false, undefined, 'fabric');
        this.add('cylinder', 7.23, .73, 4.80, .16, .37, .16, '#8eaaa9', 0, 1, false, undefined, 'metal');
        this.add('cylinder', 7.23, .93, 4.80, .11, .06, .11, '#4b685b', 0, 1, false, undefined, 'metal');
    }
    addBonsai(x, z, s = 1, style = 'pine', baseY = 0, potColor = '#aa7863') {
        const M = (kind, px, py, pz, sx, sy, sz, color, rot = new Vec3(), material = 'matte', alpha = 1) => this.meshes.push({ kind, position: new Vec3(px, py, pz), rotation: rot, scale: new Vec3(sx, sy, sz), color, material, alpha });
        const potY = baseY + .13 * s;
        M('roundBox', x, potY, z, .64 * s, .26 * s, .50 * s, potColor, new Vec3(), 'ceramic');
        M('roundBox', x, baseY + .025 * s, z, .78 * s, .07 * s, .62 * s, mixColor(potColor, '#5f554d', .16), new Vec3(), 'ceramic');
        M('roundBox', x, baseY + .26 * s, z, .56 * s, .05 * s, .42 * s, '#57483d', new Vec3(), 'matte');
        const bark = '#664d3a', dark = '#526f58', mid = '#69876b', light = '#809a78', maple = '#8a9a65';
        const branch = (dx, dy, dz, len, tilt, rotY, r = .095) => { const by = baseY + .28 * s + dy * s; M('cylinder', x + dx * s, by, z + dz * s, r * s, len * s, r * s, bark, new Vec3(0, rotY, tilt), 'wood'); };
        const cloud = (dx, dy, dz, rx, ry, rz, c = mid) => M('foliage', x + dx * s, baseY + dy * s, z + dz * s, rx * s, ry * s, rz * s, c, new Vec3(), 'leaf');
        branch(0, .32, 0, .84, .06, 0, .105);
        if (style === 'windswept') {
            branch(.12, .74, 0, .72, -.78, -.12, .082);
            branch(.42, .98, .02, .60, -1.05, .18, .068);
            branch(-.04, 1.05, .02, .47, .56, -.15, .060);
            cloud(.53, 1.18, .02, .52, .22, .40, dark);
            cloud(.88, 1.34, .03, .48, .20, .34, mid);
            cloud(.22, 1.49, -.01, .43, .20, .35, light);
            cloud(.66, 1.59, -.02, .37, .18, .31, dark);
        }
        else if (style === 'cascade') {
            branch(.06, .76, .02, .58, -.86, .05, .072);
            branch(.30, .98, .02, .72, -1.58, .10, .060);
            cloud(.24, 1.10, 0, .38, .18, .30, dark);
            cloud(.47, .86, .02, .34, .17, .28, mid);
            cloud(.54, .60, .03, .28, .15, .24, light);
            cloud(-.12, 1.36, 0, .32, .18, .27, mid);
        }
        else if (style === 'maple') {
            branch(-.03, .78, 0, .52, .52, -.55, .065);
            branch(.05, .82, 0, .55, -.55, .55, .065);
            cloud(-.34, 1.22, 0, .43, .24, .36, maple);
            cloud(.34, 1.23, .02, .44, .24, .36, light);
            cloud(0, 1.47, 0, .46, .24, .38, mid);
            cloud(.02, 1.29, .20, .35, .18, .30, '#7d9469');
        }
        else {
            branch(-.02, .78, 0, .44, .50, -.28, .060);
            branch(.03, .90, 0, .48, -.52, .31, .060);
            cloud(0, 1.12, 0, .47, .19, .36, dark);
            cloud(-.18, 1.36, .01, .42, .18, .34, mid);
            cloud(.20, 1.54, -.01, .36, .17, .30, light);
            if (style === 'flower') {
                for (const [dx, dy, dz] of [[-.12, 1.47, .20], [.26, 1.55, .08], [.04, 1.30, -.19], [-.28, 1.28, -.05]])
                    M('sphere', x + dx * s, baseY + dy * s, z + dz * s, .065 * s, .052 * s, .065 * s, '#dba1a0', new Vec3(), 'leaf');
            }
        }
    }
    addPlant(x, z, s = 1) { this.add('cone', x, .38 * s, z, .66 * s, .76 * s, .66 * s, palette.terracotta, 0, 1, false, undefined, 'ceramic'); this.add('cylinder', x, .94 * s, z, .12 * s, 1.0 * s, .12 * s, '#5d725e', 0, 1, false, undefined, 'wood'); for (const [dx, dy, dz, c] of [[-.28, .0, 0, '#6d896f'], [.28, .08, 0, '#78aa82'], [0, .16, .18, '#7b987b'], [0, .08, -.2, '#668268']])
        this.add('foliage', x + dx * s, 1.28 * s + dy * s, z + dz * s, .56 * s, .28 * s, .31 * s, c, 0, 1, false, undefined, 'leaf'); }
    addLamp(x, z) { this.add('cylinder', x, 1.1, z, .07, 2.2, .07, '#56665b', 0, 1, false, undefined, 'metal'); this.add('cone', x, 2.18, z, .80, .68, .80, palette.peach, 0, 1, true, undefined, 'fabric'); this.add('sphere', x, 1.9, z, .22, .22, .22, '#f3d99b', 0, 1, true); }
    lighting(minutes, _presentationFocus = 0, focus) {
        const h = minutes / 60;
        const daylight = smoothstep(5.45, 7.9, h) * (1 - smoothstep(18.15, 20.65, h));
        const golden = Math.exp(-Math.pow((h - 17.15) / 1.65, 2));
        const over = this.weather === 'cloudy', rain = this.weather === 'rain';
        // Keep the room slightly cooler and quieter than the practical fixtures.
        // Cozy contrast comes from warm islands inside a calm ambient field, not
        // from simply making the entire academy orange or bright.
        const ambientBase = rain ? (.16 + .47 * daylight) : over ? (.155 + .52 * daylight) : (.135 + .59 * daylight);
        const ambient = ambientBase * .64 + .025;
        const t = clamp01((h - 6) / 13);
        const az = -1.0 + t * 1.6;
        const elevation = .34 + Math.sin(Math.PI * t) * .80;
        const sunDir = new Vec3(-Math.sin(az) * Math.cos(elevation), -Math.sin(elevation), -Math.cos(az) * Math.cos(elevation));
        const dayBg = rain ? [.62, .69, .69] : over ? [.75, .78, .75] : [.82 + .035 * daylight, .82 + .045 * daylight, .78 + .065 * daylight];
        const nightBg = [.045, .070, .091];
        const mixBg = (a, b) => a + (b - a) * daylight;
        const bg = [mixBg(nightBg[0], dayBg[0]), mixBg(nightBg[1], dayBg[1]), mixBg(nightBg[2], dayBg[2]), 1];
        const nightDrive = clamp01((1 - daylight) * 1.35 + (rain ? .18 : 0));
        const practical = (.24 + golden * .20 + nightDrive * .92);
        const courtLamps = .12 + nightDrive * .58;
        const warm = (r, g, b) => [r, g, b];
        const pointLights = [
            { position: new Vec3(-1.3, 3.85, 0), color: warm(1, .88, .68), intensity: 2.15 * courtLamps, radius: 10.5 },
            { position: new Vec3(3.7, 3.85, 0), color: warm(1, .88, .68), intensity: 2.15 * courtLamps, radius: 10.5 },
            { position: new Vec3(-8.8, 2.45, -5.4), color: warm(1, .79, .50), intensity: 1.68 * practical, radius: 6.6 },
            { position: new Vec3(10.7, 2.0, 7.1), color: warm(1, .78, .51), intensity: 1.62 * practical, radius: 6.4 },
            { position: new Vec3(-8.8, 2.5, 4.8), color: warm(1, .81, .57), intensity: 1.50 * practical, radius: 6.2 },
            { position: new Vec3(9.2, 2.45, -4.6), color: warm(1, .74, .47), intensity: 1.58 * practical, radius: 6.2 },
            { position: new Vec3(-9.4, 2.40, 1.6), color: warm(1, .80, .55), intensity: 1.34 * practical, radius: 5.8 },
            { position: new Vec3(-9.5, 2.40, 7.2), color: warm(1, .82, .59), intensity: 1.42 * practical, radius: 5.8 }
        ];
        pointLights[3].intensity *= this.authored.lampLevel('loungeLamp');
        pointLights.push({ position: new Vec3(-6.4, 2.0, -7), color: warm(1, .80, .54), intensity: .70 * practical * this.authored.lampLevel('windowLamp'), radius: 3.0 });
        pointLights[7].intensity *= this.authored.lampLevel('entranceLamp');
        const shadowStrength = (rain ? .22 : over ? .44 : .62 + .38 * daylight) * (.25 + .75 * daylight);
        const warmMix = Math.min(1, golden * .78 + nightDrive * .18);
        const sunEnergy = .10 + .90 * daylight;
        const sunColor = [(1 + .06 * warmMix) * sunEnergy, (.965 - .085 * warmMix) * sunEnergy, (.905 - .225 * warmMix) * sunEnergy];
        const lerp3 = (a, b) => [a[0] + (b[0] - a[0]) * daylight, a[1] + (b[1] - a[1]) * daylight, a[2] + (b[2] - a[2]) * daylight];
        const skyDay = rain ? [.83, .87, .93] : [.86 + .02 * daylight, .905, .99];
        const skyColor = lerp3([.50, .60, .90], skyDay);
        const bounceColor = lerp3([.40, .45, .62], [.86, .805, .725]);
        const castingLight = { centre: new Vec3(1.2, .75, 0), radius: 8.2, direction: new Vec3(.16, -1, .18).normalize(), position: pointLights[0].position.clone(), strength: Math.max(0, pointLights[0].intensity * .32) };
        const lamps = this.placements.filter(p => ['lamp', 'lantern'].includes(p.type) && !this.decorState(p.id ?? '')?.dimmed);
        if (lamps.length) {
            for (const p of lamps)
                pointLights.push({ position: new Vec3(p.x, p.type === 'lamp' ? 1.8 : .5, p.z), color: warm(1, .74, .40), intensity: .85, radius: p.type === 'lamp' ? 3.2 : 2 });
            // shortcut: eight practicals light one view; revisit if a crowded room visibly loses nearby light.
            const target = focus ?? new Vec3(), score = (light) => light.intensity / (1 + Math.hypot(light.position.x - target.x, light.position.z - target.z) ** 2 / light.radius ** 2);
            pointLights.sort((a, b) => score(b) - score(a));
            pointLights.splice(8);
        }
        return { sunDir, ambient, background: bg, warmth: warmMix, pointLights, shadowStrength, sunColor, skyColor, bounceColor, castingLight };
    }
    dynamicMeshes(time, minutes, cameraPosition, dt = 1 / 60, _presentationFocus = 0, effectTime = time) {
        const m = [];
        // Camera-aware dollhouse cutaway. The far side wall stays tall; the near wall sinks smoothly to a low architectural lip.
        const camX = cameraPosition?.x ?? 20, targetWest = camX >= 0 ? 4.55 : .48, targetEast = camX >= 0 ? .48 : 4.55, k = 1 - Math.exp(-dt * 7.5);
        this.wallHeights.west += (targetWest - this.wallHeights.west) * k;
        this.wallHeights.east += (targetEast - this.wallHeights.east) * k;
        for (const [x, h, c] of [[-12.85, this.wallHeights.west, '#f2eadc'], [12.85, this.wallHeights.east, '#f5ecdd']]) {
            m.push({ kind: 'roundBox', position: new Vec3(x, h / 2, 0), scale: new Vec3(.34, h, 19.7), color: c, alpha: h < 1 ? .82 : 1 });
            m.push({ kind: 'roundBox', position: new Vec3(x > 0 ? 12.55 : -12.55, .22, 0), scale: new Vec3(.20, .24, 19), color: '#b8aa92', alpha: .88 });
        }
        m.push({ kind: 'roundBox', position: new Vec3(0, .24, 9.77), scale: new Vec3(26, .48, .30), color: '#f3e7d6', alpha: .82 });
        if (this.weather === 'rain') {
            for (let i = 0; i < this.rainSeed.length; i++) {
                const r = this.rainSeed[i], y = ((r.y - time * 5.3) % 6 + 6) % 6 + .3;
                m.push({ kind: 'roundBox', position: new Vec3(r.x, y, r.z), rotation: new Vec3(.18, 0, 0), scale: new Vec3(.022, .46, .022), color: '#a6c0c0', alpha: .34, unlit: true });
            }
        }
        if (this.weather === 'cloudy') {
            for (let i = 0; i < 4; i++) {
                const x = -8 + ((time * .42 + i * 6.1) % 22), z = -5 + i * 3.1;
                m.push({ kind: 'sphere', position: new Vec3(x, .042, z), scale: new Vec3(4.8, .018, 2.2), color: '#718077', alpha: .035, unlit: true });
            }
        }
        // Dust motes in the window beam. They are tiny, slow, and disappear in rain.
        if (this.weather !== 'rain') {
            const h = minutes / 60, beam = smoothstep(7.4, 9.2, h) * (1 - smoothstep(16.8, 18.3, h));
            for (let i = 0; i < 16; i++) {
                const phase = time * .10 + i * .71, x = -4.0 + ((i * 1.37) % 5.0) + Math.sin(phase) * .09, y = .65 + ((phase + i * .33) % 1) * 2.55, z = -7.85 + ((i * 2.11) % 4.8);
                m.push({ kind: 'sphere', position: new Vec3(x, y, z), scale: new Vec3(.025, .025, .025), color: '#fff3cf', alpha: .11 * beam, unlit: true });
            }
        }
        // Steam curls above the matcha cups.
        for (let i = 0; i < 7; i++) {
            const phase = time * .55 + i * .9, y = 1.58 + ((phase * .33) % 1) * .62, x = -8.62 + (i % 3) * .54 + Math.sin(phase) * .06, z = -5.57 + Math.cos(phase * .7) * .05;
            m.push({ kind: 'sphere', position: new Vec3(x, y, z), scale: new Vec3(.12, .18, .09), color: '#f5efe6', alpha: .18 * (1 - ((phase * .33) % 1)), unlit: true });
        }
        // Ceiling fan / kinetic detail near the lounge.
        const a = time * .65;
        for (let i = 0; i < 3; i++) {
            const aa = a + i * Math.PI * 2 / 3;
            m.push({ kind: 'roundBox', position: new Vec3(8.4 + Math.cos(aa) * .72, 3.65, 1.95 + Math.sin(aa) * .72), rotation: new Vec3(0, -aa, 0), scale: new Vec3(1.25, .045, .18), color: '#8d9d8c', alpha: .80 });
        }
        m.push({ kind: 'cylinder', position: new Vec3(8.4, 3.55, 1.95), scale: new Vec3(.18, .35, .18), color: '#68766c' });
        // Foliage motion belongs to AuthoredObjects, keeping the canopy and hit target coherent.
        // Practical-light pools exist even during the day at very low strength.
        // This gives the club distinct little destinations instead of one flat wash.
        const h = minutes / 60, daylight = smoothstep(5.45, 7.9, h) * (1 - smoothstep(18.15, 20.65, h));
        const cozyDrive = clamp01(.20 + (1 - daylight) * .80 + (this.weather === 'rain' ? .10 : 0));
        const cozyPools = [[-8.8, -5.4, 1.45], [-8.8, 4.8, 1.30], [8.5, 5.8, 1.55], [9.2, -4.6, 1.40], [-9.5, 7.2, 1.32]];
        for (const [x, z, size] of cozyPools) {
            m.push({ kind: 'sphere', position: new Vec3(x, .075, z), scale: new Vec3(size, .055, size), color: '#efc985', alpha: (.035 + .105 * cozyDrive), unlit: true, noShadow: true });
            m.push({ kind: 'sphere', position: new Vec3(x, 1.72, z), scale: new Vec3(size * .58, .75, size * .58), color: '#f3d6a0', alpha: (.012 + .035 * cozyDrive), unlit: true, noShadow: true });
        }
        for (const [x, y, z] of [[-8.8, 2.30, -5.4], [-8.8, 2.07, 4.8], [10.7, 1.9, 7.1], [9.2, 2.22, -4.6]]) {
            m.push({ kind: 'sphere', position: new Vec3(x, y, z), scale: new Vec3(.20, .12, .20), color: '#ffeac2', unlit: true, emission: 2.4, noShadow: true });
            m.push({ kind: 'sphere', position: new Vec3(x, y - .03, z), scale: new Vec3(.60, .34, .60), color: '#ffca7b', alpha: .09 * cozyDrive, unlit: true, noShadow: true });
        }
        // String-light halos are deliberately tiny and irregular.
        for (let i = 0; i < 10; i++) {
            const x = -10.7 + i * 2.25, y = 3.76 - Math.sin(i * .72) * .18, pulse = .78 + .22 * Math.sin(time * .83 + i * 1.7);
            m.push({ kind: 'sphere', position: new Vec3(x, y, -9.02), scale: new Vec3(.20, .20, .12), color: '#f2d493', alpha: (.025 + .055 * cozyDrive) * pulse, unlit: true, noShadow: true });
        }
        // Secondary motion: curtains, towels and a loose court ball move at different rhythms so the room never breathes in unison.
        const curtain = Math.sin(time * .72) * .035;
        m.push({ kind: 'roundBox', position: new Vec3(-4.15 + curtain, 2.46, -9.24), rotation: new Vec3(0, 0, -curtain * .35), scale: new Vec3(.48, 2.54, .055), color: '#d7b6a1', alpha: .20, unlit: true }, { kind: 'roundBox', position: new Vec3(1.55 - curtain, 2.46, -9.24), rotation: new Vec3(0, 0, curtain * .35), scale: new Vec3(.48, 2.54, .055), color: '#d7b6a1', alpha: .20, unlit: true });
        for (let i = 0; i < 3; i++) {
            const sway = Math.sin(time * 1.05 + i * .7) * .035;
            m.push({ kind: 'roundBox', position: new Vec3(-4.50 + sway, .75 + i * .24, 5.94), rotation: new Vec3(0, .06 * sway, 0), scale: new Vec3(.48, .12, .08), color: [palette.paper, palette.peach, palette.sageLight][i], alpha: .55 });
        }
        const roll = (time * .20) % 1, ballX = 5.58 + roll * .55;
        m.push({ kind: 'sphere', position: new Vec3(ballX, .105, 3.32 + Math.sin(time * .7) * .035), scale: new Vec3(.15, .15, .15), color: '#d9c65f', alpha: .72, unlit: true });
        const pulse = (kind) => {
            const value = this.interactionFx.get(kind);
            if (value && value.until <= effectTime)
                this.interactionFx.delete(kind);
            return value && value.until > effectTime ? value : undefined;
        };
        const origin = (value, fallback) => value?.position ?? fallback;
        const cafeFx = pulse('cafe');
        if (cafeFx) {
            const base = origin(cafeFx, new Vec3(-8.2, 1.55, -5.52));
            for (let i = 0; i < 5; i++) {
                const ph = ((time * 1.4 + i * .17) % 1), x = base.x + Math.sin(time * 4 + i) * .08;
                m.push({ kind: 'sphere', position: new Vec3(x, base.y + ph * .72, base.z), scale: new Vec3(.055 + .04 * ph, .10 + .05 * ph, .055), color: '#fff4e8', alpha: .26 * (1 - ph), unlit: true });
            }
        }
        const bonsaiFx = pulse('bonsai');
        if (bonsaiFx) {
            const base = origin(bonsaiFx, new Vec3(10.2, 1.36, 3.9));
            for (let i = 0; i < 7; i++) {
                const ph = ((effectTime * 1.9 + i * .13) % 1);
                m.push({ kind: 'sphere', position: new Vec3(base.x + (i % 3 - 1) * .035, base.y + .25 * (1 - ph), base.z + Math.sin(i) * .035), scale: new Vec3(.018, .04, .018), color: '#8fb8bd', alpha: .58, unlit: true });
            }
        }
        const waterFx = pulse('water');
        if (waterFx) {
            const base = origin(waterFx, new Vec3(-5.48, 1.28, 5.68));
            for (let i = 0; i < 5; i++) {
                const ph = ((time * 2 + i * .14) % 1);
                m.push({ kind: 'sphere', position: new Vec3(base.x, base.y - ph * .75, base.z), scale: new Vec3(.028, .07, .028), color: '#a9c8ca', alpha: .50 * (1 - ph), unlit: true });
            }
        }
        const bellFx = pulse('bell');
        if (bellFx) {
            const base = origin(bellFx, new Vec3(-8.35, 1.30, 5.22));
            for (let i = 0; i < 3; i++) {
                const ph = ((time * 2.1 + i * .22) % 1);
                m.push({ kind: 'torus', position: new Vec3(base.x, base.y + .16 + ph * .42, base.z), rotation: new Vec3(Math.PI / 2, 0, 0), scale: new Vec3(.16 + ph * .25, .16 + ph * .25, .07), color: '#e4c879', alpha: .30 * (1 - ph), unlit: true });
            }
        }
        const comfortFx = pulse('comfort');
        if (comfortFx) {
            const base = origin(comfortFx, new Vec3(8.5, .70, 5.8));
            for (let i = 0; i < 6; i++) {
                const ph = ((time * .72 + i * .16) % 1);
                m.push({ kind: 'sphere', position: new Vec3(base.x + Math.sin(i * 2.1) * (.25 + ph * .18), base.y + ph * .55, base.z + Math.cos(i * 1.7) * .22), scale: new Vec3(.035, .035, .035), color: '#f1d8ae', alpha: .18 * (1 - ph), unlit: true });
            }
        }
        const lampFx = pulse('lamp');
        if (lampFx) {
            const base = origin(lampFx, new Vec3(8.35, 2.4, 8.45)), glow = .75 + .25 * Math.sin(time * 8);
            m.push({ kind: 'sphere', position: new Vec3(base.x, base.y, base.z), scale: new Vec3(1.05, .08, 1.05), color: '#efd28f', alpha: .14 * glow, unlit: true });
        }
        const paperFx = pulse('paper');
        if (paperFx) {
            const p = paperFx.position ?? new Vec3(6.9, 1.15, 4.55);
            m.push({ kind: 'roundBox', position: new Vec3(p.x, p.y, p.z), rotation: new Vec3(0, 0, Math.sin(effectTime * 6) * .22), scale: new Vec3(.42, .025, .55), color: '#f5e7c8', material: 'matte', noShadow: true });
        }
        // Expiry uses real time even when reduced motion freezes decorative motion.
        for (const [kind, value] of this.interactionFx)
            if (value.until <= effectTime)
                this.interactionFx.delete(kind);
        m.push(...this.authored.meshes(this.currentMinute, this.reducedObjectMotion), ...this.looseProps.meshes());
        return m;
    }
    decorMeshes(p, override, alphaScale = 1) {
        const out = [], rot = p.rotation ?? 0, c = Math.cos(rot), s = Math.sin(rot);
        const pos = (dx, y, dz) => new Vec3(p.x + dx * c + dz * s, y, p.z - dx * s + dz * c);
        const add = (kind, dx, y, dz, sx, sy, sz, color, ry = 0, unlit = false, material, alpha = 1) => {
            out.push({ kind, position: pos(dx, y, dz), rotation: new Vec3(0, rot + ry, 0), scale: new Vec3(sx, sy, sz), color: override ?? color, alpha: alpha * alphaScale, unlit, material, noShadow: alphaScale < .99 });
        };
        const state = this.decorState(p.id ?? ''), wet = state?.lastWater !== undefined && this.currentMinute - state.lastWater < 30, lit = !state?.dimmed;
        const fp = rotatedFootprint(p.type, rot);
        out.push({ kind: 'sphere', position: new Vec3(p.x, .025, p.z), scale: new Vec3(fp.w * .47, .03, fp.d * .47), color: override ?? '#4a584e', alpha: .10 * alphaScale, unlit: true, noShadow: true });
        if (p.type === 'plant') {
            add('cylinder', 0, .08, 0, .46, .10, .46, '#b58268', 0, false, 'ceramic');
            add('cone', 0, .34, 0, .57, .50, .57, '#c9997e', 0, false, 'ceramic');
            add('torus', 0, .58, 0, .56, .06, .56, '#e5c6ad', 0, false, 'ceramic');
            out[out.length - 1].rotation.x = Math.PI / 2;
            add('cylinder', 0, .57, 0, .46, .025, .46, wet ? '#303c2c' : '#665142');
            add('cylinder', 0, 1.00, 0, .045, .88, .045, '#667357', 0, false, 'wood');
            for (const [x, y, z, k] of [[-.18, .91, .02, .52], [.18, 1.10, .03, .55], [-.12, 1.30, -.06, .48], [.14, 1.47, .01, .44], [0, 1.61, 0, .39]])
                add('foliage', x, y, z, k, .24, k * .75, wet ? '#729d70' : y > 1.3 ? '#8aa17b' : '#617e62', 0, false, 'leaf');
        }
        else if (p.type === 'planter') {
            add('roundBox', 0, .27, 0, 1.28, .46, .52, '#b87958', 0, false, 'ceramic');
            add('roundBox', 0, .50, 0, 1.16, .035, .40, wet ? '#303c2c' : '#665142');
            for (const x of [-.42, 0, .42]) {
                add('cylinder', x, .67, 0, .035, .32, .035, '#60754f', 0, false, 'wood');
                add('foliage', x, .83, 0, .42, .37, .37, wet ? '#83a47a' : palette.sage, 0, false, 'leaf');
                for (const z of [-.10, .10])
                    add('sphere', x + z * .5, 1.01, z, .09, .075, .09, '#e7b19f', 0, false, 'fabric');
            }
        }
        else if (p.type === 'bench') {
            add('roundBox', 0, .38, 0, 1.72, .16, .67, palette.wood, 0, false, 'wood');
            for (const x of [-.68, .68])
                for (const z of [-.22, .24])
                    add('cylinder', x, .18, z, .07, .36, .07, '#59695d', 0, false, 'metal');
            for (const x of [-.78, .78])
                add('roundBox', x, .72, .27, .07, .72, .10, palette.woodDark, 0, false, 'wood');
            for (const y of [.68, .86, 1.04])
                add('roundBox', 0, y, .27, 1.72, .14, .09, palette.wood, 0, false, 'wood');
            for (const x of [-.40, .40])
                add('roundBox', x, .49, -.025, .75, .10, .54, '#eee4ce', 0, false, 'fabric');
            add('roundBox', .54, .72, .20, .35, .35, .14, '#ca947b', -.08, false, 'fabric');
        }
        else if (p.type === 'lamp') {
            add('cylinder', 0, .06, 0, .42, .09, .42, '#58675c', 0, false, 'metal');
            add('cylinder', 0, 1.00, 0, .045, 1.90, .045, '#bba06e', 0, false, 'metal');
            add('cone', 0, 2.05, 0, .66, .48, .66, lit ? '#e8d4a5' : '#aaa58d', 0, lit, 'fabric');
            add('cylinder', 0, 1.82, 0, .58, .035, .58, lit ? '#fff0be' : '#a6a08c', 0, lit, 'fabric');
            if (lit)
                add('sphere', 0, .035, 0, 2.0, .025, 2.0, '#efc780', 0, true, undefined, .13);
        }
        else if (p.type === 'lantern') {
            add('cylinder', 0, .12, 0, .34, .12, .34, '#675f54', 0, false, 'metal');
            add('roundBox', 0, .46, 0, .40, .58, .40, lit ? '#e9ce8f' : '#7e8270', 0, lit, 'glass', .80);
            if (lit)
                add('sphere', 0, .035, 0, 1.2, .025, 1.2, '#efc780', 0, true, undefined, .12);
            add('torus', 0, .86, 0, .34, .34, .15, '#675f54', 0, false, 'metal');
        }
        else if (p.type === 'basket') {
            add('cylinder', 0, .32, 0, .64, .55, .64, '#88745d', 0, false, 'fabric');
            const balls = [[-.18, .66, -.15], [.16, .67, -.13], [-.04, .72, .10], [.20, .78, .12], [-.22, .79, .14], [.02, .87, -.02]];
            for (const [x, y, z] of balls)
                add('sphere', x, y, z, .16, .16, .16, '#d6c35f', 0, true);
        }
        else if (p.type === 'ballHopper') {
            for (const x of [-.30, .30])
                for (const z of [-.22, .22])
                    add('cylinder', x, .38, z, .035, .76, .035, '#59655d', 0, false, 'metal');
            add('roundBox', 0, .79, 0, .72, .38, .58, '#8c806d', 0, false, 'metal');
            for (let i = 0; i < 8; i++) {
                const x = ((i % 4) - 1.5) * .15, z = (Math.floor(i / 4) - .5) * .18;
                add('sphere', x, 1.03 + (i % 2) * .04, z, .13, .13, .13, '#d3cb52', 0, true);
            }
            add('cylinder', .32, 1.28, 0, .035, .66, .035, '#59655d', 0, false, 'metal');
        }
        else if (p.type === 'coneSet') {
            const cones = [[-.45, -.16], [-.15, .16], [.15, -.16], [.45, .16]];
            for (let i = 0; i < cones.length; i++)
                add('cone', cones[i][0], .16, cones[i][1], .25, .33, .25, i % 2 ? palette.gold : palette.peach);
        }
        else if (p.type === 'tennisBag') {
            add('roundBox', 0, .34, 0, 1.06, .58, .46, '#48695f', 0, false, 'fabric');
            add('roundBox', -.23, .65, 0, .48, .24, .40, '#5e8175', -.08, false, 'fabric');
            add('torus', .28, .69, 0, .26, .26, .12, '#344c45', 0, false, 'fabric');
        }
        else if (p.type === 'racketRack') {
            add('roundBox', 0, .10, 0, 1.48, .16, .50, palette.woodDark, 0, false, 'wood');
            add('roundBox', 0, .72, 0, 1.35, .10, .16, palette.wood, 0, false, 'wood');
            for (const x of [-.48, 0, .48])
                for (const mesh of displayRacketMeshes(pos(x, 1.34, 0), new Vec3(0, rot, 0))) {
                    out.push({ ...mesh, color: override ?? mesh.color, alpha: alphaScale, noShadow: alphaScale < .99 || mesh.noShadow });
                }
        }
        else if (p.type === 'scoreboard') {
            add('cylinder', -.52, .64, 0, .055, 1.28, .055, '#5f695f', 0, false, 'metal');
            add('cylinder', .52, .64, 0, .055, 1.28, .055, '#5f695f', 0, false, 'metal');
            add('roundBox', 0, 1.28, 0, 1.34, .72, .16, '#385b50', 0, false, 'wood');
            for (const x of [-.36, 0, .36])
                add('roundBox', x, 1.30, -.10, .22, .30, .035, x === 0 ? '#e9d480' : '#f0eadc', 0, true);
        }
        else if (p.type === 'cafeTable') {
            add('cylinder', 0, .42, 0, .16, .80, .16, '#735f50', 0, false, 'metal');
            add('cylinder', 0, .86, 0, .94, .12, .94, '#c99d72', 0, false, 'wood');
            add('cylinder', 0, .08, 0, .62, .08, .62, '#735f50', 0, false, 'metal');
            for (const x of [-.24, .24]) {
                add('cylinder', x, .94, 0, .24, .025, .24, '#e7dfcb', 0, false, 'ceramic');
                add('cylinder', x, 1.02, 0, .13, .14, .13, '#f6efe0', 0, false, 'ceramic');
                add('cylinder', x, 1.095, 0, .10, .012, .10, '#9eae73');
            }
            add('sphere', 0, 1.02, .26, .12, .23, .12, '#c78e78', 0, false, 'ceramic');
            add('foliage', 0, 1.23, .26, .20, .23, .15, '#6b8968', 0, false, 'leaf');
        }
        else if (p.type === 'stool') {
            add('cylinder', 0, .46, 0, .11, .84, .11, '#6b5c50', 0, false, 'metal');
            add('cylinder', 0, .87, 0, .56, .18, .56, '#b98262', 0, false, 'fabric');
            add('cylinder', 0, .08, 0, .42, .08, .42, '#6b5c50', 0, false, 'metal');
        }
        else if (p.type === 'sideTable') {
            add('roundBox', 0, .62, 0, .82, .14, .68, '#bc8e69', 0, false, 'wood');
            for (const x of [-.31, .31])
                for (const z of [-.24, .24])
                    add('cylinder', x, .30, z, .055, .58, .055, '#755c49', 0, false, 'wood');
        }
        else if (p.type === 'trophy') {
            add('roundBox', 0, .13, 0, .44, .20, .38, palette.woodDark, 0, false, 'wood');
            add('cylinder', 0, .42, 0, .08, .42, .08, '#b59142', 0, false, 'metal');
            add('sphere', 0, .72, 0, .34, .26, .34, '#e2c45b', 0, false, 'metal');
            add('torus', -.27, .72, 0, .20, .25, .10, '#e2c45b', 0, false, 'metal');
            add('torus', .27, .72, 0, .20, .25, .10, '#e2c45b', 0, false, 'metal');
        }
        else if (p.type === 'towelRack') {
            add('cylinder', -.46, .55, 0, .055, 1.10, .055, '#65736b', 0, false, 'metal');
            add('cylinder', .46, .55, 0, .055, 1.10, .055, '#65736b', 0, false, 'metal');
            add('roundBox', 0, 1.03, 0, 1.00, .055, .055, '#65736b', 0, false, 'metal');
            add('roundBox', -.23, .70, .05, .36, .62, .10, palette.paper, 0, false, 'fabric');
            add('roundBox', .23, .68, .05, .36, .58, .10, palette.peach, 0, false, 'fabric');
        }
        const leaves = this.interactionFx.get('leaves');
        if (leaves?.position && Math.hypot(leaves.position.x - p.x, leaves.position.z - p.z) < .1 && !this.reducedObjectMotion)
            for (const m of out)
                if (m.material === 'leaf')
                    m.position.x += Math.sin(performance.now() / 1000 * 2.1) * .035;
        return out;
    }
    placementMeshes() { const out = []; for (const p of this.placements)
        out.push(...this.decorMeshes(p)); return out; }
    previewPlacement(type, x, z, rotation, valid) { return this.decorMeshes({ type, x, z, rotation }, valid ? undefined : '#c6796c', .68); }
    placementBounds(p) {
        const size = rotatedFootprint(p.type, p.rotation), height = p.type === 'lamp' ? 2.35 : p.type === 'plant' ? 1.8 : p.type === 'racketRack' ? 1.65 : p.type === 'scoreboard' ? 1.7 : 1.3;
        return { centre: new Vec3(p.x, height / 2, p.z), size: new Vec3(Math.max(size.w, p.type === 'lamp' ? .76 : 0), height, Math.max(size.d, p.type === 'lamp' ? .76 : 0)) };
    }
    canPlace(x, z, type = 'plant', rotation = 0, ignoreId) {
        if (!Number.isFinite(x) || !Number.isFinite(z))
            return false;
        const f = rotatedFootprint(type, rotation);
        // Building or rotating furniture must not entomb a loose cone inside its new footprint.
        if (DECOR_BY_ID[type].blocksNavigation && this.looseProps.bodies.some(b => Math.hypot(Math.max(0, Math.abs(b.mesh.position.x - x) - f.w / 2), Math.max(0, Math.abs(b.mesh.position.z - z) - f.d / 2)) < b.radius))
            return false;
        if (x - f.w / 2 < -12 || x + f.w / 2 > 12 || z - f.d / 2 < -9 || z + f.d / 2 > 9)
            return false;
        if (x + f.w / 2 > -3.8 && x - f.w / 2 < 5.8 && z + f.d / 2 > -6.6 && z - f.d / 2 < 6.6)
            return false;
        return !this.placements.some(p => {
            if (p.id && p.id === ignoreId)
                return false;
            const g = rotatedFootprint(p.type, p.rotation ?? 0);
            return Math.abs(p.x - x) < (f.w + g.w) / 2 + .14 && Math.abs(p.z - z) < (f.d + g.d) / 2 + .14;
        });
    }
}
function mixColor(a, b, t) { const parse = (h) => { const s = h.replace('#', ''); return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)]; }; const aa = parse(a), bb = parse(b), v = aa.map((n, i) => Math.round(n + (bb[i] - n) * t)); return '#' + v.map(n => n.toString(16).padStart(2, '0')).join(''); }
function clamp01(v) { return Math.max(0, Math.min(1, v)); }
