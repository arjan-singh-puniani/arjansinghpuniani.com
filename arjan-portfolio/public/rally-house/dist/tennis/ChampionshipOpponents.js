import { COURT } from './CourtGeometry.js';
/**
 * Small parameterized personality model for Rally House's existing members.
 *
 * Profiles share the same movement/contact code. Style selects recovery depth
 * and shot patience, so opponents differ in decisions as well as execution.
 */
export const CHAMPIONSHIP_OPPONENTS = {
    // Game tuning informed by these references; these are not measured athlete ratings.
    alcaraz: { id: 'alcaraz', name: 'Carlos Alcaraz', style: 'variety', courtDepth: COURT.baselineDepth, angleBias: .90, serveCadence: .34, reaction: .13, movementSpeed: 1.12, anticipation: .92, contactWindow: .90, aimAccuracy: .90, power: .88, riskTolerance: .48, recovery: .96, referenceUrl: 'https://www.atptour.com/en/news/forehand-drop-shot-success-alcaraz-2023/' },
    sinner: { id: 'sinner', name: 'Jannik Sinner', style: 'pressure', courtDepth: COURT.baselineDepth, angleBias: .65, serveCadence: .48, reaction: .12, movementSpeed: 1.08, anticipation: .95, contactWindow: .93, aimAccuracy: .95, power: .94, riskTolerance: .35, recovery: .98, referenceUrl: 'https://www.atptour.com/en/news/sinner-miami-2024-qfs-insights' },
    eala: { id: 'eala', name: 'Alex Eala', style: 'lefty', courtDepth: COURT.halfLength - .4, angleBias: .96, serveCadence: .40, reaction: .15, movementSpeed: 1.08, anticipation: .90, contactWindow: .90, aimAccuracy: .89, power: .82, riskTolerance: .38, recovery: .94, referenceUrl: 'https://www.wtatennis.com/news/4239475/eala-stuns-swiatek-in-miami-becomes-first-filipina-wta-semifinalist' },
    coach: {
        id: 'coach',
        courtDepth: COURT.baselineDepth, angleBias: 0.8, serveCadence: 0.3,
        name: 'Coach Contessa',
        reaction: 0.13,
        movementSpeed: 1.08,
        anticipation: 0.94,
        contactWindow: 0.93,
        aimAccuracy: 0.94,
        power: 0.79,
        riskTolerance: 0.42,
        recovery: 0.96,
    },
    mika: {
        id: 'mika',
        style: 'retriever',
        courtDepth: COURT.baselineDepth, angleBias: 0.55, serveCadence: 0.5,
        name: 'Lucresia',
        reaction: 0.2,
        movementSpeed: 1.0,
        anticipation: 0.76,
        contactWindow: 0.78,
        aimAccuracy: 0.76,
        power: 0.72,
        riskTolerance: 0.5,
        recovery: 0.82,
    },
    leo: {
        id: 'leo',
        style: 'pressure',
        courtDepth: COURT.baselineDepth, angleBias: 0.65, serveCadence: 0.4,
        name: 'Leo',
        reaction: 0.17,
        movementSpeed: 1.05,
        anticipation: 0.86,
        contactWindow: 0.83,
        aimAccuracy: 0.82,
        power: 0.75,
        riskTolerance: 0.34,
        recovery: 0.94,
    },
    nia: {
        id: 'nia',
        style: 'retriever',
        courtDepth: COURT.baselineDepth, angleBias: 0.25, serveCadence: 0.65,
        name: 'Barbara',
        reaction: 0.28,
        movementSpeed: 0.91,
        anticipation: 0.64,
        contactWindow: 0.67,
        aimAccuracy: 0.66,
        power: 0.62,
        riskTolerance: 0.28,
        recovery: 0.7,
    },
};
export function championshipOpponentFor(memberId) {
    return CHAMPIONSHIP_OPPONENTS[memberId] ?? null;
}
