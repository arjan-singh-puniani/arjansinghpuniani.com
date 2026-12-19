import { CHAMPIONSHIP_TUNING } from '../tennis/ChampionshipTuning.js';
import { COURT } from '../tennis/CourtGeometry.js';
import { Vec3, clamp } from '../rendering/Math3D.js';
import { demonstration } from './LabDemonstrations.js';
import { strokeReview, strokeChange, compareStroke, shotTrace } from './ServeSnapshots.js';
import { ballRideView, ballMapPoint, ballMapPath, ballMapBounds } from './BallRide.js';
import { ReplayTimeline, focusKey, measurementInfo, FOCUS_KEYS, JOINT_KEYS, LIMBS, MEASUREMENTS, jointTriplet, measurementRays, value, summary } from './MotionCapture.js';
const text = (node, value) => { if (node.textContent !== value)
    node.textContent = value; };
const svgNS = 'http://www.w3.org/2000/svg';
const STROKE_NAMES = { serve: 'Serve', swingForehand: 'Forehand', swingBackhand: 'Backhand', volley: 'Volley' };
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
    metricName = document.createElement('h3');
    definition = document.createElement('p');
    usefulness = document.createElement('p');
    annotation = document.createElement('p');
    courtGuide = document.createElement('section');
    shotNav = document.createElement('nav');
    comparison = document.createElement('section');
    shotName = document.createElement('p');
    previousShot = document.createElement('button');
    nextShot = document.createElement('button');
    contacts = [];
    selectedContact = -1;
    review = null;
    trace = null;
    showPath = true;
    shotOverview = document.createElement('section');
    pathMeshes = [];
    source = document.createElement('select');
    plot = document.createElementNS(svgNS, 'svg');
    plotPath = document.createElementNS(svgNS, 'path');
    plotMarker = document.createElementNS(svgNS, 'line');
    plotContact = document.createElementNS(svgNS, 'line');
    plotContactLabel = document.createElementNS(svgNS, 'text');
    plotNow = document.createElementNS(svgNS, 'circle');
    plotTitle = document.createElement('p');
    phase = document.createElement('p');
    plotTicks = [];
    plotStart = document.createElementNS(svgNS, 'text');
    plotEnd = document.createElementNS(svgNS, 'text');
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
    plotFrames = null;
    plotFocus = null;
    plotMin = 0;
    plotMax = 0;
    clips = new Map();
    prior = null;
    timeline = null;
    contactLens = false;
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
        sub.textContent = 'See what happened in the shot';
        identity.append(brand, sub);
        close.textContent = 'Return to club ↗';
        close.dataset.labAction = 'close';
        close.onclick = () => this.close();
        header.append(identity, close);
        this.panel.className = 'lab-panel';
        this.panel.setAttribute('aria-labelledby', 'labTitle');
        this.heading.id = 'labTitle';
        this.heading.textContent = 'Swing review';
        this.provenance.className = 'lab-provenance';
        const modes = document.createElement('div');
        modes.className = 'lab-modes';
        modes.setAttribute('role', 'group');
        modes.setAttribute('aria-label', 'Analysis view');
        for (const [id, title] of [['court', 'Footwork'], ['body', 'Swing'], ['combined', 'Both'], ['ball', 'Ball ride']]) {
            const b = document.createElement('button');
            b.textContent = title;
            b.title = id === 'ball' ? 'Travel with the recorded ball' : id === 'combined' ? 'Court and body together' : id === 'court' ? 'VectorCourt · court movement' : 'AnatomyMotion · body movement';
            b.dataset.mode = id;
            b.onclick = () => { if (!this.timeline)
                return; this.timeline.mode = id; const frames = this.viewFrames; this.timeline.seek(clamp(this.timeline.time, frames[0].time, frames.at(-1).time)); this.invalidate(); this.syncControls(); this.frameCamera(); this.refresh(); };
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
        this.shotNav.className = 'lab-shot-nav';
        this.shotNav.setAttribute('aria-label', 'Recorded shots');
        this.previousShot.textContent = 'Previous';
        this.previousShot.setAttribute('aria-label', 'Previous shot');
        this.previousShot.onclick = () => this.seekShot(-1);
        this.nextShot.textContent = 'Next';
        this.nextShot.setAttribute('aria-label', 'Next shot');
        this.nextShot.onclick = () => this.seekShot(1);
        this.shotNav.append(this.previousShot, this.shotName, this.nextShot);
        this.snapshots.className = 'lab-snapshots';
        this.snapshots.setAttribute('aria-label', 'Compare phases of this shot');
        this.snapshots.hidden = true;
        this.readout.className = 'lab-readout';
        this.readout.setAttribute('aria-label', 'Selected joint measurement');
        this.readout.setAttribute('aria-describedby', 'labDefinition labUse');
        const focus = document.createElement('div');
        focus.className = 'lab-focus';
        focus.setAttribute('role', 'group');
        focus.setAttribute('aria-label', 'Shot path or joint detail');
        const path = document.createElement('button');
        path.textContent = 'Shot path';
        path.dataset.labAction = 'path';
        path.onclick = () => { this.showPath = true; this.invalidate(); this.syncControls(); this.frameCamera(); this.refresh(); };
        focus.append(path);
        for (const j of ['knee', 'hip', 'ankle', 'shoulder', 'elbow']) {
            const b = document.createElement('button');
            b.dataset.joint = j;
            b.textContent = j;
            b.onclick = () => this.focus(j);
            focus.append(b);
        }
        this.plot.setAttribute('viewBox', '0 0 340 118');
        this.plot.setAttribute('role', 'img');
        this.plot.setAttribute('aria-label', 'Joint measurement over replay time');
        this.plotPath.setAttribute('fill', 'none');
        this.plotPath.setAttribute('stroke', '#e6c889');
        this.plotPath.setAttribute('stroke-width', '2');
        this.plotMarker.classList.add('lab-plot-cursor');
        this.plotMarker.setAttribute('y1', '12');
        this.plotMarker.setAttribute('y2', '84');
        this.plotMarker.setAttribute('stroke', '#9edbcc');
        this.plotMarker.setAttribute('stroke-width', '1.5');
        this.plot.append(this.plotMarker);
        for (let i = 0; i < 3; i++) {
            const line = document.createElementNS(svgNS, 'line'), tick = document.createElementNS(svgNS, 'text'), y = 12 + i * 36;
            line.setAttribute('x1', '40');
            line.setAttribute('x2', '328');
            line.setAttribute('y1', String(y));
            line.setAttribute('y2', String(y));
            line.setAttribute('class', 'lab-plot-grid');
            tick.setAttribute('x', '34');
            tick.setAttribute('y', String(y + 4));
            tick.setAttribute('text-anchor', 'end');
            this.plotTicks.push(tick);
            this.plot.append(line, tick);
        }
        for (const [label, x, anchor] of [[this.plotStart, 40, 'start'], [this.plotEnd, 328, 'end']]) {
            label.setAttribute('x', String(x));
            label.setAttribute('y', '108');
            label.setAttribute('text-anchor', anchor);
            this.plot.append(label);
        }
        this.plotContact.setAttribute('y1', '12');
        this.plotContact.setAttribute('y2', '84');
        this.plotContact.setAttribute('stroke', '#e6c889');
        this.plotContact.setAttribute('stroke-dasharray', '3 3');
        this.plotContactLabel.setAttribute('y', '9');
        this.plotContactLabel.setAttribute('text-anchor', 'middle');
        text(this.plotContactLabel, 'Contact · 0s');
        this.plot.append(this.plotContact, this.plotContactLabel);
        this.plotNow.setAttribute('r', '3');
        this.plotNow.setAttribute('fill', '#9edbcc');
        this.plot.append(this.plotPath, this.plotNow);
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
        note.textContent = 'Angles use the game character’s 3D joint positions. Rotating the view does not change them. Real-life movement and forces are not measured here.';
        this.metricName.className = 'lab-metric-name';
        this.definition.className = 'lab-definition';
        this.definition.id = 'labDefinition';
        this.usefulness.className = 'lab-use';
        this.usefulness.id = 'labUse';
        this.annotation.className = 'lab-annotation';
        this.annotation.setAttribute('aria-hidden', 'true');
        this.annotation.hidden = true;
        this.courtGuide.className = 'lab-court-guide';
        const courtHeading = document.createElement('h3'), courtText = document.createElement('p'), courtLegend = document.createElement('p');
        courtHeading.textContent = 'Where did you move?';
        courtText.textContent = 'Follow the mint route up to the replay time. Warmer patches contain more recorded positions. Look at where you recover after each shot.';
        courtLegend.textContent = 'Faint gold lines: ball flight. Gold rings: racket contacts. Mint rings: ball bounces. Distances use the club’s own units.';
        this.courtGuide.append(courtHeading, courtText, courtLegend);
        this.phase.className = 'lab-phase';
        const inspection = document.createElement('div');
        inspection.className = 'lab-orbit';
        inspection.append(this.lens, this.separation);
        const metrics = document.createElement('div');
        metrics.className = 'lab-metrics';
        metrics.append(this.metricName, this.readout, this.definition, this.usefulness, this.plotTitle, this.plot);
        this.comparison.className = 'lab-comparison';
        this.comparison.setAttribute('aria-label', 'Recorded stroke comparison');
        this.shotOverview.className = 'lab-shot-overview';
        const advanced = document.createElement('details'), advancedTitle = document.createElement('summary');
        advanced.className = 'lab-advanced';
        advancedTitle.textContent = 'Compare recorded players';
        advanced.append(advancedTitle, this.comparison);
        this.panel.append(this.heading, this.provenance, modes, this.shotNav, focus, this.snapshots, this.shotOverview, metrics, this.phase, this.courtGuide, this.journey, label, this.source, advanced, this.stats, inspection, orbit, record, products, note);
        this.transport.className = 'lab-transport';
        this.play.dataset.labAction = 'play';
        this.play.onclick = () => this.togglePlay();
        this.scrub.type = 'range';
        this.scrub.min = '0';
        this.scrub.max = '1000';
        this.scrub.step = '1';
        this.scrub.setAttribute('aria-label', 'Replay time');
        this.scrub.oninput = () => { if (!this.timeline)
            return; this.timeline.playing = false; const frames = this.viewFrames; this.timeline.seek(frames[0].time + (frames.at(-1).time - frames[0].time) * Number(this.scrub.value) / 1000); if (this.timeline.clip.kind === 'phone' && this.phone?.url) {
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
        this.layer.append(header, this.panel, this.annotation, this.videoBox, this.transport);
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
        this.showPath = true;
        this.clips.clear();
        for (const kind of ['gait', 'forehand', 'serve'])
            this.clips.set(kind, demonstration(kind, spec));
        if (recording && recording.frames.length > 2) {
            this.clips.set('championship', recording);
            const frames = recording.frames.flatMap(f => f.opponent ? [{ ...f.opponent, ball: f.ball, bounce: f.bounce, opponent: { ...f, opponent: undefined } }] : []);
            if (frames.length > 2 && frames.some(f => f.contact))
                this.clips.set('opponent', { name: `${frames[0].actorName ?? 'Opponent'} · recorded game motion`, kind: 'opponent', source: 'game-recording', frames });
        }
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
                this.syncControls();
                this.frameCamera();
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
        this.plotFrames = null;
        this.courtClip = null;
        this.courtHistory = [];
        this.snapshotCards = [];
        this.contacts = [];
        this.review = null;
        this.trace = null;
        this.pathMeshes = [];
        this.selectedContact = -1;
        this.snapshots.replaceChildren();
        this.snapshots.hidden = true;
        this.annotation.hidden = true;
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
        const mode = this.timeline?.mode ?? 'body', focus = this.timeline?.clip.kind === kind ? this.timeline.focus : kind === 'gait' ? 'knee' : 'elbow';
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
        this.panel.scrollTop = 0;
        text(this.courtGuide.querySelector('p'), kind === 'gait' ? 'Follow the mint line through the walking route. Warmer patches contain more recorded positions.' : 'Follow the mint route up to the replay time. Warmer patches contain more recorded positions. Look at where you recover after each shot.');
        this.contacts = clip.frames.filter(f => f.contact);
        this.selectedContact = -1;
        this.review = null;
        this.buildSnapshots(clip);
        if (this.timeline.mode === 'body' || this.timeline.mode === 'combined')
            this.timeline.seek(this.viewFrames[0].time);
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
        this.provenance.textContent = (clip.frames[0]?.actorName ? `${clip.frames[0].actorName} · ` : '') + (clip.source === 'phone-recording' ? 'In-game phone recording · game character data' : clip.source === 'game-recording' ? `${clip.kind === 'opponent' ? 'Opponent’s' : 'Your'} recorded game motion · not a technique score` : 'Simulated movement demo · game character data');
        const s = summary(clip);
        this.stats.textContent = `Whole recording · ${format(s.distance, 1)} club units travelled · ${s.contacts} ${clip.kind === 'opponent' ? 'opponent' : 'player'} racket contacts${s.cadence === null ? '' : ` · ${format(s.cadence)} steps/min · ${format(s.stride, 2)} u stride · stance L ${format(s.stance[0])}% / R ${format(s.stance[1])}% · footsteps: L mint / R gold`}`;
        this.invalidate();
        this.syncControls();
        this.frameCamera();
        this.refresh();
    }
    buildSnapshots(clip, contactTime) {
        this.review = strokeReview(clip, contactTime);
        this.buildShotPath(clip, contactTime);
        this.snapshots.replaceChildren();
        this.buildComparison(clip, contactTime);
        this.snapshotCards = (this.review?.snapshots ?? []).map(moment => {
            const button = document.createElement('button'), title = document.createElement('strong'), caption = document.createElement('small');
            title.textContent = moment.title;
            button.type = 'button';
            button.title = moment.caption;
            button.dataset.strokePhase = moment.phase;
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
                this.invalidate();
                this.syncControls();
                this.frameCamera();
                this.refresh();
            };
            this.snapshots.append(button);
            return { moment, button, caption };
        });
        this.snapshots.hidden = !this.snapshotCards.length;
    }
    buildShotPath(clip, contactTime) {
        const trace = this.trace = shotTrace(clip, contactTime);
        this.pathMeshes = [];
        this.shotOverview.replaceChildren();
        if (!trace)
            return;
        const { review, flight, facing, direction } = trace, contact = review.contact, point = contact.pose.racketCenter;
        const angle = (v) => v === null ? 'Not recorded' : Math.abs(v) < .5 ? 'Straight toward the net' : `${Math.abs(v).toFixed(0)}° ${v > 0 ? 'right' : 'left'} of straight`;
        const title = document.createElement('h3'), legend = document.createElement('p'), observations = document.createElement('dl'), note = document.createElement('p');
        title.textContent = 'Read the contact';
        legend.className = 'lab-shot-legend';
        for (const [name, color] of [['Racket travel', '#9edfcc'], ['String facing', '#ffffff'], ['Ball flight', '#f0cf82']]) {
            const label = document.createElement('span');
            label.textContent = name;
            label.style.setProperty('--trace-color', color);
            legend.append(label);
        }
        const bounce = trace.ending === 'bounce' ? flight.at(-1).ball : null;
        const landing = bounce ? Math.abs(bounce.z) > COURT.halfLength ? 'Beyond the baseline' : Math.abs(bounce.x - COURT.centerX) > COURT.singlesHalfWidth ? 'Outside the singles sideline' : bounce.z * contact.root.z > 0 ? 'Hitter’s side of the net' : 'Inside the opposite singles lines' : trace.ending === 'return' ? 'Returned before a bounce' : 'Not recorded';
        const rows = [['Ball exit · top view', angle(trace.exitAngle)], ['Strings · top view', angle(trace.faceAngle)], ['Racket through contact', trace.rise === null ? 'Not recorded' : Math.abs(trace.rise) < .1 ? 'Nearly level' : trace.rise > 0 ? 'Moving upward' : 'Moving downward'], ['First bounce', landing]];
        for (const [label, result] of rows) {
            const dt = document.createElement('dt'), dd = document.createElement('dd');
            dt.textContent = label;
            dd.textContent = result;
            observations.append(dt, dd);
        }
        note.textContent = `Left/right is viewed from behind the hitter. Full recorded paths are shown. ${clip.source === 'authored-demo' ? 'Simulated example.' : 'Captured game motion.'} Racket facing and ball exit are separate observations, not a real-life technique diagnosis.`;
        this.shotOverview.append(title, legend, observations, note);
        const line = (a, b, color, width = .025) => this.pathMeshes.push({ ...rod(a, b, color, width, .85), overlay: true });
        for (let i = 1; i < review.frames.length; i++)
            line(review.frames[i - 1].pose.racketCenter, review.frames[i].pose.racketCenter, '#9edfcc');
        for (let i = 1; i < flight.length; i++)
            line(flight[i - 1].ball, flight[i].ball, '#f0cf82', .022);
        const arrow = (dir, color) => { const end = point.clone().add(dir.clone().scale(.8)), side = Vec3.cross(dir, new Vec3(0, 1, 0)).normalize().scale(.10), back = end.clone().sub(dir.clone().scale(.18)); line(point, end, color, .035); line(end, back.clone().add(side), color, .035); line(end, back.clone().sub(side), color, .035); };
        arrow(facing, '#ffffff');
        if (direction)
            arrow(direction, '#f0cf82');
        this.pathMeshes.push({ kind: 'sphere', position: point, scale: new Vec3(.11, .11, .11), color: '#f0cf82', unlit: true, noShadow: true, overlay: true });
        if (trace.ending === 'bounce') {
            const b = flight.at(-1).ball;
            this.pathMeshes.push({ kind: 'torus', position: new Vec3(b.x, .025, b.z), rotation: new Vec3(Math.PI / 2, 0, 0), scale: new Vec3(.35, .35, .15), color: '#f0cf82', unlit: true, noShadow: true });
        }
    }
    buildComparison(clip, contactTime) {
        this.comparison.replaceChildren();
        const comparison = compareStroke(clip, contactTime);
        this.comparison.hidden = !comparison;
        if (!comparison)
            return;
        const title = document.createElement('h3'), source = document.createElement('p'), table = document.createElement('table'), caption = document.createElement('caption'), head = document.createElement('thead'), header = document.createElement('tr'), body = document.createElement('tbody'), insight = document.createElement('p'), help = document.createElement('details'), helpTitle = document.createElement('summary'), definitions = document.createElement('p');
        title.textContent = 'What happened in this shot';
        source.textContent = clip.source === 'authored-demo' ? 'Simulated practice example' : 'Captured game motion · contact-aligned comparison';
        caption.textContent = comparison.reference ? 'Same stroke; measurements come from the recorded characters.' : 'No matching stroke recorded yet; only observed values are shown.';
        for (const label of ['Measure', comparison.shot.contact.actorName ?? 'This shot', comparison.opponentName]) {
            const cell = document.createElement('th');
            cell.scope = 'col';
            cell.textContent = label;
            header.append(cell);
        }
        head.append(header);
        for (const row of comparison.rows) {
            const tr = document.createElement('tr'), label = document.createElement('th');
            label.scope = 'row';
            label.textContent = row.label;
            tr.append(label);
            for (const value of [row.own, row.other]) {
                const td = document.createElement('td');
                td.textContent = value;
                tr.append(td);
            }
            body.append(tr);
        }
        table.append(caption, head, body);
        insight.textContent = clip.source === 'authored-demo' ? 'This is the game’s authored movement, not a measurement extracted from athlete footage. Record a rally to compare actual game contacts.' : comparison.insight;
        helpTitle.textContent = 'What these measures mean';
        definitions.textContent = 'Preparation runs from the first recorded setup frame to contact. Reach compares shoulder-to-wrist distance with upper-arm plus forearm length; 100% means straight. Takeback width is the largest sideways hand distance from the shoulder midpoint, divided by shoulder width. Different incoming balls change these values; none is a technique grade.';
        help.append(helpTitle, definitions);
        this.comparison.append(title, source, table, insight, help);
        const target = clip.kind === 'opponent' ? 'championship' : 'opponent';
        if (comparison.opponentContact && this.clips.has(target)) {
            const button = document.createElement('button'), contact = comparison.reference?.contact ?? comparison.opponentContact;
            button.type = 'button';
            button.textContent = `View ${contact.actorName ?? 'opponent'}’s recorded ${STROKE_NAMES[contact.state]?.toLowerCase() ?? 'contact'}`;
            button.onclick = () => { this.load(target); this.timeline.seek(contact.time); this.timeline.playing = false; this.timeline.mode = 'body'; this.invalidate(); this.refresh(); this.frameCamera(); };
            this.comparison.append(button);
        }
    }
    seekShot(direction) {
        const t = this.timeline, contact = this.contacts[this.selectedContact + direction];
        if (!t || !contact)
            return;
        t.playing = false;
        t.seek(contact.time);
        if (t.clip.kind === 'phone' && this.phone?.url) {
            this.video.pause();
            this.video.currentTime = t.time;
        }
        this.invalidate();
        this.refresh();
        this.frameCamera();
    }
    focus(j) { if (!this.timeline)
        return; this.showPath = false; this.timeline.focus = j; this.invalidate(); this.syncControls(); this.frameCamera(); this.refresh(); }
    get viewFrames() {
        const t = this.timeline;
        return (t.mode === 'body' || t.mode === 'combined') && !(t.clip.kind === 'phone' && this.phone?.url) && this.review ? this.review.frames : t.clip.frames;
    }
    togglePlay() {
        const t = this.timeline;
        if (!t)
            return;
        if (t.clip.kind === 'phone' && this.phone?.url) {
            if (this.video.paused) {
                if (this.video.ended)
                    this.video.currentTime = t.start;
                void this.video.play().catch(() => { if (this.timeline)
                    this.timeline.playing = false; });
            }
            else
                this.video.pause();
        }
        else {
            const frames = this.viewFrames, start = frames[0].time, end = frames.at(-1).time;
            if (!t.playing && (frames !== t.clip.frames || t.time >= end))
                t.seek(start);
            t.playing = !t.playing && end > start;
        }
        this.invalidate();
        this.refresh();
    }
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
                const frames = this.viewFrames;
                this.timeline.seek(clamp(this.timeline.time + (e.key === 'ArrowLeft' ? -.1 : .1), frames[0].time, frames.at(-1).time));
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
        const ranked = Object.keys(FOCUS_KEYS).map(j => { const p = this.camera.project(f.pose[focusKey(f.pose, j)].clone().add(offset)); return { j, d: p.visible ? Math.hypot(p.x - x, p.y - y) : Infinity }; }).sort((a, b) => a.d - b.d);
        if (ranked[0]?.d < 30)
            this.focus(ranked[0].j);
    }
    invalidate() { this.renderKey = ''; }
    syncControls() {
        const path = this.showPath && !!this.trace;
        this.layer.classList.toggle('lab-shot-view', path);
        this.shotOverview.hidden = !path;
        this.panel.querySelector('[data-lab-action=path]').setAttribute('aria-pressed', String(path));
        this.panel.querySelector('[data-lab-action=path]').disabled = !this.trace;
        const ride = this.timeline?.mode === 'ball', court = this.timeline?.mode === 'court';
        this.layer.classList.toggle('lab-ball-ride', ride);
        this.layer.classList.toggle('lab-court-view', court);
        this.journey.hidden = !ride;
        this.courtGuide.hidden = !court && this.timeline?.mode !== 'combined';
        text(this.heading, court ? 'Footwork review' : ride ? 'Ball replay' : path ? 'Shot review' : 'Joint detail');
        for (const b of this.panel.querySelectorAll('[data-mode]'))
            b.setAttribute('aria-pressed', String(b.dataset.mode === this.timeline?.mode));
        for (const b of this.panel.querySelectorAll('[data-joint]'))
            b.setAttribute('aria-pressed', String(!path && b.dataset.joint === this.timeline?.focus));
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
            this.camera.projectionOffset.set(0, 0, 0);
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
        this.camera.projectionOffset.set(0, 0, 0);
        this.camera.fov = this.showPath && this.trace && t.mode !== 'court' ? 50 * Math.PI / 180 : this.prior?.fov ?? this.camera.fov;
        const bodyAzimuth = this.showPath && this.trace ? 2.95 : t.clip.kind === 'phone' ? 1.85 : 2.55;
        // View either baseline from inside the court, rather than through the perimeter wall.
        this.camera.desiredAzimuth = t.mode === 'court' ? Math.PI / 2 : f.root.z < 0 ? Math.PI - bodyAzimuth : bodyAzimuth;
        this.camera.desiredElevation = t.mode === 'court' ? 1.1 : this.showPath && this.trace ? .12 : .36;
        this.camera.desiredDistance = t.mode === 'court' ? (portrait ? 48 : 35) : t.clip.kind === 'phone' ? (t.mode === 'body' ? (portrait ? (tall ? 11 : 12) : 8) : (portrait ? (tall ? 13 : 14) : 10)) : t.mode === 'body' ? (portrait ? (tall ? 10 : 14) : 9) : (portrait ? (tall ? 14 : 18) : 13);
        if (t.mode === 'body' && (t.clip.kind === 'championship' || t.clip.kind === 'opponent'))
            this.camera.desiredDistance = portrait ? 9.5 : 8.5;
        if (this.showPath && this.trace && t.mode !== 'court')
            this.camera.desiredDistance = 5.5;
        this.bodyViewport = null;
        const frames = this.review?.frames ?? t.clip.frames, serve = frames.some(f => f.contact && f.state === 'serve');
        if (t.mode === 'court' && this.canvas.clientHeight > 0) {
            const height = this.canvas.clientHeight, width = this.canvas.clientWidth, panel = this.panel.getBoundingClientRect(), sidePanel = panel.left > width / 2;
            const top = this.layer.querySelector('header').getBoundingClientRect().bottom + 16, bottom = sidePanel ? this.transport.getBoundingClientRect().top - 16 : panel.top - 16;
            const right = sidePanel ? panel.left - 16 : width - 12, halfLens = Math.tan(this.camera.fov / 2);
            this.camera.desiredDistance = Math.max(2 * (COURT.baselineDepth + .4) / (2 * halfLens * this.camera.aspect * (right - 12) / width * .88), (2 * (COURT.doublesHalfWidth + .4) * Math.sin(1.1) + 2 * Math.cos(1.1)) / (2 * halfLens * (bottom - top) / height * .88));
            this.bodyViewport = { top, bottom, height, center: .35, shift: 1 - (right + 12) / width };
        }
        // Fit overhead action into the exposed canvas on desktop as well as above phone controls.
        if ((this.canvas.clientWidth <= 850 || t.mode === 'body' || serve) && this.canvas.clientHeight > 0 && t.mode !== 'court') {
            const height = this.canvas.clientHeight, panel = this.panel.getBoundingClientRect(), sidePanel = panel.left > this.canvas.clientWidth / 2;
            const top = this.layer.querySelector('header').getBoundingClientRect().bottom + 12, bottom = sidePanel ? this.transport.getBoundingClientRect().top - 16 : panel.top - 16;
            if (bottom > top) {
                const low = serve ? Math.min(...frames.flatMap(f => [f.pose.footL.y - f.root.y, f.pose.footR.y - f.root.y])) - .1 : 0;
                // An overhead snapshot must include the racket hoop and toss, not just the wrist landmark.
                const high = Math.max(...frames.map(f => Math.max(f.pose.head.y + .24, f.pose.handL.y + .1, f.pose.handR.y + .1, serve ? f.pose.racketCenter.y + .65 : 0, serve && f.state === 'serve' && f.ball ? f.ball.y + .1 : 0) - f.root.y));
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
        const review = this.timeline.mode === 'body' && (this.timeline.clip.kind === 'championship' || this.timeline.clip.kind === 'opponent');
        const shift = wide && !court ? 1.25 : 0;
        this.camera.desiredTarget.set(court ? 1 : f.root.x + Math.cos(this.camera.desiredAzimuth) * shift, court ? 0 : f.root.y + (portrait ? -.05 : 1.15) + (this.cameraBodyLift ?? 0) * (portrait ? .5 : .7) - (review ? (portrait ? .3 : .7) : 0), court ? 0 : f.root.z - Math.sin(this.camera.desiredAzimuth) * shift);
        if (this.bodyViewport) {
            const { top, bottom, height, center, shift } = this.bodyViewport;
            this.camera.projectionOffset.set(-shift, 1 - (top + bottom) / height, 0);
            this.camera.desiredTarget.set(court ? COURT.centerX : f.root.x, (court ? 0 : f.root.y) + center, court ? 0 : f.root.z);
        }
    }
    update(dt, reducedMotion) {
        if (!this.active || !this.timeline)
            return;
        this.reducedMotion = reducedMotion;
        const end = this.viewFrames.at(-1).time;
        if (this.timeline.clip.kind === 'phone' && this.phone?.url) {
            this.timeline.seek(this.video.currentTime);
            this.timeline.playing = !this.video.paused && !this.video.ended;
        }
        else
            this.timeline.update(dt, this.contactLens && !reducedMotion);
        if (this.timeline.time >= end && this.viewFrames !== this.timeline.clip.frames) {
            this.timeline.seek(end);
            this.timeline.playing = false;
        }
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
        this.comparison.hidden = t.mode === 'court' || t.mode === 'ball' || !this.review;
        if (t.mode === 'ball') {
            const point = f?.ball ? ballMapPoint(f.ball) : null;
            this.journeyBall.style.display = point ? '' : 'none';
            if (point) {
                this.journeyBall.setAttribute('cx', String(point.x));
                this.journeyBall.setAttribute('cy', String(point.y));
            }
            text(this.journeyStatus, !point ? 'No ball sample at this moment.' : this.reducedMotion ? 'Steady court view · reduced motion' : f?.contact ? 'Racket contact' : f?.bounce ? 'Court bounce' : 'Travelling with the ball · scrub to explore');
        }
        let nearest = this.selectedContact, distance = Infinity;
        const withinShot = this.review && t.time >= this.review.frames[0].time && t.time <= this.review.frames.at(-1).time;
        if (nearest < 0 || !withinShot)
            for (let i = 0; i < this.contacts.length; i++) {
                const d = Math.abs(this.contacts[i].time - t.time);
                if (d < distance) {
                    distance = d;
                    nearest = i;
                }
            }
        const selectionChanged = nearest !== this.selectedContact;
        if (selectionChanged) {
            this.selectedContact = nearest;
            this.buildSnapshots(t.clip, this.contacts[nearest]?.time);
            this.invalidate();
            this.syncControls();
            this.frameCamera();
        }
        const contact = this.contacts[nearest], frames = this.viewFrames, start = frames[0].time, end = frames.at(-1).time, shot = frames !== t.clip.frames;
        text(this.play, t.playing ? 'Pause' : shot ? 'Replay' : 'Play');
        this.play.disabled = end <= start;
        this.play.setAttribute('aria-label', t.playing ? 'Pause replay' : shot ? 'Replay selected shot' : 'Play recording');
        this.scrub.value = String(Math.round(1000 * (t.time - start) / Math.max(.001, end - start)));
        text(this.timeLabel, `${Math.max(0, t.time - start).toFixed(2)} / ${(end - start).toFixed(2)}s`);
        this.scrub.setAttribute('aria-valuetext', this.timeLabel.textContent ?? '');
        this.shotNav.hidden = !contact;
        this.previousShot.disabled = nearest <= 0;
        this.nextShot.disabled = nearest >= this.contacts.length - 1;
        text(this.shotName, contact ? `${STROKE_NAMES[contact.state] ?? 'Shot'} · ${nearest + 1} of ${this.contacts.length}` : '');
        const j = t.focus, info = f ? measurementInfo(f.pose, j) : MEASUREMENTS[j], unit = info.unit, v = f ? value(f, j) : null;
        text(this.metricName, info.name);
        text(this.definition, info.definition);
        if (this.readout.getAttribute('aria-label') !== info.name)
            this.readout.setAttribute('aria-label', info.name);
        text(this.readout, `${format(v, j === 'ankle' ? 2 : 0)}${v === null ? '' : unit}`);
        text(this.plotTitle, shot ? 'This shot · seconds from contact. Mint line = now.' : `${info.name} over the recording. Mint line = now.`);
        for (const card of this.snapshotCards) {
            card.button.setAttribute('aria-pressed', String(!t.playing && Math.abs(t.time - card.moment.frame.time) < .015));
            const offset = card.moment.frame.time - (contact?.time ?? 0);
            text(card.caption, `${this.showPath ? '' : `${format(value(card.moment.frame, j), j === 'ankle' ? 2 : 0)}${unit} · `}${offset > 0 ? '+' : ''}${offset.toFixed(2)}s`);
        }
        text(this.phase, !f ? 'No recorded sample at this time.' : contact && this.snapshotCards.length < 3 ? 'Part of this shot was not recorded. Missing phases are not filled in.' : t.clip.kind === 'gait' ? `Left foot: ${f.planted[0] ? 'planted' : 'moving'} · Right foot: ${f.planted[1] ? 'planted' : 'moving'}` : f.contact ? 'At ball–racket contact' : f.state === 'serve' ? 'Serve motion' : f.state.startsWith('swing') ? 'Stroke motion' : f.state === 'ready' ? 'Ready / recovery' : '');
        if (selectionChanged || this.plotFrames !== frames || this.plotFocus !== j)
            text(this.usefulness, t.clip.kind === 'gait' ? 'Follow changes through the walking cycle. Choose another joint to inspect a different part of the movement.' : strokeChange(this.review, j) ?? info.use);
        if (this.plotFrames !== frames || this.plotFocus !== j) {
            const values = frames.map(f => value(f, j)), finite = values.filter((v) => v !== null && Number.isFinite(v));
            const min = 0, max = j === 'ankle' ? Math.max(.2, ...finite) * 1.1 : 180, span = max - min;
            let path = '', gap = true;
            for (let i = 0; i < values.length; i++) {
                const v = values[i];
                if (v === null || !Number.isFinite(v)) {
                    gap = true;
                    continue;
                }
                const f = frames[i];
                if (i && f.time - frames[i - 1].time > .15)
                    gap = true;
                const x = 40 + 288 * (f.time - start) / Math.max(.001, end - start), y = 84 - 72 * (v - min) / span;
                path += `${gap ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)} `;
                gap = false;
            }
            if (this.plotPath.getAttribute('d') !== path)
                this.plotPath.setAttribute('d', path);
            this.plotTicks.forEach((tick, i) => text(tick, `${format(max * (1 - i / 2), j === 'ankle' ? 2 : 0)}${unit}`));
            const origin = shot && contact ? contact.time : start, stamp = (time) => `${time - origin > 0 ? '+' : ''}${(time - origin).toFixed(2)}s`;
            text(this.plotStart, stamp(start));
            text(this.plotEnd, stamp(end));
            this.plotContact.style.display = this.plotContactLabel.style.display = shot ? '' : 'none';
            if (shot && contact) {
                const x = String(40 + 288 * (contact.time - start) / Math.max(.001, end - start));
                this.plotContact.setAttribute('x1', x);
                this.plotContact.setAttribute('x2', x);
                this.plotContactLabel.setAttribute('x', x);
            }
            this.plotMin = min;
            this.plotMax = max;
            this.plotFrames = frames;
            this.plotFocus = j;
        }
        const x = String(40 + 288 * (t.time - start) / Math.max(.001, end - start));
        this.plotMarker.setAttribute('x1', x);
        this.plotMarker.setAttribute('x2', x);
        this.plotNow.style.display = v === null ? 'none' : '';
        this.plotNow.setAttribute('cx', x);
        this.plotNow.setAttribute('cy', String(84 - 72 * (v ?? 0) / this.plotMax));
        this.plot.setAttribute('aria-label', `${info.name}, horizontal axis ${this.plotStart.textContent} to ${this.plotEnd.textContent}${shot ? ' relative to contact' : ''}, vertical axis 0 to ${format(this.plotMax, 1)} ${unit}, current ${format(v, 1)}`);
        this.annotation.hidden = this.showPath && !!this.trace || !f || t.mode === 'court' || t.mode === 'ball';
        if (f && !this.annotation.hidden) {
            const point = this.camera.project(f.pose[focusKey(f.pose, j)].clone().add(this.rigOffset(this.reducedMotion)));
            this.annotation.hidden = !point.visible;
            text(this.annotation, `${info.name} · ${format(v, j === 'ankle' ? 2 : 0)}${unit}`);
            const right = this.canvas.clientWidth > 850 ? this.panel.getBoundingClientRect().left - 16 : this.canvas.clientWidth - 12;
            this.annotation.style.transform = `translate(${Math.round(clamp(point.x + 18, 12, Math.max(12, right - this.annotation.offsetWidth)))}px,${Math.round(clamp(point.y - 32, 72, this.canvas.clientHeight - 120))}px)`;
        }
    }
    meshes(reducedMotion) {
        const t = this.timeline, f = t?.frame;
        if (!this.active || !t || !f)
            return [];
        const offset = this.rigOffset(reducedMotion), key = `${f.time}/${t.mode}/${t.focus}/${this.showPath}/${this.selectedContact}/${offset.x.toFixed(4)}/${this.contactLens}/${reducedMotion}`;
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
            m.push({ kind: 'sphere', position: f.ball, scale: new Vec3(CHAMPIONSHIP_TUNING.ballVisualDiameter, CHAMPIONSHIP_TUNING.ballVisualDiameter, CHAMPIONSHIP_TUNING.ballVisualDiameter), color: '#fff078', unlit: true, noShadow: true });
        if (this.showPath && this.trace && t.mode !== 'court')
            m.push(...this.pathMeshes);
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
                        history.push(rod(new Vec3(frames[i - 4].root.x, COURT_OVERLAY.path, frames[i - 4].root.z), new Vec3(frames[i].root.x, COURT_OVERLAY.path, frames[i].root.z), '#c4f3df', .055, .95));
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
                m.push(rod(new Vec3(last.root.x, COURT_OVERLAY.path, last.root.z), new Vec3(f.root.x, COURT_OVERLAY.path, f.root.z), '#c4f3df', .055, .95));
            for (let i = 1; i < trailFrames.length; i++) {
                const a = trailFrames[i - 1], b = trailFrames[i];
                if (a.ball && b.ball && b.time - a.time < .1)
                    m.push(rod(a.ball, b.ball, '#e6daa0', .018, t.mode === 'court' ? .18 : .32));
            }
        }
        // Opaque surfaces preserve the silhouette. An annotation pass makes the
        // captured joint centres visible through clothing without displacing them.
        if (t.mode !== 'court' && (!this.showPath || !this.trace)) {
            const p = { ...f.pose, handL: f.pose.wristL ?? f.pose.handL, handR: f.pose.wristR ?? f.pose.handR };
            if (this.separateRig)
                for (const [a, b] of LIMBS)
                    m.push({ ...rod(p[a].clone().add(offset), p[b].clone().add(offset), '#a4ded0', .014, .4), overlay: true });
            const segments = jointTriplet(p, t.focus);
            for (const j of JOINT_KEYS) {
                if (!this.separateRig && j !== focusKey(p, t.focus) && !segments?.includes(p[j]))
                    continue;
                const selected = j === focusKey(p, t.focus), size = selected ? .08 : .042;
                m.push({ kind: 'sphere', position: p[j].clone().add(offset), scale: new Vec3(size, size, size), color: selected ? '#ffe3a0' : '#cff2e5', alpha: selected ? 1 : .55, unlit: true, noShadow: true, overlay: true });
            }
            if (segments) {
                const [a, v, b] = segments;
                for (const endpoint of [a, b])
                    m.push({ ...rod(v.clone().add(offset), endpoint.clone().add(offset), '#ffe3a0', .035), overlay: true });
            }
            if (t.focus === 'ankle')
                m.push({ ...rod(new Vec3(p.footR.x, 0, p.footR.z).add(offset), p.footR.clone().add(offset), '#ffe3a0', .025), overlay: true });
            const triple = measurementRays(p, t.focus);
            if (triple) {
                const [a, v, b] = triple, u = Vec3.sub(a, v).normalize(), w = Vec3.sub(b, v).normalize();
                let prev = null;
                if (t.focus === 'knee' || t.focus === 'elbow')
                    m.push({ ...rod(v.clone().add(offset), v.clone().add(u.clone().scale(.3)).add(offset), '#ffe3a0', .012, .8), overlay: true });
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
            if (this.separateRig)
                for (let i = Math.max(1, trailFrames.length - 16); i < trailFrames.length; i++)
                    if (trailFrames[i - 1].time >= (this.review?.frames[0].time ?? t.start) && trailFrames[i].time - trailFrames[i - 1].time <= .15)
                        m.push(rod(trailFrames[i - 1].pose.racketCenter, trailFrames[i].pose.racketCenter, '#e8c889', .015, .20 + .35 * (i / trailFrames.length)));
        }
        return this.cached = m;
    }
    report() { return { active: this.active, kind: this.timeline?.clip.kind, mode: this.timeline?.mode, focus: this.timeline?.focus, time: this.timeline?.time, samples: this.timeline?.clip.frames.length, playing: this.timeline?.playing, frame: this.timeline?.frame?.time ?? null, interpolated: !!this.timeline?.frame?.interpolated, meshes: this.cached.length }; }
    dispose() { this.close(); this.layer.remove(); }
}
