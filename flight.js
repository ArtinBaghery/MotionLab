'use strict';
const byId=id=>document.getElementById(id);
const sky=byId('sky'),pen=sky.getContext('2d');
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
let phase='ready',distance=0,passed=0,player=0,target=0,bank=0,boost=0,recharge=0,previous=0;
let best=0;
try{best=Number(localStorage.motionLabFlightBest)||0;}catch{}
byId('best').textContent=best;
const keys=new Set(),horizon=.38,jetDepth=.78,far=850,sectorLength=620;
let gates=[],nextGate=0,lastClosed=0,armed=false,lastHandTime=0;
const score=()=>Math.floor(distance/5)+passed*100;
function clearGesture(){lastClosed=0;armed=false;lastHandTime=0;}
window.flightInput=(hand,dist)=>{
 const now=performance.now();
 if(!hand||phase!=='flying'){clearGesture();byId('gesture').textContent='Drag or use ← → to steer';return;}
 if(lastHandTime&&now-lastHandTime>650)clearGesture();
 lastHandTime=now;target=clamp((.5-hand[9].x)*3.2,-1,1);
 const fingers=[8,12,16,20].map(i=>dist(hand[i],hand[0])/Math.max(.001,dist(hand[i-2],hand[0])));
 if(fingers.filter(v=>v<1.04).length>=3){if(!lastClosed)lastClosed=now;if(now-lastClosed>=130)armed=true;}
 else if(fingers.filter(v=>v>1.17).length>=3){if(armed)ignite();clearGesture();}
 byId('gesture').textContent=armed?'Open hand to boost':'Hand steering';
};
function ignite(){if(phase==='flying'&&recharge<=0){boost=1.65;recharge=5;}}
function fillCourse(){
 while(nextGate<distance+far){
  if(Math.floor(nextGate/sectorLength)%2===1){
   const lane=.51*Math.sin(nextGate*1.77);
   gates.push({z:nextGate,lane,gap:.44});
  }
  nextGate+=135;
 }
}
function begin(){
 distance=passed=player=target=bank=boost=recharge=nextGate=0;gates=[];keys.clear();clearGesture();
 phase='flying';fillCourse();byId('brief').hidden=true;byId('pause').hidden=false;byId('pause').textContent='Pause';
}
function pauseFlight(){if(!['flying','paused'].includes(phase))return;
 phase=phase==='flying'?'paused':'flying';clearGesture();keys.clear();byId('pause').textContent=phase==='paused'?'Resume':'Pause';}
function finish(){
 phase='over';best=Math.max(score(),best);try{localStorage.motionLabFlightBest=best;}catch{}
 byId('best').textContent=best;byId('brief').hidden=false;byId('brief').querySelector('h1').textContent='Flight complete';
 byId('briefText').textContent='Score '+score()+' · '+passed+' gates cleared. Aim between the two illuminated pylons.';
 byId('launch').textContent='Fly again';byId('pause').hidden=true;
}
byId('launch').onclick=begin;byId('pause').onclick=pauseFlight;byId('nitro').onclick=ignite;
window.addEventListener('keydown',e=>{if(phase!=='flying'||e.target.tagName==='BUTTON'&&e.code==='Space')return;
 if(['ArrowLeft','ArrowRight','Space','KeyA','KeyD'].includes(e.code)){e.preventDefault();keys.add(e.code);if(e.code==='Space'&&!e.repeat)ignite();}});
