import { COURT } from '../tennis/CourtGeometry.js';
import { Vec3, clamp } from '../rendering/Math3D.js';
import { demonstration } from './LabDemonstrations.js';
import { serveSnapshots } from './ServeSnapshots.js';
import { ballRideView, ballMapPoint, ballMapPath, ballMapBounds } from './BallRide.js';
import { ReplayTimeline, FOCUS_KEYS, JOINT_KEYS, LIMBS, METRIC_NAMES, jointTriplet, value, summary } from './MotionCapture.js';
const text = (node, value) => { if (node.textContent !== value)
    node.textContent = value; };
const svgNS = 'http://www.w3.org/2000/svg';
const format = (v, digits = 0) => v === null || !Number.isFinite(v) ? '—' : v.toFixed(digits);
// Coverage sits above the floor and below the markings; paths sit above both.
export const COURT_OVERLAY = { coverage: .0036, coverageThickness: .0002, path: .022 };
export function rod(a, b, color, width = .018, alpha = 1) {
    const d = Vec3.sub(b, a), len = d.len();
    return { kind: 'roundBox', position: Vec3.lerp(a, b, .5), rotation: new Vec3(Math.acos(clamp(d.y / Math.max(1e-6, len), -1, 1)), Math.atan2(d.x, d.z), 0), scale: new Vec3(width, len, width), color, alpha, unlit: true, noShadow: true };
}
/** One replay owner drives the avatar, skeleton, ball, trail, plot and numerical readout. */
export class PerformanceLab {
    camera;
    canvas;
    active = false;
    layer = document.createElement('section');
    panel = document.createElement('aside');
    heading = document.createElement('h2');
    provenance = document.createElement('p');
    transport = document.createElement('div');
    play = document.createElement('button');
    scrub = document.createElement('input');
    timeLabel = document.createElement('output');
    readout = document.createElement('output');
    stats = document.createElement('p');
    source = document.createElement('select');
    plot = document.createElementNS(svgNS, 'svg');
    plotPath = document.createElementNS(svgNS, 'path');
    plotMarker = document.createElementNS(svgNS, 'line');
    plotTitle = document.createElement('p');
    phase = document.createElement('p');
    snapshots = document.createElement('section');
    journey = document.createElement('section');
    journeyMap = document.createElementNS(svgNS, 'svg');
    journeyPath = document.createElementNS(svgNS, 'path');
    journeyBall = document.createElementNS(svgNS, 'circle');
    journeyStatus = document.createElement('p');
    rideFov = null;
    reducedMotion = false;
    snapshotCards = [];
    lens = document.createElement('button');
    separation = document.createElement('button');
    courtClip = null;
    courtIndex = -1;
    courtHistory = [];
    renderKey = '';
    cached = [];
    plotClip = null;
    plotFocus = null;
    plotMin = 0;
    plotMax = 0;
    clips = new Map();
    prior = null;
    timeline = null;
    contactLens = true;
    separateRig = false;
    restoreFocus = null;
    lastAspect = 0;
    lastWidth = 0;
    lastHeight = 0;
    priorAspect = 0;
    cameraBodyLift = 0;
    bodyViewport = null;
    onReturn = () => { };
    onRecord = () => { };
    phone = null;
    video = document.createElement('video');
    videoBox = document.createElement('details');
    constructor(camera, canvas) {
        this.camera = camera;
        this.canvas = canvas;
        this.layer.className = 'performance-lab';
        this.layer.dataset.worldUi = 'true';
        this.layer.hidden = true;
        this.layer.setAttribute('aria-label', 'Performance Lab replay');
        const header = document.createElement('header'), identity = document.createElement('div'), brand = document.createElement('span'), close = document.createElement('button');
        brand.textContent = 'RALLY HOUSE / PERFORMANCE LAB';
        const sub = document.createElement('small');
        sub.textContent = 'Analyze your swing';
        identity.append(brand, sub);
        close.textContent = 'Return to club ↗';
        close.dataset.labAction = 'close';
        close.onclick = () => this.close();
        header.append(identity, close);
        this.panel.className = 'lab-panel';
        this.panel.setAttribute('aria-labelledby', 'labTitle');
        this.heading.id = 'labTitle';
        this.heading.textContent = 'Analyze your swing.';
        this.provenance.className = 'lab-provenance';
        const modes = document.createElement('div');
        modes.className = 'lab-modes';
        modes.setAttribute('role', 'group');
        modes.setAttribute('aria-label', 'Analysis view');
        for (const [id, title] of [['court', 'Court'], ['body', 'Body'], ['combined', 'Both'], ['ball', 'Ball ride']]) {
            const b = document.createElement('button');
            b.textContent = title;
            b.title = id === 'ball' ? 'Travel with the recorded ball' : id === 'combined' ? 'Court and body together' : id === 'court' ? 'VectorCourt · court movement' : 'AnatomyMotion · body movement';
            b.dataset.mode = id;
            b.onclick = () => { if (!this.timeline)
                return; this.timeline.mode = id; this.invalidate(); this.frameCamera(); this.syncControls(); };
            modes.append(b);
        }
        const label = document.createElement('label');
        label.textContent = 'Replay source';
        label.htmlFor = 'labSource';
        this.source.id = 'labSource';
        this.source.onchange = () => this.load(this.source.value);
        this.journey.className = 'lab-journey';
        this.journey.hidden = true;
        const journeyTitle = document.createElement('h3');
        journeyTitle.textContent = 'The ball’s journey';
        const map = this.journeyMap;
        map.setAttribute('viewBox', '0 0 320 170');
        map.setAttribute('role', 'img');
        map.setAttribute('aria-label', 'Recorded ball path on the tennis court');
        const court = document.createElementNS(svgNS, 'path'), service = 140 * COURT.serviceDistance / COURT.halfLength, singles = 65 * COURT.singlesHalfWidth / COURT.doublesHalfWidth;
        court.setAttribute('d', `M20 20H300V150H20Z M20 ${85 - singles}H300 M20 ${85 + singles}H300 M${160 - service} ${85 - singles}V${85 + singles} M${160 + service} ${85 - singles}V${85 + singles} M${160 - service} 85H${160 + service} M160 16V154`);
        court.setAttribute('class', 'lab-map-court');
        this.journeyPath.setAttribute('class', 'lab-map-path');
        this.journeyBall.setAttribute('r', '5');
        this.journeyBall.setAttribute('class', 'lab-map-ball');
        map.append(court, this.journeyPath, this.journeyBall);
        this.journey.append(journeyTitle, map, this.journeyStatus);
        this.snapshots.className = 'lab-snapshots';
        this.snapshots.setAttribute('aria-label', 'Serve snapshots');
        this.snapshots.hidden = true;
        this.readout.className = 'lab-readout';
        this.readout.setAttribute('aria-label', 'Selected joint measurement');
        const focus = document.createElement('div');
        focus.className = 'lab-focus';
        focus.setAttribute('role', 'group');
        focus.setAttribute('aria-label', 'Joint focus');
        for (const j of ['knee', 'hip', 'ankle', 'shoulder', 'elbow']) {
            const b = document.createElement('button');
            b.dataset.joint = j;
            b.textContent = j;
            b.onclick = () => this.focus(j);
            focus.append(b);
        }
        this.plot.setAttribute('viewBox', '0 0 300 82');
        this.plot.setAttribute('role', 'img');
        this.plot.setAttribute('aria-label', 'Joint measurement over replay time');
        this.plotPath.setAttribute('fill', 'none');
        this.plotPath.setAttribute('stroke', '#e6c889');
        this.plotPath.setAttribute('stroke-width', '2');
        this.plotMarker.setAttribute('y1', '4');
        this.plotMarker.setAttribute('y2', '78');
        this.plotMarker.setAttribute('stroke', '#9edbcc');
        this.plotMarker.setAttribute('stroke-width', '1.5');
        this.plot.append(this.plotPath, this.plotMarker);
        this.plotTitle.className = 'lab-plot-title';
        this.stats.className = 'lab-stats';
        this.lens.textContent = 'Slow contact';
        this.lens.title = 'Slow the replay near racket contact. Joint positions remain registered to the body.';
        this.lens.onclick = () => { this.contactLens = !this.contactLens; this.syncControls(); this.invalidate(); };
        this.separation.textContent = 'Separate rig';
        this.separation.dataset.labAction = 'separate';
        this.separation.title = 'Optional exploded view. Return to the registered overlay by switching this off.';
        this.separation.onclick = () => { this.separateRig = !this.separateRig; this.syncControls(); this.invalidate(); };
        const orbit = document.createElement('div');
        orbit.className = 'lab-orbit';
        for (const [sign, text] of [[-1, '↶ Orbit'], [1, 'Orbit ↷']]) {
            const b = document.createElement('button');
            b.textContent = text;
            b.onclick = () => this.camera.desiredAzimuth += sign * .35;
            orbit.append(b);
        }
        const record = document.createElement('button');
        record.textContent = 'Mount phone & record';
        record.className = 'lab-record';
        record.onclick = () => this.onRecord();
        const products = document.createElement('p');
        products.className = 'lab-products';
        products.textContent = 'VectorCourt · court movement / AnatomyMotion · body movement';
        const videoTitle = document.createElement('summary');
        videoTitle.textContent = 'Your anchored-phone video';
        this.videoBox.className = 'lab-video';
        this.videoBox.hidden = true;
        this.video.muted = true;
        this.video.setAttribute('muted', '');
        this.video.playsInline = true;
        this.video.preload = 'metadata';
        this.video.setAttribute('aria-label', 'Recorded in-game phone video');
        this.video.onplay = () => { if (this.timeline?.clip.kind === 'phone')
            this.timeline.playing = true; };
        this.video.onpause = () => { if (this.timeline?.clip.kind === 'phone')
            this.timeline.playing = false; };
        this.video.onseeked = () => { if (this.timeline?.clip.kind === 'phone') {
            this.timeline.seek(this.video.currentTime);
            this.refresh();
        } };
        const download = document.createElement('a');
        download.textContent = 'Save this video';
        download.className = 'lab-video-download';
        this.videoBox.append(videoTitle, this.video, download);
        const note = document.createElement('p');
        note.className = 'lab-note';
        note.textContent = 'Simulated rig geometry · distances in club units. Camera pose estimates, forces and muscle activation are not measured here.';
        this.phase.className = 'lab-phase';
        const inspection = document.createElement('div');
        inspection.className = 'lab-orbit';
        inspection.append(this.lens, this.separation);
        const metrics = document.createElement('div');
        metrics.className = 'lab-metrics';
        metrics.append(this.readout, this.plotTitle, this.plot);
        this.panel.append(this.heading, this.provenance, modes, label, this.source, this.journey, this.snapshots, focus, metrics, this.phase, this.stats, inspection, orbit, record, products, note);
        this.transport.className = 'lab-transport';
        this.play.dataset.labAction = 'play';
        this.play.onclick = () => this.togglePlay();
        this.scrub.type = 'range';
        this.scrub.min = '0';
        this.scrub.max = '1000';
        this.scrub.step = '1';
        this.scrub.setAttribute('aria-label', 'Replay time');
        this.scrub.oninput = () => { if (!this.timeline)
            return; this.timeline.playing = false; this.timeline.seek(this.timeline.start + (this.timeline.end - this.timeline.start) * Number(this.scrub.value) / 1000); if (this.timeline.clip.kind === 'phone' && this.phone?.url) {
            this.video.pause();
            this.video.currentTime = this.timeline.time;
        } this.invalidate(); this.refresh(); };
        const speed = document.createElement('select');
        speed.setAttribute('aria-label', 'Replay speed');
        for (const n of [.25, .5, 1]) {
            const o = document.createElement('option');
            o.value = String(n);
            o.textContent = `${n}×`;
            speed.append(o);
        }
        speed.value = '1';
        speed.onchange = () => { if (this.timeline) {
            this.timeline.speed = Number(speed.value);
            this.video.playbackRate = Number(speed.value);
        } };
        this.transport.append(this.play, this.scrub, this.timeLabel, speed);
        this.layer.append(header, this.panel, this.videoBox, this.transport);
        for (const event of ['pointerdown', 'pointerup', 'pointermove', 'wheel', 'dblclick', 'keydown', 'keyup'])
            this.layer.addEventListener(event, e => { e.stopPropagation(); if (event === 'keydown')
                this.key(e); });
        document.getElementById('app').append(this.layer);
    }
    open(spec, recording, phone = null, preferred, returnToMatch = false) {
        if (this.active)
            return;
        this.restoreFocus = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : this.canvas;
        this.prior = this.camera.captureState();
        this.priorAspect = this.camera.aspect;
        this.active = true;
        this.separateRig = false;
        this.clips.clear();
        for (const kind of ['gait', 'forehand', 'serve'])
            this.clips.set(kind, demonstration(kind, spec));
        if (recording && recording.frames.length > 2)
            this.clips.set('championship', recording);
        this.phone = phone;
        if (phone && phone.clip.frames.length > 2)
            this.clips.set('phone', phone.clip);
        this.source.replaceChildren(...[...this.clips].map(([key, clip]) => { const o = document.createElement('option'); o.value = key; o.textContent = clip.name; return o; }));
        this.layer.querySelector('[data-lab-action=close]').textContent = returnToMatch ? 'Back to match' : 'Return to club ↗';
        // Starting a new phone capture would replace the match being inspected.
        this.layer.querySelector('.lab-record').hidden = returnToMatch;
        this.layer.hidden = false;
        document.body.classList.add('lab-active');
        for (const el of document.querySelectorAll('.topbar,.hud,.objective,#scenePeek'))
            el.inert = true;
        this.load(preferred && this.clips.has(preferred) ? preferred : this.clips.has('phone') ? 'phone' : this.clips.has('championship') ? 'championship' : 'forehand');
        if (preferred === 'championship' && this.timeline) {
            const contact = [...this.timeline.clip.frames].reverse().find(f => f.contact);
            if (contact) {
                this.timeline.seek(contact.time);
                this.timeline.playing = false;
                this.timeline.speed = .25;
                this.timeline.mode = 'body';
                this.transport.querySelector('select').value = String(.25);
                this.invalidate();
                this.frameCamera();
                this.syncControls();
                this.refresh();
            }
        }
        this.layer.querySelector('header button').focus({ preventScroll: true });
    }
    close() {
        if (!this.active)
            return;
        this.active = false;
        this.layer.hidden = true;
        document.body.classList.remove('lab-active');
        this.rideFov = null;
        this.layer.classList.remove('lab-ball-ride');
        if (this.prior)
            this.camera.restoreState(this.prior);
        if (this.camera.aspect !== this.priorAspect) {
            const aspect = this.camera.aspect;
            this.camera.aspect = 0;
            this.camera.setAspect(aspect);
            this.camera.update(0);
        }
        this.video.pause();
        this.video.controls = false;
        this.video.removeAttribute('src');
        this.video.load();
        this.videoBox.hidden = true;
        this.phone = null;
        this.prior = null;
        this.timeline = null;
        this.cached = [];
        this.clips.clear();
        this.source.replaceChildren();
        this.plotClip = null;
        this.courtClip = null;
        this.courtHistory = [];
        this.snapshotCards = [];
        this.snapshots.replaceChildren();
        this.snapshots.hidden = true;
        for (const el of document.querySelectorAll('.topbar,.hud,.objective,#scenePeek'))
            el.inert = false;
        const target = this.restoreFocus?.isConnected && !this.restoreFocus.closest('[hidden]') ? this.restoreFocus : this.canvas;
        target.focus({ preventScroll: true });
        this.restoreFocus = null;
        this.onReturn();
    }
    load(kind) {
        const clip = this.clips.get(kind);
        if (!clip)
            return;
        const mode = this.timeline?.mode ?? 'combined', focus = this.timeline?.clip.kind === kind ? this.timeline.focus : kind === 'gait' ? 'knee' : 'elbow';
        this.timeline = new ReplayTimeline(clip);
        this.timeline.mode = mode;
        this.timeline.focus = focus;
        const hasBall = clip.frames.some(f => f.ball);
        this.panel.querySelector('[data-mode=ball]').disabled = !hasBall;
        if (mode === 'ball' && !hasBall)
            this.timeline.mode = 'combined';
        this.journeyPath.setAttribute('d', ballMapPath(clip));
        this.journeyMap.setAttribute('viewBox', ballMapBounds(clip).join(' '));
        this.cameraBodyLift = Math.max(0, Math.min(.7, Math.max(...clip.frames.map(f => f.pose.head.y - f.root.y)) - 1.85));
        this.timeline.speed = Number(this.transport.querySelector('select')?.value ?? 1);
        this.source.value = kind;
        this.buildSnapshots(clip);
        this.video.pause();
        this.videoBox.hidden = clip.kind !== 'phone' || !this.phone?.url;
        // Native media controls belong to a real recording, not every visit to the club.
        this.video.controls = !this.videoBox.hidden;
        if (clip.kind === 'phone' && this.phone?.url) {
            if (this.video.getAttribute('src') !== this.phone.url)
                this.video.src = this.phone.url;
            this.video.defaultPlaybackRate = this.timeline.speed;
            this.video.playbackRate = this.timeline.speed;
            this.video.currentTime = this.timeline.start;
            this.timeline.playing = false;
            this.videoBox.open = this.canvas.clientWidth > 850;
            const a = this.videoBox.querySelector('a');
            a.href = this.phone.url;
            a.download = `Rally-House-phone-capture.${this.phone.mime.includes('mp4') ? 'mp4' : 'webm'}`;
        }
        else if (this.video.hasAttribute('src')) {
            this.video.removeAttribute('src');
            this.video.load();
        }
        this.provenance.textContent = clip.source === 'phone-recording' ? `IN-GAME PHONE CAPTURE · ${this.phone?.url ? 'video + shared motion' : 'motion replay; video encoder unavailable'}` : clip.source === 'game-recording' ? 'YOUR RECENT PLAY · recorded in this club' : 'AUTHORED DEMO · simulated movement';
        const s = summary(clip);
        this.stats.textContent = `${format(s.distance, 1)} club units travelled · ${s.contacts} player racket contacts${s.cadence === null ? '' : ` · ${format(s.cadence)} steps/min · ${format(s.stride, 2)} u stride · stance L ${format(s.stance[0])}% / R ${format(s.stance[1])}% · footsteps: L mint / R gold`}`;
        this.invalidate();
        this.frameCamera();
        this.syncControls();
        this.refresh();
    }
    buildSnapshots(clip) {
        this.snapshots.replaceChildren();
        this.snapshotCards = serveSnapshots(clip).map((moment, index) => {
            const button = document.createElement('button'), title = document.createElement('strong'), caption = document.createElement('small');
            title.textContent = `${index + 1} · ${moment.title}`;
            caption.textContent = `${format(value(moment.frame, moment.joint))}° · ${moment.joint}`;
            button.type = 'button';
            button.title = moment.caption;
            button.dataset.servePhase = moment.title.toLowerCase();
            button.append(title, caption);
            button.onclick = () => {
                const t = this.timeline;
                if (!t)
                    return;
                t.playing = false;
                t.seek(moment.frame.time);
                t.mode = 'body';
                if (t.clip.kind === 'phone' && this.phone?.url) {
                    this.video.pause();
                    this.video.currentTime = t.time;
                }
                this.focus(moment.joint);
                this.frameCamera();
            };
            this.snapshots.append(button);
            return { moment, button };
        });
        this.snapshots.hidden = !this.snapshotCards.length;
        if (this.snapshotCards.length) {
            const title = document.createElement('p');
            title.className = 'lab-snapshot-title';
            title.textContent = 'Serve · three moments';
            this.snapshots.prepend(title);
        }
    }
    focus(j) { if (!this.timeline)
        return; this.timeline.focus = j; this.invalidate(); this.syncControls(); this.refresh(); }
    togglePlay() { if (!this.timeline)
        return; if (this.timeline.time >= this.timeline.end)
        this.timeline.seek(this.timeline.start); if (this.timeline.clip.kind === 'phone' && this.phone?.url) {
        if (this.video.paused) {
            if (this.video.ended)
                this.video.currentTime = this.timeline.start;
            void this.video.play().catch(() => { if (this.timeline)
                this.timeline.playing = false; });
        }
        else
            this.video.pause();
    }
    else
        this.timeline.playing = !this.timeline.playing; this.refresh(); }
    zoom(delta) { const phone = this.timeline?.clip.kind === 'phone' && this.timeline.mode !== 'court', tall = (this.cameraBodyLift ?? 0) > .2; this.camera.desiredDistance = clamp(this.camera.desiredDistance + delta * (this.camera.desiredDistance / 20), phone ? (this.camera.aspect < .9 ? 9 : 7) : this.camera.aspect < .9 ? 12 : 7, phone ? (this.camera.aspect < .9 ? (tall ? 13 : 14) : 10) : 60); }
    key(e) {
        if (!this.active)
            return;
        if (e.key === 'Escape') {
            e.preventDefault();
            this.close();
        }
        else if (e.key === ' ' && e.target === this.canvas) {
            e.preventDefault();
            this.togglePlay();
        }
        else if (e.target === this.canvas && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
            e.preventDefault();
            if (this.timeline) {
                this.timeline.playing = false;
                this.timeline.seek(this.timeline.time + (e.key === 'ArrowLeft' ? -.1 : .1));
                if (this.timeline.clip.kind === 'phone' && this.phone?.url) {
                    this.video.pause();
                    this.video.currentTime = this.timeline.time;
                }
                this.invalidate();
                this.refresh();
            }
        }
    }
    rigOffset(_reducedMotion) {
        void _reducedMotion; // Retain the caller contract; this inspection offset never animates.
        // Registration is the default, including at contact. Separation is a static,
        // explicitly selected inspection view, never a moving visual effect.
        return this.timeline && this.separateRig ? new Vec3(.85, 0, 0) : new Vec3();
    }
    pickJoint(x, y, reducedMotion = false) {
        const f = this.timeline?.frame;
        if (!f || this.timeline?.mode === 'court')
            return;
        const offset = this.rigOffset(reducedMotion);
        const ranked = Object.keys(FOCUS_KEYS).map(j => { const p = this.camera.project(f.pose[FOCUS_KEYS[j]].clone().add(offset)); return { j, d: p.visible ? Math.hypot(p.x - x, p.y - y) : Infinity }; }).sort((a, b) => a.d - b.d);
        if (ranked[0]?.d < 30)
            this.focus(ranked[0].j);
    }
    invalidate() { this.renderKey = ''; }
    syncControls() {
        const ride = this.timeline?.mode === 'ball';
        this.layer.classList.toggle('lab-ball-ride', ride);
        this.journey.hidden = !ride;
        for (const b of this.panel.querySelectorAll('[data-mode]'))
            b.setAttribute('aria-pressed', String(b.dataset.mode === this.timeline?.mode));
        for (const b of this.panel.querySelectorAll('[data-joint]'))
            b.setAttribute('aria-pressed', String(b.dataset.joint === this.timeline?.focus));
        this.lens.disabled = this.timeline?.clip.kind === 'phone';
        this.lens.setAttribute('aria-pressed', String(this.contactLens));
        this.separation.setAttribute('aria-pressed', String(this.separateRig));
        this.separation.textContent = this.separateRig ? 'Register rig' : 'Separate rig';
    }
    frameCamera() {
        const t = this.timeline;
        if (!t)
            return;
        const f = t.frame ?? t.clip.frames[0], portrait = this.camera.aspect < .9, tall = (this.cameraBodyLift ?? 0) > .2;
        if (t.mode === 'ball') {
            this.rideFov ??= this.camera.fov;
            this.camera.autoFrame = false;
            this.bodyViewport = null;
            this.lastAspect = this.camera.aspect;
            this.lastWidth = this.canvas.clientWidth;
            this.lastHeight = this.canvas.clientHeight;
            return;
        }
        if (this.rideFov != null) {
            this.camera.fov = this.rideFov;
            this.rideFov = null;
        }
        this.camera.autoFrame = false;
        this.camera.desiredAzimuth = t.mode === 'court' ? .36 : t.clip.kind === 'phone' ? 1.85 : 2.55;
        this.camera.desiredElevation = t.mode === 'court' ? .72 : .36;
        this.camera.desiredDistance = t.mode === 'court' ? (portrait ? 48 : 35) : t.clip.kind === 'phone' ? (t.mode === 'body' ? (portrait ? (tall ? 11 : 12) : 8) : (portrait ? (tall ? 13 : 14) : 10)) : t.mode === 'body' ? (portrait ? (tall ? 10 : 14) : 9) : (portrait ? (tall ? 14 : 18) : 13);
        if (t.mode === 'body' && t.clip.kind === 'championship')
            this.camera.desiredDistance = 12;
        this.bodyViewport = null;
        const serve = !!this.snapshotCards?.length;
        // Fit overhead action into the exposed canvas on desktop as well as above phone controls.
        if ((this.canvas.clientWidth <= 850 || serve) && this.canvas.clientHeight > 0 && t.mode !== 'court') {
            const height = this.canvas.clientHeight, panel = this.panel.getBoundingClientRect(), sidePanel = panel.left > this.canvas.clientWidth / 2;
            const top = this.layer.querySelector('header').getBoundingClientRect().bottom + 12, bottom = sidePanel ? this.transport.getBoundingClientRect().top - 16 : panel.top - 16;
            if (bottom > top) {
                const low = serve ? Math.min(...t.clip.frames.flatMap(f => [f.pose.footL.y - f.root.y, f.pose.footR.y - f.root.y])) - .1 : 0;
                // An overhead snapshot must include the racket hoop and toss, not just the wrist landmark.
                const high = Math.max(...t.clip.frames.map(f => Math.max(f.pose.head.y + .24, f.pose.handL.y + .1, f.pose.handR.y + .1, serve ? f.pose.racketCenter.y + .65 : 0, serve && f.state === 'serve' && f.ball ? f.ball.y + .1 : 0) - f.root.y));
                this.bodyViewport = { top, bottom, height, center: serve ? (high + low) / 2 : 1.15 + (this.cameraBodyLift ?? 0) * .7, shift: sidePanel ? 1 - (panel.left - 16) / this.canvas.clientWidth : 0 };
                const bodyHeight = high - low;
                this.camera.desiredDistance = Math.max(this.camera.desiredDistance, bodyHeight / (2 * Math.tan(this.camera.fov / 2) * (bottom - top) / height * .88));
            }
        }
        this.lastAspect = this.camera.aspect;
        this.lastWidth = this.canvas.clientWidth;
        this.lastHeight = this.canvas.clientHeight;
        this.trackCamera(f);
    }
    trackCamera(f) {
        if (!this.timeline)
            return;
        if (this.timeline.mode === 'ball')
            return;
        const portrait = this.camera.aspect < .9, wide = this.canvas.clientWidth > 850;
        const court = this.timeline.mode === 'court';
        const review = this.timeline.mode === 'body' && this.timeline.clip.kind === 'championship';
        const shift = wide && !court ? 1.25 : 0;
        this.camera.desiredTarget.set(court ? 1 : f.root.x + Math.cos(this.camera.desiredAzimuth) * shift, court ? 0 : f.root.y + (portrait ? -.05 : 1.15) + (this.cameraBodyLift ?? 0) * (portrait ? .5 : .7) - (review ? (portrait ? .3 : .7) : 0), court ? 0 : f.root.z - Math.sin(this.camera.desiredAzimuth) * shift);
        if (this.bodyViewport && !court) {
            const { top, bottom, height, center, shift } = this.bodyViewport, angle = this.camera.desiredAzimuth, elevation = this.camera.desiredElevation;
            const offset = (1 - (top + bottom) / height) * this.camera.desiredDistance * Math.tan(this.camera.fov / 2);
            const horizontal = shift * this.camera.desiredDistance * Math.tan(this.camera.fov / 2) * this.camera.aspect;
            this.camera.desiredTarget.set(f.root.x, f.root.y + center, f.root.z)
                .add(new Vec3(Math.sin(angle) * Math.sin(elevation), -Math.cos(elevation), Math.cos(angle) * Math.sin(elevation)).scale(offset))
                .add(new Vec3(Math.cos(angle), 0, -Math.sin(angle)).scale(horizontal));
        }
    }
    update(dt, reducedMotion) {
        if (!this.active || !this.timeline)
            return;
        this.reducedMotion = reducedMotion;
        if (this.timeline.clip.kind === 'phone' && this.phone?.url) {
            this.timeline.seek(this.video.currentTime);
            this.timeline.playing = !this.video.paused && !this.video.ended;
        }
        else
            this.timeline.update(dt, this.contactLens && !reducedMotion);
        if (this.lastAspect !== this.camera.aspect || this.lastWidth !== this.canvas.clientWidth || this.lastHeight !== this.canvas.clientHeight)
            this.frameCamera();
        if (this.timeline.clip.kind === 'phone' && this.timeline.mode !== 'court')
            this.camera.desiredAzimuth = clamp(this.camera.desiredAzimuth, -.55, 1.9);
        const f = this.timeline.frame;
        if (f)
            this.trackCamera(f);
        this.refresh();
    }
    /** Applied after the orbit spring: the camera must stay registered to the recorded ball when scrubbing. */
    applyBallCamera() {
        const t = this.timeline;
        if (!this.active || t?.mode !== 'ball')
            return;
        const f = t.frame, view = f ? ballRideView(t.clip, f, t.historyIndex()) : null;
        if (this.reducedMotion || !view) {
            this.camera.fov = 50 * Math.PI / 180;
            this.camera.target.set(COURT.centerX, 0, 0);
            this.camera.position.set(COURT.centerX, 25, .01);
        }
        else {
            this.camera.fov = 68 * Math.PI / 180;
            this.camera.position = view.eye;
            this.camera.target = view.target;
        }
    }
    refresh() {
        const t = this.timeline;
        if (!t)
            return;
        const f = t.frame;
        text(this.play, t.playing ? 'Pause' : 'Play');
        this.scrub.value = String(Math.round(1000 * (t.time - t.start) / Math.max(.001, t.end - t.start)));
        text(this.timeLabel, `${(t.time - t.start).toFixed(2)} / ${(t.end - t.start).toFixed(2)}s`);
        if (t.mode === 'ball') {
            const point = f?.ball ? ballMapPoint(f.ball) : null;
            this.journeyBall.style.display = point ? '' : 'none';
            if (point) {
                this.journeyBall.setAttribute('cx', String(point.x));
                this.journeyBall.setAttribute('cy', String(point.y));
            }
            text(this.journeyStatus, !point ? 'No ball sample at this moment.' : this.reducedMotion ? 'Steady court view · reduced motion' : f?.contact ? 'Racket contact' : f?.bounce ? 'Court bounce' : 'Travelling with the ball · scrub to explore');
        }
        this.scrub.setAttribute('aria-valuetext', this.timeLabel.textContent ?? '');
        for (const card of this.snapshotCards)
            card.button.setAttribute('aria-pressed', String(!t.playing && Math.abs(t.time - card.moment.frame.time) < .015));
        const j = t.focus, unit = j === 'ankle' ? 'u' : '°', v = f ? value(f, j) : null;
        text(this.readout, `${format(v, j === 'ankle' ? 2 : 0)}${v === null ? '' : unit}`);
        text(this.plotTitle, `${METRIC_NAMES[j]} · ${unit}${f ? '' : ' · no sample in this gap'}`);
        text(this.phase, !f ? 'No recorded sample' : t.clip.kind === 'gait' ? `Left ${f.planted[0] ? 'stance' : 'swing'} · Right ${f.planted[1] ? 'stance' : 'swing'}` : f.contact ? 'Racket contact' : f.state === 'serve' ? 'Serve motion' : f.state.startsWith('swing') ? 'Stroke motion' : f.state === 'ready' ? 'Ready / recovery' : f.state);
        // The recorded curve is static; only its cursor and current measurement advance.
        if (this.plotClip !== t.clip || this.plotFocus !== j) {
            const values = t.clip.frames.map(f => value(f, j)), finite = values.filter((v) => v !== null && Number.isFinite(v));
            const min = Math.min(...finite), max = Math.max(...finite), span = Math.max(j === 'ankle' ? .05 : 10, max - min);
            let path = '', gap = true;
            for (let i = 0; i < values.length; i++) {
                const v = values[i];
                if (v === null || !Number.isFinite(v)) {
                    gap = true;
                    continue;
                }
                const f = t.clip.frames[i];
                if (i && f.time - t.clip.frames[i - 1].time > .15)
                    gap = true;
                const x = 4 + 292 * (f.time - t.start) / Math.max(.001, t.end - t.start), y = 72 - 58 * (v - min) / span;
                path += `${gap ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)} `;
                gap = false;
            }
            if (this.plotPath.getAttribute('d') !== path)
                this.plotPath.setAttribute('d', path);
            this.plotMin = min;
            this.plotMax = max;
            this.plotClip = t.clip;
            this.plotFocus = j;
        }
        const x = String(4 + 292 * (t.time - t.start) / Math.max(.001, t.end - t.start));
        this.plotMarker.setAttribute('x1', x);
        this.plotMarker.setAttribute('x2', x);
        this.plot.setAttribute('aria-label', `${METRIC_NAMES[j]} from ${format(this.plotMin, 1)} to ${format(this.plotMax, 1)} ${unit}, current ${format(v, 1)}`);
    }
    meshes(reducedMotion) {
        const t = this.timeline, f = t?.frame;
        if (!this.active || !t || !f)
            return [];
        const offset = this.rigOffset(reducedMotion), key = `${f.time}/${t.mode}/${t.focus}/${offset.x.toFixed(4)}/${this.contactLens}/${reducedMotion}`;
        if (this.renderKey === key)
            return this.cached;
        this.renderKey = key;
        const m = [...f.body], frames = t.clip.frames.slice(0, t.historyIndex() + 1);
        if (t.mode === 'ball') {
            if (f.opponent)
                m.push(...f.opponent.body);
            return this.cached = m;
        }
        const trailFrames = f.interpolated ? [...frames, f] : frames;
        if (f.ball)
            m.push({ kind: 'sphere', position: f.ball, scale: new Vec3(.19, .19, .19), color: '#fff078', unlit: true, noShadow: true });
        if (t.mode !== 'body') {
            const index = t.historyIndex();
            if (this.courtClip !== t.clip || this.courtIndex !== index) {
                const history = [];
                // Sampling history only. Gaussian kernels, fixed world registration, no airborne projection.
                let peak = 0;
                const cells = [];
                for (let x = COURT.centerX - COURT.doublesHalfWidth; x <= COURT.centerX + COURT.doublesHalfWidth; x += .8)
                    for (let z = -COURT.halfLength; z <= COURT.halfLength; z += .8) {
                        let v = 0;
                        for (let i = 0; i < frames.length; i += 4) {
                            const p = frames[i].root;
                            v += Math.exp(-((x - p.x) ** 2 + (z - p.z) ** 2) / .85);
                        }
                        peak = Math.max(peak, v);
                        cells.push({ x, z, v });
                    }
                for (const c of cells)
                    if (c.v > peak * .08 && peak > 0)
                        history.push({ kind: 'roundBox', position: new Vec3(c.x, COURT_OVERLAY.coverage, c.z), scale: new Vec3(.79, COURT_OVERLAY.coverageThickness, .79), color: c.v > peak * .65 ? '#dfbd78' : '#67b9aa', alpha: .09 + .19 * c.v / peak, unlit: true, noShadow: true });
                for (let i = 4; i < frames.length; i += 4)
                    if (frames[i].time - frames[i - 4].time <= .15)
                        history.push(rod(new Vec3(frames[i - 4].root.x, COURT_OVERLAY.path, frames[i - 4].root.z), new Vec3(frames[i].root.x, COURT_OVERLAY.path, frames[i].root.z), '#b1ded0', .028, .62));
                if (t.clip.kind === 'gait')
                    for (let i = 1; i < frames.length; i++)
                        for (let foot = 0; foot < 2; foot++) {
                            const a = frames[i - 1], b = frames[i];
                            if (b.time - a.time > .15 || a.planted[foot] || !b.planted[foot])
                                continue;
                            const p = foot ? b.pose.footR : b.pose.footL;
                            history.push({ kind: 'roundBox', position: new Vec3(p.x, COURT_OVERLAY.path, p.z), rotation: new Vec3(0, Math.atan2(b.pose.forward.x, b.pose.forward.z), 0), scale: new Vec3(.12, .012, .24), color: foot ? '#edcc89' : '#b1e7db', alpha: .8, unlit: true, noShadow: true });
                        }
                for (const s of frames.filter(f => f.contact))
                    history.push({ kind: 'torus', position: new Vec3(s.pose.racketCenter.x, COURT_OVERLAY.path, s.pose.racketCenter.z), rotation: new Vec3(Math.PI / 2, 0, 0), scale: new Vec3(.42, .42, .18), color: '#e8c77f', alpha: .7, unlit: true, noShadow: true });
                for (const s of frames.filter(f => f.bounce && f.ball))
                    history.push({ kind: 'torus', position: new Vec3(s.ball.x, COURT_OVERLAY.path, s.ball.z), rotation: new Vec3(Math.PI / 2, 0, 0), scale: new Vec3(.26, .26, .14), color: '#c8e5d7', alpha: .7, unlit: true, noShadow: true });
                this.courtHistory = history;
                this.courtClip = t.clip;
                this.courtIndex = index;
            }
            m.push(...this.courtHistory);
            const last = frames[Math.floor((frames.length - 1) / 4) * 4];
            if (last && f.time > last.time && f.time - last.time <= .15)
                m.push(rod(new Vec3(last.root.x, COURT_OVERLAY.path, last.root.z), new Vec3(f.root.x, COURT_OVERLAY.path, f.root.z), '#b1ded0', .028, .62));
            for (let i = 1; i < trailFrames.length; i++) {
                const a = trailFrames[i - 1], b = trailFrames[i];
                if (a.ball && b.ball && b.time - a.time < .1)
                    m.push(rod(a.ball, b.ball, '#e6daa0', .018, .42));
            }
        }
        // Opaque surfaces preserve the silhouette. An annotation pass makes the
        // captured joint centres visible through clothing without displacing them.
        if (t.mode !== 'court') {
            const p = { ...f.pose, handL: f.pose.wristL ?? f.pose.handL, handR: f.pose.wristR ?? f.pose.handR };
            for (const [a, b] of LIMBS)
                m.push({ ...rod(p[a].clone().add(offset), p[b].clone().add(offset), '#a4ded0', .022, 1), overlay: true });
            for (const j of JOINT_KEYS) {
                const selected = j === FOCUS_KEYS[t.focus], size = selected ? .08 : .042;
                m.push({ kind: 'sphere', position: p[j].clone().add(offset), scale: new Vec3(size, size, size), color: selected ? '#ffe3a0' : '#cff2e5', unlit: true, noShadow: true, overlay: true });
            }
            const triple = jointTriplet(p, t.focus);
            if (triple) {
                const [a, v, b] = triple, u = Vec3.sub(a, v).normalize(), w = Vec3.sub(b, v).normalize();
                let prev = null;
                for (let i = 0; i <= 16; i++) {
                    const blend = Vec3.lerp(u, w, i / 16);
                    if (blend.len() < 1e-5)
                        continue;
                    const point = v.clone().add(blend.normalize().scale(.20)).add(offset);
                    if (prev)
                        m.push({ ...rod(prev, point, '#ffe3a0', .018), overlay: true });
                    prev = point;
                }
            }
            for (let i = Math.max(1, trailFrames.length - 16); i < trailFrames.length; i++)
                if (trailFrames[i].time - trailFrames[i - 1].time <= .15)
                    m.push(rod(trailFrames[i - 1].pose.racketCenter, trailFrames[i].pose.racketCenter, '#e8c889', .015, .20 + .35 * (i / trailFrames.length)));
        }
        return this.cached = m;
    }
    report() { return { active: this.active, kind: this.timeline?.clip.kind, mode: this.timeline?.mode, focus: this.timeline?.focus, time: this.timeline?.time, samples: this.timeline?.clip.frames.length, playing: this.timeline?.playing, frame: this.timeline?.frame?.time ?? null, interpolated: !!this.timeline?.frame?.interpolated, meshes: this.cached.length }; }
    dispose() { this.close(); this.layer.remove(); }
}
