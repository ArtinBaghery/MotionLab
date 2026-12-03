'use strict';
const byId=id=>document.getElementById(id);
const scene=byId('scene'),ctx=scene.getContext('2d');
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const view={x:0,y:0,tx:0,ty:0,yaw:.45,pitch:-.32,roll:.13,power:0,manual:false};
const aim={yaw:view.yaw,pitch:view.pitch,roll:view.roll};
const tau=2*Math.PI;
function resetView(){Object.assign(view,{tx:0,ty:0,manual:false});
 for(const [axis,home] of Object.entries({yaw:.45,pitch:-.32,roll:.13})){
  const delta=home-view[axis];aim[axis]=view[axis]+Math.atan2(Math.sin(delta),Math.cos(delta));
 }}
byId('reset').onclick=resetView;
let pointer=null;
scene.onpointerdown=e=>{scene.setPointerCapture(e.pointerId);pointer=[e.clientX,e.clientY];view.manual=true;};
scene.onpointermove=e=>{if(pointer){aim.yaw+=(e.clientX-pointer[0])*.012;aim.pitch+=(e.clientY-pointer[1])*.012;pointer=[e.clientX,e.clientY];}};
scene.onlostpointercapture=()=>pointer=null;
scene.onkeydown=e=>{const delta={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,-.12],ArrowDown:[0,.12]}[e.key];if(delta){e.preventDefault();view.tx=clamp(view.tx+delta[0],-1,1);view.ty=clamp(view.ty+delta[1],-1,1);}};
let seed=57;function random(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
const stars=Array.from({length:165},()=>[random(),random(),random()]);
const facets=[];
// A staggered crown, girdle and pavilion give the stone a brilliant cut.
const sides=12;
function tier(radius,height,offset){
 return Array.from({length:sides},(_,i)=>{const a=(i+offset)*tau/sides;return [radius*Math.cos(a),height,radius*Math.sin(a)];});
}
const table=tier(.56,-.63,.5),girdle=tier(1,-.15,0),lower=tier(.98,-.08,0);
for(let i=0;i<sides;i++){
 const j=(i+1)%sides;
 facets.push([[[0,-.63,0],table[i],table[j]],2,i],
 [[table[i],girdle[i],girdle[j]],0,i],[[table[i],table[j],girdle[j]],1,i+1],
 [[girdle[i],lower[i],lower[j]],2,i],[[girdle[i],girdle[j],lower[j]],2,j],
 [[lower[i],lower[j],[0,1.08,0]],i%3,i+4]);
}
function rotate([x,y,z]){const a=view.yaw,b=view.pitch,c=view.roll;let u=x*Math.cos(a)+z*Math.sin(a),v=z*Math.cos(a)-x*Math.sin(a),w=y*Math.cos(b)-v*Math.sin(b);return [u*Math.cos(c)-w*Math.sin(c),u*Math.sin(c)+w*Math.cos(c),v*Math.cos(b)+y*Math.sin(b)];}
let inspectFacets=false;
const facetToggle=byId('facetToggle');
facetToggle.onclick=()=>{
 inspectFacets=!inspectFacets;
 facetToggle.setAttribute('aria-pressed',String(inspectFacets));
};
const orbits=[];
 for(let r=0;r<3;r++)for(let i=0;i<120;i++){
 const angle=[-.33,.65,-1.1][r],rad=[1.54,1.38,1.31][r];
 function ring(t){const u=Math.cos(t)*rad,v=Math.sin(t)*(.32+r*.045);return [u*Math.cos(angle)-v*Math.sin(angle),u*Math.sin(angle)+v*Math.cos(angle),Math.sin(t)*.95];}
 const a=ring(i*tau/120),b=ring((i+1)*tau/120);
 orbits.push({a,b,r,i,z:(a[2]+b[2])/2});
}
let last=0;
function render(now){
 let W=scene.clientWidth,H=scene.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
 if(scene.width!==Math.round(W*dpr)||scene.height!==Math.round(H*dpr)){scene.width=Math.round(W*dpr);scene.height=Math.round(H*dpr);}
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#08111d';ctx.fillRect(0,0,W,H);
 const dt=Math.min(.05,(now-last)/1000);last=now;
 if(!view.manual)aim.yaw+=dt*.18;
 const blend=-Math.expm1(-dt*17);
 for(const axis of ['yaw','pitch','roll'])view[axis]+=(aim[axis]-view[axis])*blend;
 view.x+=(view.tx-view.x)*(1-Math.exp(-dt*10));view.y+=(view.ty-view.y)*(1-Math.exp(-dt*10));
 const S=Math.min(W*.225,H*.255),X=W*(.5+.22*view.x),Y=H*(.51+.18*view.y);
 const halo=ctx.createRadialGradient(X,Y,0,X,Y,S*2.35);halo.addColorStop(0,'#164148');halo.addColorStop(.55,'#0e242e');halo.addColorStop(1,'#08111d');ctx.fillStyle=halo;ctx.fillRect(0,0,W,H);
 for(const [x,y,t] of stars){ctx.fillStyle='rgba(170,221,231,'+(.18+t*.55)+')';ctx.fillRect(x*W,y*H,t*1.6+.3,t*1.6+.3);}
 const items=[];
 function project(p){const k=4.8/(4.8-p[2]);return [X+p[0]*S*k,Y+p[1]*S*k];}
 for(const [vertices,hue,idx] of facets){const tri=vertices.map(rotate),depth=tri.reduce((a,p)=>a+p[2],0)/3;
 const palette=[['#143847','#76fce7'],['#2b2368','#c7b5ff'],['#295974','#f3ffff']][hue];
 const pts=tri.map(project),g=ctx.createLinearGradient(pts[0][0],pts[0][1],pts[1][0]+.01,pts[1][1]+.01);
 const bright=clamp(.42+depth*.45+.22*Math.sin(idx*7+view.yaw),.15,.88);
 g.addColorStop(0,palette[idx%3===0?1:0]);g.addColorStop(bright,'hsl('+ (178+hue*23+idx%4*3)+' 54% '+(23+bright*35)+'%)');g.addColorStop(1,palette[idx%3===0?0:1]);
 items.push({pts,z:depth,fill:g,line:'#adebe9aa'});}
 for(const {a,b,r,i,z} of orbits){
 items.push({pts:[project(a),project(b)],z,line:r===1?'rgba(234,184,100,'+(.47+view.power*.45)+')':'rgba(107,224,210,'+(.30+view.power*.65)+')',dot:i===(Math.floor(now/85)+r*34)%120});}
 items.sort((a,b)=>a.z-b.z);
 for(const item of items){ctx.beginPath();item.pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));if(item.fill){ctx.closePath();ctx.fillStyle=item.fill;ctx.fill();}ctx.strokeStyle=item.fill&&inspectFacets?"#baffeb":item.line;ctx.lineWidth=item.fill?(inspectFacets?1.8:.7):1+view.power;ctx.stroke();if(item.dot){const [x,y]=item.pts[0];ctx.beginPath();ctx.arc(x,y,2.7+view.power,0,tau);ctx.fillStyle='#fcdf99';ctx.fill();}}
 // Small specular flares follow the crown as it turns.
 for(let i=0;i<table.length;i+=3){
  const v=rotate(table[i]), strength=Math.max(0,Math.sin(now*.0018+i)*v[2]);
  if(strength<.12)continue;
  const [x,y]=project(v),r=(3+strength*14)*S/100;
  ctx.fillStyle='rgba(232,255,255,'+Math.min(1,strength*2)+')';
  ctx.beginPath();for(let k=0;k<8;k++){const a=k*tau/8,rad=k%2?r*.13:r;ctx.lineTo(x+Math.cos(a)*rad,y+Math.sin(a)*rad);}ctx.closePath();ctx.fill();
 }
 requestAnimationFrame(render);
}requestAnimationFrame(render);


