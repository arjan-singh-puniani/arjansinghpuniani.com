import { CHAMPIONSHIP_TUNING } from '../tennis/ChampionshipTuning.js';
// Identical text must not create new DOM nodes on every rendered frame.
const text = (node, value) => { if (node.textContent !== value)
    node.textContent = value; };
/**
 * Presentation-only overlay for Championship Mode.
 * Game state stays in ChampionshipController and InteractiveMatchSystem.
 */
export class ChampionshipHUD {
    input;
    actions;
    root;
    score;
    scoreRows = [];
    scoreContext;
    message;
    results;
    resultTitle;
    resultSummary;
    rematchButton;
    returnButton;
    touchPad;
    swingButton;
    lobButton;
    shotControl;
    shotLabel;
    shotDetail;
    shotMeter;
    nextObjective;
    controlsHint;
    pauseButton;
    pausePanel;
    resumeButton;
    soundButton;
    motionButton;
    reviewButtons = [];
    paused = false;
    exitButton;
    pointerId = null;
    constructor(input, actions) {
        this.input = input;
        this.actions = actions;
        this.root = document.createElement('div');
        this.root.className = 'championshipHud';
        this.root.hidden = true;
        this.score = document.createElement('div');
        this.score.className = 'championshipScore glass';
        this.score.setAttribute('aria-live', 'polite');
        // Keep names, points and the serving marker together so the score reads at a glance.
        for (let i = 0; i < 2; i++) {
            const row = document.createElement('div');
            row.className = 'championshipScoreRow';
            const server = document.createElement('span');
            server.className = 'championshipServer';
            server.setAttribute('role', 'img');
            server.setAttribute('aria-label', 'Serving');
            server.title = 'Serving';
            const name = document.createElement('span');
            name.className = 'championshipPlayerName';
            const points = document.createElement('strong');
            row.append(server, name, points);
            this.score.append(row);
            this.scoreRows.push({ name, points, server });
        }
        this.scoreContext = document.createElement('small');
        this.score.append(this.scoreContext);
        this.message = document.createElement('div');
        this.message.className = 'championshipMessage';
        this.message.setAttribute('aria-live', 'polite');
        this.results = document.createElement('div');
        this.results.className = 'championshipResults glass';
        this.results.hidden = true;
        this.resultTitle = document.createElement('strong');
        this.resultTitle.textContent = 'Match complete';
        this.resultSummary = document.createElement('p');
        this.resultSummary.className = 'championshipResultSummary';
        this.nextObjective = document.createElement('p');
        this.nextObjective.className = 'championshipNext';
        this.rematchButton = document.createElement('button');
        this.rematchButton.className = 'championshipPrimary';
        this.rematchButton.textContent = 'Rematch';
        this.rematchButton.onclick = () => this.actions.onRematch();
        this.returnButton = document.createElement('button');
        this.returnButton.textContent = 'Return to Club';
        this.returnButton.onclick = () => this.actions.onReturnToClub();
        this.exitButton = document.createElement('button');
        this.exitButton.className = 'championshipExit';
        this.exitButton.textContent = 'Exit match';
        this.exitButton.setAttribute('aria-label', 'Return to Club');
        this.exitButton.onclick = () => this.actions.onReturnToClub();
        this.root.append(this.exitButton);
        this.pauseButton = document.createElement('button');
        this.pauseButton.className = 'championshipPause';
        this.pauseButton.textContent = 'Pause match';
        this.pauseButton.onclick = () => this.actions.onTogglePause();
        this.pausePanel = document.createElement('div');
        this.pausePanel.className = 'championshipPausePanel glass';
        this.pausePanel.hidden = true;
        this.pausePanel.setAttribute('role', 'region');
        this.pausePanel.setAttribute('aria-label', 'Match paused');
        const pauseTitle = document.createElement('strong');
        pauseTitle.textContent = 'Take your time.';
        const pauseCopy = document.createElement('p');
        pauseCopy.textContent = 'The point is waiting. Resume when you’re ready.';
        const pauseActions = document.createElement('div');
        pauseActions.className = 'championshipPauseActions';
        this.resumeButton = document.createElement('button');
        this.resumeButton.textContent = 'Resume match';
        this.resumeButton.onclick = () => this.actions.onTogglePause();
        const pausedExit = document.createElement('button');
        pausedExit.className = 'championshipPausedExit';
        pausedExit.textContent = 'Return to Club';
        pausedExit.onclick = () => this.actions.onReturnToClub();
        pauseActions.append(this.resumeButton, pausedExit);
        this.soundButton = document.createElement('button');
        this.soundButton.textContent = 'Sound: on';
        this.soundButton.setAttribute('aria-label', 'Sound');
        this.soundButton.onclick = () => this.actions.onToggleSound();
        this.motionButton = document.createElement('button');
        this.motionButton.textContent = 'Reduced motion';
        this.motionButton.onclick = () => this.actions.onToggleMotion();
        this.pausePanel.append(pauseTitle, pauseCopy, pauseActions, this.soundButton, this.motionButton);
        this.results.append(this.resultTitle, this.resultSummary, this.rematchButton, this.returnButton);
        this.results.append(this.nextObjective);
        for (const parent of [this.score, this.pausePanel, this.results]) {
            const review = document.createElement('button');
            review.className = 'championshipReview';
            if (parent === this.score)
                review.classList.add('championshipQuickReview');
            review.textContent = 'Analyze last swing';
            review.hidden = true;
            review.title = 'Pause the match and inspect your most recent racket contact';
            review.onclick = () => this.actions.onAnalyze();
            parent.append(review);
            this.reviewButtons.push(review);
        }
        this.touchPad = document.createElement('div');
        this.touchPad.className = 'championshipTouchPad';
        this.touchPad.setAttribute('aria-label', 'Move player; hold sideways before Swing for pace, sharper angle and topspin');
        const thumb = document.createElement('span');
        thumb.className = 'championshipThumb';
        thumb.setAttribute('aria-hidden', 'true');
        this.touchPad.append(thumb);
        this.swingButton = document.createElement('button');
        this.swingButton.className = 'championshipSwing';
        this.swingButton.textContent = 'SWING';
        this.swingButton.setAttribute('aria-label', 'Swing racket');
        this.swingButton.title = 'Space · Serve, drive or volley the ball';
        this.swingButton.addEventListener('pointerdown', (event) => {
            event.preventDefault();
            this.input.queueSwing();
        });
        this.lobButton = document.createElement('button');
        this.lobButton.className = 'championshipLob';
        this.lobButton.textContent = 'LOB';
        this.lobButton.setAttribute('aria-label', 'Lob — high shot for recovery');
        this.lobButton.title = 'Q · A high, slower return gives you time to recover';
        this.lobButton.addEventListener('pointerdown', event => { event.preventDefault(); this.input.queueSwing('lob'); });
        this.lobButton.addEventListener('click', event => { if (event.detail === 0)
            this.input.queueSwing('lob'); });
        this.shotControl = document.createElement('div');
        this.shotControl.className = 'championshipShotControl';
        this.shotControl.hidden = true;
        this.shotLabel = document.createElement('strong');
        this.shotDetail = document.createElement('span');
        this.shotMeter = document.createElement('meter');
        this.shotMeter.min = 0;
        this.shotMeter.max = 1;
        this.shotMeter.value = 0;
        this.shotMeter.setAttribute('aria-label', 'Directional hold');
        this.shotControl.append(this.shotLabel, this.shotMeter, this.shotDetail);
        this.controlsHint = document.createElement('div');
        this.controlsHint.className = 'championshipControlsHint';
        this.controlsHint.textContent = 'WASD / arrows move · Space hit · Q lob';
        this.swingButton.addEventListener('click', event => { if (event.detail === 0)
            this.input.queueSwing(); });
        this.bindTouchPad();
        this.root.append(this.score, this.message, this.results, this.touchPad, this.swingButton, this.lobButton, this.shotControl, this.controlsHint, this.pauseButton, this.pausePanel);
        document.getElementById('app')?.append(this.root);
    }
    show() {
        this.root.hidden = false;
    }
    hide() {
        this.root.hidden = true;
        this.results.hidden = true;
        this.shotControl.hidden = true;
        this.resetTouch();
        this.paused = false;
        this.pausePanel.hidden = true;
    }
    /** Release capture and intent as one boundary; late events cannot restart it. */
    resetTouch() {
        const pointer = this.pointerId;
        this.pointerId = null;
        if (pointer !== null && this.touchPad.hasPointerCapture(pointer)) {
            this.touchPad.releasePointerCapture(pointer);
        }
        this.input.setTouchMovement(0, 0);
        this.touchPad.style.setProperty('--thumb-x', '0px');
        this.touchPad.style.setProperty('--thumb-y', '0px');
        this.touchPad.classList.remove('is-held');
    }
    render(snapshot, playerName, opponentName, cue = 'none', reducedMotion = false, paused = false, muted = false, canReview = false, lesson = { returns: 0, lobs: 0, lastShot: 'drive' }, control = null) {
        if (snapshot.phase === 'inactive') {
            // The challenge walk belongs to the dollhouse. Keep the sports HUD out
            // of the way until the camera actually begins its transformation.
            this.hide();
            return;
        }
        this.show();
        this.controlsHint.hidden = snapshot.phase === 'matchResult';
        this.exitButton.hidden = snapshot.phase === 'matchResult' || paused;
        this.root.dataset.phase = snapshot.phase;
        this.root.dataset.cue = !paused && this.gameplayPhase(snapshot.phase) ? cue : 'none';
        const serving = snapshot.phase === 'serving' && snapshot.server === 'player';
        this.touchPad.dataset.label = serving ? 'AIM' : 'MOVE';
        text(this.swingButton, cue === 'queued' ? 'READY' : serving && cue !== 'serving' ? 'SERVE' : 'SWING');
        this.root.dataset.motion = reducedMotion ? 'reduced' : 'full';
        this.root.dataset.paused = String(paused);
        this.pauseButton.hidden = paused || snapshot.phase === 'exiting' || snapshot.phase === 'matchResult';
        this.pausePanel.hidden = !paused;
        for (const button of this.reviewButtons)
            button.hidden = !canReview || (button.classList.contains('championshipQuickReview') && (paused || !['pointResult', 'serving'].includes(snapshot.phase)));
        text(this.soundButton, muted ? 'Sound: off' : 'Sound: on');
        this.soundButton.setAttribute('aria-pressed', String(!muted));
        this.motionButton.setAttribute('aria-pressed', String(reducedMotion));
        if (paused && !this.paused && document.hasFocus())
            this.resumeButton.focus({ preventScroll: true });
        this.paused = paused;
        if (paused || !this.gameplayPhase(snapshot.phase) || !this.input.enabled)
            this.resetTouch();
        for (let i = 0; i < 2; i++) {
            const side = i === 0 ? 'player' : 'opponent', row = this.scoreRows[i], name = i === 0 ? playerName : opponentName;
            text(row.name, name);
            row.name.title = name;
            text(row.points, String(snapshot.score[side]));
            row.server.hidden = snapshot.server !== side || snapshot.phase === 'matchResult';
        }
        const { player, opponent } = snapshot.score, { pointsToWin, winBy } = CHAMPIONSHIP_TUNING;
        const playerMatchPoint = player + 1 >= pointsToWin && player + 1 - opponent >= winBy;
        const opponentMatchPoint = opponent + 1 >= pointsToWin && opponent + 1 - player >= winBy;
        const matchPoint = playerMatchPoint ? 'Your match point' : opponentMatchPoint ? `${opponentName}’s match point` : '';
        const call = snapshot.lastPoint && (snapshot.phase === 'pointResult' || snapshot.phase === 'serving' || snapshot.phase === 'matchResult') ? this.pointCall(snapshot.lastPoint, opponentName) : '';
        const serveGuide = snapshot.phase === 'serving' ? (snapshot.server === 'player' ? (cue === 'serving' ? 'Serving' : matchMedia('(pointer:coarse)').matches ? 'Your serve · Tap Serve' : 'Your serve · A / D aim · Space') : opponentName + ' serving') : '';
        const scoreContext = snapshot.phase === 'matchResult' ? call || 'Match complete' : call ? call + (matchPoint ? '\n' + matchPoint : '') : matchPoint || `First to ${pointsToWin} · Win by ${winBy}`;
        text(this.scoreContext, scoreContext + (serveGuide ? '\n' + serveGuide : ''));
        const message = paused || snapshot.phase === 'pointResult' || serveGuide ? '' : this.messageFor(snapshot, cue, opponentName);
        text(this.message, !paused && (cue === 'sweet' || cue === 'nice' || cue === 'saved') && lesson.lastShot === 'lob' ? 'LOB · RECOVER' : message);
        const showResults = snapshot.phase === 'matchResult';
        this.results.hidden = !showResults;
        if (showResults) {
            const playerWon = snapshot.score.player > snapshot.score.opponent;
            text(this.resultTitle, playerWon ? 'YOU WIN' : `${opponentName.toUpperCase()} WINS`);
            text(this.resultSummary, `${snapshot.score.player} – ${snapshot.score.opponent}  ·  Best rally ${snapshot.bestRally}  ·  +${CHAMPIONSHIP_TUNING.completionFunds} club funds`);
            text(this.nextObjective, `Back at the club, see what ${opponentName} does next. Or play another match${lesson.lobs ? '' : ' and try a lob'}.`);
        }
        this.touchPad.hidden = paused || !this.gameplayPhase(snapshot.phase);
        this.swingButton.hidden = paused || !this.gameplayPhase(snapshot.phase);
        this.swingButton.disabled = !this.input.enabled;
        this.lobButton.hidden = paused || snapshot.phase !== 'rally';
        this.lobButton.disabled = !this.input.enabled;
        this.controlsHint.hidden ||= paused;
        const hideControl = paused || snapshot.phase !== 'rally' || !this.input.enabled || !control;
        if (this.shotControl.hidden !== hideControl)
            this.shotControl.hidden = hideControl;
        if (!this.shotControl.hidden && control) {
            const direction = control.direction === 'auto' ? 'Auto aim' : control.direction === 'left' ? 'Left' : 'Right';
            text(this.shotLabel, control.shot === 'lob' ? 'Lob' : direction + ' drive');
            text(this.shotDetail, control.locked ? 'Locked in' : control.amount >= .98 ? 'Pace + angle' : control.amount > 0 ? 'Building drive' : 'Hold sideways to shape');
            if (this.shotControl.dataset.locked !== String(control.locked))
                this.shotControl.dataset.locked = String(control.locked);
            // Avoid invalidating WebKit's native meter layout on unchanged frames.
            const hideMeter = control.shot === 'lob';
            if (this.shotMeter.hidden !== hideMeter)
                this.shotMeter.hidden = hideMeter;
            // Five-percent steps keep the feedback responsive without rewriting the DOM every frame.
            const amount = Math.round(control.amount * 20) / 20;
            if (this.shotMeter.value !== amount)
                this.shotMeter.value = amount;
        }
    }
    gameplayPhase(phase) {
        return phase === 'serving' || phase === 'rally';
    }
    pointCall(point, opponentName) {
        const loser = point.winner === 'player' ? opponentName : 'You';
        let why;
        switch (point.reason) {
            case 'net':
                why = `${loser} hit the net`;
                break;
            case 'wide':
                why = `${loser} hit outside the singles line`;
                break;
            case 'long':
                why = `${loser} hit past the baseline`;
                break;
            case 'doubleBounce':
                why = 'Ball bounced twice';
                break;
            case 'miss':
                why = 'Ball not returned';
                break;
            default: why = 'Unreturned shot';
        }
        return `${point.winner === 'player' ? 'Your' : opponentName + '’s'} point · ${why}`;
    }
    messageFor(snapshot, cue, opponentName) {
        const phase = snapshot.phase;
        if (phase === 'intro')
            return '';
        if (phase === 'challenge')
            return 'Walking to court';
        if (phase === 'ready')
            return 'Ready';
        if (phase === 'serving') {
            if (cue === 'serving')
                return 'SERVING';
            return snapshot.server === 'player' ? (matchMedia('(pointer:coarse)').matches ? 'Place the marker · Tap Serve' : 'A / D TO AIM · SPACE TO SERVE') : 'WATCH THE BALL';
        }
        if (phase === 'rally') {
            if (cue === 'queued')
                return 'READY TO RETURN';
            if (cue === 'sweet')
                return 'SWEET SPOT!';
            if (cue === 'nice')
                return 'NICE RETURN';
            if (cue === 'saved')
                return 'SAVED · RECOVER';
            if (cue === 'swing')
                return 'SWING · EARLY IS OK';
            return '';
        }
        if (phase === 'pointResult') {
            const point = snapshot.lastPoint;
            if (!point)
                return '';
            return this.pointCall(point, opponentName);
        }
        if (phase === 'matchResult')
            return '';
        return '';
    }
    bindTouchPad() {
        const update = (event) => {
            const bounds = this.touchPad.getBoundingClientRect();
            const centerX = bounds.left + bounds.width / 2;
            const centerY = bounds.top + bounds.height / 2;
            const radius = Math.max(1, Math.min(bounds.width, bounds.height) / 2);
            const x = (event.clientX - centerX) / radius, y = (event.clientY - centerY) / radius;
            const length = Math.hypot(x, y), scale = Math.max(1, length);
            // The thumb shows the same circular range as movement; a small neutral zone prevents drift.
            const strength = Math.max(0, (Math.min(1, length) - .12) / .88);
            this.input.setTouchMovement(length ? x / length * strength : 0, length ? y / length * strength : 0);
            this.touchPad.style.setProperty('--thumb-x', `${x / scale * radius * .55}px`);
            this.touchPad.style.setProperty('--thumb-y', `${y / scale * radius * .55}px`);
            this.touchPad.classList.add('is-held');
        };
        this.touchPad.addEventListener('pointerdown', (event) => {
            if (!this.input.enabled || this.pointerId !== null || event.button !== 0)
                return;
            event.preventDefault();
            this.pointerId = event.pointerId;
            this.touchPad.setPointerCapture(event.pointerId);
            update(event);
        });
        this.touchPad.addEventListener('pointermove', (event) => {
            if (this.pointerId !== event.pointerId)
                return;
            if (!this.input.enabled) {
                this.resetTouch();
                return;
            }
            event.preventDefault();
            update(event);
        });
        const release = (event) => {
            if (this.pointerId !== event.pointerId)
                return;
            this.resetTouch();
        };
        this.touchPad.addEventListener('pointerup', release);
        this.touchPad.addEventListener('pointercancel', release);
        this.touchPad.addEventListener('lostpointercapture', release);
    }
}
