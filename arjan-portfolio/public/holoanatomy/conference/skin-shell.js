/** Reconstruct the source author’s inward Solidify display shell; not measured skin or fat. */
export function skinDisplayDepth(part) {
  if(part?.tissue!=='SKIN')return 0;
  const modifier=part.sourceModifiers?.find(m=>m.type==='SOLIDIFY'&&m.offset===-1);
  const metres=modifier?.thicknessMetres;
  return Number.isFinite(metres)&&metres>0&&metres<=.01&&part.runtimeDisplay?.unitsPerMetre===10?metres*part.runtimeDisplay.unitsPerMetre:0;
}
export function skinShellIndices(faces,count) {
  const indices=[],edges=new Map();
  for(let f=0;f<faces.length;f+=3){
    const a=faces[f],b=faces[f+1],c=faces[f+2];indices.push(c+count,b+count,a+count);
    for(const [u,v]of [[a,b],[b,c],[c,a]]){
      const key=u<v?`${u}:${v}`:`${v}:${u}`;
      if(edges.has(key))edges.get(key).uses++;
      else edges.set(key,{a:u,b:v,uses:1});
    }
  }
  for(const {a,b,uses}of edges.values())if(uses===1)indices.push(a,a+count,b+count,a,b+count,b);
  return Uint32Array.from(indices);
}