byId('launch').addEventListener('click',()=>byId('launch').blur());
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{if(phase==='flying')pauseFlight();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&phase==='flying')pauseFlight();});
function point(e){const rect=sky.getBoundingClientRect();target=clamp(((e.clientX-rect.left)/rect.width-.5)/.43,-1,1);}
sky.onpointerdown=e=>{sky.setPointerCapture(e.pointerId);point(e);};sky.onpointermove=e=>{if(sky.hasPointerCapture(e.pointerId))point(e);};
function step(dt){
 if(phase!=='flying')return;
 const direction=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'));
 target=clamp(target+direction*dt*1.9,-1,1);const old=player;
 player+=(target-player)*(1-Math.exp(-dt*9));bank+=(clamp((player-old)/Math.max(.001,dt)*.3,-.48,.48)-bank)*(1-Math.exp(-dt*8));
 distance+=dt*(boost>0?235:105);boost=Math.max(0,boost-dt);recharge=Math.max(0,recharge-dt);
 while(gates.length&&distance>=gates[0].z){const gate=gates.shift();if(Math.abs(player-gate.lane)>gate.gap-.085){finish();return;}passed++;}
 fillCourse();
}
function polygon(points,color,edge){
 pen.beginPath();points.forEach(([x,y],i)=>i?pen.lineTo(x,y):pen.moveTo(x,y));pen.closePath();pen.fillStyle=color;pen.fill();
 if(edge){pen.strokeStyle=edge;pen.lineWidth=1;pen.stroke();}
}
function gradient(y1,y2,stops){const g=pen.createLinearGradient(0,y1,0,y2);stops.forEach(([t,c])=>g.addColorStop(t,c));return g;}
function scenery(w,h,t){
 const y=h*horizon;pen.fillStyle=gradient(0,y,[[0,'#1b2b50'],[.46,'#60557b'],[.86,'#e69b94'],[1,'#ffd7af']]);pen.fillRect(0,0,w,y+1);
 const sx=w*.69,sy=y*.80,r=Math.min(w,h)*.068;
 const glow=pen.createRadialGradient(sx,sy,r*.7,sx,sy,r*3.4);glow.addColorStop(0,'#ffe7b9aa');glow.addColorStop(1,'#ffbda900');
 pen.fillStyle=glow;pen.fillRect(sx-r*4,sy-r*4,r*8,r*8);pen.fillStyle='#ffebba';pen.beginPath();pen.arc(sx,sy,r,0,Math.PI*2);pen.fill();
 for(let n=0;n<3;n++){const pts=[[0,y]];for(let i=0;i<=80;i++){const u=i/80;
 const height=(.06+.045*Math.sin(u*19+n)+.032*Math.sin(u*34+2*n)+.015*Math.sin(i*2.7+n))*h*(.2+Math.pow(Math.abs(u-.5)*2,1.4));
 pts.push([u*w,y-height*(1-n*.18)]);}pts.push([w,y]);polygon(pts,['#938297','#756b86','#534e6b'][n]);}
 pen.fillStyle=gradient(y,h,[[0,'#c396a2'],[.19,'#777c96'],[.56,'#31546e'],[1,'#122c44']]);pen.fillRect(0,y,w,h-y);
 for(let i=0;i<145;i++){const q=((i*.618034+distance*.00052+t*.003)%1)**2,xx=((i*.754877)%1)*w,yy=y+q*(h-y);
 pen.fillStyle=Math.abs(xx-sx)<w*(.025+q*.17)?'#ffdda977':'#acd9e333';pen.fillRect(xx,yy,(.002+q*.032)*w,.6+q*1.2);}
}
function renderGate(g,w,h){
 const q=1/(1+(g.z-distance)/115),y=h*(horizon+(jetDepth-horizon)*q),height=h*q*.34;
 for(const sign of [-1,1]){const x=w*(.5+(g.lane+sign*g.gap)*.43*q),b=Math.max(1,w*q*.016);
 polygon([[x-b*1.5,y],[x-b*.52,y-height],[x+b*.48,y-height],[x+b*1.5,y]],'#34435c');
 polygon([[x,y],[x,y-height],[x+b*.48,y-height],[x+b*1.5,y]],'#192d45');
 pen.fillStyle='#93ffed';pen.shadowBlur=8*q;pen.shadowColor='#69ffdf';pen.fillRect(x-b*.6,y-height,b*1.2,Math.max(1,height*.065));pen.shadowBlur=0;}
 const cx=w*(.5+g.lane*.43*q);pen.strokeStyle='#c2fff190';pen.setLineDash([6*q,6*q]);pen.beginPath();pen.moveTo(cx-g.gap*w*.43*q,y);pen.lineTo(cx+g.gap*w*.43*q,y);pen.stroke();pen.setLineDash([]);
}
function jet(w,h,t){
 const scale=Math.min(w*.135,h*.23,150)/100;
 pen.save();pen.translate(w*(.5+player*.43),h*jetDepth+Math.sin(t*2)*2);pen.rotate(bank);pen.scale(scale,scale);
 for(const side of [-1,1]){pen.save();pen.scale(side,1);
 const flame=boost>0?76:27;const length=flame+Math.sin(t*31)*5;
 polygon([[9,11],[22,10],[15,15+length]],'#40d9ff99');polygon([[12,12],[19,12],[15,16+length*.64]],'#d6ffff');
 polygon([[5,-39],[18,-17],[71,8],[75,16],[29,11],[15,18],[4,12]],'#8da4bf','#bdd8e0');
 polygon([[9,-17],[68,10],[31,6],[12,-1]],'#384b68');
 polygon([[53,6],[63,9],[58,12],[49,10]],'#ff9768');
 polygon([[12,5],[29,-26],[32,-23],[26,15],[15,18]],'#475974','#91a9c5');
 polygon([[3,-29],[14,-8],[22,9],[19,16],[6,16]],'#32455c');
 pen.fillStyle='#73f7ff';pen.fillRect(10,11,10,3);pen.restore();}
 polygon([[0,-57],[7,-35],[11,8],[6,19],[-6,19],[-11,8],[-7,-35]],'#bcccdc','#f2d6c3');
 polygon([[0,-47],[5,-29],[4,-17],[-4,-17],[-5,-29]],'#355677','#a5e3f1');
 polygon([[0,-14],[4,14],[0,20],[-4,14]],'#60748a');pen.restore();
}
function frame(now){
 const dt=Math.min(.05,(now-previous)/1000);previous=now;step(dt);
 const w=sky.clientWidth,h=sky.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
 if(sky.width!==Math.round(w*dpr)||sky.height!==Math.round(h*dpr)){sky.width=Math.round(w*dpr);sky.height=Math.round(h*dpr);}
 pen.setTransform(dpr,0,0,dpr,0,0);const t=now/1000;scenery(w,h,t);
 for(let i=gates.length-1;i>=0;i--)renderGate(gates[i],w,h);
 if(boost>0&&phase==='flying'){for(let i=0;i<28;i++){const a=i*2.4,q=(i*.31+t*1.8)%1;
 pen.strokeStyle='rgba(185,252,255,'+q*.6+')';pen.beginPath();pen.moveTo(w*(.5+Math.cos(a)*q*.8),h*(horizon+Math.sin(a)*q));pen.lineTo(w*(.5+Math.cos(a)*(q+.09)*.8),h*(horizon+Math.sin(a)*(q+.09)));pen.stroke();}}
 jet(w,h,t);byId('score').textContent=score();byId('sector').textContent=Math.floor(distance/sectorLength)%2?'Beacon gates':'Open water';
 byId('charge').value=1-recharge/5;byId('nitro').disabled=phase!=='flying'||recharge>0;byId('nitro').textContent=boost>0?'Boosting':recharge>0?'Charging · '+Math.ceil(recharge)+'s':'Nitro · Space';
 byId('video').classList.toggle('active',!!byId('video').srcObject);requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
