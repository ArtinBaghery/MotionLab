'use strict';
const byId=id=>document.getElementById(id);
const sky=byId('sky'),pen=sky.getContext('2d');
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
let phase='ready',distance=0,passed=0,player=0,target=0,bank=0,boost=0,recharge=0,previous=0;
let altitude=0,targetAltitude=0,pitch=0,flightClock=0,lastPass=-100;
let best=0;
try{best=Number(localStorage.motionLabFlightBest)||0;}catch{}
byId('best').textContent=best;
const keys=new Set(),horizon=.44,jetDepth=.60,far=1150,sectorLength=760;
let gates=[],nextGate=0,lastClosed=0,armed=false,lastHandTime=0;
const score=()=>Math.floor(distance/5)+passed*100;
function clearGesture(){lastClosed=0;armed=false;lastHandTime=0;}
window.flightInput=(hand,dist)=>{
 const now=performance.now();
 if(!hand||phase!=='flying'){clearGesture();byId('gesture').textContent='Drag or use arrow keys to fly';return;}
 if(lastHandTime&&now-lastHandTime>650)clearGesture();
 lastHandTime=now;const palm=[0,5,9,13,17];
 const cx=palm.reduce((sum,i)=>sum+hand[i].x,0)/5,cy=palm.reduce((sum,i)=>sum+hand[i].y,0)/5;
 target=clamp((.5-cx)*3,-1,1);targetAltitude=clamp((.53-cy)*3.4,-1,1);
 const fingers=[8,12,16,20].map(i=>dist(hand[i],hand[0])/Math.max(.001,dist(hand[i-2],hand[0])));
 if(fingers.filter(v=>v<1.04).length>=3){if(!lastClosed)lastClosed=now;if(now-lastClosed>=130)armed=true;}
 else if(fingers.filter(v=>v>1.17).length>=3){if(armed)ignite();clearGesture();}
 else if(!armed)lastClosed=0;
 byId('gesture').textContent=armed?'Open hand to boost':'Hand steering';
};
function ignite(){if(phase==='flying'&&recharge<=0){boost=1.65;recharge=5;}}
function fillCourse(){
 while(nextGate<distance+far){
  if(inCave(nextGate)){
   gates.push({z:nextGate,lane:.40*Math.sin(nextGate*.009),alt:.43*Math.sin(nextGate*.007+.4),gap:.59});
  }
  nextGate+=185;
 }
}
function begin(){
 distance=passed=player=target=bank=boost=recharge=nextGate=0;gates=[];keys.clear();clearGesture();
 altitude=targetAltitude=pitch=flightClock=0;lastPass=-100;phase='flying';fillCourse();byId('brief').hidden=true;byId('pause').hidden=false;byId('pause').textContent='Pause';
}
function pauseFlight(){if(!['flying','paused'].includes(phase))return;
 phase=phase==='flying'?'paused':'flying';clearGesture();keys.clear();byId('pause').textContent=phase==='paused'?'Resume':'Pause';}
function finish(reason){
 phase='over';best=Math.max(score(),best);try{localStorage.motionLabFlightBest=best;}catch{}
 byId('best').textContent=best;byId('brief').hidden=false;byId('brief').querySelector('h1').textContent='Flight complete';
 byId('briefText').textContent='Score '+score()+' · '+passed+' gates cleared. '+reason;
 byId('launch').textContent='Fly again';byId('pause').hidden=true;
}
byId('launch').onclick=begin;byId('pause').onclick=pauseFlight;byId('nitro').onclick=ignite;
window.addEventListener('keydown',e=>{if(phase!=='flying'||e.target.tagName==='BUTTON'&&e.code==='Space')return;
 if(['ArrowLeft','ArrowRight','Space','KeyA','KeyD','ArrowUp','ArrowDown','KeyW','KeyS'].includes(e.code)){e.preventDefault();keys.add(e.code);if(e.code==='Space'&&!e.repeat)ignite();}});
