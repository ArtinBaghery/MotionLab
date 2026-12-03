'use strict';
const byId=id=>document.getElementById(id);
const maps=[
 {name:'The Kite',points:[[.22,.53],[.43,.2],[.66,.35],[.53,.65],[.78,.82]],edges:[[0,1],[1,2],[2,3],[3,0],[3,4]],moves:[
  ['Spread your fingers','Open palm'],['Raise one arm above your shoulder','One arm'],['Pinch your thumb and index finger','Pinch'],['Smile','Smile'],['Lift both hands above your shoulders','Both arms']]},
 {name:'The Swan',points:[[.16,.60],[.37,.35],[.52,.54],[.74,.19],[.82,.38]],edges:[[0,1],[1,2],[2,3],[3,4]],moves:[
  ['Close one hand into a fist','Fist'],['Raise your eyebrows','Brows raised'],['Purse your lips','Lips pursed'],['Open your mouth','Mouth open'],['Smile with an open palm','Smile','Open palm']]},
 {name:'The Crown',points:[[.15,.28],[.28,.72],[.49,.34],[.71,.70],[.85,.24]],edges:[[0,1],[1,2],[2,3],[3,4],[1,3]],moves:[
  ['Wink your left eye','Left wink'],['Wink your right eye','Right wink'],['Close both eyes briefly','Eyes closed'],['Raise one arm and make a fist','One arm','Fist'],['Smile and raise both arms','Smile','Both arms']]}
];
let page=0,star=0,held=0,lastSample=null,litAt=-1000,complete=false;
const skipped=new Set();
function showClue(){
 const map=maps[page];
 byId('map').textContent=map.name;
 byId('count').textContent=star+' / '+map.points.length;
 byId('instruction').textContent=complete?(skipped.size?'Run complete':'All three constellations are alight'):map.moves[star]?.[0]||map.name+' complete';
 byId('again').hidden=!complete;byId('skip').hidden=complete;
}
function clearHold(){held=0;lastSample=null;byId('hold').value=0;}
MotionTracking.connect({mode:'body',expressions:true,onFrame({signals,now,calibrated}){
 if(complete)return;
 if(!signals||!calibrated){clearHold();byId('hint').textContent=signals?'Look at the camera and relax your face to calibrate.':'Enable the camera to continue.';return;}
 if(now-litAt<700)return;
 const move=maps[page].moves[star];
 const matching=move.slice(1).every(signal=>signals.has(signal));
 if(!matching){clearHold();byId('hint').textContent='Match the movement above.';return;}
 const delta=lastSample===null?0:now-lastSample;
 held=delta>450?0:held+delta;lastSample=now;
 const duration=move.includes('Eyes closed')||move.some(s=>s.endsWith('wink'))?220:480;
 byId('hold').value=Math.min(1,held/duration);
 byId('hint').textContent='Hold that movement…';
 if(held<duration)return;
 advance(false,now);
}});
function advance(skip,now){
 if(complete)return;
 if(skip)skipped.add(page+'-'+star);
 star++;litAt=now;clearHold();
 if(star===maps[page].points.length){
  if(page===maps.length-1)complete=true;
  else{page++;star=0;}
 }
 byId('hint').textContent=complete?(skipped.size+' of 15 movements skipped.'):(skip?'Movement skipped.':'Star linked.');
 showClue();
}
byId('skip').onclick=()=>advance(true,performance.now());
byId('again').onclick=()=>{skipped.clear();page=0;star=0;complete=false;litAt=-1000;clearHold();showClue();byId('hint').textContent='Match the movement above.';};
showClue();
const canvas=byId('stars'),ctx=canvas.getContext('2d');
function paint(now){
 const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
 for(let i=1;i<=88;i++){ctx.fillStyle='rgba(195,218,250,'+(.35+.2*Math.sin(i+now*.0008))+')';ctx.fillRect((i*.618034%1)*w,(i*.754878%1)*h,i%4===0?2:1,1.4);}
 const map=maps[page];
 for(const [a,b] of map.edges){
  const lit=a<star&&b<star&&!skipped.has(page+'-'+a)&&!skipped.has(page+'-'+b);ctx.strokeStyle=lit?'#74e6d2':'#536677';ctx.setLineDash(lit?[]:[3,7]);ctx.lineWidth=lit?2:1;
  ctx.beginPath();ctx.moveTo(map.points[a][0]*w,map.points[a][1]*h);ctx.lineTo(map.points[b][0]*w,map.points[b][1]*h);ctx.stroke();
 }
 ctx.setLineDash([]);
 map.points.forEach(([u,v],i)=>{
  const x=u*w,y=v*h,active=i===star,lit=i<star&&!skipped.has(page+'-'+i);
  if(active||lit){const size=active?28+4*Math.sin(now*.004):25,glow=ctx.createRadialGradient(x,y,0,x,y,size);glow.addColorStop(0,lit?'#71f6ceaa':'#dfbaffaa');glow.addColorStop(1,'#73bcda00');ctx.fillStyle=glow;ctx.fillRect(x-size,y-size,size*2,size*2);}
  ctx.fillStyle=lit?'#cdfff0':active?'#e7d3ff':'#8c9cab';ctx.beginPath();
  for(let k=0;k<8;k++){const a=k*Math.PI/4,r=k%2?2:active||lit?9:5;ctx.lineTo(x+r*Math.cos(a),y+r*Math.sin(a));}ctx.closePath();ctx.fill();
 });
 requestAnimationFrame(paint);
}
requestAnimationFrame(paint);
