'use strict';
const byId=id=>document.getElementById(id);
const desk=byId('desk'),brush=desk.getContext('2d');
const paper=document.createElement('canvas'),sheet=paper.getContext('2d');
paper.width=1440;paper.height=960;
const colors={'Midnight':'#212b40','Ocean':'#2369a5','Jade':'#147b68','Mulberry':'#934760','Violet':'#774b9c','Copper':'#aa562c'};
let color=colors.Midnight,size=4;
for(const [name,value] of Object.entries(colors)){
 const button=document.createElement('button');button.className='swatch';button.title=name;
 button.setAttribute('aria-label',name+' ink');button.style.setProperty('--ink',value);
 button.setAttribute('aria-pressed',String(color===value));
 button.onclick=()=>{color=value;for(const swatch of byId('swatches').children)swatch.setAttribute('aria-pressed',String(swatch===button));};
 byId('swatches').append(button);
}
byId('width').oninput=e=>{size=Number(e.target.value);byId('widthValue').textContent=size;};
function freshSheet(){
 sheet.fillStyle='#f6ead0';sheet.fillRect(0,0,paper.width,paper.height);
 for(let i=1;i<11000;i++){
  sheet.fillStyle=i%2?'#80663312':'#fffdf369';
  sheet.fillRect((i*631.17)%1440,(i*i*31.37)%960,1.8,.85);
 }
 sheet.fillStyle='#85795830';
 for(let y=42;y<960;y+=36)for(let x=32;x<1440;x+=36)sheet.fillRect(x,y,1.7,1.7);
}
freshSheet();
let state='flat',started=0,releaseQueued=false,owner=null,pinched=false,fistSince=null,openSince=null;
let tip={x:.48,y:.53},target={...tip},stroke=null,pointer=null,lastFrame=0;
const clamp=n=>Math.max(0,Math.min(1,n));
function label(text){if(byId('penStatus').textContent!==text)byId('penStatus').textContent=text;}
const base=document.createElement('canvas'),marks=document.createElement('canvas');
for(const layer of [base,marks]){layer.width=paper.width;layer.height=paper.height;}
base.getContext('2d').drawImage(paper,0,0);
const pigment=marks.getContext('2d'),historyStrokes=[],redoStack=[];
let previewDirty=false,cameraAnchor=null,lastObservation=0,pendingPinch=null;
function controls(){
 byId('undo').disabled=state!=='flat'||!historyStrokes.length;
 byId('redo').disabled=state!=='flat'||!redoStack.length;
}
function paintStroke(ctx,item){
 const pts=item.points,last=pts.at(-1),first=pts[0];
 ctx.save();ctx.globalCompositeOperation=item.tool==='eraser'?'destination-out':'source-over';
 ctx.strokeStyle=ctx.fillStyle=item.color;ctx.lineWidth=item.width;ctx.lineCap=ctx.lineJoin='round';
 ctx.beginPath();
 if(pts.length===1){ctx.arc(first.x,first.y,item.width/2,0,Math.PI*2);ctx.fill();}
 else{
  ctx.moveTo(first.x,first.y);
  if(item.tool!=='line')for(let i=1;i<pts.length-1;i++){
   const a=pts[i],b=pts[i+1];ctx.quadraticCurveTo(a.x,a.y,(a.x+b.x)/2,(a.y+b.y)/2);
  }
  ctx.lineTo(last.x,last.y);ctx.stroke();
 }
 ctx.restore();
}
function compose(){
 previewDirty=false;
 sheet.drawImage(base,0,0);sheet.drawImage(marks,0,0);
 if(!stroke)return;
 if(stroke.tool==='eraser'){
  sheet.save();sheet.strokeStyle=sheet.fillStyle=sheet.createPattern(base,'no-repeat');
  paintStroke(sheet,{...stroke,color:sheet.strokeStyle,tool:'pen'});sheet.restore();
 }else paintStroke(sheet,stroke);
}
function stopStroke(){
 if(!stroke)return;
 paintStroke(pigment,stroke);historyStrokes.push(stroke);redoStack.length=0;stroke=null;compose();controls();
}
function edit(back){
 if(state!=='flat')return;stopStroke();
 const from=back?historyStrokes:redoStack,to=back?redoStack:historyStrokes;
 if(!from.length)return;to.push(from.pop());pigment.clearRect(0,0,marks.width,marks.height);
 for(const item of historyStrokes)paintStroke(pigment,item);
 compose();controls();
}
byId('undo').onclick=()=>edit(true);byId('redo').onclick=()=>edit(false);
byId('tool').onchange=stopStroke;
window.addEventListener('keydown',e=>{
 if(!(e.ctrlKey||e.metaKey)||!['z','y'].includes(e.key.toLowerCase())||state!=='flat')return;
 e.preventDefault();edit(e.key.toLowerCase()==='z'&&!e.shiftKey);
});
function transition(next,now){
 state=next;started=now;stopStroke();fistSince=openSince=null;pinched=false;
 byId('discard').disabled=next==='folding'||next==='tossing'||next==='arriving';
 byId('discard').textContent=next==='ball'?'Toss paper':'Crumple paper';
 label({flat:'Pen ready',folding:'Crumpling…',ball:'Open your palm to toss',tossing:'Paper away!',arriving:'Fresh sheet'}[next]);
 cameraAnchor=null;pendingPinch=null;controls();
 if(next==='folding')releaseQueued=false;
}
byId('discard').onclick=()=>{if(state==='flat')transition('folding',performance.now());else if(state==='ball')transition('tossing',performance.now());};
function pageRect(){
 const w=desk.clientWidth,h=desk.clientHeight;
 const width=Math.min(w*.92,h*1.35),height=width*2/3;
 return {x:(w-width)/2,y:(h-height)/2,w:width,h:height};
}
function writePoint(){
 if(!stroke)return;
 const point={x:tip.x*paper.width,y:tip.y*paper.height},pts=stroke.points,prev=pts.at(-1);
 if(prev&&Math.hypot(point.x-prev.x,point.y-prev.y)<.65)return;
 if(stroke.tool==='line'&&pts.length===2)pts[1]=point;else pts.push(point);
 previewDirty=true;
}
function startStroke(){
 if(!stroke){stroke={points:[],tool:byId('tool').value,color,width:size*paper.width/pageRect().w};writePoint();}
}
window.penInput=(hand,dist)=>{
 if(pointer!==null)return;
 const now=performance.now();
 if(!hand||lastObservation&&now-lastObservation>300){
  if(owner==='camera')stopStroke();owner=null;cameraAnchor=null;pendingPinch=null;pinched=false;fistSince=openSince=null;
  target={...tip};if(!hand)return;
 }
 lastObservation=now;
 owner='camera';
 const spread=[8,12,16,20].map(i=>dist(hand[i],hand[0])/Math.max(.001,dist(hand[i-2],hand[0])));
 const fist=spread.every(v=>v<1.10),open=spread.filter(v=>v>1.16).length>=3;
 const gap=dist(hand[4],hand[8])/Math.max(.015,dist(hand[5],hand[17]));
 if(state==='ball'||state==='folding'){
  if(open&&gap>.45){openSince??=now;if(now-openSince>=100){if(state==='ball')transition('tossing',now);else releaseQueued=true;}}
  else openSince=null;
  return;
 }
 if(state!=='flat')return;
 if(fist){cameraAnchor=null;pendingPinch=null;pinched=false;stopStroke();fistSince??=now;
  if(now-fistSince>=360)transition('folding',now);return;}
 fistSince=null;
 const wantsPinch=gap<(pinched?.48:.29);
 if(wantsPinch!==pinched){
  pendingPinch??=now;
  if(now-pendingPinch<55)return;
  pinched=wantsPinch;pendingPinch=null;cameraAnchor=null;
 }else pendingPinch=null;
 if(!pinched){stopStroke();if(!open){cameraAnchor=null;return;}}
 // Rebase at the visible nib on a grip change or tracking recovery.
 const x=1-hand[8].x,y=hand[8].y;
 if(!cameraAnchor){cameraAnchor={x,y,tx:tip.x,ty:tip.y};target={...tip};}
 const tx=clamp(cameraAnchor.tx+(x-cameraAnchor.x)/.68),ty=clamp(cameraAnchor.ty+(y-cameraAnchor.y)/.68);
 const delta=Math.hypot(tx-target.x,ty-target.y);
 if(delta>.0018){const gain=.34+.56*Math.min(1,delta/.045);target.x+=(tx-target.x)*gain;target.y+=(ty-target.y)*gain;}
 if(pinched)startStroke();
 label(pinched?'Writing':'Palm · move only');
};
function pointerPosition(e,writing){
 const box=desk.getBoundingClientRect(),r=pageRect();
 target={x:clamp((e.clientX-box.left-r.x)/r.w),y:clamp((e.clientY-box.top-r.y)/r.h)};
 tip={...target};
 if(writing){startStroke();writePoint();}
}
desk.onpointerdown=e=>{
 if(state!=='flat'||pointer!==null)return;
 const box=desk.getBoundingClientRect(),r=pageRect(),x=e.clientX-box.left,y=e.clientY-box.top;
 if(x<r.x||y<r.y||x>r.x+r.w||y>r.y+r.h)return;
 stopStroke();fistSince=null;pinched=false;cameraAnchor=null;pendingPinch=null;owner='pointer';pointer=e.pointerId;desk.setPointerCapture(pointer);
 pointerPosition(e,true);label('Writing');
};
desk.onpointermove=e=>{if(state==='flat'&&(pointer===e.pointerId||pointer===null&&owner!=='camera')){const samples=e.getCoalescedEvents?.();for(const sample of samples?.length?samples:[e])pointerPosition(sample,pointer===e.pointerId);}};
desk.onpointerup=e=>{if(pointer===e.pointerId&&state==='flat')pointerPosition(e,true);};
desk.onlostpointercapture=()=>{pointer=null;stopStroke();label('Pen lifted');};
// Each triangular patch keeps the ink drawn on its part of the sheet as the sheet folds.
const grid=6,patches=[];
function vertex(i,j){
 const x=i/grid,y=j/grid,a=Math.atan2(y-.5,x-.5),r=Math.max(Math.abs(x-.5),Math.abs(y-.5))*2;
 const jitter=Math.sin(i*54+j*73)*.13;
 return {x,y,bx:Math.cos(a)*r*(.88+jitter),by:Math.sin(a)*r*(.82+jitter)};
}
for(let j=0;j<grid;j++)for(let i=0;i<grid;i++){
 const a=vertex(i,j),b=vertex(i+1,j),c=vertex(i,j+1),d=vertex(i+1,j+1);
 patches.push([a,b,c],[d,c,b]);
}
function foldedPage(r,fold){
 const ball=Math.min(r.w,r.h)*.14;
 for(const [a,b,c] of patches){
  const map=v=>[r.w*(v.x-.5)*(1-fold)+ball*v.bx*fold,r.h*(v.y-.5)*(1-fold)+ball*v.by*fold];
  const [A,B,C]=[a,b,c].map(map);
  const sx=(b.x-a.x)*paper.width,sy=(c.y-a.y)*paper.height;
  brush.save();brush.beginPath();brush.moveTo(...A);brush.lineTo(...B);brush.lineTo(...C);brush.closePath();brush.clip();
  const mx=(B[0]-A[0])/sx,my=(B[1]-A[1])/sx,nx=(C[0]-A[0])/sy,ny=(C[1]-A[1])/sy;
  brush.transform(mx,my,nx,ny,A[0]-mx*a.x*paper.width-nx*a.y*paper.height,A[1]-my*a.x*paper.width-ny*a.y*paper.height);
  brush.drawImage(paper,0,0);brush.fillStyle='rgba(62,45,33,'+fold*(.06+.29*Math.abs(Math.sin(a.x*38+b.y*63)))+')';brush.fillRect(0,0,paper.width,paper.height);brush.restore();
 }
}
// A turned brass nib and lacquered barrel share one three-dimensional body.
const sections=[[0,.6,'#32383a'],[5,2,'#d7ad60'],[18,4.4,'#c5a36d'],[19,5,'#223f44'],[39,5,'#1c373a'],[40,5.4,'#bba46a'],[43,5.4,'#af955c'],[44,5.2,'#285859'],[108,5.2,'#245355'],[110,5.6,'#bca26a'],[114,4.4,'#b29a6d'],[116,3.8,'#305353']];
function drawPen(x,y,r,time){
 const k=Math.min(1.35,r.w/560),tilt=-.76;
 brush.save();brush.translate(x,y);brush.rotate(tilt);brush.scale(k,k);
 brush.shadowColor='rgba(44,34,21,.28)';brush.shadowBlur=6;brush.shadowOffsetY=3;
 for(let j=1;j<sections.length;j++){
  const [lo,ra]=sections[j-1],[hi,rb,tone]=sections[j];
  for(let f=0;f<10;f++){
   const a=f*Math.PI/10,b=(f+1)*Math.PI/10;
   brush.beginPath();brush.moveTo(lo,ra*Math.cos(a));brush.lineTo(hi,rb*Math.cos(a));brush.lineTo(hi,rb*Math.cos(b));brush.lineTo(lo,ra*Math.cos(b));brush.closePath();
   brush.fillStyle=tone;brush.fill();brush.shadowBlur=0;brush.shadowOffsetY=0;
   const light=Math.sin(a*1.7);brush.fillStyle=light>.5?'rgba(255,255,255,'+(.35*light**5)+')':'rgba(0,0,0,.19)';brush.fill();
  }
 }
 brush.strokeStyle='#d5c293';brush.lineWidth=1.6;brush.beginPath();brush.moveTo(109,-3);brush.lineTo(103,-7);brush.lineTo(81,-7);brush.lineTo(78,-5);brush.stroke();brush.restore();
}
function frame(now){
 const w=desk.clientWidth,h=desk.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
 if(desk.width!==Math.round(w*dpr)||desk.height!==Math.round(h*dpr)){desk.width=Math.round(w*dpr);desk.height=Math.round(h*dpr);}
 brush.setTransform(dpr,0,0,dpr,0,0);brush.clearRect(0,0,w,h);
 const r=pageRect(),age=now-started;
 if(state==='folding'&&age>=560)transition(releaseQueued?'tossing':'ball',now);
 else if(state==='tossing'&&age>=680){historyStrokes.length=redoStack.length=0;pigment.clearRect(0,0,marks.width,marks.height);compose();transition('arriving',now);}
 else if(state==='arriving'&&age>=500)transition('flat',now);
 if(state==='flat'&&owner==='camera'){
  if(now-lastObservation>300){stopStroke();cameraAnchor=null;pinched=false;target={...tip};}
  const blend=1-Math.exp(-Math.min(.08,(now-lastFrame)/1000)*28);
  tip.x+=(target.x-tip.x)*blend;tip.y+=(target.y-tip.y)*blend;
  if(owner==='camera'&&stroke)writePoint();
 }
 if(previewDirty)compose();
 const t=now-started;
 brush.save();brush.translate(w/2,h/2);
 if(state==='flat'||state==='arriving'){
  const p=state==='flat'?1:clamp(t/500),ease=1-(1-p)**3;
  brush.translate(0,h*(1-ease));brush.rotate((1-ease)*.07);
  brush.shadowColor='#080c1080';brush.shadowBlur=14;brush.shadowOffsetY=6;brush.drawImage(paper,-r.w/2,-r.h/2,r.w,r.h);
 }else{
  const toss=state==='tossing'?clamp(t/680):0;
  brush.translate(w*1.1*toss**1.3,-h*(1.8*toss-1.05*toss*toss));
  brush.rotate(toss*7.2+.06*Math.sin(t*.026)*(state==='folding'?1:0));
  const squeeze=state==='folding'?clamp(t/560):1;
  foldedPage(r,squeeze*squeeze*(3-2*squeeze));
 }
 brush.restore();
 if(state==='flat'){
  drawPen(r.x+tip.x*r.w,r.y+tip.y*r.h,r,now);
 }
 lastFrame=now;requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
