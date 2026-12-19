import { defaults, scenarios } from './model.js';

const $ = id => document.getElementById(id);
if (window.self !== window.top) {
 document.body.classList.add('embedded');
 const footer = document.querySelector('footer');
 const resize = new ResizeObserver(() => {
  window.parent.postMessage({seizeFreezeHeight: footer.getBoundingClientRect().bottom + scrollY}, location.origin);
 });
 resize.observe(document.querySelector('main'));
 resize.observe(footer);
}
const parts = [
  {id:'interface',name:'Contact',title:'The cortical interface',flow:'Heat, through a finite contact resistance.',why:'A conforming contact would connect the irregular cortical surface to a heat spreader. In the solver, contact resistance is a separate boundary term.',constraint:'Contact pressure, fluid layers, shape, electrical isolation and tissue response remain unresolved.',failure:'Poor contact can reduce extraction even when the cold plate is cold.',evidence:'Hypothetical contact envelope fitted to reference atlas triangles for display; this does not specify a material that fills cortical folds. Contact pressure, fluid gaps and thermal properties have not been established.',source:'./DEVICE.md'},
  {id:'coldplate',name:'Spreader',title:'Cold plate and thermal storage',flow:'Heat enters from the tissue and leaves through the thermoelectric element.',why:'A spreader could distribute extraction across the contact. Its finite heat capacity means plate temperature cannot change instantly.',constraint:'Conductivity, mass, surface area and encapsulation trade off against package size.',failure:'Temperature gradients and sensor placement could hide local extremes.',evidence:'Proposed component. The model assumes a single, uniform cold-plate temperature.',source:'./MODEL.md'},
  {id:'tec',name:'Thermoelectric',title:'Thermoelectric element',flow:'Electric current and thermal energy.',why:'Alternating N/P legs share a series electrical path through cold- and hot-side interconnects. Ceramic faces electrically isolate the plates while conducting heat. The Peltier term competes with Joule heating and back-conduction.',constraint:'Current, resistance, temperature difference and hot-side conditions determine net extraction.',failure:'Increasing current is not an unlimited source of cooling; losses and hot-side warming matter.',evidence:'Established thermoelectric balance; assumed module coefficients, no selected or calibrated SeizeFreeze module.',source:'https://thermal.ferrotec.com/technology/thermoelectric-reference-guide/thermalref11/'},
  {id:'heatpath',name:'Hot-side path',title:'Hot-side heat rejection',flow:'Extracted heat plus electrical input, Qh = Qc + P.',why:'The hot spreader connects to the candidate shell. Extracted heat and electrical input enter this finite thermal store; the solver then rejects heat through a finite resistance to an assumed 37 °C reservoir.',constraint:'A chronic rejection route is not resolved. Passive spreading and an external bench sink are different design alternatives.',failure:'Limited rejection accumulates heat; parasitic conduction can return some to tissue.',evidence:'Energy conservation is established. The illustrated route and reservoir are explicit assumptions.',source:'./MODEL.md'},
  {id:'sensing',name:'Sensing',title:'Electrical and temperature sensing',flow:'Electrical potential from a proposed cortical electrode; temperature from a proposed sensor.',why:'Electrical activity would inform when to act; thermal feedback would inform how the interface responds.',constraint:'Placement, noise, lag, drift, electrical isolation and independent fault detection.',failure:'A false event can trigger unnecessary actuation. A failed temperature sensor must interrupt the command.',evidence:'Surface pads and a temperature-sensor trace are candidate placements, not selected or tested sensors. The solver reads a lagged reconstructed tissue-side surface temperature; it does not simulate electrode impedance or sensor heat paths.',source:'./DEVICE.md'},
  {id:'electronics',name:'Control + power',title:'Controller and power delivery',flow:'Information, controlled electrical current and electrical energy.',why:'The illustrative controller compares the lagged temperature reading with an assumed target; a current limit and latched faults constrain actuation.',constraint:'Energy storage versus delivered power is an unresolved architecture choice. No implant battery life is inferred.',failure:'Saturation, stale measurements, unintended commands and electronics heat need bench tests.',evidence:'Proposed electronics. This model includes TEC electrical input; sensing/control overhead power is not quantified.',source:'./MODEL.md'},
  {id:'package',name:'Packaging',title:'Encapsulation and fixation',flow:'Mechanical loads, unwanted heat leakage and possible fluid ingress.',why:'A candidate housing would need fixation, insulation and electrical isolation while retaining the intended thermal paths.',constraint:'Hermeticity, corrosion, biocompatibility, surgical access, sterilization and chronic durability.',failure:'Moisture ingress, broken leads, fixation loss and insulation damage.',evidence:'Candidate enclosure with base, sidewalls, closure seam and ceramic feedthrough insert. Sealing, fixation and materials require qualification. Section mode removes actual geometry for inspection.',source:'./DEVICE.md'},
];
let sensitivityResult=null,sensitivityAxis='rejectionResistance',sensitivityId=0,sensitivitySignature='';
let scene, sceneError='', selected=0, exploded=true, staticView=false, chapter='placement', result, index=0, playing=false, animation=0, lastTime=0, simulationId=0, worker, modelError='', disposed=false;
const installed = new Set();
const options = {...defaults};
const descriptions = {
 baseline:'No synthetic event. At the default 37 °C initial condition, perfusion and metabolism balance. Changing the initial temperature produces passive relaxation.',
 disabled:'The same synthetic event appears, with current held at zero. Compare this with event-triggered actuation; the waveform itself stays identical.',
 event:'A rectified signal feature crosses an illustrative threshold. The controller requests current, then finite tissue and package dynamics shape the response.',
 delay:'The detector receives the synthetic signal eight seconds late. The plotted signal has not moved; actuation is delayed.',
 false:'The waveform remains at baseline. An injected false detector flag from 24–36 s still causes current and heat transfer.',
 saturation:'The actuator is limited to 0.06 A, or your lower selected limit. The requested current can exceed what is delivered.',
 sensor:'Eight-second sensor lag, deterministic illustrative noise, then loss of the temperature reading at 50 s. The failure latches the command off.',
 resistance:'The selected contact resistance is multiplied by four. A cold plate can be substantially colder than the tissue it is meant to cool.',
 rejection:'The selected rejection resistance is multiplied by eight. Heat leaves the hot side more slowly; stored energy raises its temperature.',
 shutdown:'At 40 s the command is switched off. Passive TEC conduction continues; shutdown does not make stored heat disappear.',
 repeated:'Three synthetic events test accumulated heat and incomplete recovery. No relationship between cooling and event suppression is assumed.',
};

