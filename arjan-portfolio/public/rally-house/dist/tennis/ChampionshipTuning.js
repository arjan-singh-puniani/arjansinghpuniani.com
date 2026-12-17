/**
 * Central tuning values for Championship Mode.
 *
 * Keep numbers that directly change game feel here rather than scattering them
 * through Game.ts or the match state machine. That makes playtesting changes
 * deliberate, reviewable, and easy to revert.
 */
export const CHAMPIONSHIP_TUNING = {
    completionFunds: 30,
    approachSpeedScale: 2.5,
    introSeconds: .95,
    readySeconds: .28,
    pointResultSeconds: 1.05,
    pointReactionSeconds: .32,
    exitSeconds: 0.85,
    /** Compact tiebreak-style format: first to 7, win by 2. */
    pointsToWin: 7,
    winBy: 2,
    /**
     * Input windows are intentionally forgiving. These are controller-level
     * numbers only; physical racket/ball contact remains authoritative in the
     * interactive tennis system.
     */
    // A generous input buffer lets an intentional early press survive until the
    // ball actually enters a hittable window. The racket/ball geometry below is
    // still authoritative, so this improves feel without creating phantom hits.
    swingBufferSeconds: 1.1,
    // Player accuracy belongs to the player, never to the opposing character's tactics.
    playerPlacementSpread: .85,
    perfectWindowSeconds: 0.15,
    cleanWindowSeconds: 0.42,
    defensiveWindowSeconds: 0.85,
    /**
     * Court steering is filtered before it reaches Character.moveOnCourt.
     * Acceleration stays quick enough for arcade tennis, while release and
     * direction changes have very little inertia; an arcade player can chase a ball immediately.
     */
    movementAcceleration: 26,
    movementDeceleration: 36,
    movementReverseSharpness: 62,
    playerMinCourtSpeedScale: 0.08,
    playerMaxCourtSpeedScale: 1.8,
    /**
     * First-rally readability. Early opponent balls deliberately arrive slower
     * and closer to the player so the game teaches contact before difficulty.
     */
    assistContacts: 5,
    assistOpponentFlightSeconds: 1.14,
    assistOpponentServeFlightSeconds: 1.24,
    assistOpponentSpread: 0.28,
    assistPlayerReturnReach: 2.85,
    playerReturnReach: 1.45,
    /** Early presses stay buffered until the stroke can meet the natural arrival. */
    returnEarlyLeadSeconds: 0.05,
    returnLateGraceSeconds: 0.065,
    /** Cue the buffered intention before the bounce; contact still waits for legality. */
    returnCueLeadSeconds: 0.65,
    opponentServeReadSeconds: 0.3,
    /** Bring the court above the thumb controls; projected corners are checked at phone sizes. */
    portraitCameraDistance: 21,
    portraitCameraElevation: 0.65,
    portraitCameraFovDegrees: 48,
    /** Presentation scale for the championship ball and its locator. */
    ballVisualDiameter: 0.14,
    /** A livelier rebound, without changing flight targets or horizontal pace. */
    ballRestitution: 0.64,
    ballHaloDiameter: 0.23,
    /** A quiet incoming landing cue keeps the player's attention on the court. */
    landingCueOpacity: 0.46,
    landingCueScale: 1.25,
};
/** Contact stays continuous; audio, strings and camera carry the impact feedback. */
export const CHAMPIONSHIP_CONTACT_FEEL = {
    perfect: { hold: 0, dwell: .008, camera: 1.35, flare: 1.65, duration: .24 },
    clean: { hold: 0, dwell: .008, camera: 1.05, flare: 1.15, duration: .20 },
    defensive: { hold: 0, dwell: .008, camera: .55, flare: .65, duration: .14 },
    frame: { hold: 0, dwell: .008, camera: .32, flare: .45, duration: .12 },
};
