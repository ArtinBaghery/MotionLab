'use strict';
const byId=id=>document.getElementById(id);
(() => {
 const pad=byId('surface'),ctx=pad.getContext('2d',{alpha:false});
 const palettes=[
  ['Aurora','#8cfee5','#4ea2eb','#9a8bfa','#e3fff6'],
  ['Solar flare','#ffd06e','#ff9860','#ec597a','#fff3ba'],
  ['Deep ocean','#65defe','#667efc','#a55eea','#d7edff']
 ];
 const capacity=2400;
 const x=new Float32Array(capacity),y=new Float32Array(capacity),vx=new Float32Array(capacity),vy=new Float32Array(capacity);
 let width=0,height=0,count=1200,palette=0,last=0,frames=0,total=0;
 let tx=.5,ty=.5,cx=.5,cy=.5,mode='Free orbit',pointer=null,tracked=false;
 let pinched=false,open=false,armed=false,lastBurst=-1000,waves=[];
 function seed(first,end){for(let i=first;i<end;i++){x[i]=Math.random()*width;y[i]=Math.random()*height;vx[i]=Math.random()-.5;vy[i]=Math.random()-.5;}}
 function resize(){
  const w=Math.max(1,pad.clientWidth),h=Math.max(1,pad.clientHeight);
  if(w===width&&h===height)return;
  if(width){for(let i=0;i<count;i++){x[i]*=w/width;y[i]*=h/height;}}
  const fresh=!width;width=w;height=h;pad.width=w;pad.height=h;if(fresh)seed(0,count);
 }
 function burst(){
  const now=performance.now();if(now-lastBurst<350)return;lastBurst=now;
  const px=cx*width,py=cy*height,r=Math.max(width,height)*.58;
  for(let i=0;i<count;i++){
   const dx=x[i]-px,dy=y[i]-py,d=Math.hypot(dx,dy);
   if(d<r&&d>.01){const kick=(1-d/r)*18/d;vx[i]+=dx*kick;vy[i]+=dy*kick;}
  }
  waves.push({x:px,y:py,t:now});armed=false;
 }
 MotionTracking.connect({onFrame({hand:h}){
  if(pointer!==null)return;
  tracked=!!h;if(!h){mode='Free orbit';pinched=open=armed=false;return;}
  tx=1-h.points[9].x;ty=h.points[9].y;
  const size=Math.max(.02,h.length),gap=h.pinchGap/size;
  pinched=gap<(pinched ? .40 : .27);
  const extended=h.extended;
  const spread=extended===4&&h.fingerSpan/size>.74&&!pinched;
  if(pinched||extended<=2)armed=true;
  if(spread&&!open&&armed)burst();
  open=spread;mode=pinched?'Black hole':spread?'Repulsion':extended<=2?'Attraction':'Orbit';
 }});
 function locate(e){const r=pad.getBoundingClientRect();tx=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));ty=Math.max(0,Math.min(1,(e.clientY-r.top)/r.height));}
 pad.onpointerdown=e=>{if(pointer!==null)return;pointer=e.pointerId;pad.setPointerCapture(pointer);locate(e);mode='Black hole';};
 pad.onpointermove=e=>{if(pointer===e.pointerId||(!tracked&&e.pointerType==='mouse'&&pointer===null)){locate(e);if(pointer===null)mode='Orbit';}};
 pad.onpointerleave=()=>{if(pointer===null&&!tracked)mode='Free orbit';};
 pad.onpointerup=e=>{if(e.pointerId===pointer)burst();};
 pad.onlostpointercapture=()=>{pointer=null;mode='Free orbit';armed=false;};
 byId('burst').onclick=burst;
 byId('palette').onclick=()=>{palette=(palette+1)%palettes.length;byId('palette').textContent='Palette · '+palettes[palette][0];};
 document.addEventListener('visibilitychange',()=>{last=frames=total=0;});
 function frame(now){
  resize();const elapsed=last?now-last:16.7;last=now;
  const dt=Math.max(.15,Math.min(2,elapsed/16.67));
  total+=Math.min(elapsed,150);frames++;
  if(frames>=60){
   const avg=total/frames,old=count;
   if(avg>22)count=Math.max(420,Math.floor(count*.78));
   else if(avg<18)count=Math.min(capacity,count+120);
   if(count>old)seed(old,count);frames=total=0;
  }
  if(mode==='Free orbit'){tx=.5+Math.sin(now*.00026)*.17;ty=.5+Math.cos(now*.00032)*.12;}
  const smooth=1-Math.exp(-dt*.26);cx+=(tx-cx)*smooth;cy+=(ty-cy)*smooth;
  const px=cx*width,py=cy*height,bh=mode==='Black hole',repel=mode==='Repulsion';
  const attract=bh?125:repel?-86:mode==='Attraction'?74:21,swirl=bh?62:repel?7:35;
  const drag=Math.pow(.979,dt),colors=palettes[palette],reach=Math.min(width,height)*.4;
  ctx.fillStyle='rgba(8,14,27,'+(1-Math.pow(.78,dt))+')';ctx.fillRect(0,0,width,height);
  for(let group=0;group<4;group++){
   ctx.beginPath();
   for(let i=group;i<count;i+=4){
    const dx=px-x[i],dy=py-y[i],r2=dx*dx+dy*dy;
    const gain=dt/(220+r2),spin=swirl*(group%2?1:-.7);
    vx[i]=vx[i]*drag+(dx*attract-dy*spin)*gain;
    vy[i]=vy[i]*drag+(dy*attract+dx*spin)*gain;
    const oldX=x[i],oldY=y[i];
    x[i]+=vx[i]*dt;y[i]+=vy[i]*dt;
    if((bh&&r2<80)||x[i]<-3||x[i]>width+3||y[i]<-3||y[i]>height+3){
     const angle=Math.random()*Math.PI*2;
     if(bh&&r2<80){x[i]=px+Math.cos(angle)*reach;y[i]=py+Math.sin(angle)*reach;}
     else{if(x[i]<-3)x[i]=width;else if(x[i]>width+3)x[i]=0;
      if(y[i]<-3)y[i]=height;else if(y[i]>height+3)y[i]=0;}
     vx[i]=Math.cos(angle);vy[i]=Math.sin(angle);continue;
    }
    ctx.moveTo(oldX,oldY);ctx.lineTo(x[i]+.7,y[i]+.35);
   }
   ctx.strokeStyle=colors[group+1];ctx.globalAlpha=[.71,.56,.52,.73][group];ctx.lineWidth=group===3?1.35:1;ctx.stroke();
  }
  ctx.globalAlpha=1;
  if(bh){
   for(let band=0;band<3;band++){
    const angle=now*.002+band*2.1,radius=26+band*7;
    ctx.beginPath();ctx.ellipse(px,py,radius,radius*.42,-.45,angle,angle+Math.PI*1.35);
    ctx.strokeStyle=colors[band+1];ctx.lineWidth=1.6;ctx.stroke();
   }
   ctx.beginPath();ctx.ellipse(px,py,22,10,-.48,0,Math.PI*2);ctx.strokeStyle=colors[2];ctx.lineWidth=2;ctx.stroke();ctx.beginPath();ctx.arc(px,py,10,0,Math.PI*2);ctx.fillStyle='#020309';ctx.fill();}
  waves=waves.filter(w=>now-w.t<720);
  for(const wave of waves){const t=(now-wave.t)/720;ctx.globalAlpha=1-t;ctx.beginPath();ctx.arc(wave.x,wave.y,8+t*reach*1.5,0,Math.PI*2);ctx.strokeStyle=colors[1];ctx.stroke();
   for(let ray=0;ray<18;ray++){
    const angle=ray*Math.PI/9+t*.20,radius=10+t*reach*(1.15+.18*Math.cos(ray*7));
    const dx=Math.cos(angle),dy=Math.sin(angle);ctx.beginPath();ctx.moveTo(wave.x+dx*radius,wave.y+dy*radius);ctx.lineTo(wave.x+dx*(radius+9),wave.y+dy*(radius+9));ctx.stroke();
   }}
  ctx.globalAlpha=1;
  const label=now-lastBurst<550?'Shockwave':mode;
  if(byId('reading').textContent!==label)byId('reading').textContent=label;
  const amount=count.toLocaleString('en-US')+' particles';if(byId('metric').textContent!==amount)byId('metric').textContent=amount;
  requestAnimationFrame(frame);
 }
 requestAnimationFrame(frame);
})();
