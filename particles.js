'use strict';
(() => {
 const get = id => document.getElementById(id);
 const pad = get('surface');
 const ctx = pad.getContext('2d', {alpha:false});
 const palettes = [
  ['Aurora','#83ffe1','#67abff','#b599ff','#e1fff7'],
  ['Solar flare','#ffd06e','#ff9860','#ec597a','#fff3ba'],
  ['Deep ocean','#65defe','#667efc','#a55eea','#d7edff']
 ];
 const tau = Math.PI * 2;
 const small = pad.clientWidth < 600;
 const capacity = small ? 4200 : 8000;
 let count = small ? 1800 : 3600;
 let palette = 0, mode = 'orbit', elapsed = 0, captured = 0;
 let tx = .5, ty = .5, cx = .5, cy = .5, vx = 0, vy = 0;
 let pointer = null, tracking = false, fistSince = null, openSince = null;
 let last = 0, frames = 0, frameTime = 0, morph = 0;
 const planes = Array.from({length:24},(_,i)=>({
  rotation:i*2.4, inclination:.18+.55*Math.random(), direction:i%5===0?-1:1
 }));
 const particles = Array.from({length:capacity},(_,i)=>{
  const lane = .29+.73*Math.sqrt(Math.random());
  return {lane, radius:lane, angle:Math.random()*tau, speed:2.65/lane**.8,
   plane:planes[i%planes.length], size:.55+Math.random()**3*1.5,
   fall:.35+.53*Math.random(), hidden:false, x:0,y:0,z:0};
 });
 function collapse(){
  if(mode==='collapse')return;
  mode='collapse';elapsed=0;openSince=null;
 }
 function release(){
  mode='burst';elapsed=0;captured=0;fistSince=null;
  for(let i=0;i<count;i++){
   const p=particles[i];p.hidden=false;p.radius=.025*Math.random();
  }
 }
 MotionTracking.connect({onFrame({hand,signals,now}){
  if(pointer!==null)return;
  tracking=!!hand;
  if(!hand){fistSince=openSince=null;return;}
  tx=1-hand.center.x;ty=hand.center.y;
  if(signals.has('Fist')&&hand.extended===0){
   fistSince??=now;
   if(now-fistSince>=110)collapse();
  }else fistSince=null;
  if(mode==='collapse'&&signals.has('Open palm')){
   openSince??=now;
   if(now-openSince>=85)release();
  }else openSince=null;
 }});
 function locate(event){
  const box=pad.getBoundingClientRect();
  tx=(event.clientX-box.left)/box.width;ty=(event.clientY-box.top)/box.height;
 }
 pad.onpointerdown=e=>{
  if(pointer!==null)return;
  pointer=e.pointerId;pad.setPointerCapture(pointer);locate(e);collapse();
 };
 pad.onpointermove=e=>{
  if(e.pointerId===pointer||(!tracking&&e.pointerType==='mouse'&&pointer===null))locate(e);
 };
 pad.onlostpointercapture=()=>{pointer=null;if(mode==='collapse')release();};
 get('burst').onclick=release;
 get('palette').onclick=()=>{
  palette=(palette+1)%palettes.length;
  get('palette').textContent='Palette · '+palettes[palette][0];
 };
 function adapt(ms){
  if(mode!=='orbit'||ms>180){frames=frameTime=0;return;}
  frameTime+=ms;
  if(++frames<75)return;
  const avg=frameTime/frames;
  if(avg>21)count=Math.max(700,Math.floor(count*.8));
  else if(avg<17.6)count=Math.min(capacity,count+240);
  frames=frameTime=0;
 }
 function glow(x,y,r,color){
  const light=ctx.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,color);light.addColorStop(1,color.slice(0,7)+'00');
  ctx.fillStyle=light;ctx.fillRect(x-r,y-r,2*r,2*r);
 }
 function core(x,y,r,colors,time){
  ctx.save();ctx.translate(x,y);
  const pulse=1+.025*Math.sin(time*3);
  const radius=r*pulse*(1-.28*Math.sin(Math.PI*morph)+.36*morph);
  glow(0,0,radius*3.8,colors[2]+'80');
  const body=ctx.createRadialGradient(-radius*.35,-radius*.42,0,0,0,radius);
  body.addColorStop(0,'#ffffff');body.addColorStop(.24,colors[4]);
  body.addColorStop(.59,colors[1]);body.addColorStop(.89,colors[2]);body.addColorStop(1,'#203051');
  ctx.beginPath();ctx.arc(0,0,radius,0,tau);ctx.fillStyle=body;ctx.fill();
  if(morph>0){
   ctx.rotate(-.32);
   const edge=radius*Math.sqrt(morph);
   ctx.globalAlpha=morph;
   const halo=ctx.createRadialGradient(0,0,edge*.9,0,0,edge*2.5);
   halo.addColorStop(0,'#fff1c8');halo.addColorStop(.13,'#ff9b54');
   halo.addColorStop(.42,colors[3]+'72');halo.addColorStop(1,'#00000000');
   ctx.fillStyle=halo;ctx.fillRect(-3*edge,-3*edge,6*edge,6*edge);
   for(let j=0;j<22;j++){
    const start=time*(2+j%5)+j*2.4;
    ctx.beginPath();ctx.ellipse(0,0,edge*(1.45+j*.095),edge*(.22+j*.015),0,start,start+1.65);
    ctx.lineWidth=1+j%3;ctx.strokeStyle=j%3?'#ffb16b91':'#fff5cebb';ctx.stroke();
   }
   ctx.globalAlpha=1;ctx.beginPath();ctx.arc(0,0,edge,0,tau);ctx.fillStyle='#010207';ctx.fill();
   ctx.lineWidth=1.4;ctx.strokeStyle='#fff1ce';ctx.stroke();
  }
  ctx.restore();
  return radius;
 }
 function frame(now){
  const w=Math.max(1,pad.clientWidth),h=Math.max(1,pad.clientHeight);
  const dpr=Math.min(window.devicePixelRatio||1,1.5);
  if(pad.width!==Math.round(w*dpr)||pad.height!==Math.round(h*dpr)){
   pad.width=Math.round(w*dpr);pad.height=Math.round(h*dpr);
  }
  ctx.setTransform(dpr,0,0,dpr,0,0);
  const ms=last?now-last:16.7;last=now;adapt(ms);
  const dt=Math.min(.06,ms/1000);elapsed+=dt;
  morph=Math.max(0,Math.min(1,morph+dt*(mode==='collapse'?1.85:-3.8)));
  const decay=Math.exp(-25*dt),ex=cx-tx,ey=cy-ty;
  const ax=vx+25*ex,ay=vy+25*ey;
  cx=tx+(ex+ax*dt)*decay;cy=ty+(ey+ay*dt)*decay;
  vx=(vx-25*ax*dt)*decay;vy=(vy-25*ay*dt)*decay;
  const span=Math.min(w,h)*.43,colors=palettes[palette],time=now*.001;
  const px=Math.max(span*.24,Math.min(w-span*.24,cx*w));
  const py=Math.max(span*.24,Math.min(h-span*.24,cy*h));
  ctx.fillStyle='#070d1a';ctx.fillRect(0,0,w,h);
  glow(px,py,span*1.26,colors[2]+'29');
  for(const plane of planes){
   const angle=plane.rotation+time*.095;
   plane.cos=Math.cos(angle);plane.sin=Math.sin(angle);
   plane.tilt=plane.inclination+.075*Math.sin(plane.rotation+time*.45);
  }
  const r=span*.154;
  const edge=r*(1+.025*Math.sin(time*3))*(1-.28*Math.sin(Math.PI*morph)+.36*morph)*Math.sqrt(morph);
  for(let i=0;i<count;i++){
   const p=particles[i];if(p.hidden)continue;
   const plane=p.plane;
   if(mode==='collapse'){
    p.radius=Math.max(0,p.radius-dt*morph*(p.fall+.47*p.radius));
   }else if(mode==='burst'){
    p.radius+=dt*((3+p.fall*6)*Math.exp(-elapsed*5)+(p.lane-p.radius)*2.6);
   }else p.radius+=(p.lane-p.radius)*(1-Math.exp(-dt*3));
   const angularSpeed=p.speed+morph*2.6/(.24+p.radius);
   p.angle+=dt*angularSpeed*plane.direction;
   const u=Math.cos(p.angle)*span*p.radius,v=Math.sin(p.angle)*span*p.radius;
   p.x=u*plane.cos-v*plane.tilt*plane.sin;
   p.y=u*plane.sin+v*plane.tilt*plane.cos;
   p.z=v/span;
   if(mode==='collapse'&&p.x*p.x+p.y*p.y<=edge*edge){p.hidden=true;captured++;}
  }
  // Two depth passes keep the nucleus opaque without sorting thousands of stars.
  for(let pass=0;pass<2;pass++){
   if(pass===1)core(px,py,r,colors,time);
   ctx.globalAlpha=pass?.92:.48;
   for(let group=0;group<4;group++){
    ctx.fillStyle=colors[group+1];
    for(let i=group;i<count;i+=4){
     const p=particles[i];if(p.hidden||(p.z>=0)!==(pass===1))continue;
     const size=p.size*(1.15+.48*p.z);
     ctx.fillRect(px+p.x-size/2,py+p.y-size/2,size,size);
    }
   }
   ctx.globalAlpha=1;
  }
  if(mode==='burst'){
   if(elapsed<.72){
    ctx.globalAlpha=(1-elapsed/.72)**2;
    glow(px,py,span*.8,colors[4]);
    ctx.beginPath();ctx.arc(px,py,6+span*elapsed*1.7,0,tau);
    ctx.strokeStyle=colors[1];ctx.lineWidth=3;ctx.stroke();ctx.globalAlpha=1;
   }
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
