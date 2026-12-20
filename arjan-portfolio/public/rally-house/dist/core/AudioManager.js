import { tennisImpactSignal } from './TennisImpactSound.js';
import { footstepSignal } from './FootstepSound.js';
export class AudioManager {
    ctx;
    enabled = true;
    level = .65;
    noise;
    shoeBuffers = new Map();
    shoeVariant = 0;
    missCount = 0;
    lastMissReaction = -Infinity;
    missReaction;
    get volume() { return this.level; }
    set volume(value) { this.level = Math.max(0, Math.min(1, value)); if (!this.level)
        this.stopReaction(); }
    tennisMaterialBuffers = new Map();
    tennisVariant = 0;
    ambienceSource;
    ambienceGain;
    ambienceFilter;
    ambienceTick = 0;
    ambienceTarget = -1;
    /** Open the audio device behind loading, with no sources or sound until normal playback. */
    async prepare() {
        if (this.ctx)
            return;
        // WebKit can leave a redundant suspension pending until a user gesture.
        try {
            const c = new AudioContext();
            try {
                if (c.state === 'running')
                    await c.suspend();
                this.ctx = c;
            }
            catch {
                void c.close().catch(() => { });
            }
        }
        catch { }
    }
    unlock() { if (this.ctx?.state === 'suspended')
        void this.ctx.resume().catch(() => { }); }
    ensure() { if (!this.ctx)
        this.ctx = new AudioContext(); if (this.ctx.state === 'suspended')
        void this.ctx.resume().catch(() => { }); return this.ctx; }
    // A suspended audio clock cannot finish queued sources; discard stale effects until playback resumes.
    playbackContext() { const c = this.ensure(); return c.state === 'running' ? c : undefined; }
    getNoise() { const c = this.ensure(); if (this.noise)
        return this.noise; const b = c.createBuffer(1, Math.floor(c.sampleRate * .11), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++)
        d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); this.noise = b; return b; }
    tone(freq = 440, duration = .08, gain = .018, type = 'sine', detune = 0) { if (!this.enabled || this.volume <= 0)
        return; try {
        const c = this.playbackContext();
        if (!c)
            return;
        const o = c.createOscillator(), g = c.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, c.currentTime);
        o.detune.value = detune;
        g.gain.setValueAtTime(Math.max(.0001, gain * this.volume), c.currentTime);
        g.gain.exponentialRampToValueAtTime(.0001, c.currentTime + duration);
        o.connect(g).connect(c.destination);
        o.onended = () => { o.disconnect(); g.disconnect(); };
        o.start();
        o.stop(c.currentTime + duration + .02);
    }
    catch { } }
    noiseBurst(freq = 900, duration = .045, gain = .018, q = .9) { if (!this.enabled || this.volume <= 0)
        return; try {
        const c = this.playbackContext();
        if (!c)
            return;
        const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
        src.buffer = this.getNoise();
        f.type = 'bandpass';
        f.frequency.value = freq;
        f.Q.value = q;
        g.gain.setValueAtTime(Math.max(.0001, gain * this.volume), c.currentTime);
        g.gain.exponentialRampToValueAtTime(.0001, c.currentTime + duration);
        src.connect(f).connect(g).connect(c.destination);
        src.onended = () => { src.disconnect(); f.disconnect(); g.disconnect(); };
        src.start();
        src.stop(c.currentTime + duration + .01);
    }
    catch { } }
    /**
     * Maintain a very quiet, procedural interior bed once the browser has already
     * granted audio permission through a player gesture. It intentionally never
     * creates the AudioContext on its own, so simply opening Rally House remains
     * silent until the visitor interacts with it.
     */
    updateClubAmbience(dt, minutes, weather, championship = false) {
        if (!this.ctx)
            return;
        const c = this.ctx;
        if (c.state !== 'running')
            return;
        if (!this.ambienceSource) {
            const seconds = 2.6, length = Math.max(1, Math.floor(c.sampleRate * seconds));
            const buffer = c.createBuffer(1, length, c.sampleRate), data = buffer.getChannelData(0);
            let slow = 0;
            for (let i = 0; i < length; i++) {
                const white = Math.random() * 2 - 1;
                slow += (white - slow) * .015;
                data[i] = (slow * .62 + white * .08);
            }
            const source = c.createBufferSource(), filter = c.createBiquadFilter(), gain = c.createGain();
            source.buffer = buffer;
            source.loop = true;
            filter.type = 'lowpass';
            filter.frequency.value = 520;
            filter.Q.value = .45;
            gain.gain.value = .0001;
            source.connect(filter).connect(gain).connect(c.destination);
            source.start();
            this.ambienceSource = source;
            this.ambienceFilter = filter;
            this.ambienceGain = gain;
        }
        const hour = minutes / 60, evening = hour >= 17.5 || hour < 7 ? 1 : .35, rain = weather === 'rain' ? 1 : 0;
        const target = (!this.enabled || this.volume <= 0) ? 0 : (championship ? .002 : (.012 + evening * .006 + rain * .006)) * this.volume;
        if (Math.abs(target - this.ambienceTarget) > .00001) {
            this.ambienceGain?.gain.cancelScheduledValues(c.currentTime);
            this.ambienceGain?.gain.setTargetAtTime(target, c.currentTime, .45);
            this.ambienceTarget = target;
        }
        this.ambienceTick -= Math.max(0, dt);
        if (championship || !this.enabled || this.volume <= 0 || this.ambienceTick > 0)
            return;
        this.ambienceTick = 4.2 + Math.random() * 5.5;
        const r = Math.random();
        // Barely-there distant life: a cup, a floor/wood tick, or a soft fixture hum.
        if (r < .30)
            this.tone(760 + Math.random() * 180, .045, .0009, 'sine');
        else if (r < .52)
            this.tone(145 + Math.random() * 28, .055, .0010, 'triangle');
        else if (r < .68)
            this.noiseBurst(680, .055, .0007, .8);
    }
    stopAmbience() {
        if (this.ambienceSource) {
            this.ambienceSource.stop();
            this.ambienceSource.disconnect();
        }
        this.ambienceFilter?.disconnect();
        this.ambienceGain?.disconnect();
        this.ambienceSource = undefined;
        this.ambienceGain = undefined;
        this.ambienceFilter = undefined;
        this.ambienceTarget = -1;
    }
    dispose() { this.enabled = false; this.stopReaction(); this.stopAmbience(); if (this.ctx) {
        void this.ctx.close().catch(() => { });
        this.ctx = undefined;
    } this.tennisMaterialBuffers.clear(); this.shoeBuffers.clear(); this.noise = undefined; }
    machine() { this.tone(85, .24, .009, 'triangle'); this.noiseBurst(420, .10, .004, .6); }
    click() { this.tone(520, .055, .010); }
    paper() { this.noiseBurst(1250, .055, .005, 1.6); this.tone(610, .035, .004, 'sine'); }
    bounce() { this.tone(116 + Math.random() * 8, .034, .010, 'triangle'); this.noiseBurst(520 + Math.random() * 80, .030, .007); }
    hit(quality = 'clean', speed = 10) {
        if (quality === 'net') {
            this.net();
            return;
        }
        this.tennisImpact(quality, speed);
    }
    /** Cache three material variations per contact quality; power only changes the playback mix. */
    tennisMaterialBuffer(quality, variant) {
        const key = `${quality}:${variant}`;
        const cached = this.tennisMaterialBuffers.get(key)?.[0];
        if (cached)
            return cached;
        const c = this.ensure();
        const data = tennisImpactSignal(quality, variant, c.sampleRate);
        const buffer = c.createBuffer(1, data.length, c.sampleRate);
        buffer.getChannelData(0).set(data);
        this.tennisMaterialBuffers.set(key, [buffer]);
        return buffer;
    }
    /** Play the cached material strike at the authoritative racket-contact frame. */
    tennisImpact(quality = 'clean', speed = 10, shot = 'drive') {
        if (!this.enabled || this.volume <= 0)
            return;
        try {
            const c = this.playbackContext();
            if (!c)
                return;
            const variant = this.tennisVariant++ % 3;
            // Use the planned ball launch speed, so power changes the sound independently of timing quality.
            const strength = Math.max(0, Math.min(1, ((Number.isFinite(speed) ? speed : 10) - 4) / 14));
            const source = c.createBufferSource();
            const body = c.createBiquadFilter();
            const presence = c.createBiquadFilter();
            const gain = c.createGain();
            source.buffer = this.tennisMaterialBuffer(quality, variant);
            body.type = 'peaking';
            body.frequency.value = quality === 'frame' ? 260 : 185;
            body.Q.value = .7;
            body.gain.value = quality === 'frame' ? 0 : 1 + strength * 2.5;
            presence.type = 'highshelf';
            presence.frequency.value = 1800;
            presence.gain.value = -2 + strength * 5;
            // A lifted return keeps the ball's weight but softens the string-bed crack.
            if (shot === 'lob')
                presence.gain.value -= 3;
            const level = quality === 'perfect' ? .105 : quality === 'clean' ? .094 : quality === 'defensive' ? .074 : .057;
            gain.gain.setValueAtTime(level * (.55 + strength * .70) * this.volume, c.currentTime);
            source.connect(body).connect(presence).connect(gain).connect(c.destination);
            source.onended = () => { source.disconnect(); body.disconnect(); presence.disconnect(); gain.disconnect(); };
            source.start();
        }
        catch { }
    }
    net() { this.noiseBurst(390, .078, .011, .7); this.tone(92, .07, .007, 'triangle'); }
    shoe(surface, scuff = false, pan = 0, weight = 1) {
        if (!this.enabled || this.volume <= 0)
            return;
        try {
            const c = this.playbackContext();
            if (!c)
                return;
            const variant = this.shoeVariant++ % 3, key = `${surface}:${scuff}:${variant}`;
            let buffer = this.shoeBuffers.get(key);
            if (!buffer) {
                const data = footstepSignal(surface, scuff, variant, c.sampleRate);
                buffer = c.createBuffer(1, data.length, c.sampleRate);
                buffer.getChannelData(0).set(data);
                this.shoeBuffers.set(key, buffer);
            }
            const source = c.createBufferSource(), gain = c.createGain(), position = c.createStereoPanner();
            source.buffer = buffer;
            position.pan.value = Math.max(-.8, Math.min(.8, pan));
            gain.gain.value = (surface === 'court' ? .050 : .022) * this.volume * Math.max(0, Math.min(1, weight));
            source.connect(gain).connect(position).connect(c.destination);
            source.onended = () => { source.disconnect(); gain.disconnect(); position.disconnect(); };
            source.start();
        }
        catch { }
    }
    /** A quiet original racket tap acknowledges a miss without competing with live contact. */
    opponentMiss() {
        const now = performance.now();
        if (++this.missCount % 3 !== 1 || now - this.lastMissReaction < 8000)
            return false;
        this.lastMissReaction = now;
        this.stopReaction();
        const c = this.ctx;
        // Never queue a reaction while audio is suspended; the caption can still appear immediately.
        if (this.enabled && this.volume > 0 && c?.state === 'running') {
            try {
                const source = c.createBufferSource(), gain = c.createGain();
                source.buffer = this.tennisMaterialBuffer('frame', 0);
                gain.gain.value = this.volume * .035;
                source.connect(gain).connect(c.destination);
                this.missReaction = { source, gain };
                source.onended = () => { source.disconnect(); gain.disconnect(); if (this.missReaction?.source === source)
                    this.missReaction = undefined; };
                source.start();
            }
            catch { }
        }
        return true;
    }
    stopReaction() { if (this.missReaction) {
        const { source, gain } = this.missReaction;
        this.missReaction = undefined;
        source.onended = null;
        try {
            source.stop();
        }
        catch { }
        source.disconnect();
        gain.disconnect();
    } }
    cup() { this.tone(1060, .035, .0045, 'sine'); this.tone(790, .028, .0028, 'sine'); }
    deskBell() { this.tone(1240, .055, .0065, 'sine'); this.tone(1860, .075, .0038, 'sine'); setTimeout(() => this.tone(930, .10, .0022, 'sine'), 18); }
    fabric() { this.noiseBurst(340, .075, .0038, .55); this.noiseBurst(980, .032, .0019, .85); }
    woodTap() { this.tone(172, .045, .0055, 'triangle'); this.noiseBurst(720, .022, .0038, 1.1); }
    door() { this.noiseBurst(310, .09, .004, .55); this.tone(138, .07, .0025, 'triangle'); }
    stringing() { this.tone(940, .045, .004, 'triangle'); setTimeout(() => this.tone(1160, .035, .003, 'triangle'), 45); }
    watering() { this.noiseBurst(750, .10, .003, .5); }
    /** Short original object notes, placed across the visible room; every transient node disconnects. */
    objectNote(kind, pan, variant = 0) {
        if (!this.enabled || this.volume <= 0)
            return;
        try {
            const c = this.playbackContext();
            if (!c)
                return;
            const p = c.createStereoPanner();
            p.pan.value = pan;
            p.connect(c.destination);
            const notes = kind === 'bell' ? [1240, 1860, 930] : kind === 'clock' ? [380, 510, 290] : [850 + Math.abs(variant % 3) * 75, 1130];
            let remaining = notes.length;
            notes.forEach((freq, i) => {
                const o = c.createOscillator(), g = c.createGain(), at = c.currentTime + i * (kind === 'clock' ? .11 : .025), duration = kind === 'bell' ? .16 : .10;
                o.type = kind === 'bell' ? 'sine' : 'triangle';
                o.frequency.value = freq;
                g.gain.setValueAtTime(.004 * this.volume, at);
                g.gain.exponentialRampToValueAtTime(.0001, at + duration);
                o.connect(g).connect(p);
                o.onended = () => { o.disconnect(); g.disconnect(); if (--remaining === 0)
                    p.disconnect(); };
                o.start(at);
                o.stop(at + duration + .01);
            });
        }
        catch { }
    }
    chuckle() { this.tone(230, .055, .002, 'triangle'); setTimeout(() => this.tone(270, .07, .0015, 'triangle'), 90); }
    success() { this.tone(660, .08, .013); setTimeout(() => this.tone(880, .10, .011), 70); }
}
