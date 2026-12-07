// Frame submission timing is an engineering check, not a measure of touch feel or learning.
export function frameSummary(intervals) {
  if(intervals.some(ms=>!Number.isFinite(ms)||ms<=0))throw Error('Invalid frame interval');
  if(intervals.length<30)return null;
  const sorted=[...intervals].sort((a,b)=>a-b),mean=intervals.reduce((a,b)=>a+b,0)/intervals.length;
  return {samples:intervals.length,meanMs:mean,p95Ms:sorted[Math.ceil(sorted.length*.95)-1],meanFPS:1000/mean,longFrames:intervals.filter(ms=>ms>50).length};
}

export function measureDevice(scene,done) {
  const previous=scene.onFrame,yaw=scene.yaw,view=scene.state.view,mode=scene.state.mode;
  const start=performance.now(),intervals=[],motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  const events=new AbortController();let last=null,finished=false;
  scene.transition=null;
  const finish=cancelled=>{
    if(finished)return;finished=true;events.abort();clearTimeout(timeout);scene.onFrame=previous;
    if(scene.state.view===view&&scene.state.mode===mode)scene.yaw=yaw;
    scene.invalidate();
    done({status:cancelled?'cancelled':'complete',method:'Rendered frame-submission intervals; 300 ms warmup, 3 seconds sampling',orbit:motion,view,summary:cancelled?null:frameSummary(intervals),dpr:scene.renderer.getPixelRatio(),viewport:[innerWidth,innerHeight],metrics:scene.metrics()});
  };
  const timeout=setTimeout(()=>finish(true),10000);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)finish(true);},{signal:events.signal});
  for(const event of ['pointerdown','keydown'])document.addEventListener(event,()=>finish(true),{capture:true,signal:events.signal});
  scene.onFrame=()=>{
    previous?.();
    const now=performance.now(),elapsed=now-start;
    if(scene.state.view!==view||scene.state.mode!==mode||scene.lost){finish(true);return;}
    if(elapsed>=300){if(last!==null)intervals.push(now-last);last=now;}
    if(elapsed>=3300){finish(false);return;}
    if(motion)scene.yaw=yaw+elapsed*.0002;
    scene.invalidate();
  };
  scene.invalidate();
  return ()=>finish(true);
}

export function reviewReport(state,deviceCheck,metrics) {
  return {
    schemaVersion:1,createdAt:new Date().toISOString(),
    scope:'Local engineering and practice-session evidence; not clinical validation or a learning-outcome study',
    specimen:state.view.startsWith('atlas_')?'Z-Anatomy / BodyParts3D source-aligned shoulder':'BodyParts3D original cuff',
    observations:structuredClone(state.observations),
    layerObservations:structuredClone(state.exposures),
    quiz:{completedQuestions:state.quiz.history.length,firstAttemptCorrect:state.quiz.score,assistedQuestions:state.quiz.history.filter(row=>row.assisted).length,history:structuredClone(state.quiz.history)},
    deviceCheck,metrics,
    reviewStatus:{independentAnatomyReview:'pending',physicalTouchReview:'not recorded',surgicalMechanics:'illustrative, uncalibrated'},
  };
}