function selectPart(n, announce=true) {
 selected=n; const p=parts[n];
 $('parts').querySelectorAll('button').forEach((b,j)=>{b.setAttribute('aria-pressed',String(j===n));b.classList.toggle('installed',installed.has(parts[j].id));});
 $('component-detail').innerHTML=`<span class="part-index">LAYER ${String(n+1).padStart(2,'0')} / PROPOSED</span><h3>${p.title}</h3><p>${p.why}</p><dl><div><dt>What passes</dt><dd>${p.flow}</dd></div><div><dt>Constraint</dt><dd>${p.constraint}</dd></div><div><dt>Could fail</dt><dd>${p.failure}</dd></div></dl><p class="small">${p.evidence}</p><a href="${p.source}" target="_blank" rel="noreferrer">Inspect supporting evidence ↗</a>`;
 $('component-detail').setAttribute('aria-live',announce?'polite':'off');
 $('seat').textContent=installed.has(p.id)?'Component seated ✓':'Seat selected component ↓';
 $('seat').disabled=installed.has(p.id);
 scene?.select(p.id);if(focusView){scene?.focus(p.id);sceneCaption();}
}
parts.forEach((p,j)=>{ const button=document.createElement('button');button.innerHTML=`<span>${String(j+1).padStart(2,'0')}</span>${p.name}`;button.setAttribute('aria-pressed',String(j===0));button.addEventListener('click',()=>selectPart(j));$('parts').append(button); });
$('seat').addEventListener('click',()=>{installed.add(parts[selected].id);scene?.seat?.(parts[selected].id);if(!scene?.seat){scene?.explode(false);}if(installed.size===parts.length){exploded=false;scene?.explode(false);$('explode').textContent='Explode the layers';$('explode').setAttribute('aria-pressed','false');}$('assembly-progress').textContent=`${installed.size} of 7 proposed components seated. ${installed.size===7?'The physical assembly is only the beginning: power, rejection and chronic packaging remain open.':''}`;selectPart(selected);});
$('next-component').addEventListener('click',()=>selectPart((selected+1)%parts.length));
$('explode').addEventListener('click',()=>{exploded=!exploded;scene?.explode(exploded);if(exploded)installed.clear();else parts.forEach(p=>installed.add(p.id));$('explode').textContent=exploded?'Seat the layers':'Explode the layers';$('explode').setAttribute('aria-pressed',String(exploded));$('assembly-progress').textContent=exploded?'Seven proposed components.':'7 of 7 components seated. Explore the thermal laboratory next.';selectPart(selected);});
let sectionView=true, circuitView=false, dimensionView=false, focusView=false;
$('focus-component').addEventListener('click',()=>{focusView=!focusView;$('focus-component').setAttribute('aria-pressed',String(focusView));$('focus-component').textContent=focusView?'Show complete assembly ↙':'Focus selected component ↗';scene?.focus(focusView?parts[selected].id:null);sceneCaption();});
function inspectionDescription(){ $('inspection-description').textContent=(sectionView?'Section removes the front wall and roof layers. ':'Closed candidate enclosure. ')+(circuitView?'Blue overlay: conventional current from + to − through the illustrative series circuit, drawn through solids for inspection.':''); }
$('device-section').addEventListener('click',()=>{sectionView=!sectionView;$('device-section').setAttribute('aria-pressed',String(sectionView));scene?.cutaway(sectionView);inspectionDescription();});
$('device-circuit').addEventListener('click',()=>{circuitView=!circuitView;$('device-circuit').setAttribute('aria-pressed',String(circuitView));scene?.circuit(circuitView);if(circuitView)selectPart(parts.findIndex(p=>p.id==='tec'));inspectionDescription();});
$('device-dimensions').addEventListener('click',()=>{dimensionView=!dimensionView;$('device-dimensions').setAttribute('aria-pressed',String(dimensionView));scene?.dimensions(dimensionView);});
let peelProgress=0.86, guidedPeel=false;
const peelNotes=[
 [0.18,'Scalp','Scalp covers the reference cranial window. Move the slider to lift the scalp flap.'],
 [0.4,'Bone flap','Scalp lifted. The bone flap covers the meninges.'],
 [0.6,'Dura mater','Bone flap lifted. Dura mater remains over the cortical surface.'],
 [0.8,'Arachnoid + CSF','Dura lifted. Arachnoid spans the subarachnoid space; pia follows the cortical folds.'],
 [0.98,'Cortical window','Cortical window open. The compact device is aligned with the marked reference region.'],
 [1.01,'Pial interface','Pial-contact illustration. This interface choice and clinical target remain unvalidated.'],
];
function setPeel(value,notifyScene=true){
 peelProgress=Math.max(0,Math.min(1,Number(value)));
 if(notifyScene)guidedPeel=true;
 document.body.dataset.anatomyGuide=String(guidedPeel);
 $('peel').value=peelProgress;
 const note=peelNotes.find(([limit])=>peelProgress<limit);
 $('peel-value').textContent=note[1];
 $('peel').setAttribute('aria-valuetext',`${Math.round(peelProgress*100)}% open: ${note[1]}`);
 if($('peel-description').textContent!==note[2])$('peel-description').textContent=note[2];
 document.querySelectorAll('[data-layer]').forEach(button=>{
   const lifted=peelProgress>=Number(button.dataset.peel);
   button.setAttribute('aria-pressed',String(lifted));
   button.querySelector('.layer-state').textContent=button.dataset.layer==='pia'?(lifted?'Attached':'Inspect'):(lifted?'Lifted':'Lift');
 });
 const next=[[.22,'Lift scalp'],[.44,'Lift bone flap'],[.64,'Peel dura'],[.84,'Peel arachnoid'],[1,'Inspect interface']].find(([stop])=>stop>peelProgress+.005);
 $('peel-action').textContent=!guidedPeel?'Explore layers ↗':next?`${next[1]} →`:'Restore anatomy ↺';
 if(notifyScene)scene?.peel(peelProgress);
 sceneCaption();
}
$('peel-action').addEventListener('click',()=>{
 if(!guidedPeel||peelProgress>=1){setPeel(0);cameraView('region');return;}
 const next=[.22,.44,.64,.84,1].find(stop=>stop>peelProgress+.005);
 setPeel(next??1);if(next===1)cameraView('interface');
});
$('peel').addEventListener('input',()=>setPeel($('peel').value));
for(const b of document.querySelectorAll('[data-peel]'))b.addEventListener('click',()=>setPeel(b.dataset.peel));
function cameraView(name){
 if(focusView){focusView=false;$('focus-component').setAttribute('aria-pressed','false');$('focus-component').textContent='Focus selected component ↗';}
 document.body.dataset.view=name;
 scene?.view(name);
 for(const [id,view] of [['head-view','head'],['region-view','region'],['interface-view','interface']])$(id).setAttribute('aria-pressed',String(name===view));
 sceneCaption();
}
$('overview').addEventListener('click',()=>{cameraView(chapter==='placement'?'region':chapter==='assembly'?'system':'interface');});
$('head-view').addEventListener('click',()=>cameraView('head'));
$('region-view').addEventListener('click',()=>cameraView('region'));
$('interface-view').addEventListener('click',()=>cameraView('interface'));
$('rotate-left').addEventListener('click',()=>scene?.rotate?.(-0.25));$('rotate-right').addEventListener('click',()=>scene?.rotate?.(0.25));
function sceneCaption(){
 const view=scene?.stats().view, closeup=['system','interface'].includes(view);
 $('scene-caption').textContent=staticView?'Static reference render. Layer controls update descriptions; numerical readouts remain interactive.':chapter==='lab'?'Depth-only temperature model at the assumed contact; no lateral field or patient-specific prediction.':view==='system'?(focusView?(['interface','sensing'].includes(parts[selected].id)?'Reference cortex retained. Contact envelope and sensor locations remain assumptions.':'Isolated component. Other parts hidden for inspection; dimensions assumed.'):'Device inspection. Anatomy hidden; dimensions assumed and exploded spacing exaggerated.'):closeup?'Cranial coverings hidden for inspection. Exploded spacing exaggerated; device dimensions assumed.':scene?.stats().softwareRenderer&&view==='region'?'Software graphics: reduced head overlays. Numerical model unchanged.':view==='head'||guidedPeel&&peelProgress<.12?'Reference head. Cranial window and layer separations are schematic.':!guidedPeel&&view==='region'?'Reference atlas. Cranial coverings hidden in this overview; Explore layers to reveal them.':'Reference brain and skin. Surrounding tissues translucent; skull and meninges simplified.';
}
function showStatic(value){staticView=value;scene?.setActive(!value);sceneCaption();$('poster').hidden=!value;const c=$('scene').querySelector('canvas');if(c)c.hidden=value;$('scene').querySelectorAll('[data-sf-overlay]').forEach(el=>el.hidden=value);for(const id of ['overview','head-view','region-view','interface-view','rotate-left','rotate-right','focus-component'])$(id).disabled=value;$('static-view').setAttribute('aria-pressed',String(value));$('static-view').textContent=value?(scene?.stats().softwareRenderer?'Try reduced 3D (slow)':'Use 3D view'):'Use static view';if(!value){if(chapter==='lab'&&result)scene?.update(result.frames[index]);else scene?.render();}}
$('static-view').addEventListener('click',()=>{if(scene)showStatic(!staticView);else void loadScene(true);});
$('scene').addEventListener('seizefreeze-context-lost',()=>{pause();showStatic(true);$('scene-caption').textContent='Graphics context lost. Static assembly and numerical results remain available.';});