byId('launch').addEventListener('click',()=>byId('launch').blur());
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{if(phase==='flying')pauseFlight();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&phase==='flying')pauseFlight();});
function point(e){const rect=sky.getBoundingClientRect();target=clamp(((e.clientX-rect.left)/rect.width-.5)/.39,-1,1);targetAltitude=clamp((jetDepth-(e.clientY-rect.top)/rect.height)/.32,-1,1);}
sky.onpointerdown=e=>{sky.setPointerCapture(e.pointerId);point(e);};sky.onpointermove=e=>{if(sky.hasPointerCapture(e.pointerId))point(e);};
function step(dt){
 if(phase!=='flying')return;
 const direction=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'));
 flightClock+=dt;
 const vertical=Number(keys.has('ArrowUp')||keys.has('KeyW'))-Number(keys.has('ArrowDown')||keys.has('KeyS'));
 const oldAlt=altitude;
 targetAltitude=clamp(targetAltitude+vertical*dt*1.9,-1,1);
 altitude+=(targetAltitude-altitude)*(1-Math.exp(-dt*9));
 pitch+=(clamp((altitude-oldAlt)/Math.max(.001,dt)*.20,-.35,.35)-pitch)*(1-Math.exp(-dt*8));
 target=clamp(target+direction*dt*1.9,-1,1);const old=player;
 player+=(target-player)*(1-Math.exp(-dt*9));bank+=(clamp((player-old)/Math.max(.001,dt)*.3,-.48,.48)-bank)*(1-Math.exp(-dt*8));
 distance+=dt*(boost>0?235:105);boost=Math.max(0,boost-dt);recharge=Math.max(0,recharge-dt);
 if(inCave(distance)&&Math.hypot(player/1.10,altitude/1.04)>.97){finish('You clipped the cave wall. Stay inside the rock arch.');return;}
 while(gates.length&&distance>=gates[0].z){
  const gate=gates.shift();
  if(Math.hypot(player-gate.lane,altitude-gate.alt)>gate.gap-.10){finish('Missed a ring. Match its height as well as its heading.');return;}
  passed++;lastPass=flightClock;
 }
 fillCourse();
}
function polygon(points,color,edge){
 pen.beginPath();points.forEach(([x,y],i)=>i?pen.lineTo(x,y):pen.moveTo(x,y));pen.closePath();pen.fillStyle=color;pen.fill();
 if(edge){pen.strokeStyle=edge;pen.lineWidth=1;pen.stroke();}
}
function gradient(y1,y2,stops){const g=pen.createLinearGradient(0,y1,0,y2);stops.forEach(([t,c])=>g.addColorStop(t,c));return g;}
const cloudVeil=document.createElement('canvas');
cloudVeil.width=960;cloudVeil.height=220;
const cloudPen=cloudVeil.getContext('2d');
for(let cluster=0;cluster<13;cluster++)for(let n=0;n<16;n++){
 const x=(cluster*237)%1080-70+Math.sin(n*2.7+cluster)*57;
 const y=25+(cluster*59)%150+Math.cos(n*4.3)*9;
 cloudPen.save();cloudPen.translate(x,y);cloudPen.scale(1,.24);
 const radius=18+16*(1+Math.cos(n*1.6)),mist=cloudPen.createRadialGradient(0,0,0,0,0,radius);
 mist.addColorStop(0,'rgba(255,224,209,.15)');mist.addColorStop(1,'rgba(255,217,206,0)');
 cloudPen.fillStyle=mist;cloudPen.fillRect(-radius,-radius,2*radius,2*radius);cloudPen.restore();
}
function scenery(w,h,t){
 const y=h*horizon;pen.fillStyle=gradient(0,y,[[0,'#1b2b50'],[.46,'#60557b'],[.86,'#e69b94'],[1,'#ffd7af']]);pen.fillRect(0,0,w,y+1);
 const sx=w*.69,sy=y*.80,r=Math.min(w,h)*.068;
 const glow=pen.createRadialGradient(sx,sy,r*.7,sx,sy,r*3.4);glow.addColorStop(0,'#ffe7b9aa');glow.addColorStop(1,'#ffbda900');
 pen.fillStyle=glow;pen.fillRect(sx-r*4,sy-r*4,r*8,r*8);pen.fillStyle='#ffebba';pen.beginPath();pen.arc(sx,sy,r,0,Math.PI*2);pen.fill();
 pen.drawImage(cloudVeil,0,0,w,y);
 for(let n=0;n<3;n++){const pts=[[0,y]];for(let i=0;i<=80;i++){const u=i/80;
 const height=(.06+.045*Math.sin(u*19+n)+.032*Math.sin(u*34+2*n)+.015*Math.sin(i*2.7+n))*h*(.2+Math.pow(Math.abs(u-.5)*2,1.4));
 pts.push([u*w,y-height*(1-n*.18)]);}pts.push([w,y]);polygon(pts,['#938297','#756b86','#534e6b'][n]);}
 pen.fillStyle=gradient(y,h,[[0,'#c396a2'],[.19,'#777c96'],[.56,'#31546e'],[1,'#122c44']]);pen.fillRect(0,y,w,h-y);
 for(let i=0;i<145;i++){const q=((i*.618034+distance*.00052+t*.003)%1)**2,xx=((i*.754877)%1)*w,yy=y+q*(h-y);
 pen.fillStyle=Math.abs(xx-sx)<w*(.025+q*.17)?'#ffdda977':'#acd9e333';pen.fillRect(xx,yy,(.002+q*.032)*w,.6+q*1.2);}
}
function frame(now){
 const dt=Math.min(.05,(now-previous)/1000);previous=now;step(dt);
 const w=sky.clientWidth,h=sky.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
 if(sky.width!==Math.round(w*dpr)||sky.height!==Math.round(h*dpr)){sky.width=Math.round(w*dpr);sky.height=Math.round(h*dpr);}
 pen.setTransform(dpr,0,0,dpr,0,0);const t=now/1000;scenery(w,h,t);
 drawCoast(w,h,distance,gates);
 if(boost>0&&phase==='flying'){for(let i=0;i<28;i++){const a=i*2.4,q=(i*.31+t*1.8)%1;
 pen.strokeStyle='rgba(185,252,255,'+q*.6+')';pen.beginPath();pen.moveTo(w*(.5+Math.cos(a)*q*.8),h*(horizon+Math.sin(a)*q));pen.lineTo(w*(.5+Math.cos(a)*(q+.09)*.8),h*(horizon+Math.sin(a)*(q+.09)));pen.stroke();}}
 drawAircraft(w,h,player,altitude,bank,pitch,boost,t);byId('score').textContent=score();byId('sector').textContent=Math.floor(distance/sectorLength)%2?'Sea cave':'Open water';
 byId('charge').value=1-recharge/5;byId('nitro').disabled=phase!=='flying'||recharge>0;byId('nitro').textContent=boost>0?'Boosting':recharge>0?'Charging · '+Math.ceil(recharge)+'s':'Nitro · Space';
 byId('feedback').textContent=phase==='flying'&&flightClock-lastPass<.9?'Gate cleared +100':'';
 byId('video').classList.toggle('active',!!byId('video').srcObject);requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
