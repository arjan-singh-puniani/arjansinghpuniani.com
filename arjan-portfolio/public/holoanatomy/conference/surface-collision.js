/** Two-sided swept vertex/triangle contacts. Numerical clearance is not tissue thickness. */
const sub=(a,b)=>a.map((v,k)=>v-b[k]);
const dot=(a,b)=>a.reduce((sum,v,k)=>sum+v*b[k],0);
function normal([a,b,c]){
 const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
 const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,L=Math.hypot(x,y,z);return L>1e-10?[x/L,y/L,z/L]:null;
}
function inside(p,[a,b,c]){
 const u=sub(b,a),v=sub(c,a),w=sub(p,a),uu=dot(u,u),uv=dot(u,v),vv=dot(v,v),wu=dot(w,u),wv=dot(w,v),denom=uu*vv-uv*uv;
 if(denom<1e-18)return false;
 const x=(vv*wu-uv*wv)/denom,y=(uu*wv-uv*wu)/denom;
 return x>=-1e-6&&y>=-1e-6&&x+y<=1+1e-6;
}
export function contactTriangle(before,after){return{before,after,n0:normal(before),n1:normal(after)};}
export function triangleContact(previous,position,before,after,clearance=.003,escapeSide=0,prepared=null){
 const n0=prepared?prepared.n0:normal(before),n1=prepared?prepared.n1:normal(after);if(!n0||!n1)return null;
 const a=before[0],b=after[0],s0=(previous[0]-a[0])*n0[0]+(previous[1]-a[1])*n0[1]+(previous[2]-a[2])*n0[2],s1=(position[0]-b[0])*n1[0]+(position[1]-b[1])*n1[1]+(position[2]-b[2])*n1[2],side=Math.sign(s0);
 if(escapeSide&&s0*escapeSide<clearance&&s1*escapeSide>=s0*escapeSide)return null;
 // Existing source coincidences are not repaired by inflating or moving resting anatomy.
 if(Math.abs(s0)<1e-7||s1*side>=clearance||s1*side>=Math.abs(s0))return null;
 const t=Math.max(0,Math.min(1,(Math.abs(s0)-clearance)/Math.max(1e-12,Math.abs(s0)-s1*side)));
 const at=previous.map((v,k)=>v+(position[k]-v)*t),triangle=before.map((a,i)=>a.map((v,k)=>v+(after[i][k]-v)*t));
 if(!inside(at,triangle))return null;
 const projected=position.map((v,k)=>v+n1[k]*(side*clearance-s1));
 // Preserve tangential sliding while the impact point remains on this finite triangle.
 if(!inside(projected,after))return {position:at.map((v,k)=>v+(after[0][k]-triangle[0][k])+n1[k]*side*clearance),normal:n1,side};
 return {position:projected,normal:n1,side};
}