function setChapter(value){
 chapter=value;pause();focusView=false;scene?.focus(null);$('focus-component').setAttribute('aria-pressed','false');$('focus-component').textContent='Focus selected component ↗';
 const lab=value==='lab',assembly=value==='assembly',placement=value==='placement';
 document.body.classList.toggle('placement-mode',placement);
 document.body.dataset.mode=value;
 $('anatomy-panel').hidden=!placement;$('assembly-panel').hidden=!assembly;$('lab-panel').hidden=!lab;
 $('laboratory').hidden=!lab;$('thermal-strip').hidden=!lab;$('signal-path').hidden=!lab;
 $('explode').hidden=!assembly;
 document.querySelector('.peel-control').hidden=!placement;
 for(const mode of ['placement','assembly','lab'])$(mode+'-tab').setAttribute('aria-pressed',String(mode===value));
 $('view-label').textContent=placement?'ANATOMICAL PLACEMENT':assembly?'PROPOSED DEVICE ASSEMBLY':'CORTICAL INTERFACE / SIMULATED';
 sceneCaption();
 syncScene();
}
function syncScene(){
 const assembly=chapter==='assembly', placement=chapter==='placement';
 scene?.cutaway(assembly&&sectionView);scene?.circuit(assembly&&circuitView);scene?.dimensions(assembly&&dimensionView);
 if(placement){
  scene?.select(null);scene?.explode(false);scene?.peel(peelProgress);scene?.update();cameraView('region');
 }else if(assembly){
  scene?.peel(1);cameraView('system');scene?.explode(exploded);
  for(const id of installed)scene?.seat?.(id);
  scene?.select(parts[selected].id);
 }else{
  scene?.peel(1);scene?.select(null);scene?.explode(false);cameraView('interface');if(result)drawFrame();
 }
}
$('placement-tab').addEventListener('click',()=>setChapter('placement'));
$('assembly-tab').addEventListener('click',()=>setChapter('assembly'));
$('lab-tab').addEventListener('click',()=>setChapter('lab'));
$('inspect-device').addEventListener('click',()=>setChapter('assembly'));
$('enter-lab').addEventListener('click',()=>{setChapter('lab');$('workspace').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});});
setPeel(peelProgress,false);
for(const [key,label] of Object.entries(scenarios)){const el=document.createElement('option');el.value=key;el.textContent=label;$('scenario').append(el);}$('scenario').value=options.scenario;
$('scenario').addEventListener('change',()=>{options.scenario=$('scenario').value;compute();});
const controls=[['currentLimit','Actuator current limit',0,0.8,0.02,'A'],['contactResistance','Contact resistance',0.5,20,0.5,'K/W'],['rejectionResistance','Rejection resistance',1,40,1,'K/W'],['initialTemperature','Initial tissue + device',32,39,0.5,'°C']];
for(const [name,label,min,max,step,unit] of controls){const wrap=document.createElement('div');const l=document.createElement('label');l.htmlFor=name;l.innerHTML=`${label}<output id="${name}-output" for="${name}">${options[name]} ${unit}</output>`;const input=document.createElement('input');Object.assign(input,{id:name,type:'range',min,max,step,value:options[name]});input.addEventListener('input',()=>{$(`${name}-output`).textContent=`${input.value} ${unit}`;});input.addEventListener('change',()=>{options[name]=Number(input.value);compute();});wrap.append(l,input);$('parameters').append(wrap);}
$('reset-parameters').addEventListener('click',()=>{for(const [name,,,,,unit] of controls){options[name]=defaults[name];$(name).value=defaults[name];$(`${name}-output`).textContent=`${defaults[name]} ${unit}`;}compute();});

