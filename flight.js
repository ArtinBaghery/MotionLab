'use strict';
const byId=id=>document.getElementById(id);
const sky=byId('sky'),pen=sky.getContext('2d');
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
let phase='ready',distance=0,passed=0,player=0,target=0,bank=0,boost=0,recharge=0,previous=0;
let altitude=0,targetAltitude=0,pitch=0,flightClock=0,lastPass=-100;
let best=0;
try{best=Number(localStorage.motionLabFlightBest)||0;}catch{}
byId('best').textContent=best;
const keys=new Set(),horizon=.44,jetDepth=.5,far=1550,sectorLength=760;
const lateralLimit=2.1,verticalLimit=1.65,nitroDuration=4.5,nitroCycle=9;
let palmOrigin=null,activityPoint=null,handPilot=false,activityTime=0;
function armHandTimer(){
 if(!handPilot){handPilot=true;activityTime=performance.now();activityPoint=null;}
}
window.flightTrackingReady=false;
let gates=[],nextGate=0,lastClosed=0,armed=false,lastHandTime=0;
const score=()=>Math.floor(distance/5)+passed*100;
function clearGesture(){lastClosed=0;armed=false;lastHandTime=0;}
window.flightInput=(hand,dist)=>{
 const now=performance.now();
 if(phase==='flying'&&window.flightTrackingReady)armHandTimer();
 if(!hand||phase!=='flying'){palmOrigin=null;activityPoint=null;clearGesture();byId('gesture').textContent='Drag or use arrow keys to fly';return;}
 if(lastHandTime&&now-lastHandTime>650){palmOrigin=null;clearGesture();}
 lastHandTime=now;const palm=[0,5,9,13,17];
 const cx=palm.reduce((sum,i)=>sum+hand[i].x,0)/5,cy=palm.reduce((sum,i)=>sum+hand[i].y,0)/5;
 armHandTimer();
 if(!activityPoint||Math.hypot(cx-activityPoint.x,cy-activityPoint.y)>.018){
  activityPoint={x:cx,y:cy};activityTime=now;
 }
 if(!palmOrigin)palmOrigin={x:cx,y:cy,lane:target,height:targetAltitude};
 const steer=delta=>Math.sign(delta)*Math.max(0,Math.abs(delta)-.016)*3.7;
 target=clamp(palmOrigin.lane+2*steer(palmOrigin.x-cx),-lateralLimit,lateralLimit);
 targetAltitude=clamp(palmOrigin.height+1.65*steer(palmOrigin.y-cy),-verticalLimit,verticalLimit);
 const fingers=[8,12,16,20].map(i=>dist(hand[i],hand[0])/Math.max(.001,dist(hand[i-2],hand[0])));
 if(fingers.filter(v=>v<1.04).length>=3){if(!lastClosed)lastClosed=now;if(now-lastClosed>=130)armed=true;}
 else if(fingers.filter(v=>v>1.17).length>=3){if(armed)ignite();armed=false;lastClosed=0;}
 else if(!armed)lastClosed=0;
 byId('gesture').textContent=armed?'Open hand to boost':'Hand steering';
};
function ignite(){if(phase==='flying'&&recharge<=0){boost=nitroDuration;recharge=nitroCycle;}}
function fillCourse(){
 while(nextGate<distance+far){

   gates.push({z:nextGate,lane:.95*Math.sin(nextGate*.006),alt:.72*Math.sin(nextGate*.004+.4),gap:.66});
  nextGate+=450+460*(1-Math.exp(-nextGate/5800));
 }
}
function begin(){
 distance=passed=player=target=bank=boost=recharge=0;nextGate=330;palmOrigin=null;handPilot=false;activityPoint=null;if(window.flightTrackingReady)armHandTimer();gates=[];keys.clear();clearGesture();
 altitude=targetAltitude=pitch=flightClock=0;lastPass=-100;phase='flying';fillCourse();byId('brief').hidden=true;byId('pause').hidden=false;byId('pause').textContent='Pause';
}
function pauseFlight(){if(!['flying','paused'].includes(phase))return;
 phase=phase==='flying'?'paused':'flying';clearGesture();keys.clear();palmOrigin=null;activityPoint=null;activityTime=performance.now();byId('pause').textContent=phase==='paused'?'Resume':'Pause';}
