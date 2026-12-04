'use strict';
(() => {
 const get=id=>document.getElementById(id),pad=get('surface'),ctx=pad.getContext('2d',{alpha:false});
 const palettes=[['Aurora','#83ffe1','#67abff','#b599ff','#e1fff7'],['Solar flare','#ffd06e','#ff9860','#ec597a','#fff3ba'],['Deep ocean','#65defe','#667efc','#a55eea','#d7edff']];
 const rings=12,perRing=pad.clientWidth<600?8:12,count=rings*perRing,tau=2*Math.PI;
 const angle=[],radius=[],lane=[],speed=[],sizes=[],hidden=new Uint8Array(count);
 for(let i=0;i<count;i++){
  const ring=Math.floor(i/perRing),slot=i%perRing;
  lane[i]=radius[i]=.33+.058*ring+.028*Math.sin(i*2.4);
  angle[i]=slot*tau/perRing+ring*2.4+.12*Math.sin(i*1.83);
  speed[i]=1.72/Math.pow(lane[i],.85);
  sizes[i]=slot===0?.049:.008+.013*(.5+.5*Math.sin(i*4.3));
 }
 const sprites=new Map();
 function sphere(x,y,r,color){
  let image=sprites.get(color);
  if(!image){
   image=document.createElement('canvas');image.width=image.height=96;
   const brush=image.getContext('2d');
   const glow=brush.createRadialGradient(48,48,20,48,48,48);
   glow.addColorStop(0,color+'65');glow.addColorStop(1,color+'00');
   brush.fillStyle=glow;brush.fillRect(0,0,96,96);
   const light=brush.createRadialGradient(40,38,0,48,48,25);
   light.addColorStop(0,'#ffffff');light.addColorStop(.33,color);light.addColorStop(1,'#213044');
   brush.beginPath();brush.arc(48,48,25,0,tau);brush.fillStyle=light;brush.fill();
   sprites.set(color,image);
  }
  ctx.drawImage(image,x-r*1.92,y-r*1.92,r*3.84,r*3.84);
 }
 const items=Array.from({length:count+1},()=>({}));
 let velocityX=0,velocityY=0;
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
  const dpr=Math.min(window.devicePixelRatio||1,2);
  if(pad.width!==Math.round(w*dpr)||pad.height!==Math.round(h*dpr)){pad.width=Math.round(w*dpr);pad.height=Math.round(h*dpr);}
  ctx.setTransform(dpr,0,0,dpr,0,0);
  const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;elapsed+=dt;
  // Exact critically damped response for a stationary target over this frame.
  const omega=25,decay=Math.exp(-omega*dt),ex=cx-tx,ey=cy-ty;
  const ax=velocityX+omega*ex,ay=velocityY+omega*ey;
  cx=tx+(ex+ax*dt)*decay;cy=ty+(ey+ay*dt)*decay;
  velocityX=(velocityX-omega*ax*dt)*decay;velocityY=(velocityY-omega*ay*dt)*decay;
  const px=cx*w,py=cy*h,span=Math.min(w,h)*.42,colors=palettes[palette];
  const hole=span*(.09+.065*captured/count);
  ctx.fillStyle='#080e1b';ctx.fillRect(0,0,w,h);
  let visible=0;
  for(let ring=0;ring<rings;ring++){
   const rotation=ring*2.4+now*.000095,cs=Math.cos(rotation),sn=Math.sin(rotation);
   const tilt=.23+.43*(.5+.5*Math.sin(ring*2.18+now*.00023)),depth=Math.sqrt(1-tilt*tilt);
   const eccentricity=.09+.10*(ring%4)/3;
   for(let i=ring*perRing;i<(ring+1)*perRing;i++){
    if(hidden[i])continue;
    const r=radius[i],s=speed[i];
    if(mode==='collapse'){
     radius[i]=Math.max(0,r-dt*(.26+s*.40+r*.42));angle[i]+=dt*(1.9+s/(.16+r));
    }else if(mode==='burst'){
     radius[i]+=dt*(2.3*(.65+lane[i])*Math.exp(-elapsed*2.7)+(lane[i]-r)*1.6);angle[i]+=dt*s*.42;
    }else{
     radius[i]+=(lane[i]-r)*(1-Math.exp(-dt*3));angle[i]+=dt*s*(ring%4===1?-1:1);
    }
    // Approximate eccentric anomaly so particles accelerate near the focus.
    const mean=angle[i],a=mean+eccentricity*Math.sin(mean)*(1+eccentricity*Math.cos(mean));
    const rr=span*radius[i],u=(Math.cos(a)-eccentricity)*rr,v=Math.sin(a)*rr*Math.sqrt(1-eccentricity**2)*tilt;
    const dx=u*cs-v*sn,dy=u*sn+v*cs,z=Math.sin(a)*depth;
    const size=Math.max(1.05,span*sizes[i])*(1+.34*z);
    if(mode==='collapse'&&Math.hypot(dx,dy)+size*.45<=hole){hidden[i]=1;captured++;continue;}
    const ball=items[visible++];ball.x=px+dx;ball.y=py+dy;ball.r=size;ball.color=colors[ring%3+1];ball.z=z*radius[i];
   }
  }
  if(mode!=='collapse'){const core=items[visible++];core.x=px;core.y=py;core.r=span*.072;core.color=colors[4];core.z=0;}
  const ordered=items.slice(0,visible).sort((a,b)=>a.z-b.z);
  for(const ball of ordered)sphere(ball.x,ball.y,ball.r,ball.color);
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