function compute(){pause();sensitivityId++;sensitivityResult=null;sensitivitySignature='';$('sensitivity-results').hidden=true;$('sensitivity-status').textContent='Waiting for the updated active model…';index=0;result=null;modelError='';$('timeline').value=0;for(const id of ['play','replay','timeline'])$(id).disabled=true;$('scenario-explanation').textContent=descriptions[options.scenario];$('model-status').textContent='Recomputing the coupled energy balance in a worker…';$('teaching').textContent='Recomputing the model. Previous results are hidden until the new calculation is complete.';for(const id of ['surface-value','hot-value','current-value','energy-value','contact-flow','cold-flow','electrical-flow','hot-flow','rejected-flow','balance-flow'])$(id).textContent='—';$('clock').textContent='0.0 s';$('controller-state').textContent='Recomputing illustrative controller…';$('depth-cells').replaceChildren();for(const id of ['signal-chart','temperature-chart','power-chart','control-chart'])$(id).replaceChildren();simulationId++;try{worker.postMessage({id:simulationId,options});}catch(e){solverFailure(e.message);}}
function solverFailure(message){sensitivityId++;sensitivityResult=null;sensitivitySignature='';$('sensitivity-results').hidden=true;$('sensitivity-status').textContent='Comparison unavailable while the solver is unavailable.';modelError=message;pause();$('model-status').textContent=`Model unavailable: ${message}. Read the model notes for reproducible offline checks.`;$('teaching').textContent='The solver could not complete. No simulated output is being presented.';for(const id of ['play','replay','timeline'])$(id).disabled=true;}
function receive(data){if(data.id!==simulationId||disposed)return;if(data.error){solverFailure(data.error);return;}result=data.result;index=0;for(const id of ['play','replay','timeline'])$(id).disabled=false;$('model-status').textContent=`16 depth cells · Δt ${result.params.dt} s · 20 displayed samples/s · energy residual ≤ ${result.summary.maxResidual.toExponential(1)} J`;$('timeline').max=result.params.duration;makeCharts();drawFrame();if(activeDepth==='model')showDepth('model');if($('sensitivity-study').open)requestSensitivity();}
function pause(){playing=false;cancelAnimationFrame(animation);$('play').textContent='Play · 4×';}
function play(){if(!result)return;if(playing){pause();return;}if(index>=result.frames.length-1)index=0;playing=true;lastTime=0;let elapsed=result.frames[index].t,drawnIndex=-1;$('play').textContent='Pause';const tick=time=>{if(!playing)return;if(!lastTime)lastTime=time;elapsed=Math.min(result.params.duration,elapsed+(time-lastTime)/1000*4);lastTime=time;index=Math.min(result.frames.length-1,Math.round(elapsed*20));if(index!==drawnIndex){drawFrame();drawnIndex=index;}if(elapsed>=result.params.duration){pause();return;}animation=requestAnimationFrame(tick);};animation=requestAnimationFrame(tick);}
$('play').addEventListener('click',play);$('replay').addEventListener('click',()=>{pause();index=0;drawFrame();});$('timeline').addEventListener('input',()=>{pause();if(result){index=Math.min(result.frames.length-1,Math.round(Number($('timeline').value)*20));drawFrame();}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
const fmt=(n,d=2)=>n===null||!Number.isFinite(n)?'unavailable':n.toFixed(d);
function teaching(frame){if(frame.sensor===null)return'The temperature sensor has failed. The illustrative fault check latches current off. Stored heat and passive heat transfer continue.';if(frame.state.includes('interlock'))return'An assumed engineering cutoff latched the command off. This is a controller demonstration; the cutoff is not a tissue-safety threshold.';if(frame.t<18)return'Begin with the thermal baseline. No synthetic event has arrived. Changing the initial temperature also changes this starting state.';if(options.scenario==='disabled')return'The synthetic event is present, but control is disabled. Compare temperature and energy with actuation; do not interpret the waveform as an outcome.';if(frame.current>0)return frame.command>frame.current+1e-5?'The detector requests actuation, but current is saturated. The delivered current—not the request—sets thermoelectric heat transfer.':'Current pumps heat across the thermoelectric element. Extracted heat plus electrical power enters the finite hot side. The sensor reports a lagged temperature.';if(frame.t>40)return'Current is off. Heat stored in tissue and the device still moves by conduction, perfusion and finite heat rejection. The synthetic event follows its independent schedule.';return'The detector has not issued an active command at this moment. The feature, delay and scenario determine when actuation begins.';}
function drawFrame(){if(!result)return;const f=result.frames[index];$('timeline').value=f.t;$('clock').textContent=`${fmt(f.t,1)} s`;$('surface-value').textContent=`${fmt(f.tissue[0])} °C`;$('hot-value').textContent=`${fmt(f.Th)} °C`;$('current-value').textContent=`${fmt(f.command)} → ${fmt(f.current)} A`;$('energy-value').textContent=`${fmt(f.energy)} J`;$('controller-state').textContent=`${f.state} · sensor ${f.sensor===null?'failed':`${fmt(f.sensor)} °C`} · illustrative logic`;const explanation=teaching(f);if($('teaching').textContent!==explanation)$('teaching').textContent=explanation;$('field-range').textContent=`${fmt(f.tissue[0],1)} → ${fmt(f.tissue.at(-1),1)} °C`;$('depth-cells').replaceChildren(...f.tissue.map((v,i)=>{const cell=document.createElement('span');cell.style.background=temperatureColor(v);cell.title=`Cell ${i+1}, depth ${((i+.5)*result.params.dz*1000).toFixed(2)} mm: ${fmt(v)} °C`;return cell;}));for(const [id,value] of [['contact-flow',f.qContact],['cold-flow',f.qc],['electrical-flow',f.power],['hot-flow',f.qh],['rejected-flow',f.rejected]])$(id).textContent=`${fmt(value,3)} W`;$('balance-flow').textContent=`${f.residual.toExponential(2)} J`;document.querySelectorAll('.chart-cursor').forEach(el=>el.setAttribute('x1',30+f.t/result.params.duration*550));document.querySelectorAll('.chart-cursor').forEach(el=>el.setAttribute('x2',30+f.t/result.params.duration*550));if(chapter==='lab'&&!staticView)scene?.update(f);}
function temperatureColor(v){const z=Math.max(0,Math.min(1,(v-28)/14));const a=z<.643?[111,204,222]:[182,185,177],b=z<.643?[182,185,177]:[232,173,115],t=z<.643?z/.643:(z-.643)/.357;return`rgb(${a.map((n,i)=>Math.round(n+(b[i]-n)*t)).join(',')})`;}
const ns='http://www.w3.org/2000/svg';function svgEl(tag,attrs,text){const e=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,v));if(text!==undefined)e.textContent=text;return e;}
function chart(id,series,min,max,unit,detector=false){const svg=$(id);svg.replaceChildren();const y=v=>150-(v-min)/(max-min)*130;for(let j=0;j<4;j++){const v=min+(max-min)*j/3,yy=y(v);svg.append(svgEl('line',{x1:30,x2:580,y1:yy,y2:yy,stroke:'#39505a','stroke-width':.7}),svgEl('text',{x:24,y:yy+3,fill:'#c0cdce','font-size':9,'text-anchor':'end'},fmt(v,Math.abs(max-min)<10?1:0)));}for(const t of [0,30,60,90,120])svg.append(svgEl('text',{x:30+t/120*550,y:172,fill:'#c0cdce','font-size':9,'text-anchor':'middle'},`${t}s`));if(detector){for(let i=0;i<result.frames.length;i+=4){const f=result.frames[i];if(f.detected)svg.append(svgEl('rect',{x:30+f.t/120*550,y:12,width:1.1,height:4,fill:'#c0a8e4'}));}}for(const [key,color,dash] of series){let path='',active=false;for(let i=0;i<result.frames.length;i+=2){const f=result.frames[i],v=f[key];if(v===null){active=false;continue;}path+=`${active?'L':'M'}${(30+f.t/120*550).toFixed(1)},${y(v).toFixed(1)}`;active=true;}svg.append(svgEl('path',{d:path,stroke:color,fill:'none','stroke-width':1.6,...(dash?{'stroke-dasharray':dash}:{})}));}svg.append(svgEl('line',{class:'chart-cursor',x1:30,x2:30,y1:8,y2:153,stroke:'#eef5ed','stroke-width':1,'stroke-dasharray':'3 3'}));svg.append(svgEl('text',{x:30,y:8,fill:'#d2e0df','font-size':8},unit));}
function makeCharts(){if(!result)return;chart('signal-chart',[['signal','#c0a8e4'],['feature','#e8def4','5 3']],-130,130,'µV');const low=Math.floor(Math.min(...result.frames.flatMap(f=>[f.tissue[0],f.Tc,f.sensor??f.Tc]))-1),high=Math.ceil(Math.max(...result.frames.map(f=>f.Th))+1);result.frames.forEach(f=>{f.surfaceCell=f.tissue[0];});chart('temperature-chart',[['surfaceCell','#94e2e8'],['Tc','#94e2e8','6 4'],['sensor','#d7e2df','2 4'],['Th','#e7b77d']],low,high,'°C');$('temperature-scale').textContent=`Axis ${low}–${high} °C; auto-scaled.`;const pMin=Math.min(-.05,...result.frames.map(f=>f.qc)),pMax=Math.max(.1,...result.frames.map(f=>f.qh));chart('power-chart',[['qc','#94e2e8'],['power','#8fbcfa'],['qh','#e7b77d']],pMin*1.1,pMax*1.1,'W');$('power-scale').textContent=`Axis ${fmt(pMin*1.1)}–${fmt(pMax*1.1)} W; auto-scaled.`;chart('control-chart',[['command','#bed7fc','5 3'],['current','#8fbcfa']],0,Math.max(.1,...result.frames.map(f=>f.command))*1.1,'A',true);}