function finish(reason){
 phase='over';best=Math.max(score(),best);try{localStorage.motionLabFlightBest=best;}catch{}
 byId('best').textContent=best;byId('brief').hidden=false;byId('brief').querySelector('h1').textContent='Game Over';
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
 target=clamp(drag.lane+(e.clientX-drag.x)/(sky.clientWidth*.2),-lateralLimit,lateralLimit);
 targetAltitude=clamp(drag.height-(e.clientY-drag.y)/(sky.clientHeight*.23),-verticalLimit,verticalLimit);
};
sky.onlostpointercapture=()=>{drag=null;};
function step(dt){
 if(phase!=='flying')return;
 const direction=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'));
 flightClock+=dt;
 const vertical=Number(keys.has('ArrowUp')||keys.has('KeyW'))-Number(keys.has('ArrowDown')||keys.has('KeyS'));
 const oldAlt=altitude;
 targetAltitude=clamp(targetAltitude+vertical*dt*2.35,-verticalLimit,verticalLimit);
 altitude+=(targetAltitude-altitude)*(1-Math.exp(-dt*9));
 pitch+=(clamp((altitude-oldAlt)/Math.max(.001,dt)*.13,-.21,.21)-pitch)*(1-Math.exp(-dt*8));
 target=clamp(target+direction*dt*2.7,-lateralLimit,lateralLimit);const old=player;
 player+=(target-player)*(1-Math.exp(-dt*9));bank+=(clamp((player-old)/Math.max(.001,dt)*.3,-.48,.48)-bank)*(1-Math.exp(-dt*8));
 const cruise=145+345*(1-Math.exp(-flightClock/14));
 distance+=dt*cruise*(boost>0?1.95:1);boost=Math.max(0,boost-dt);recharge=Math.max(0,recharge-dt);
 if(handPilot&&performance.now()-activityTime>=5000){finish('No hand movement detected for five seconds.');return;}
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
 let elapsed=previous?Math.min(.15,(now-previous)/1000):0;previous=now;
 while(elapsed>0){const dt=Math.min(elapsed,1/60);step(dt);elapsed-=dt;}
 const w=sky.clientWidth,h=sky.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
 if(sky.width!==Math.round(w*dpr)||sky.height!==Math.round(h*dpr)){sky.width=Math.round(w*dpr);sky.height=Math.round(h*dpr);}
 pen.setTransform(dpr,0,0,dpr,0,0);const t=now/1000;pen.fillStyle='#283b50';pen.fillRect(0,0,w,h);
 drawCity(w,h,distance,gates);
 if(boost>0&&phase==='flying'){for(let i=0;i<28;i++){const a=i*2.4,q=(i*.31+t*1.8)%1;
 pen.strokeStyle='rgba(185,252,255,'+q*.6+')';pen.beginPath();pen.moveTo(w*(.5+Math.cos(a)*q*.8),h*(horizon+Math.sin(a)*q));pen.lineTo(w*(.5+Math.cos(a)*(q+.09)*.8),h*(horizon+Math.sin(a)*(q+.09)));pen.stroke();}}
 drawAircraft(w,h,bank,pitch,boost,t);byId('score').textContent=score();byId('sector').textContent=1+Math.floor(distance/sectorLength);
 const passAge=flightClock-lastPass;
 if(phase==='flying'&&passAge<.42){
  const progress=passAge/.42;pen.save();pen.globalAlpha=(1-progress)*.42;pen.strokeStyle='#94ffef';pen.lineWidth=2;
  pen.beginPath();pen.ellipse(w*.5,h*jetDepth,w*(.10+progress*.45),h*(.09+progress*.40),0,0,Math.PI*2);pen.stroke();pen.restore();
 }
 byId('charge').value=1-recharge/nitroCycle;byId('nitro').disabled=phase!=='flying'||recharge>0;byId('nitro').textContent=boost>0?'Boosting':recharge>0?'Charging · '+Math.ceil(recharge)+'s':'Nitro · Space';
 const idleSeconds=(performance.now()-activityTime)/1000;
 byId('feedback').textContent=phase!=='flying'?'':handPilot&&idleSeconds>=2?'Move your hand · '+Math.max(1,Math.ceil(5-idleSeconds))+'s':flightClock-lastPass<.9?'Ring cleared +100':'';
 byId('video').classList.toggle('active',!!byId('video').srcObject);requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
