'use strict';
(() => {
 const get=id=>document.getElementById(id),pad=get('surface'),ctx=pad.getContext('2d',{alpha:false});
 const palettes=[['Aurora','#83ffe1','#67abff','#b599ff','#e1fff7'],['Solar flare','#ffd06e','#ff9860','#ec597a','#fff3ba'],['Deep ocean','#65defe','#667efc','#a55eea','#d7edff']];
 const count=pad.clientWidth<600?900:1500,tau=2*Math.PI;
 const angle=new Float32Array(count),radius=new Float32Array(count),lane=new Float32Array(count),speed=new Float32Array(count),hidden=new Uint8Array(count);
 for(let i=0;i<count;i++){angle[i]=Math.random()*tau;lane[i]=.15+.84*Math.sqrt(Math.random());radius[i]=lane[i];speed[i]=.65+.95*Math.random();}
 let tx=.5,ty=.5,cx=.5,cy=.5,last=0,mode='orbit',captured=0,palette=0,touch=null,elapsed=0,tracking=false;
 let pinchSince=null,spreadSince=null;
 function collapse(){
  if(mode==='collapse')return;
  mode='collapse';elapsed=0;spreadSince=null;
 }
 function release(){
  mode='burst';elapsed=0;captured=0;hidden.fill(0);pinchSince=null;
  for(let i=0;i<count;i++){angle[i]=Math.random()*tau;radius[i]=.025*Math.random();}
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
  ctx.fillStyle=mode==='collapse'?'#080e1b':'rgba(8,14,27,.42)';ctx.fillRect(0,0,w,h);
  for(let group=0;group<4;group++){
   ctx.beginPath();
   for(let i=group;i<count;i+=4){
    if(hidden[i])continue;
    const a=angle[i],r=radius[i],s=speed[i],tilt=.60+.28*(i%3)/2;
    const oldX=Math.cos(a)*r*span,oldY=Math.sin(a)*r*span*tilt;
    if(mode==='collapse'){
     radius[i]=Math.max(0,r-dt*(.26+s*.40+r*.42));angle[i]+=dt*(1.9+s/(.16+r));
    }else if(mode==='burst'){
     radius[i]+=dt*(2.3*s*Math.exp(-elapsed*2.7)+(lane[i]-r)*1.6);angle[i]+=dt*s*.42;
    }else{
     radius[i]+=(lane[i]*(1+.035*Math.sin(now*.001+i))-r)*(1-Math.exp(-dt*2.5));angle[i]+=dt*s*(group===2?-.72:.82);
    }
    const nx=Math.cos(angle[i])*radius[i]*span,ny=Math.sin(angle[i])*radius[i]*span*tilt;
    ctx.moveTo(px+oldX,py+oldY);ctx.lineTo(px+nx+.5,py+ny);
    if(mode==='collapse'&&nx*nx+ny*ny<=hole*hole){hidden[i]=1;captured++;}
   }
   ctx.strokeStyle=colors[group+1];ctx.lineWidth=group===3?1.7:1;ctx.stroke();
  }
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
