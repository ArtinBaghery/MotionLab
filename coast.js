'use strict';
// World coordinates use the jet's wingspan and course distance as independent units.
function inCave(z){return Math.floor(z/sectorLength)%2===1;}
function pathBend(z){return [.54*Math.sin(z*.0037),.26*Math.sin(z*.0051)];}
function coursePoint(w,h,z,x,y,dist){
 const q=1/(1+(z-dist)/158),[bx,by]=pathBend(z),[hereX,hereY]=pathBend(dist);
 return [w*(.5+.39*(x+bx-hereX)*q),h*(horizon+q*(jetDepth-horizon-.32*(y+by-hereY)))];
}
const rockSegments=24,rockStep=38;
function rockPoint(w,h,z,i,dist){
 const a=i/rockSegments*Math.PI*2;
 const rough=1+.045*Math.sin(a*5+z*.014)+.023*Math.cos(a*8-z*.03);
 return coursePoint(w,h,z,Math.cos(a)*1.24*rough,Math.sin(a)*1.15*rough,dist);
}
function caveBand(w,h,z,end,dist){
 const front=[],back=[];
 for(let i=0;i<rockSegments;i++){front.push(rockPoint(w,h,z,i,dist));back.push(rockPoint(w,h,end,i,dist));}
 const fog=Math.min(.85,Math.max(0,(z-dist)/far)),stratum=Math.floor(z/rockStep);
 for(let i=0;i<rockSegments;i++){
  const j=(i+1)%rockSegments,a=(i+.5)*Math.PI*2/rockSegments;
  const light=13+10*(1-Math.sin(a)) + 6*Math.sin(a*3+stratum*.6)+5*Math.cos(stratum*1.7+i)+fog*25;
  const wet=Math.sin(a)<-.72;
  polygon([front[i],front[j],back[j],back[i]],'hsl('+(wet?191:216+12*Math.sin(a))+ ' '+(wet?25:13)+'% '+light+'%)');
  polygon([back[i],back[j],front[j]],'hsla(32,38%,'+(light+19)+'%,.19)');
 }
}
function ring(w,h,g,dist,active){
 const center=coursePoint(w,h,g.z,g.lane,g.alt,dist),side=coursePoint(w,h,g.z,g.lane+g.gap,g.alt,dist),top=coursePoint(w,h,g.z,g.lane,g.alt+g.gap,dist);
 const rx=Math.abs(side[0]-center[0]),ry=Math.abs(top[1]-center[1]);
 pen.save();pen.translate(...center);pen.scale(rx,ry);
 pen.beginPath();pen.arc(0,0,1,0,Math.PI*2);pen.lineWidth=.09;pen.strokeStyle='#303c43';pen.stroke();
 pen.lineWidth=.044;pen.strokeStyle=active?'#a0ffe9':'#f3bf80';pen.setLineDash([.32,.08]);pen.stroke();pen.setLineDash([]);
 for(let k=0;k<4;k++){const a=k*Math.PI/2;pen.fillStyle='#ffedc5';pen.fillRect(Math.cos(a)-.04,Math.sin(a)-.04,.08,.08);}
 pen.restore();
}
function drawCoast(w,h,dist,gates){
 const layers=[];
 // Include bands that pass behind the aircraft, so the mouth expands beyond the viewport.
 for(let z=Math.floor((dist-98)/rockStep)*rockStep;z<dist+far;z+=rockStep){
  if(z<0||!inCave(z+.5))continue;
  const start=Math.max(z,dist-98);
  if(start<z+rockStep)layers.push({z:z+rockStep*.5,draw:()=>caveBand(w,h,start,z+rockStep,dist)});
 }
 gates.forEach((g,i)=>layers.push({z:g.z,draw:()=>ring(w,h,g,dist,i===0)}));
 layers.sort((a,b)=>b.z-a.z);for(const l of layers)l.draw();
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
hull([[-1.45,.02,.17,.14],[-.9,.05,.33,.23],[.25,.04,.32,.28],[1.35,.02,.13,.16],[1.95,0,.014,.025]],[153,170,174]);
hull([[.15,.23,.17,.10],[.45,.25,.21,.23],[.85,.21,.17,.18],[1.15,.15,.07,.08]],[56,133,162]);
for(const s of [-1,1]){
 const plate=(points,color)=>aircraftFace(points.map(([x,y,z])=>[x*s,y,z]),color);
 plate([[.17,.03,.95],[1.67,-.08,-.78],[1.61,-.09,-1.02],[.2,-.01,-.63]],[159,173,180]);
 plate([[.2,-.01,-.63],[1.61,-.09,-1.02],[1.60,-.16,-1.04],[.18,-.13,-.7]],[73,84,98]);
 plate([[1.27,-.055,-.39],[1.40,-.065,-.54],[1.35,-.065,-.91],[1.16,-.05,-.86]],[226,109,62]);
 plate([[.22,.04,-.42],[.79,.02,-1.32],[.74,.01,-1.52],[.18,.03,-1.26]],[117,139,150]);
 plate([[.22,.18,-.62],[.47,.72,-1.13],[.50,.68,-1.34],[.24,.08,-1.25]],[97,118,132]);
 const count=12;
 for(let i=0;i<count;i++){const pipe=(k,z,r)=>[s*.26+r*Math.cos(k*2*Math.PI/count),-.08+r*Math.sin(k*2*Math.PI/count),z];
  aircraftFace([pipe(i,-1.4,.15),pipe(i+1,-1.4,.15),pipe(i+1,-.38,.21),pipe(i,-.38,.21)],[85,99,110]);}
}
function drawAircraft(w,h,x,y,roll,pitch,boost,t){
 const scale=Math.min(w*.085,h*.115,81),cx=w*(.5+.39*x),cy=h*(jetDepth-.32*y);
 const p=pitch+.26,r=-roll,ya=roll*.49,sa=Math.sin(ya),ca=Math.cos(ya);
 function transform([a,b,c]){
  const u=a*ca+c*sa,z=c*ca-a*sa;
  const v=b*Math.cos(p)+z*Math.sin(p),d=z*Math.cos(p)-b*Math.sin(p);
  return [u*Math.cos(r)-v*Math.sin(r),v*Math.cos(r)+u*Math.sin(r),d];
 }
 function project([a,b,c]){const k=6/(6+c);return [cx+scale*a*k,cy-scale*(b+c*.20)*k];}
 const faces=jetFaces.map(f=>{const points=f.points.map(transform);return{points,color:f.color,z:points.reduce((s,v)=>s+v[2],0)/points.length};}).sort((a,b)=>b.z-a.z);
 for(const f of faces){
  const [a,b,c]=f.points,dx=b.map((v,i)=>v-a[i]),dy=c.map((v,i)=>v-a[i]);
  const nx=dx[1]*dy[2]-dx[2]*dy[1],ny=dx[2]*dy[0]-dx[0]*dy[2],nz=dx[0]*dy[1]-dx[1]*dy[0],len=Math.hypot(nx,ny,nz)||1;
  const light=.56+.57*Math.abs((nx*.45+ny*.78+nz*.43)/len);
  polygon(f.points.map(project),'rgb('+f.color.map(v=>Math.round(v*light)).join(',')+')');
 }
 for(const s of [-1,1]){
  const [ex,ey]=project(transform([s*.26,-.08,-1.42])),len=(boost>0?.95:.34)*scale*(1+.07*Math.sin(t*35+s)),rad=scale*.135;
  const fire=pen.createLinearGradient(ex,ey,ex,ey+len);fire.addColorStop(0,'#f1ffff');fire.addColorStop(.24,'#78e3ff');fire.addColorStop(1,'#448ef000');
  polygon([[ex-rad,ey],[ex+rad,ey],[ex+rad*.48,ey+len*.6],[ex+roll*len*.26,ey+len],[ex-rad*.45,ey+len*.65]],fire);
 }
}
