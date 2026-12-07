/** Edge-snapped separation of source surface triangles; no internal anatomy is generated. */
export function inciseSurface({rest,faces}, samples, pins, sampleVertices=[]) {
  if(!Array.isArray(samples)||samples.length<2||samples.some(p=>p.length!==3||!p.every(Number.isFinite)))return {error:'Draw a continuous stroke across the surface.'};
  const count=rest.length/3,incident=Array.from({length:count},()=>[]),edges=new Map();
  const key=(a,b)=>a<b?`${a}:${b}`:`${b}:${a}`;
  for(let f=0;f<faces.length;f+=3)for(let j=0;j<3;j++){
    const a=faces[f+j],b=faces[f+(j+1)%3];incident[a].push(f/3);
    const k=key(a,b);if(!edges.has(k))edges.set(k,{a,b,faces:[]});edges.get(k).faces.push(f/3);
  }
  if(sampleVertices.some(ids=>ids&&(!Array.isArray(ids)||ids.length!==3||ids.some(i=>!Number.isInteger(i)||i<0||i>=count))))return {error:"Invalid source triangle contact"};
  const graph=Array.from({length:count},()=>[]),allVertices=Uint32Array.from({length:count},(_,i)=>i);
  for(const {a,b,faces:ff} of edges.values())if(ff.length<=2&&!pins[a]&&!pins[b]){
    const d=Math.hypot(rest[a*3]-rest[b*3],rest[a*3+1]-rest[b*3+1],rest[a*3+2]-rest[b*3+2]);graph[a].push([b,d]);graph[b].push([a,d]);
  }
  const nearest=(p,allowed)=>{let best=Infinity,id=-1;for(const i of allowed||allVertices)if(graph[i].length||pins[i]){const d=Math.hypot(rest[i*3]-p[0],rest[i*3+1]-p[1],rest[i*3+2]-p[2]);if(d<best){best=d;id=i;}}return id>=0&&!pins[id]?id:-1;};
  const stroke=[];let length=0;
  for(let sampleIndex=0;sampleIndex<samples.length;sampleIndex++){
    const sample=samples[sampleIndex],end=nearest(sample,sampleVertices[sampleIndex]);if(end<0)return {error:'This support region cannot be incised.'};
    if(!stroke.length){stroke.push(end);continue;}const start=stroke.at(-1);if(start===end)continue;
    const dist=new Float64Array(count).fill(Infinity),prev=new Int32Array(count).fill(-1),used=new Uint8Array(count);dist[start]=0;
    for(let n=0;n<count;n++){
      let u=-1,d=Infinity;for(let j=0;j<count;j++)if(!used[j]&&dist[j]<d){d=dist[j];u=j;}
      if(u<0||d>.7)break;if(u===end)break;used[u]=1;
      for(const [v,w] of graph[u]){if(d+w<dist[v]){dist[v]=d+w;prev[v]=u;}}
    }
    if(prev[end]<0)return {error:'Keep the stroke short, continuous and away from fixed supports.',code:'path'};
    const path=[];for(let v=end;v!==start;v=prev[v])path.push(v);path.reverse();
    // Loop erasure tolerates finger jitter and different pointer sample rates.
    for(const v of path){const existing=stroke.indexOf(v);if(existing>=0)stroke.splice(existing+1);else stroke.push(v);}
    length=0;for(let i=1;i<stroke.length;i++)length+=graph[stroke[i-1]].find(([v])=>v===stroke[i])[1];
    if(length>.7||stroke.length>48)return {error:'Use a shorter incision through the surface.',code:'path'};
  }
  if(stroke.length<3)return {error:'Draw a slightly longer stroke across the surface.'};
  const cuts=new Set();for(let i=1;i<stroke.length;i++)cuts.add(key(stroke[i-1],stroke[i]));
  const positions=Array.from(rest),parents=Array.from({length:count},(_,i)=>i),result=Uint32Array.from(faces),seams=[];
  for(const v of stroke){
    const pending=new Set(incident[v]),groups=[];
    while(pending.size){const stack=[pending.values().next().value],group=[];pending.delete(stack[0]);
      while(stack.length){const f=stack.pop();group.push(f);for(let j=0;j<3;j++){const w=faces[f*3+j];if(w===v||cuts.has(key(v,w)))continue;for(const other of edges.get(key(v,w)).faces)if(pending.delete(other))stack.push(other);}}
      groups.push(group);
    }
    if(groups.length!==2)continue;
    const duplicate=positions.length/3;positions.push(...rest.slice(v*3,v*3+3));parents.push(v);seams.push([v,duplicate]);
    groups[1].forEach(f=>{for(let j=0;j<3;j++)if(result[f*3+j]===v)result[f*3+j]=duplicate;});
    // A small illustrative opening exposes the seam; it does not create a tissue cross-section.
    for(let side=0;side<2;side++){
      const direction=[0,0,0];for(const f of groups[side])for(let j=0;j<3;j++){const u=faces[f*3+j];for(let k=0;k<3;k++)direction[k]+=rest[u*3+k]-rest[v*3+k];}
      const shortest=Math.min(...graph[v].map(([,distance])=>distance));
      const opening=Math.min(.018,shortest*.18),magnitude=Math.hypot(...direction);
      if(magnitude>0)for(let k=0;k<3;k++)positions[(side?duplicate:v)*3+k]+=direction[k]/magnitude*opening;
    }
  }
  if(!seams.length)return {error:'This stroke cannot safely separate the surface. Try another area of the surface.'};
  return {rest:Float64Array.from(positions),faces:result,parents:Uint32Array.from(parents),seams,stroke,length,derivedOperation:'Edge-snapped source surface split with edge-length-bounded illustrative seam opening (maximum 0.018 units per side); no internal anatomy.'};
}

// A finger grips one lip; a short path around the cut tips must not pull the opposite lip too.
export function restrictCutGrip(rest,weights,grabbed,seams) {
  if(!seams?.length)return;
  const p=Array.from(rest.slice(grabbed*3,grabbed*3+3));let nearest=null,best=Infinity;
  for(const [a,b] of seams){
    const center=[0,1,2].map(k=>(rest[a*3+k]+rest[b*3+k])/2),axis=[0,1,2].map(k=>rest[a*3+k]-rest[b*3+k]),length=Math.hypot(...axis);
    if(length<1e-8)continue;
    const distance=Math.hypot(...center.map((v,k)=>v-p[k]));
    if(distance<best){best=distance;nearest={center,axis:axis.map(v=>v/length)};}
  }
  if(!nearest||best>.5)return;
  const {center,axis}=nearest,sign=Math.sign(p.reduce((sum,v,k)=>sum+(v-center[k])*axis[k],0));
  if(!sign)return;
  for(let i=0;i<weights.length;i++)if(weights[i]&&[0,1,2].reduce((sum,k)=>sum+(rest[i*3+k]-center[k])*axis[k]*sign,0)<-1e-5)weights[i]=0;
}