let activeDepth='idea';
const equation=(title,latex,reading,symbols,status,component)=>`<article class="equation-card"><span class="equation-status">${status} / ${component}</span><h3>${title}</h3><div class="equation" tabindex="0" role="region" aria-label="${title} equation; scroll horizontally if needed" data-latex="${latex.replaceAll('"','&quot;')}"></div><p>${reading}</p><details><summary>Inspect symbols and units</summary><dl>${symbols.map(([symbol,definition])=>`<dt class="symbol">${symbol}</dt><dd> — ${definition}</dd>`).join('')}</dl></details></article>`;
function showDepth(depth){activeDepth=depth;$('sensitivity-study').hidden=depth!=='model';if(depth==='model'&&$('sensitivity-study').open)requestSensitivity();document.querySelectorAll('[data-depth]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.depth===depth)));if(depth==='idea'){$('depth-content').innerHTML=`<div class="depth-copy"><h2>Focal cortical cooling</h2><div><p>SeizeFreeze proposes electrical sensing and localized cortical cooling for drug-resistant focal epilepsy. The project includes early prototypes and a provisional patent application submitted in 2023.</p><p>Temperature can influence neural activity, and published animal experiments motivate exploring focal cooling. Translating that rationale into a chronic implant requires answers about where the heat goes, how much power is needed, and how tissue responds over time. <a href="https://pubmed.ncbi.nlm.nih.gov/11906508/" target="_blank" rel="noreferrer">See the original rat experiment ↗</a></p><p>In this lab, the electrical event is synthetic. Cooling changes the thermal model; it does not erase the event. A waveform returning to baseline reflects its scripted duration, never a demonstrated treatment effect.</p><p class="callout">A useful next step is a measured bench experiment: compare interface and hot-side temperatures, cooling rate, input power and recovery against this type of energy balance. Biological benefit and tolerability require separate studies.</p></div></div>`;}else if(depth==='path'){$('depth-content').innerHTML=`<div class="depth-copy"><h2>Development milestones</h2><div><p>Next steps include thermal bench testing, power and heat rejection measurements, fault testing, packaging studies and preclinical validation.</p><p>There is no market-size, regulatory-progress, clinical-superiority or battery-life estimate in this model. Electronics overhead, packaging losses, chronic tissue response and a viable rejection route remain development dependencies.</p></div></div><div class="path-grid">${[['01 / THERMAL BENCH','Cooling rate and spatial reach','Measure cooling rate and depth/lateral profiles in a calibrated phantom. Log contact pressure, interface resistance and environmental conditions. Compare blind predictions with held-out measurements.'],['02 / POWER + REJECTION','Power and heat rejection','Simultaneously measure current, voltage, cold-side heat flow, hot-side temperature and duty cycle. Test repeated events, restricted rejection and power interruption.'],['03 / CONTROL','Detection and fault response','Use labeled replay data to establish detector false alarms and missed events. Inject sensor lag, drift, disconnection, controller delays and stuck-actuator faults on a bench.'],['04 / PACKAGING','Packaging and chronic operation','Choose materials, fixation, encapsulation and power delivery through biocompatibility, leakage, corrosion, sterilization and manufacturing studies. This visual stack is not a qualified package.'],['05 / TRANSLATION','Preclinical validation','Establish an appropriate preclinical plan for focal cooling, chronic tissue effects and recovery. Published animal results remain specific to their model systems and conditions.'],['06 / RELEASE GATES','Development criteria','Independent protocol review, calibrated measurements, reproducible model error bounds and requirements-based failure testing must precede stronger device claims.']].map(([n,h,p])=>`<article><span class="evidence-type">${n}</span><h3>${h}</h3><p>${p}</p></article>`).join('')}</div>`;}else{const p=result?.params;$('depth-content').innerHTML=`<div class="depth-copy"><h2>Thermal model</h2><div><p>A one-dimensional tissue column is discretized into finite volumes along depth. Internal conduction cancels pairwise. A single boundary heat flux connects tissue to the cold plate; it is not repeated as a volume sink.</p><p>A cold-plate node and a hot-side node store heat. The constant-coefficient TEC balance couples them. A finite resistance rejects hot-side heat to an assumed fixed reservoir. This model computes no lateral thermal reach, biological effect or therapeutic outcome.</p><p><a href="./MODEL.md" target="_blank">Full equations, numerical method, coefficients and convergence ↗</a> · <a href="./EVIDENCE.md" target="_blank">Claim provenance ↗</a></p></div></div><div class="physics-grid">${equation('Heat inside tissue',String.raw`\rho c\,\partial_tT=k\partial_{zz}T+B(T_a-T)+q_m`,'Stored tissue heat changes through conduction, perfusion exchange and metabolic generation. The Pennes form is a continuum approximation; forearm origin does not validate cortical predictions.',[['T','tissue temperature, °C'],['ρ','assumed density, 1060 kg/m³'],['c','assumed heat capacity, 3600 J/(kg·K)'],['k','assumed conductivity, 0.5 W/(m·K)'],['z, t','depth m, time s'],['B','assumed perfusion coefficient, 40000 W/(m³·K)'],['Tₐ','assumed arterial temperature, 36.85 °C'],['qₘ','assumed metabolism, 6000 W/m³; chosen to balance 37 °C baseline']],'CONTINUUM APPROXIMATION','TISSUE')}${equation('One contact flux',String.raw`Q_{ct}=\frac{T_0-T_c}{R_{ct}+\Delta z/(2kA)}`,'Heat crosses the half-cell conduction path and the interface resistance in series. Positive flow leaves tissue and enters the cold plate. Finite contact resistance separates tissue and plate temperatures.',[['Qct','contact heat flow, W'],['T₀, Tc','first cell center and cold-plate temperatures, °C'],['Rct',`assumed contact resistance, ${p?.contactResistance??4} K/W`],['Δz','cell thickness, 0.5 mm default'],['A','modeled contact area, 100 mm²']],'DISCRETE CONSERVATIVE FLUX','CONTACT')}${equation('Current and cold-side heat',String.raw`Q_c=\alpha I T_c^{K}-\tfrac12 I^2R-K_{TE}(T_h-T_c)`,'Peltier pumping minus half the Joule heating minus passive back-conduction sets net extraction. This is a lumped, constant-coefficient module approximation.',[['α','assumed module Seebeck coefficient, 0.012 V/K'],['I','actual current, A'],['Tcᴷ','cold-plate absolute temperature, Tc + 273.15 K'],['R','assumed electrical resistance, 2 Ω'],['KTE','assumed TEC conductance, 0.035 W/K'],['Th','hot-side temperature, °C']],'LUMPED APPROXIMATION','THERMOELECTRIC')}${equation('Hot-side energy balance',String.raw`P=\alpha I(T_h-T_c)+I^2R,\quad Q_h=Q_c+P`,'Electricity is not free heat extraction. Electrical input joins the pumped heat at the hot side; Qh = Qc + P is the model’s thermoelectric energy identity.',[['P','TEC electrical input power, W; excludes electronics overhead'],['Qh','TEC heat delivered to hot side, W'],['Qc','heat extracted at cold side, W; can be negative'],['I, R, α','as defined for the TEC']],'ENERGY IDENTITY WITHIN MODEL','HOT SIDE')}${equation('Two finite thermal stores',String.raw`C_c\dot T_c=Q_{ct}+Q_{ins}-Q_c`,'The cold node stores heat instead of changing temperature instantaneously. The hot node obeys Ch dTh/dt = Qh − Qrej − Qpar. Hot-to-tissue leakage is added to the tissue only once.',[['Cc, Ch','assumed thermal capacities, 0.8 and 6 J/K'],['Qins','reservoir-to-cold leak, (Tres − Tc)/80 K/W'],['Qpar','hot-to-tissue leak, (Th − T₀)/120 K/W'],['Qrej',`hot-to-reservoir flow, (Th − 37)/${p?.rejectionResistance??8} K/W`]],'LUMPED STORAGE APPROXIMATION','PACKAGE')}${equation('Illustrative feedback controller',String.raw`I=\min\!\left(I_{max},\max(0,g(T_s-T_*))\right)`,'When the detector is active, a proportional controller requests current from a lagged sensor. Interlocks and scenario shutdown can set current to zero. No neural response is inferred.',[['Ts','lagged synthetic temperature measurement, °C'],['T*','assumed demonstration target 34 °C, not a clinical recommendation'],['g','assumed gain 0.12 A/K'],['Imax',`actual scenario limit ${p?.currentLimit??.32} A`],['interlocks','assumed 28 °C cold plate / 42 °C hot side; demonstration bounds, not safe tissue limits']],'ILLUSTRATIVE CONTROL LAW','ELECTRONICS')}</div><details class="model-notes"><summary>Boundary conditions, assumptions and numerical checks</summary><p>Initial tissue and device temperatures: ${p?.initialTemperature??37} °C. Deep tissue: fixed 37 °C with a half-cell conduction resistance. Surface: contact flux to cold plate plus explicitly accounted hot-side leakage. No lateral flux is modeled. Reservoir: fixed 37 °C. Perfusion and metabolism balance at 37 °C by construction.</p><p>Forward Euler, Δt = 0.01 s; 16 depth cells over 8 mm, Δz = 0.5 mm. A conservative stability bound is enforced. Display sampling is 20 Hz; the synthetic waveform is deliberately slowed for teaching and is not diagnostic ECoG. Parameters are illustrative assumptions, uncalibrated to hardware or individual tissue.</p><p>Verification uses thermal equilibrium, passive relaxation, independent event signals, actuator constraints, failure behavior, whole-system energy accounting and time/space refinement. See the reproducible script and current results in MODEL.md. Energy closure checks bookkeeping; it does not establish physiological accuracy.</p><table class="parameter-table"><caption>Active scenario assumptions, not measured values</caption><thead><tr><th>Parameter</th><th>Active value</th><th>Status</th></tr></thead><tbody>${[['Contact resistance',`${p?.contactResistance??4} K/W`],['Rejection resistance',`${p?.rejectionResistance??8} K/W`],['Current limit',`${p?.currentLimit??.32} A`],['Initial temperature',`${p?.initialTemperature??37} °C`],['Sensor time constant',`${p?.sensorLag??.8} s`],['TEC / tissue parameters','See MODEL.md']].map(([a,b])=>`<tr><td>${a}</td><td>${b}</td><td>Modeling assumption</td></tr>`).join('')}</tbody></table><p><a href="https://doi.org/10.1152/jappl.1948.1.2.93" target="_blank" rel="noreferrer">Pennes (1948), original bioheat formulation ↗</a> · <a href="https://thermal.ferrotec.com/technology/thermoelectric-reference-guide/thermalref11/" target="_blank" rel="noreferrer">Ferrotec module equations ↗</a></p></details>`;renderMath();}}
const sensitivityColors=['#8ab9c6','#edf2eb','#d8b283'],sensitivityDashes=['5 4','','2 4'];
function requestSensitivity(){
 if(!worker||!result){$('sensitivity-status').textContent=modelError?`Comparison unavailable: ${modelError}`:'Waiting for the active model.';return;}
 const signature=JSON.stringify([options,sensitivityAxis]);if(signature===sensitivitySignature)return;
 sensitivitySignature=signature;sensitivityResult=null;const id=++sensitivityId;
 $('sensitivity-results').hidden=true;$('sensitivity-status').textContent='Computing three coupled trajectories in the worker…';
 try{worker.postMessage({kind:'sensitivity',id,axis:sensitivityAxis,options:{...options}});}catch(error){receiveSensitivity({id,error:error.message});}
}
function comparisonChart(id,key,label){
 const svg=$(id),runs=sensitivityResult.runs,values=runs.flatMap(run=>run.frames.filter((_,i)=>i%4===0).map(f=>key==='cell'?f.tissue[0]:f[key]));
 let low=Math.floor(Math.min(...values)*2)/2,high=Math.ceil(Math.max(...values)*2)/2;if(high-low<1){low-=.5;high+=.5;}
 const duration=runs[1].params.duration,x=t=>46+t/duration*532,y=v=>188-(v-low)/(high-low)*164;svg.replaceChildren();
 for(let i=0;i<5;i++){const v=low+(high-low)*i/4,yy=y(v);svg.append(svgEl('line',{x1:46,x2:578,y1:yy,y2:yy,stroke:'#344c57','stroke-width':.6}),svgEl('text',{x:38,y:yy+4,fill:'#bfd0d7','font-size':10,'text-anchor':'end'},v.toFixed(1)));}
 for(let i=0;i<5;i++){const t=duration*i/4;svg.append(svgEl('text',{x:x(t),y:210,fill:'#bfd0d7','font-size':10,'text-anchor':'middle'},t.toFixed(0)));}
 svg.append(svgEl('text',{x:46,y:13,fill:'#bfd0d7','font-size':10},'°C'),svgEl('text',{x:578,y:226,fill:'#bfd0d7','font-size':10,'text-anchor':'end'},'Time (s)'));
 runs.forEach((run,j)=>{const path=run.frames.filter((_,i)=>i%4===0||i===run.frames.length-1).map((f,i)=>`${i?'L':'M'}${x(f.t).toFixed(2)},${y(key==='cell'?f.tissue[0]:f[key]).toFixed(2)}`).join('');svg.append(svgEl('path',{d:path,fill:'none',stroke:sensitivityColors[j],'stroke-width':j===1?2.1:1.7,'stroke-dasharray':sensitivityDashes[j]}));});
 svg.setAttribute('aria-label',`${label}. Three computed trajectories over ${duration} seconds; effective resistances ${runs.map(r=>r.parameter.toFixed(2)).join(', ')} K/W. Exact endpoints in the adjacent table.`);
}
function receiveSensitivity(data){
 if(data.id!==sensitivityId||disposed)return;
 if(data.error){sensitivityResult=null;sensitivitySignature='';$('sensitivity-status').textContent=`Comparison unavailable: ${data.error}`;return;}
 sensitivityResult=data.result;const {runs}=sensitivityResult;
 $('sensitivity-status').textContent=`${runs.length} computed runs · ${runs[1].params.duration} s · energy residual ≤ ${Math.max(...runs.map(r=>r.summary.maxResidual)).toExponential(1)} J`;
 $('sensitivity-results').hidden=false;
 $('sensitivity-legend').innerHTML=runs.map((r,j)=>`<span><svg width="30" height="12" aria-hidden="true"><path d="M0 6H30" stroke="${sensitivityColors[j]}" stroke-width="2" stroke-dasharray="${sensitivityDashes[j]}"/></svg>${fmt(r.parameter,2)} K/W${r.clamped?' · range limited':''}${j===1?' · active assumption':''}</span>`).join('');
 comparisonChart('sensitivity-hot','Th','Hot-side temperature');comparisonChart('sensitivity-tissue','cell','Superficial tissue cell temperature');
 $('sensitivity-table').innerHTML=runs.map(r=>`<tr><td>${fmt(r.parameter,2)}${r.clamped?' (range limited)':''}</td><td>${fmt(r.endpoints.minimumSuperficialCell,3)}</td><td>${fmt(r.endpoints.peakHot,3)}</td><td>${fmt(r.summary.electricalEnergy,3)}</td></tr>`).join('');
 $('sensitivity-caption').textContent=`Temperature extrema from 20 Hz outputs over ${runs[1].params.duration} s. First tissue cell center: ${fmt(runs[1].params.dz*500,2)} mm depth.`;
 const low=runs[0],high=runs[2];
 $('sensitivity-reading').textContent=sensitivityAxis==='rejectionResistance'?`At ${fmt(low.parameter,2)} and ${fmt(high.parameter,2)} K/W, peak hot-side temperature is ${fmt(low.endpoints.peakHot,3)} and ${fmt(high.endpoints.peakHot,3)} °C. A larger rejection resistance reduces the magnitude of reservoir heat exchange for a given temperature difference. These are model results, not tissue safety limits.`:`At ${fmt(low.parameter,2)} and ${fmt(high.parameter,2)} K/W, minimum cell temperature is ${fmt(low.endpoints.minimumSuperficialCell,3)} and ${fmt(high.endpoints.minimumSuperficialCell,3)} °C; TEC energy is ${fmt(low.summary.electricalEnergy,3)} and ${fmt(high.summary.electricalEnergy,3)} J. Inspect both the tissue response and electrical cost: feedback changes the current in each run.`;
}
$('compare-assumptions').addEventListener('click',()=>{showDepth('model');$('sensitivity-study').open=true;$('sensitivity-study').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});});
$('sensitivity-study').addEventListener('toggle',()=>{if($('sensitivity-study').open)requestSensitivity();});
for(const button of document.querySelectorAll('[data-sensitivity]'))button.addEventListener('click',()=>{sensitivityAxis=button.dataset.sensitivity;for(const b of document.querySelectorAll('[data-sensitivity]'))b.setAttribute('aria-pressed',String(b===button));requestSensitivity();});
$('download-sensitivity').addEventListener('click',()=>{
 if(!sensitivityResult)return;
 const rows=['status,axis,effectiveResistance_K_per_W,time_s,superficialCell_C,coldPlate_C,hotSide_C,current_A,tecPower_W,tecEnergy_J,energyResidual_J,scenario,currentLimit_A,initialTemperature_C,duration_s,dt_s,dz_m,contactInput_K_per_W,rejectionInput_K_per_W'];
 for(const run of sensitivityResult.runs)for(const f of run.frames)rows.push(['simulated_assumptions',sensitivityAxis,run.parameter,f.t,f.tissue[0],f.Tc,f.Th,f.current,f.power,f.energy,f.residual,run.params.scenario,run.params.currentLimit,run.params.initialTemperature,run.params.duration,run.params.dt,run.params.dz,sensitivityAxis==='contactResistance'?run.inputValue:options.contactResistance,sensitivityAxis==='rejectionResistance'?run.inputValue:options.rejectionResistance].join(','));
 const url=URL.createObjectURL(new Blob([rows.join('\n')],{type:'text/csv;charset=utf-8'})),link=document.createElement('a');link.href=url;link.download=`seizefreeze-${sensitivityAxis}-simulated.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
let mathScript;
function renderMath(){
 const equations=document.querySelectorAll('[data-latex]');
 if(window.katex){
  equations.forEach(el=>window.katex.render(el.dataset.latex,el,{throwOnError:false,displayMode:true,output:'htmlAndMathml',strict:'error'}));
  return;
 }
 equations.forEach(el=>{el.textContent=el.dataset.latex;});
 if(mathScript)return;
 const styles=document.createElement('link');
 styles.rel='stylesheet';styles.href=new URL('./vendor/katex.min.css',import.meta.url);
 mathScript=document.createElement('script');mathScript.src=new URL('./vendor/katex.min.js',import.meta.url);
 mathScript.addEventListener('load',renderMath,{once:true});
 document.head.append(styles,mathScript);
}
document.querySelectorAll('[data-depth]').forEach(b=>b.addEventListener('click',()=>showDepth(b.dataset.depth)));
selectPart(0,false);showDepth('idea');showStatic(true);setChapter(chapter);
try{worker=new Worker('./worker.js',{type:'module'});worker.addEventListener('message',e=>e.data.kind==='sensitivity'?receiveSensitivity(e.data):receive(e.data));worker.addEventListener('error',()=>solverFailure('Worker failed to load or execute.'));compute();}catch(e){solverFailure(e.message);}
async function loadScene(requested=false){
 const button=$('static-view'), loading=$('scene-loading');
 if(button.disabled)return;
 button.disabled=true;button.textContent='Loading 3D…';loading.hidden=false;
 loading.textContent='Loading reference anatomy…';
 try {
  const {createScene}=await import('./scene.js');
  const ready=await createScene($('scene'),id=>{
   const j=parts.findIndex(p=>p.id===id);
   if(j>=0){if(chapter!=='assembly')setChapter('assembly');selectPart(j);}
  },value=>setPeel(value,false));
  if(disposed){ready.dispose();return;}
  scene=ready;sceneError='';
  const {device:fit,softwareRenderer}=scene.stats();
  $('contact-fit-note').textContent=`Sampled datum-to-cortex gap: ${fit.contactThicknessRangeMm.map(v=>v.toFixed(1)).join('–')} mm. Rigid parts clear the raw reference cortex by at least ${fit.rigidClearanceMm.toFixed(1)} mm for display; this is not a permissible implant gap or tissue-pressure specification.`;
  syncScene();
  showStatic(softwareRenderer&&!requested);
 } catch(error){
  sceneError=error.message;
  showStatic(true);
  button.textContent='Retry 3D';
  $('scene-caption').textContent='3D could not load. The static diagram, component descriptions and numerical lab are available.';
 } finally {
  loading.hidden=true;button.disabled=false;
 }
}
window.seizefreeze={sensitivity:()=>sensitivityResult,snapshot:()=>({chapter,selected:parts[selected].id,installed:[...installed],index,playing,staticView,sceneError,modelError,scenario:options.scenario,frame:result?.frames[index],params:result?.params,summary:result?.summary,peel:peelProgress,stats:scene?.stats()}),goTo:t=>{pause();if(result){index=Math.max(0,Math.min(result.frames.length-1,Math.round(t*20)));drawFrame();}}};
window.addEventListener('pagehide',event=>{pause();if(event.persisted)return;disposed=true;worker?.terminate();scene?.dispose();});
window.addEventListener('pageshow',event=>{if(event.persisted)scene?.render();});
if(!navigator.connection?.saveData)void loadScene();
