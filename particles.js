'use strict';
(() => {
 const get=id=>document.getElementById(id),pad=get('surface'),ctx=pad.getContext('2d',{alpha:false});
 const palettes=[['Aurora','#83ffe1','#67abff','#b599ff','#e1fff7'],['Solar flare','#ffd06e','#ff9860','#ec597a','#fff3ba'],['Deep ocean','#65defe','#667efc','#a55eea','#d7edff']];
 const rings=3,perRing=pad.clientWidth<600?3:4,count=rings*perRing,tau=2*Math.PI;
 const angle=[],radius=[],lane=[],speed=[],hidden=new Uint8Array(count);
 for(let i=0;i<count;i++){
  const ring=Math.floor(i/perRing);
  angle[i]=(i%perRing)*tau/perRing+ring*.83;lane[i]=radius[i]=.79+.085*ring;speed[i]=.83+.18*ring;
 }
 function sphere(x,y,r,color){
  const light=ctx.createRadialGradient(x-r*.36,y-r*.44,0,x,y,r);
  light.addColorStop(0,'#ffffff');light.addColorStop(.24,color);light.addColorStop(.72,color+'bd');light.addColorStop(1,'#0a1422');
  ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=light;ctx.fill();
 }
 let tx=.5,ty=.5,cx=.5,cy=.5,last=0,mode='orbit',captured=0,palette=0,touch=null,elapsed=0,tracking=false;
 let pinchSince=null,spreadSince=null;
 function collapse(){
  if(mode==='collapse')return;
  mode='collapse';elapsed=0;spreadSince=null;
 }
 function release(){
  mode='burst';elapsed=0;captured=0;hidden.fill(0);pinchSince=null;
  for(let i=0;i<count;i++){radius[i]=.025*Math.random();}
 }
 MotionTracking.connect({onFrame({hand,now}){
  if(touch!==null)return;
  tracking=!!hand;
  if(!hand){pinchSince=spreadSince=null;return;}
  tx=Math.max(.08,Math.min(.92,1-hand.center.x));ty=Math.max(.1,Math.min(.9,hand.center.y));
  const gap=hand.pinchGap/Math.max(.02,hand.length);
  if(gap<.28){pinchSince??=now;if(now-pinchSince>=65)collapse();}else pinchSince=null;
  if(mode==='collapse'&&hand.extended>=3&&gap>.42){
   spreadSince??=now;if(now-spreadSince>=80)release();
  }else spreadSince=null;
 }});
 function locate(e){const r=pad.getBoundingClientRect();tx=(e.clientX-r.left)/r.width;ty=(e.clientY-r.top)/r.height;}
 pad.onpointerdown=e=>{if(touch!==null)return;touch=e.pointerId;pad.setPointerCapture(touch);locate(e);collapse();};
 pad.onpointermove=e=>{if(e.pointerId===touch||(!tracking&&e.pointerType==='mouse'&&touch===null))locate(e);};
 pad.onpointerup=e=>{if(e.pointerId===touch)release();};
 pad.onlostpointercapture=()=>{touch=null;};
 get('burst').onclick=release;
 get('palette').onclick=()=>{palette=(palette+1)%palettes.length;get('palette').textContent='Palette · '+palettes[palette][0];};
 function frame(now){
  const w=Math.max(1,pad.clientWidth),h=Math.max(1,pad.clientHeight);
  if(pad.width!==w||pad.height!==h){pad.width=w;pad.height=h;}
  const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;elapsed+=dt;
  const follow=1-Math.exp(-dt*13);cx+=(tx-cx)*follow;cy+=(ty-cy)*follow;
  const px=cx*w,py=cy*h,span=Math.min(w,h)*.42,colors=palettes[palette];
  const hole=span*(.09+.065*captured/count);
  ctx.fillStyle='#080e1b';ctx.fillRect(0,0,w,h);
  const items=[];
  for(let ring=0;ring<rings;ring++){
   const rotation=ring*Math.PI/3+now*.000075,cs=Math.cos(rotation),sn=Math.sin(rotation);
   const tilt=.32+.06*Math.sin(now*.00032+ring),depth=Math.sqrt(1-tilt*tilt);
   const rail=span*lane[ring*perRing];
   if(mode!=='collapse'){
    ctx.beginPath();ctx.ellipse(px,py,rail,rail*tilt,rotation,0,tau);
    ctx.strokeStyle=colors[ring+1]+'55';ctx.lineWidth=1.35;ctx.stroke();
   }
   for(let i=ring*perRing;i<(ring+1)*perRing;i++){
    if(hidden[i])continue;
    const r=radius[i],s=speed[i];
    if(mode==='collapse'){
     radius[i]=Math.max(0,r-dt*(.26+s*.40+r*.42));angle[i]+=dt*(1.9+s/(.16+r));
    }else if(mode==='burst'){
     radius[i]+=dt*(2.3*s*Math.exp(-elapsed*2.7)+(lane[i]-r)*1.6);angle[i]+=dt*s*.42;
    }else{
     radius[i]+=(lane[i]-r)*(1-Math.exp(-dt*3));angle[i]+=dt*s*(ring===1?-.86:.92);
    }
    const a=angle[i],rr=span*radius[i],u=Math.cos(a)*rr,v=Math.sin(a)*rr*tilt;
    const dx=u*cs-v*sn,dy=u*sn+v*cs,z=Math.sin(a)*depth;
    const size=Math.max(4,span*.061)*(1+.29*z);
    if(mode==='collapse'&&Math.hypot(dx,dy)+size*.45<=hole){hidden[i]=1;captured++;continue;}
    items.push({x:px+dx,y:py+dy,r:size,color:colors[ring+1],z});
   }
  }
  if(mode!=='collapse')items.push({x:px,y:py,r:span*.103,color:colors[4],z:0});
  items.sort((a,b)=>a.z-b.z);
  for(const ball of items)sphere(ball.x,ball.y,ball.r,ball.color);
  if(mode==='collapse'){
   const glow=ctx.createRadialGradient(px,py,hole*.8,px,py,hole*2.7);
   glow.addColorStop(0,colors[2]);glow.addColorStop(.38,colors[3]+'44');glow.addColorStop(1,'transparent');
   ctx.fillStyle=glow;ctx.fillRect(px-hole*3,py-hole*3,hole*6,hole*6);
   ctx.beginPath();ctx.arc(px,py,hole,0,tau);ctx.fillStyle='#020309';ctx.fill();
   ctx.strokeStyle=colors[1];ctx.lineWidth=1.2;ctx.stroke();
  }
  if(mode==='burst'){
   if(elapsed<.85){ctx.globalAlpha=(1-elapsed/.85)**2;ctx.beginPath();ctx.arc(px,py,6+span*elapsed*1.6,0,tau);ctx.strokeStyle=colors[4];ctx.lineWidth=3;ctx.stroke();ctx.globalAlpha=1;}
   if(elapsed>1.3)mode='orbit';
  }
  const label=mode==='orbit'?'Orbital field':mode==='burst'?'Supernova':captured===count?'Singularity · Open to release':'Event horizon';
  const metric=mode==='collapse'?captured+' / '+count+' absorbed':count+' in orbit';
  if(get('reading').textContent!==label)get('reading').textContent=label;
  if(get('metric').textContent!==metric)get('metric').textContent=metric;
  requestAnimationFrame(frame);
 }
 requestAnimationFrame(frame);
})();
