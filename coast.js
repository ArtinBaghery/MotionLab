'use strict';
// World coordinates use the jet's wingspan and course distance as independent units.
function pathBend(z){return [.22*Math.sin(z*.0019),0];}
function coursePoint(w,h,z,x,y,dist){
 const q=1/(1+(z-dist)/158),[bx,by]=pathBend(z),[hereX,hereY]=pathBend(dist);
 return [w*(.5+.39*(x+bx-hereX-player)*q),h*(horizon+q*(jetDepth-horizon-.32*(y+by-hereY-altitude)))];
}
const blockLength=128;
function noise(n){
 const value=Math.sin(n*127.1+311.7)*43758.5453;
 return value-Math.floor(value);
}
function facade(seed){
 const canvas=document.createElement('canvas');
 canvas.width=128;canvas.height=512;
 const c=canvas.getContext('2d');
 c.fillStyle=seed%2?'#222b49':'#283350';c.fillRect(0,0,128,512);
 for(let row=0;row<48;row++){
  c.fillStyle='#192137';c.fillRect(0,row*11,128,2);
  for(let col=0;col<10;col++){
   const v=noise(seed*511+row*23+col);
   c.fillStyle=v>.95?'#ffdab9':v>.84?'#a1b6d6':v>.63?'#586385':'#303b59';
   c.fillRect(col*13+2,row*11+3,9,5);
  }
 }
 for(let x=0;x<128;x+=32){c.fillStyle='#151e33';c.fillRect(x,0,2,512);}
 return canvas;
}
const skins=Array.from({length:8},(_,i)=>facade(i));
function tower(w,h,z,side,row,dist){
 const seed=Math.floor(z/blockLength)*13+side*7+row*31;
 const x=side*(2.65+row*2.35+noise(seed)*1.65),outer=x+side*(.8+noise(seed+1)*.9);
 const top=.8+noise(seed+2)*4.7+row*.7,bottom=-3.6,end=z+88;
 if(end<=dist-115)return;
 if(row===0&&noise(seed+12)<.19)return; // A cross street opens the view into the next block.
 const near=Math.max(z,dist-115);
 const pt=(depth,a,b)=>coursePoint(w,h,depth,a,b,dist);
 const a=pt(near,x,top),b=pt(end,x,top),c=pt(near,outer,top),d=pt(end,outer,top);
 const floorA=pt(near,x,bottom),floorB=pt(end,x,bottom);
 const skin=skins[Math.floor(noise(seed+6)*skins.length)];
 // Thin vertical strips retain perspective along the receding window rows.
 if(Math.max(a[0],b[0],c[0],d[0])<0||Math.min(a[0],b[0],c[0],d[0])>w)return;
 const strips=Math.max(1,Math.min(8,Math.ceil(Math.abs(b[0]-a[0])/18)));
 for(let i=0;i<strips;i++){
  const depth=near+(end-near)*i/strips,depth2=near+(end-near)*(i+1)/strips;
  const u=pt(depth,x,top),v=pt(depth2,x,top),base=pt(depth,x,bottom);
  pen.save();pen.transform(v[0]-u[0],v[1]-u[1],0,base[1]-u[1],u[0],u[1]);
  pen.drawImage(skin,128*(depth-z)/88,0,128*(depth2-depth)/88,512,0,0,1.01,1);
  pen.restore();
 }
 if(near===z){
  const frontFloor=pt(z,outer,bottom);
  pen.drawImage(skin,Math.min(a[0],c[0]),c[1],Math.abs(c[0]-a[0]),frontFloor[1]-c[1]);
  polygon([a,c,frontFloor,floorA],'rgba(7,12,35,.30)');
 }
 if(top<altitude)polygon([a,b,d,c],'#506080');
 if(noise(seed+5)>.54){
  const center=(x+outer)/2,depth=z+42;
  if(depth>dist-100){
   const foot=pt(depth,center,top),tip=pt(depth,center,top+.48);
   pen.strokeStyle='#374860';pen.lineWidth=1.5;pen.beginPath();pen.moveTo(...foot);pen.lineTo(...tip);pen.stroke();
   pen.fillStyle='#ff93b9';pen.fillRect(tip[0]-1,tip[1]-1,2,2);
  }
 }
 const haze=.64*Math.min(1,Math.max(0,(z-dist)/far));
 polygon([a,b,floorB,floorA],'rgba(154,149,207,'+haze+')');
}
const mist=document.createElement('canvas');mist.width=mist.height=128;
const mc=mist.getContext('2d'),vapor=mc.createRadialGradient(64,64,0,64,64,64);
vapor.addColorStop(0,'rgba(161,157,222,.55)');vapor.addColorStop(.52,'rgba(154,144,210,.26)');vapor.addColorStop(1,'rgba(150,140,210,0)');
mc.fillStyle=vapor;mc.fillRect(0,0,128,128);
function drawCity(w,h,dist,gates){
 const skyFill=pen.createLinearGradient(0,0,0,h);
 skyFill.addColorStop(0,'#506990');skyFill.addColorStop(.42,'#a7b3db');skyFill.addColorStop(.62,'#9b93c4');skyFill.addColorStop(1,'#282344');
 pen.fillStyle=skyFill;pen.fillRect(0,0,w,h);
 // The far skyline remains visible across the open intersections.
 for(let i=0;i<64;i++){
  const bw=w*(.008+.015*noise(i+91)),x=w*(i/60-.03)-player*w*.008;
  const roof=h*(.41-.095*noise(i+19));
  pen.fillStyle=i%3?'#8999bd':'#8192b6';pen.fillRect(x,roof,bw,h*.49-roof);
  if(i%5===0)pen.fillRect(x+bw*.48,roof-h*.017,1,h*.017);
 }
 // Lanes of light below cloud level carry the eye to the horizon.
 for(const side of [-1,1]){
  const rail=[];
  for(let dz=-105;dz<far;dz+=45)rail.push(coursePoint(w,h,dist+dz,side*.56,-2.5,dist));
  pen.save();pen.shadowColor='#ff29c5';pen.shadowBlur=15;
  pen.strokeStyle='#ff93df';pen.lineWidth=3;pen.beginPath();
  rail.forEach(([x,y],i)=>i?pen.lineTo(x,y):pen.moveTo(x,y));pen.stroke();pen.restore();
 }
 const layers=[];
 for(let z=Math.floor((dist-210)/blockLength)*blockLength;z<dist+far;z+=blockLength){
  for(const side of [-1,1])for(const row of [1,0]){
   const depth=z+row*44+(side>0?32:0);
   layers.push({z:depth,draw:()=>tower(w,h,depth,side,row,dist)});
  }
  if(z>dist-90)layers.push({z:z-1,draw:()=>{
   const [x,y]=coursePoint(w,h,z,Math.sin(z)*1.3,-1.7+noise(z)*.4,dist);
   const q=1/(1+(z-dist)/158);pen.drawImage(mist,x-w*q*1.9,y-h*q*.37,w*q*3.8,h*q*.74);
  }});
 }
 gates.forEach((g,i)=>layers.push({z:g.z,draw:()=>ring(w,h,g,dist,i===0)}));
 layers.sort((a,b)=>b.z-a.z);for(const layer of layers)layer.draw();
}
// Paint the illuminated rims once. Only their projected size changes in flight.
function gateArtwork(accent){
 const tile=document.createElement('canvas');
 tile.width=tile.height=512;
 const c=tile.getContext('2d');
 c.translate(256,256);
 function arc(radius,start,end,width,color){
  c.beginPath();c.arc(0,0,radius,start,end);c.strokeStyle=color;c.lineWidth=width;c.stroke();
 }
 const turn=Math.PI*2;
 c.shadowColor=accent;c.shadowBlur=15;
 arc(216,0,turn,4,accent);c.shadowBlur=0;
 for(let i=0;i<8;i++){
  const angle=i*turn/8;
  arc(211,angle+.028,angle+turn/8-.028,13,'#253754');
  arc(215,angle+.045,angle+turn/8-.06,3,accent);
  arc(205,angle+.09,angle+.36,2,'#eeffff');
  c.save();c.rotate(angle);
  c.fillStyle=accent;c.beginPath();c.moveTo(223,-7);c.lineTo(211,-4);
  c.lineTo(201,0);c.lineTo(211,4);c.lineTo(223,7);c.closePath();c.fill();
  c.restore();
 }
 return tile;
}
const activeGate=gateArtwork('#66fff1'),distantGate=gateArtwork('#ef9fff');
function ring(w,h,g,dist,active){
 const center=coursePoint(w,h,g.z,g.lane,g.alt,dist);
 const perspective=1/(1+(g.z-dist)/158);
 const rx=w*.39*perspective*g.gap,ry=h*.32*perspective*g.gap;
 const artScale=256/211;
 pen.drawImage(active?activeGate:distantGate,center[0]-rx*artScale,center[1]-ry*artScale,2*rx*artScale,2*ry*artScale);
 if(active){
  pen.save();pen.translate(...center);pen.scale(rx,ry);
  pen.rotate(flightClock*.85);pen.strokeStyle='#e7ffff';pen.lineWidth=.014;
  for(let i=0;i<3;i++){pen.rotate(Math.PI*2/3);pen.beginPath();pen.arc(0,0,1.075,0,.32);pen.stroke();}
  pen.restore();
 }
}
// A closed fuselage loft, twin nacelles, raised canopy and swept wings share one body frame.
const jetFaces=[];
function aircraftFace(points,color){jetFaces.push({points,color});}
function hull(stations,color){
 const count=10;
 const rings=stations.map(([z,y,rx,ry])=>Array.from({length:count},(_,i)=>{const a=i*Math.PI*2/count;return [rx*Math.cos(a),y+ry*Math.sin(a),z];}));
 for(let n=1;n<rings.length;n++)for(let i=0;i<count;i++){const j=(i+1)%count;aircraftFace([rings[n-1][i],rings[n-1][j],rings[n][j],rings[n][i]],color);}
 aircraftFace(rings[0],color);aircraftFace(rings[rings.length-1],color);
}
hull([[-1.45,.02,.17,.14],[-.9,.05,.33,.23],[.25,.04,.32,.28],[1.35,.02,.13,.16],[1.95,0,.014,.025]],[69,84,119]);
hull([[.15,.23,.17,.10],[.45,.25,.21,.23],[.85,.21,.17,.18],[1.15,.15,.07,.08]],[32,204,217]);
for(const s of [-1,1]){
 const plate=(points,color)=>aircraftFace(points.map(([x,y,z])=>[x*s,y,z]),color);
 plate([[.17,.03,.95],[1.67,-.08,-.78],[1.61,-.09,-1.02],[.2,-.01,-.63]],[54,72,109]);
 plate([[.2,-.01,-.63],[1.61,-.09,-1.02],[1.60,-.16,-1.04],[.18,-.13,-.7]],[73,84,98]);
 plate([[1.27,-.055,-.39],[1.40,-.065,-.54],[1.35,-.065,-.91],[1.16,-.05,-.86]],[30,245,245]);
 plate([[.22,.04,-.42],[.79,.02,-1.32],[.74,.01,-1.52],[.18,.03,-1.26]],[117,139,150]);
 plate([[.22,.18,-.62],[.47,.72,-1.13],[.50,.68,-1.34],[.24,.08,-1.25]],[97,118,132]);
 const count=12;
 for(let i=0;i<count;i++){const pipe=(k,z,r)=>[s*.26+r*Math.cos(k*2*Math.PI/count),-.08+r*Math.sin(k*2*Math.PI/count),z];
  aircraftFace([pipe(i,-1.4,.15),pipe(i+1,-1.4,.15),pipe(i+1,-.38,.21),pipe(i,-.38,.21)],[85,99,110]);}
}
// A soft cross-section fades both across the plume and along its length.
function exhaustTexture(hot=false){
 const tile=document.createElement('canvas');
 tile.width=80;tile.height=192;
 const c=tile.getContext('2d'),pixels=c.createImageData(tile.width,tile.height);
 for(let y=0;y<tile.height;y++){
  const depth=y/(tile.height-1),width=.36+.24*Math.sin(depth*3.7);
  for(let x=0;x<tile.width;x++){
   const radius=(2*x/(tile.width-1)-1)/width;
   const glow=Math.exp(-radius*radius*2.7);
   const core=Math.exp(-radius*radius*9-depth*5);
   const bands=.83+.17*Math.cos(45*depth)*Math.exp(-depth*4);
   const i=(y*tile.width+x)*4;
   pixels.data[i]=hot?255:92+154*core+65*depth;
   pixels.data[i+1]=hot?104+145*core-46*depth:123+130*core-65*depth;
   pixels.data[i+2]=hot?32+183*core:255;
   pixels.data[i+3]=240*glow*bands*(1-depth)**1.45*Math.min(1,depth*90);
  }
 }
 c.putImageData(pixels,0,0);return tile;
}
const exhaustSprite=exhaustTexture(),nitroSprite=exhaustTexture(true);
function drawAircraft(w,h,roll,pitch,boost,t){
 const scale=Math.min(w*.118,h*.14,106),cx=w*.5,cy=h*jetDepth;
 const p=pitch,r=-roll,ya=roll*.49,sa=Math.sin(ya),ca=Math.cos(ya);
 function transform([a,b,c]){
  const u=a*ca+c*sa,z=c*ca-a*sa;
  const v=b*Math.cos(p)+z*Math.sin(p),d=z*Math.cos(p)-b*Math.sin(p);
  return [u*Math.cos(r)-v*Math.sin(r),v*Math.cos(r)+u*Math.sin(r),d];
 }
 function project([a,b,c]){const k=6/(6+c);return [cx+scale*a*k,cy-scale*(b+c*.10)*k];}
 const faces=jetFaces.map(f=>{const points=f.points.map(transform);return{points,color:f.color,z:points.reduce((s,v)=>s+v[2],0)/points.length};}).sort((a,b)=>b.z-a.z);
 for(const f of faces){
  const [a,b,c]=f.points,dx=b.map((v,i)=>v-a[i]),dy=c.map((v,i)=>v-a[i]);
  const nx=dx[1]*dy[2]-dx[2]*dy[1],ny=dx[2]*dy[0]-dx[0]*dy[2],nz=dx[0]*dy[1]-dx[1]*dy[0],len=Math.hypot(nx,ny,nz)||1;
  const light=.56+.57*Math.abs((nx*.45+ny*.78+nz*.43)/len);
  polygon(f.points.map(project),'rgb('+f.color.map(v=>Math.round(v*light)).join(',')+')');
 }
 for(const s of [-1,1]){
  const [ex,ey]=project(transform([s*.26,-.08,-1.42]));
  const thrust=boost>0?Math.min(1,boost/.32,(nitroDuration-boost)/.18):0;
  const flutter=1+.034*Math.sin(t*21+s)+.018*Math.sin(t*37+2*s);
  const length=scale*(.78+1.74*thrust)*flutter;
  const width=scale*(.84+.25*thrust);
  pen.save();pen.translate(ex,ey);pen.rotate(-roll*.38+.016*Math.sin(t*13+s));
  pen.drawImage(exhaustSprite,-width/2,-scale*.035,width,length);
  if(thrust>0){pen.globalAlpha=thrust;pen.drawImage(nitroSprite,-width/2,-scale*.035,width,length);}
  pen.globalCompositeOperation='lighter';pen.globalAlpha=.6;
  pen.drawImage(thrust>.5?nitroSprite:exhaustSprite,-width*.30,-scale*.035,width*.6,length*.48);
  pen.restore();
 }
}
