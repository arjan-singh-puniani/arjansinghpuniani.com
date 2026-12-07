/** Bounded virtual blade coupling in screen pixels; illustrative resistance, not measured force. */
export class CutStroke {
  constructor(x,y,time=0){this.tip={x,y};this.queue=[];this.time=time;this.load=0;}
  add(x,y){
    if(!Number.isFinite(x)||!Number.isFinite(y))return;
    const last=this.queue.at(-1)||this.tip;
    if(Math.hypot(x-last.x,y-last.y)>.1)this.queue.push({x,y});
  }
  advance(time,flush=false){
    const dt=Math.max(0,Math.min(50,time-this.time));this.time=time;
    let distance=0,previous=this.tip;
    for(const p of this.queue){distance+=Math.hypot(p.x-previous.x,p.y-previous.y);previous=p;}
    let budget=flush||distance<.15?distance:Math.max(distance-6,distance*(1-Math.exp(-dt/28)));
    const samples=[];
    while(budget>1e-6&&this.queue.length){
      const next=this.queue[0],dx=next.x-this.tip.x,dy=next.y-this.tip.y,L=Math.hypot(dx,dy);
      if(L<1e-6){this.queue.shift();continue;}
      const step=Math.min(2,budget,L);
      this.tip={x:this.tip.x+dx/L*step,y:this.tip.y+dy/L*step};samples.push(this.tip);budget-=step;
      if(L-step<1e-6)this.queue.shift();
    }
    // The bounded lag is a visual coupling cue; it cannot produce physical resistance on glass.
    this.load=this.queue.length?Math.min(1,Math.hypot(this.queue.at(-1).x-this.tip.x,this.queue.at(-1).y-this.tip.y)/6):0;
    return {samples,active:this.queue.length>0,load:this.load};
  }
}