let anchor=null,grip=false;
MotionTracking.connect({expressions:true,onFrame({hand,handChanged,active,body,pose,arms,expression}){
 view.power=arms===2?1:0;
 byId('bodyState').textContent=!active?'—':!body?'Full body mode':pose?['In frame','One hand raised','Both hands raised'][arms]:'Out of frame';
 byId('face').textContent=!active?'—':body?expression:'Full body mode';
 if(handChanged||!hand){anchor=null;grip=false;}
 if(!hand){byId('action').textContent=active?'Show your palm':'Drag to rotate';return;}
 const points=hand.points;
 grip=hand.pinchRatio<(grip?.44:.30);const x=hand.tip.x,y=hand.tip.y;
 if(grip){if(anchor){const dx=clamp(x-anchor.x,-.12,.12),dy=clamp(y-anchor.y,-.12,.12);
 aim.yaw+=dx*7;aim.pitch+=dy*6;aim.roll+=((anchor.x-anchor.cx)*dy-(anchor.y-anchor.cy)*dx)*14;anchor.x=x;anchor.y=y;}
 else anchor={x,y,cx:1-points[0].x,cy:points[0].y};view.manual=true;byId('action').textContent='Rotating';}
 else {anchor=null;const open=hand.extended>=3;
 if(open){view.tx=clamp((.5-points[9].x)*3,-1,1);view.ty=clamp((points[9].y-.5)*3,-1,1);}
 byId('action').textContent=open?'Moving diamond':'Holding position';}
}});
