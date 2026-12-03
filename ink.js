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
function stopStroke(){stroke=null;}
function transition(next,now){
 state=next;started=now;stopStroke();fistSince=openSince=null;pinched=false;
 byId('discard').disabled=next==='folding'||next==='tossing'||next==='arriving';
 byId('discard').textContent=next==='ball'?'Toss paper':'Crumple paper';
 label({flat:'Pen ready',folding:'Crumpling…',ball:'Open your palm to toss',tossing:'Paper away!',arriving:'Fresh sheet'}[next]);
 if(next==='folding')releaseQueued=false;
}
byId('discard').onclick=()=>{if(state==='flat')transition('folding',performance.now());else if(state==='ball')transition('tossing',performance.now());};
function pageRect(){
 const w=desk.clientWidth,h=desk.clientHeight;
 const width=Math.min(w*.92,h*1.35),height=width*2/3;
 return {x:(w-width)/2,y:(h-height)/2,w:width,h:height};
}
function writePoint(){
 const x=tip.x*paper.width,y=tip.y*paper.height;
 if(!stroke)return;
 sheet.fillStyle=sheet.strokeStyle=color;sheet.lineCap='round';sheet.lineWidth=size*paper.width/pageRect().w;
 if(stroke.x===undefined){sheet.beginPath();sheet.arc(x,y,sheet.lineWidth/2,0,Math.PI*2);sheet.fill();}
 else{sheet.beginPath();sheet.moveTo(stroke.x,stroke.y);sheet.lineTo(x,y);sheet.stroke();}
 stroke={x,y};
}
function position(x,y,writing){
 target={x:clamp(x),y:clamp(y)};
 if(!writing){stopStroke();return;}
 if(!stroke){tip={...target};stroke={};writePoint();}
}
window.penInput=(hand,dist)=>{
 if(pointer!==null)return;
 const now=performance.now();
 if(!hand){if(owner==='camera')stopStroke();pinched=false;fistSince=openSince=null;return;}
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
 if(fist){pinched=false;stopStroke();fistSince??=now;
  if(now-fistSince>=360)transition('folding',now);return;}
 fistSince=null;
 pinched=gap<(pinched?.43:.29);
 if(!pinched&&!open){stopStroke();label('Pen lifted');return;}
 const x=pinched?(hand[4].x+hand[8].x)/2:hand[9].x,y=pinched?(hand[4].y+hand[8].y)/2:hand[9].y;
 position((.88-x)/.76,(y-.12)/.76,pinched);
 label(pinched?'Writing':'Palm · move only');
};
function pointerPosition(e,writing){
 const box=desk.getBoundingClientRect(),r=pageRect();
 position((e.clientX-box.left-r.x)/r.w,(e.clientY-box.top-r.y)/r.h,writing);
 if(writing){tip={...target};writePoint();}
}
desk.onpointerdown=e=>{
 if(state!=='flat'||pointer!==null)return;
 const box=desk.getBoundingClientRect(),r=pageRect(),x=e.clientX-box.left,y=e.clientY-box.top;
 if(x<r.x||y<r.y||x>r.x+r.w||y>r.y+r.h)return;
 stopStroke();fistSince=null;pinched=false;owner='pointer';pointer=e.pointerId;desk.setPointerCapture(pointer);
 pointerPosition(e,true);label('Writing');
};
desk.onpointermove=e=>{if(state==='flat'&&(pointer===e.pointerId||pointer===null&&owner!=='camera'))pointerPosition(e,pointer===e.pointerId);};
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
 const k=Math.min(1.35,r.w/560),tilt=-.76+.045*Math.sin(time*.001);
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
 else if(state==='tossing'&&age>=680){freshSheet();transition('arriving',now);}
 else if(state==='arriving'&&age>=500)transition('flat',now);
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
  const blend=1-Math.exp(-Math.min(.08,(now-lastFrame)/1000)*28);
  tip.x+=(target.x-tip.x)*blend;tip.y+=(target.y-tip.y)*blend;
  if(owner==='camera'&&stroke)writePoint();
  drawPen(r.x+tip.x*r.w,r.y+tip.y*r.h,r,now);
 }
 lastFrame=now;requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
