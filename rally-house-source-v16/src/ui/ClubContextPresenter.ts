import type { Character } from '../entities/Character.js';
import type { CharacterMind } from '../simulation/CharacterMind.js';
import type { MemberId } from '../simulation/EverydayLife.js';
import type { RelationshipSystem } from '../simulation/RelationshipSystem.js';
import type { ActivitySystem } from '../simulation/ActivitySystem.js';
import type { ClubHistory } from '../simulation/ClubHistory.js';
import type { ObjectAffordances } from '../simulation/ObjectAffordances.js';
import type { InteractiveObject, Placement } from '../world/World.js';
import { DECOR_BY_ID } from '../content/DecorCatalog.js';
import { CLUB_TOUCHES, touchForDecor } from '../simulation/ClubInteractions.js';
import type {ObjectIdentity} from '../world/ObjectIdentity.js';
import { championshipOpponentFor } from '../tennis/ChampionshipOpponents.js';
export interface ContextAction {
    id: string;
    title: string;
    detail: string;
    primary?: boolean;
}
export interface ClubContext {
    eyebrow: string;
    title: string;
    subtitle: string;
    status: string;
    facts: {
        label: string;
        text: string;
    }[];
    actions: ContextAction[];
}
export interface CharacterContextState {
    mind: CharacterMind;
    relations: RelationshipSystem;
    activities: ActivitySystem;
    history: ClubHistory;
    affordances: ObjectAffordances;
    placements: Placement[];
    characters: Character[];
    progress: number;
}
/** Reservations mirror the existing challenge path, including a yielding demonstration. */
export function canChallenge(a: ActivitySystem, id: string): boolean {
    return !!championshipOpponentFor(id) && !a.active.some(a => a.kind !== 'observe' && !a.interruptible && (a.resource === 'court' || a.participants.includes(id) || a.participants.includes('player')));
}
export function characterContext(c: Character, s: CharacterContextState): ClubContext {
    if(c.spec.tourPlayer){
        return {eyebrow:'Tour guest · stylized simulation',title:c.spec.name,subtitle:c.spec.playStyle,status:c.activity||'Available for a challenge',facts:[{label:'Plays',text:`${c.spec.handedness==='left'?'Left':'Right'}-handed · two-handed backhand`},{label:'Try this matchup',text:c.spec.goal}],actions:[...(canChallenge(s.activities,c.id)?[{id:'challenge',title:'Challenge to Match',detail:'Same club court · first to 7',primary:true}]:[]),{id:'reference',title:'View playing-style reference',detail:'Open the ATP / WTA source'}]};
    }
    const state = s.mind.states[c.id as MemberId], active = s.activities.active.find(a => a.participants.includes(c.id));
    const free = !s.activities.busy(c.id,false) && !s.activities.busy('player'), facts: ClubContext['facts'] = [];
    const match = s.history.matches.find(m => Object.hasOwn(m.score, c.id)), memory = s.mind.recall(c.id as MemberId)[0];
    const favorite = Object.entries(s.affordances.objects).find(([, h]) => h.favoriteOf.includes(c.id));
    const championship=s.relations.recall(c.id,'championship');
    const followup=s.mind.events.find(e=>e.kind==='championship'&&e.subject===c.id);
    const rematchReady=!!followup&&!followup.pending.length;
    if(championship){
        facts.push({label:'Last Championship with you',text:championship.detail});
    }
    else if (match) {
        const score = Object.entries(match.score).map(([id, n]) => `${s.characters.find(p => p.id === id)?.spec.name ?? id} ${n}`).join(' · ');
        facts.push({ label: 'Last club match', text: `${match.winner === 'draw' ? 'Draw' : match.winner === c.id ? 'Won' : 'Lost'} · ${score}` });
    }
    else if (memory)
        facts.push({ label: 'A remembered moment', text: memory.detail });
    else if (c.id === 'mika')
        facts.push({ label: 'Forehand development', text: `${Math.round(s.progress)}% · from completed coaching` });
    if (favorite && !facts.length) {
        const p = s.placements.find(p => p.id === favorite[0]);
        if (p)
            facts.push({ label: 'Favorite place', text: DECOR_BY_ID[p.type].label });
    }
    const actions: ContextAction[] = [];
    if (free) {
        actions.push({ id: 'talk', title: 'Spend a moment', detail: 'Walk over and listen' });
        if (!s.activities.reserved('cafe-table',false))
            actions.push({ id: 'tea', title: 'Share matcha', detail: 'Meet at the matcha nook' });
    }
    if (active?.resource === 'court' && !s.activities.busy('player'))
        actions.push({ id: 'watch', title: 'Watch practice', detail: 'Join from the sideline' });
    if (c.id === 'mika' && !s.activities.busy('coach',false) && !s.activities.busy(c.id,false) && !s.activities.reserved('court',false))
        actions.push({ id: 'coach', title: 'Coach a lesson', detail: 'Choose a cue for Lucresia' });
    if (canChallenge(s.activities, c.id))
        actions.push({ id: 'challenge', title: rematchReady?'Accept rematch':'Challenge to Match', detail: rematchReady?'They finished reflecting on your last match · First to 7':'First to 7 · win by 2', primary: true });
    else
        facts.push({ label: 'Court availability', text: 'A committed activity is in progress.' });
    if(free)actions.push({id:'connect',title:'Rizz & connect',detail:'A little tennis or bonsai flirtation'});
    if(active?.kind.startsWith('connection-')&&active.participants.includes('player'))actions.push({id:'endConnection',title:'End this moment',detail:'Step back whenever you like'});
    return { eyebrow: c.spec.role, title: c.spec.name, subtitle: c.spec.playStyle, status: `${s.mind.mood(c.id as MemberId)} · Energy ${Math.round(state.energy * 100)}%`, facts: [{ label: s.relations.label(c.id), text: active ? `${active.detail} · ${active.phase === 'traveling' ? 'on the way' : active.phase}` : c.activity || c.spec.goal }, ...facts].slice(0, 3), actions };
}
export function objectContext(o: InteractiveObject, a: ActivitySystem, e: {
    frame: string;
    tension: number;
    string: string;
}, memories: string[], identity?:ObjectIdentity, minute=0): ClubContext {
    const touch = o.id === 'warmup' ? touchForDecor('towelRack') : o.id === 'spectatorRow' ? CLUB_TOUCHES.lounge : CLUB_TOUCHES[o.kind], free = !a.busy('player') && !a.reserved(o.id,false);
    const actions: ContextAction[] = identity?(free?identity.actions(o,minute).map((t,i)=>({id:t.id,title:t.title,detail:t.detail,primary:i===0})):[]):free&&touch?[{id:'touch',title:touch.title,detail:touch.detail,primary:true}]:[];
    if (o.kind === 'cafe' && free && !a.busy('nia',false) && !a.reserved('cafe-table',false))
        actions.push({ id: 'tea', title: 'Share matcha', detail: 'Make time with Barbara' });
    if (o.kind === 'equipment')
        actions.push({ id: 'equipment', title: 'Customize racket', detail: 'Frames, strings and tension' });
    if (o.id === 'machine' && !a.busy('coach',false) && !a.busy('mika',false) && !a.reserved('court',false))
        actions.push({ id: 'drill', title: 'Run ball-machine drill', detail: 'Contessa guides a rhythm block' });
    if (o.kind==='court' && !a.busy('player'))
        actions.push({ id: 'watch', title: 'Watch a rally', detail: 'Head to the sideline' });
    const facts: ClubContext['facts'] = [];
    if(o.kind==='score'){const result=a.history.find(r=>['championship','match'].includes(r.kind)&&r.phase==='completed');facts.push({label:'Last completed result',text:result?.result??'No completed match recorded yet.'});}
    const state=identity?.state(o.id);
    if(state?.lastWater!==null&&state?.lastWater!==undefined&&minute-state.lastWater<30)facts.push({label:'Soil is still damp',text:`Water again in ${Math.ceil(30-(minute-state.lastWater))} club minutes.`});
    if(state?.uses)facts.push({label:'Your history here',text:`${state.uses} completed ${state.uses===1?'visit':'visits'} · ${state.lastAction}`});
    const lastVisit=a.history.find(receipt=>receipt.kind==='touch'&&receipt.resource===o.id&&receipt.phase==='completed');
    if(lastVisit)facts.push({label:'Your last completed visit',text:lastVisit.result??lastVisit.detail});
    if (o.kind === 'equipment')
        facts.push({ label: 'Your racket', text: `${e.frame} · ${e.string} · ${e.tension} lb` });
    if (['board', 'paper', 'trophy'].includes(o.kind) && memories[0])
        facts.push({ label: 'From the club scrapbook', text: memories[0] });
    return { eyebrow: 'A little club ritual', title: o.label, subtitle: o.description, status: free ? 'Take a moment here' : 'A shared moment is in progress', facts, actions };
}
export function furnitureContext(p: Placement, f: ObjectAffordances, a: ActivitySystem, names: (id: string) => string, minute=0): ClubContext {
    const h = f.objects[p.id!], touches = f.actions(p,minute), free = !a.reserved(p.id!), facts: ClubContext['facts'] = [];
    if(h?.lastWater!==undefined&&minute-h.lastWater<30)facts.push({label:'Freshly watered',text:`Soil is damp · water again in ${Math.ceil(30-(minute-h.lastWater))} club minutes`});
    if (h?.favoriteOf.length)
        facts.push({ label: 'A familiar place', text: `A favorite of ${h.favoriteOf.map(names).join(', ')}` });
    if (h?.visits.player)
        facts.push({ label: 'Your history here', text: `${h.visits.player} completed ${h.visits.player === 1 ? 'visit' : 'visits'}` });
    if (h?.revision)
        facts.push({ label: 'Still the same place', text: `Moved ${h.revision} ${h.revision === 1 ? 'time' : 'times'} · history kept` });
    const actions: ContextAction[] = [];
    if (free && !a.busy('player')){
        actions.push(...touches.map((touch,i)=>({id:touch.id,title:touch.title,detail:touch.detail,primary:i===0})));
        if(['racketRack','tennisBag'].includes(p.type))actions.push({id:'equipment',title:'Choose your racket setup',detail:'Use the pro shop: frames, strings and tension'});
        if(['bench','cafeTable'].includes(p.type))actions.push({id:'invite',title:p.type==='bench'?'Invite someone to sit':'Invite someone for matcha',detail:'Make this a place you share'});
    }
    if (free && f.affordances(p).includes('spectate') && !a.busy('player'))
        actions.push({ id: 'watch', title: 'Watch a rally from here', detail: 'Settle into your seat and follow the real ball' });
    if (free)
        actions.push({ id: 'arrange', title: 'Arrange this detail', detail: 'Move, rotate or return to catalog' });
    return { eyebrow: 'Your academy', title: DECOR_BY_ID[p.type].label, subtitle: touches[0].detail, status: free ? 'Make yourself at home' : 'Someone is using this place', facts: facts.slice(0, 2), actions };
}
