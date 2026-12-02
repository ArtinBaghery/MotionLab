'use strict';
const byId=id=>document.getElementById(id);
const sky=byId('sky'),pen=sky.getContext('2d');
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
let phase='ready',distance=0,passed=0,player=0,target=0,bank=0,boost=0,recharge=0,previous=0;
let altitude=0,targetAltitude=0,pitch=0,flightClock=0,lastPass=-100;
let best=0;
try{best=Number(localStorage.motionLabFlightBest)||0;}catch{}
byId('best').textContent=best;
const keys=new Set(),horizon=.44,jetDepth=.5,far=1150,sectorLength=760;
let palmOrigin=null;
let gates=[],nextGate=0,lastClosed=0,armed=false,lastHandTime=0;
const score=()=>Math.floor(distance/5)+passed*100;
function clearGesture(){lastClosed=0;armed=false;lastHandTime=0;}
window.flightInput=(hand,dist)=>{
 const now=performance.now();
 if(!hand||phase!=='flying'){palmOrigin=null;clearGesture();byId('gesture').textContent='Drag or use arrow keys to fly';return;}
 if(lastHandTime&&now-lastHandTime>650){palmOrigin=null;clearGesture();}
 lastHandTime=now;const palm=[0,5,9,13,17];
 const cx=palm.reduce((sum,i)=>sum+hand[i].x,0)/5,cy=palm.reduce((sum,i)=>sum+hand[i].y,0)/5;
 if(!palmOrigin)palmOrigin={x:cx,y:cy,lane:target,height:targetAltitude};
 const steer=delta=>Math.sign(delta)*Math.max(0,Math.abs(delta)-.016)*3.7;
 target=clamp(palmOrigin.lane+steer(palmOrigin.x-cx),-.86,.86);
 targetAltitude=clamp(palmOrigin.height+steer(palmOrigin.y-cy),-.86,.86);
 const fingers=[8,12,16,20].map(i=>dist(hand[i],hand[0])/Math.max(.001,dist(hand[i-2],hand[0])));
 if(fingers.filter(v=>v<1.04).length>=3){if(!lastClosed)lastClosed=now;if(now-lastClosed>=130)armed=true;}
 else if(fingers.filter(v=>v>1.17).length>=3){if(armed)ignite();armed=false;lastClosed=0;}
 else if(!armed)lastClosed=0;
 byId('gesture').textContent=armed?'Open hand to boost':'Hand steering';
};
function ignite(){if(phase==='flying'&&recharge<=0){boost=1.65;recharge=5;}}
function fillCourse(){
 while(nextGate<distance+far){

   gates.push({z:nextGate,lane:.40*Math.sin(nextGate*.009),alt:.43*Math.sin(nextGate*.007+.4),gap:.66});
  nextGate+=205;
 }
}
function begin(){
 distance=passed=player=target=bank=boost=recharge=0;nextGate=200;palmOrigin=null;gates=[];keys.clear();clearGesture();
 altitude=targetAltitude=pitch=flightClock=0;lastPass=-100;phase='flying';fillCourse();byId('brief').hidden=true;byId('pause').hidden=false;byId('pause').textContent='Pause';
}
function pauseFlight(){if(!['flying','paused'].includes(phase))return;
 phase=phase==='flying'?'paused':'flying';clearGesture();keys.clear();palmOrigin=null;byId('pause').textContent=phase==='paused'?'Resume':'Pause';}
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
let drag=null;
sky.onpointerdown=e=>{
 if(phase!=='flying')return;
 sky.setPointerCapture(e.pointerId);
 drag={x:e.clientX,y:e.clientY,lane:target,height:targetAltitude,id:e.pointerId};
};
sky.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId||phase!=='flying')return;
 target=clamp(drag.lane+(e.clientX-drag.x)/(sky.clientWidth*.32),-1,1);
 targetAltitude=clamp(drag.height-(e.clientY-drag.y)/(sky.clientHeight*.32),-1,1);
};
sky.onlostpointercapture=()=>{drag=null;};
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
 if(Math.hypot(player/1.10,altitude/1.04)>.97){finish('You clipped the cave wall. Stay inside the rock arch.');return;}
 while(gates.length&&distance>=gates[0].z){
  const gate=gates.shift();
  if(Math.hypot(player-gate.lane,altitude-gate.alt)>gate.gap-.08)continue;
  passed++;lastPass=flightClock;
 }
 fillCourse();
}
function polygon(points,color,edge){
 pen.beginPath();points.forEach(([x,y],i)=>i?pen.lineTo(x,y):pen.moveTo(x,y));pen.closePath();pen.fillStyle=color;pen.fill();
 if(edge){pen.strokeStyle=edge;pen.lineWidth=1;pen.stroke();}
}
function frame(now){
 const dt=Math.min(.05,(now-previous)/1000);previous=now;step(dt);
 const w=sky.clientWidth,h=sky.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
 if(sky.width!==Math.round(w*dpr)||sky.height!==Math.round(h*dpr)){sky.width=Math.round(w*dpr);sky.height=Math.round(h*dpr);}
 pen.setTransform(dpr,0,0,dpr,0,0);const t=now/1000;pen.fillStyle='#283b50';pen.fillRect(0,0,w,h);
 drawCoast(w,h,distance,gates);
 if(boost>0&&phase==='flying'){for(let i=0;i<28;i++){const a=i*2.4,q=(i*.31+t*1.8)%1;
 pen.strokeStyle='rgba(185,252,255,'+q*.6+')';pen.beginPath();pen.moveTo(w*(.5+Math.cos(a)*q*.8),h*(horizon+Math.sin(a)*q));pen.lineTo(w*(.5+Math.cos(a)*(q+.09)*.8),h*(horizon+Math.sin(a)*(q+.09)));pen.stroke();}}
 drawAircraft(w,h,bank,pitch,boost,t);byId('score').textContent=score();byId('sector').textContent=1+Math.floor(distance/sectorLength);
 byId('charge').value=1-recharge/5;byId('nitro').disabled=phase!=='flying'||recharge>0;byId('nitro').textContent=boost>0?'Boosting':recharge>0?'Charging · '+Math.ceil(recharge)+'s':'Nitro · Space';
 byId('feedback').textContent=phase==='flying'&&flightClock-lastPass<.9?'Gate cleared +100':'';
 byId('video').classList.toggle('active',!!byId('video').srcObject);requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
