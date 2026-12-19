import {touchForDecor} from '../simulation/ClubInteractions.js';
import type {Weather} from '../world/World.js';
import type {DailyGoal} from '../simulation/DailyGoalsSystem.js';
import {DECOR_CATALOG,type DecorCategory} from '../content/DecorCatalog.js';

export interface UIStats {coins:number;stars:number;heart:number;clock:string;weather:Weather;day:number}
export interface ActionDef {title:string;subtitle:string;run:()=>void}
export interface MemberBook {open?:()=>void;mood?:string;intention?:string;favorite?:string;personalMemory?:string;possessions?:string[];name:string;role:string;tier:string;familiarity:number;warmth:number;trust:number;goal:string;quirk:string;memories:string[]}
export interface BookData {culture?:string;philosophy?:string;
  details?:ActionDef[];
  mikaProgress:number;equipment:{frame:string;tension:number;string:string};coins:number;day:number;time:string;weather:string;
  heart:number;coachLevel:string;coachXP:number;bestRally:number;placements:number;goals:DailyGoal[];moments:string[];members:MemberBook[];
}
const byId=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
// Replacing unchanged labels every frame forces layout before the canvas can render.
const text=(node:Node,value:string)=>{if(node.textContent!==value)node.textContent=value;};
export class HUD {
  onContextClose=()=>{};onPanelOpen=()=>{};
  onBuildClose=()=>{};onPlay=()=>{};onSpeed=()=>{};onBook:(tab?:string)=>void=()=>{};onCoach=()=>{};onBuild=()=>{};onWeather=()=>{};onCamera=()=>{};onSave=()=>{};onBuildSelect:(type:string)=>void=()=>{};onBuildRotate:(direction:number)=>void=()=>{};
  private context=byId<HTMLElement>('context');private book=byId<HTMLElement>('book');private build=byId<HTMLElement>('buildPanel');private toastTimer=0;private momentTimer=0;private speechTimer=0;private bookData:BookData|null=null;private activeTab='today';private activeBuildCategory:DecorCategory='clubhouse';private buildFunds=-1;
  private opener:HTMLElement|null=null;
  private focusPanel(panel:HTMLElement){if(!panel.contains(document.activeElement))this.opener=document.activeElement as HTMLElement;requestAnimationFrame(()=>{if(panel.classList.contains('open'))panel.querySelector<HTMLButtonElement>('button')?.focus();});}
  constructor(){
    byId<HTMLButtonElement>('playBtn').onclick=()=>this.onPlay();byId<HTMLButtonElement>('speedBtn').onclick=()=>this.onSpeed();byId<HTMLButtonElement>('bookBtn').onclick=()=>this.onBook();byId<HTMLButtonElement>('coachBtn').onclick=()=>this.onCoach();byId<HTMLButtonElement>('buildBtn').onclick=()=>this.onBuild();byId<HTMLButtonElement>('weatherBtn').onclick=()=>this.onWeather();byId<HTMLButtonElement>('cameraBtn').onclick=()=>this.onCamera();byId<HTMLButtonElement>('saveBtn').onclick=()=>this.onSave();
    byId<HTMLButtonElement>('closeContext').onclick=()=>this.closeContext();byId<HTMLButtonElement>('closeBook').onclick=()=>this.closeBook();byId<HTMLButtonElement>('brandBtn').onclick=()=>this.onBook();

    byId<HTMLButtonElement>('fundsBtn').onclick=()=>this.onBuild();byId<HTMLButtonElement>('peopleBtn').onclick=()=>this.onBook('people');byId<HTMLButtonElement>('weatherChip').onclick=()=>this.onWeather();
    const catalog=byId<HTMLElement>('buildCatalog');
    for(const d of DECOR_CATALOG){
      const b=document.createElement('button');b.dataset.build=d.id;b.dataset.category=d.category;b.dataset.cost=String(d.cost);b.setAttribute('aria-label',`${d.label}, ${d.cost} club funds`);
      const icon=document.createElement('img');icon.className='buildIcon';icon.alt='';icon.src=`./assets/decor/${d.id}.webp`;icon.loading='lazy';
      const label=document.createElement('span');label.textContent=d.label;
      const price=document.createElement('small');price.textContent=`${d.cost} funds`;
      const use=document.createElement('span');use.className='buildUse';use.textContent=d.id==='cafeTable'?'Invite someone for matcha':d.id==='bench'?'Sit together · watch a rally':d.id==='plant'||d.id==='planter'?'Water · fresh leaves':d.id==='lamp'||d.id==='lantern'?'Switch real room lighting':touchForDecor(d.id).title;
      b.append(icon,label,use,price);
      b.onclick=()=>{this.build.querySelectorAll<HTMLButtonElement>('button[data-build]').forEach(x=>x.classList.remove('selected'));b.classList.add('selected');byId<HTMLElement>('buildControls').hidden=false;this.onBuildSelect(d.id);byId('placementLabel').textContent=`Place ${d.label} · ${d.cost} funds`;this.build.classList.remove('open');byId('buildBtn').classList.remove('active');byId<HTMLButtonElement>('rotateLeft').focus();};
      catalog.appendChild(b);
    }
    this.build.querySelectorAll<HTMLButtonElement>('button[data-build-category]').forEach(b=>b.onclick=()=>this.setBuildCategory(b.dataset.buildCategory as DecorCategory));
    byId<HTMLButtonElement>('rotateLeft').onclick=()=>this.onBuildRotate(-1);
    byId<HTMLButtonElement>('rotateRight').onclick=()=>this.onBuildRotate(1);
    byId<HTMLButtonElement>('cancelPlacement').onclick=()=>this.toggleBuild(false);
    this.setBuildCategory('clubhouse');

    byId('bookTabs').addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-tab]');if(!b)return;this.activeTab=b.dataset.tab!;byId('bookTabs').querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));this.renderBook();});
  }
  private setBuildCategory(category:DecorCategory){
    this.activeBuildCategory=category;
    this.build.querySelectorAll<HTMLButtonElement>('button[data-build-category]').forEach(b=>b.classList.toggle('active',b.dataset.buildCategory===category));
    this.build.querySelectorAll<HTMLButtonElement>('button[data-build]').forEach(b=>b.hidden=b.dataset.category!==category);
  }
  hideLoading(){setTimeout(()=>byId('loading').classList.add('hide'),180)}
  hideHint(){byId('hint').classList.add('hide')}
  update(stats:UIStats,paused:boolean,speed:number){
    if(this.buildFunds!==Math.floor(stats.coins)){
      this.buildFunds=Math.floor(stats.coins);byId('buildFunds').textContent=String(this.buildFunds);byId('fundsBtn').setAttribute('aria-label',`Open build catalog, ${this.buildFunds} club funds`);
      this.build.querySelectorAll<HTMLButtonElement>('button[data-build]').forEach(b=>{const cost=Number(b.dataset.cost);b.disabled=cost>stats.coins;b.querySelector('small')!.textContent=cost>stats.coins?`${cost} funds · need ${cost-this.buildFunds} more`:`${cost} funds`;});
    }
    text(byId('coins'),String(Math.floor(stats.coins)));text(byId('clock'),stats.clock);text(byId('weatherChip').firstChild!,stats.weather==='rain'?'☂ ':stats.weather==='cloudy'?'☁ ':'☀ ');text(byId('weatherBtn'),stats.weather==='rain'?'☂':stats.weather==='cloudy'?'☁':'☀');text(byId('playBtn'),paused?'▶':'Ⅱ');
    const play=byId('playBtn'),label=paused?'Resume':'Pause';if(play.getAttribute('aria-label')!==label){play.setAttribute('aria-label',label);play.classList.toggle('primary',!paused);}text(byId('speedBtn'),`${speed}×`);}
  setObjective(title:string,description:string){text(byId('objectiveTitle'),title);text(byId('objectiveText'),description);}
  setTennisQueued(queued:boolean){const button=byId<HTMLButtonElement>('tennisBtn');button.textContent=queued?'Queued ×':'Play tennis ↗';button.setAttribute('aria-label',queued?'Cancel queued tennis match':'Play tennis');button.title=queued?'Your match starts when the court and an opponent are free. Tap to cancel.':'';}
  showContext(eyebrow:string,title:string,text:string,meta:string[],actions:ActionDef[]){this.context.classList.remove('arrival-card');this.onPanelOpen();byId('contextEyebrow').textContent=eyebrow.toUpperCase();byId('contextTitle').textContent=title;byId('contextText').textContent=text;const mb=byId('contextMeta');mb.innerHTML='';for(const x of meta){const s=document.createElement('span');s.textContent=x;mb.appendChild(s)}const box=byId('contextActions');box.innerHTML='';for(const a of actions){const b=document.createElement('button');const strong=document.createElement('strong');strong.textContent=a.title;const span=document.createElement('span');span.textContent=a.subtitle;b.append(strong,span);b.onclick=()=>a.run();box.appendChild(b)}this.toggleBuild(false);this.context.scrollTop=0;this.book.classList.remove('open');this.context.classList.add('open');this.focusPanel(this.context);}
  closeContext(){this.onContextClose();const had=this.context.contains(document.activeElement);this.context.classList.remove('open','arrival-card');if(had)this.opener?.focus();}
  showBook(data:BookData,tab?:string){if(tab){this.activeTab=tab;byId('bookTabs').querySelectorAll<HTMLButtonElement>('button[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));}this.onPanelOpen();this.toggleBuild(false);this.bookData=data;this.context.classList.remove('open');this.book.classList.add('open');this.renderBook();this.focusPanel(this.book);}
  private renderBook(){if(!this.bookData)return;const d=this.bookData,c=byId('bookContent');if(this.activeTab==='today'){const goals=d.goals.map(g=>`<div class="goal ${g.done?'done':''}"><i>${g.done?'✓':'○'}</i><span>${this.escape(g.label)}</span><small>+${g.reward}</small></div>`).join('');c.innerHTML=`<div class="card heroCard"><div class="row"><strong>Day ${d.day}</strong><span>${d.time} · ${d.weather}</span></div><small>There is no streak to protect. The club will be here when you come back.</small></div><div class="card"><strong>People today</strong>${d.members.map(m=>`<p><b>${this.escape(m.name)}</b><br>${this.escape(m.intention??m.goal)}</p>`).join('')}</div><div class="card"><strong>Gentle intentions</strong><div class="goalList">${goals}</div></div><div class="card"><div class="row"><strong>Club heart</strong><span>♥ ${d.heart}</span></div><small>Built from people, progress, and the details you chose to add.</small></div>`;}
    else if(this.activeTab==='people'){c.innerHTML=d.members.map(m=>`<div class="card personCard"><div class="row"><strong>${this.escape(m.name)}</strong><span>${this.escape(m.mood??m.tier)}</span></div><small>${this.escape(m.role)} · ${this.escape(m.quirk)}</small><p>${this.escape(m.intention??m.goal)}</p>${m.favorite?`<small>Favorite place · ${this.escape(m.favorite)}</small>`:''}${m.personalMemory?`<em>${this.escape(m.personalMemory)}</em>`:m.memories[0]?`<em>${this.escape(m.memories[0])}</em>`:''}${m.possessions?.length?`<small>${m.possessions.map(p=>this.escape(p)).join(' · ')}</small>`:''}</div>`).join('');d.members.forEach((member,i)=>{if(!member.open)return;const b=document.createElement('button');b.textContent=`Find ${member.name}`;b.onclick=member.open;c.children[i].append(b);});}
    else if(this.activeTab==='coaching'){c.innerHTML=`<div class="card"><strong>Your coaching approach</strong><small>${this.escape(d.philosophy??'Your approach will emerge through practice.')}</small></div><div class="card"><div class="row"><strong>Lucresia · forehand timing</strong><span>${d.mikaProgress}%</span></div><div class="meter"><i style="width:${Math.min(100,d.mikaProgress)}%"></i></div><small>Choose drills because they fit the problem, not because they pay more.</small></div><div class="card"><div class="row"><strong>${this.escape(d.coachLevel)}</strong><span>${d.coachXP} XP</span></div><small>Every completed lesson contributes 18 club funds. Results affect learning, not the fee.</small></div><div class="card"><div class="row"><strong>Best observed rally</strong><span>${d.bestRally} balls</span></div><small>Rallies are a little different every time. No score multiplier attached.</small></div>`;}
    else if(this.activeTab==='moments'){c.innerHTML=d.moments.length?d.moments.map(x=>`<div class="memory"><i>✦</i><span>${this.escape(x)}</span></div>`).join(''):`<div class="card"><strong>No scrapbook entries yet</strong><small>Watch the club for a while. People will make their own little stories.</small></div>`;}
    else if(this.activeTab==='details'){c.replaceChildren();const intro=document.createElement('p');intro.textContent='Find a detail, then choose its own little ritual. You can also select it directly in the room.';c.append(intro);for(const a of d.details??[]){const b=document.createElement('button');b.className='object-directory-item';const name=document.createElement('strong'),description=document.createElement('span');name.textContent=a.title;description.textContent=a.subtitle;b.append(name,description);b.onclick=a.run;c.append(b);}}
    else c.innerHTML=`<div class="card"><strong>The club is becoming…</strong><small>${this.escape(d.culture??'Still finding its rhythm.')}</small></div><div class="card"><strong>Current racket</strong><small>${this.escape(d.equipment.frame)} · ${this.escape(d.equipment.string)} · ${d.equipment.tension} lb</small></div><div class="card"><strong>Academy snapshot</strong><small>${d.coins} club funds · ${d.placements} placed details · indoor court · matcha nook · pro shop · lounge · bonsai corner</small></div><div class="card"><strong>Character art</strong><small><a href="./assets/characters/CREDITS.html" target="_blank" rel="noopener">Character credits</a></small></div><div class="card"><strong>Design principle</strong><small>Most management is optional. The physical club is the interface and the people remain the point.</small></div>`;}
  private escape(v:string){return v.replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]!));}
  closeBook(){const had=this.book.contains(document.activeElement);this.book.classList.remove('open');if(had)this.opener?.focus();}
  toggleBuild(open?:boolean){const next=open??!this.build.classList.contains('open');if(next){this.onPanelOpen();this.closeContext();this.closeBook();this.setBuildCategory(this.activeBuildCategory)}else{this.clearBuildSelection();this.onBuildClose()}this.build.classList.toggle('open',next);byId('buildBtn').classList.toggle('active',next);}
  clearBuildSelection(){this.build.querySelectorAll<HTMLButtonElement>('button[data-build]').forEach(x=>x.classList.remove('selected'));const controls=byId<HTMLElement>('buildControls'),focused=controls.contains(document.activeElement);controls.hidden=true;if(focused)byId('fundsBtn').focus();}
  toast(msg:string){const t=byId('toast');t.textContent=msg;t.classList.add('show');clearTimeout(this.toastTimer);this.toastTimer=window.setTimeout(()=>t.classList.remove('show'),2300)}
  showMoment(title:string,text:string){byId('momentTitle').textContent=title;byId('momentText').textContent=text;const el=byId('moment');el.classList.add('show');clearTimeout(this.momentTimer);this.momentTimer=window.setTimeout(()=>el.classList.remove('show'),5200);}
  showSpeech(name:string,text:string,duration=3600,matchReaction=false){byId('speechName').textContent=name;byId('speechText').textContent=text;const el=byId('speech');el.classList.toggle('match-reaction',matchReaction);el.classList.add('show');clearTimeout(this.speechTimer);if(duration>0)this.speechTimer=window.setTimeout(()=>el.classList.remove('show'),duration);}
  hideSpeech(){clearTimeout(this.speechTimer);byId('speech').classList.remove('show')}
  positionSpeech(x:number,y:number){const el=byId('speech');const half=el.getBoundingClientRect().width/2;el.style.left=`${Math.max(half+12,Math.min(innerWidth-half-12,x))}px`;el.style.top=`${Math.max(145,Math.min(innerHeight-100,y))}px`;}
}
