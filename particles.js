'use strict';
(() => {
 const get = id => document.getElementById(id);
 const pad = get('surface');

 const palettes = [
  ['Aurora','#83ffe1','#67abff','#b599ff','#e1fff7'],
  ['Solar flare','#ffd06e','#ff9860','#ec597a','#fff3ba'],
  ['Deep ocean','#65defe','#667efc','#a55eea','#d7edff']
 ];
 const tau = Math.PI * 2;
 const small = pad.clientWidth < 600;
 const capacity = small ? 4200 : 8000;
 let count = small ? 1800 : 3600;
 let palette = 0, mode = 'orbit', elapsed = 0, captured = 0;
 let tx = .5, ty = .5, cx = .5, cy = .5, vx = 0, vy = 0;
 let pointer = null, tracking = false, fistSince = null, openSince = null;
 let hover=false, attraction=0, missingSince=null, clock=0;
 let last = 0, frames = 0, frameTime = 0, morph = 0;
 const planes = Array.from({length:24},(_,i)=>({
  rotation:i*2.4, inclination:.18+.55*Math.random(), direction:i%5===0?-1:1
 }));
 const particles = Array.from({length:capacity},(_,i)=>{
  const lane = .29+.73*Math.sqrt(Math.random());
  return {lane, radius:lane, angle:Math.random()*tau, speed:2.65/lane**.8,
   plane:planes[i%planes.length], size:.55+Math.random()**3*1.5,
   fall:.35+.53*Math.random(), hidden:false,
   homeX:Math.random()-.5, homeY:Math.random()-.5, homeZ:Math.random()*2-1,
   phase:Math.random()*tau, delay:Math.random()*.28};
 });
 function collapse(){
  if(mode==='collapse')return;
  mode='collapse';elapsed=0;openSince=null;
 }
 function release(){
  mode='burst';elapsed=0;captured=0;fistSince=null;
  for(let i=0;i<count;i++){
   const p=particles[i];p.hidden=false;p.radius=.025*Math.random();
  }
 }
 MotionTracking.connect({onFrame({hand,signals,now}){
  if(pointer!==null)return;
  if(!hand){
   if(tracking)missingSince=now;
   tracking=false;
   fistSince=openSince=null;
   return;
  }
  tracking=true;missingSince=null;hover=false;
  tx=1-hand.center.x;ty=hand.center.y;
  if(signals.has('Fist')&&hand.extended===0){
   fistSince??=now;
   if(now-fistSince>=110)collapse();
  }else fistSince=null;
  if(mode==='collapse'&&signals.has('Open palm')){
   openSince??=now;
   if(now-openSince>=85)release();
  }else openSince=null;
 }});
 function locate(event){
  const box=pad.getBoundingClientRect();
  tx=(event.clientX-box.left)/box.width;ty=(event.clientY-box.top)/box.height;
 }
 pad.onpointerdown=e=>{
  if(pointer!==null)return;
  pointer=e.pointerId;pad.setPointerCapture(pointer);locate(e);collapse();
 };
 pad.onpointermove=e=>{
  if(e.pointerId===pointer)locate(e);
  else if(!tracking&&e.pointerType==='mouse'&&pointer===null){hover=true;locate(e);}
 };
 pad.onpointerleave=()=>{hover=false;};
 pad.onlostpointercapture=()=>{pointer=null;if(mode==='collapse')release();};
 get('burst').onclick=release;
 get('palette').onclick=()=>{
  palette=(palette+1)%palettes.length;
  get('palette').textContent='Palette · '+palettes[palette][0];
 };
 function adapt(ms){
  if(mode!=='orbit'||ms>180){frames=frameTime=0;return;}
  frameTime+=ms;
  if(++frames<75)return;
  const avg=frameTime/frames;
  if(avg>21)count=Math.max(700,Math.floor(count*.8));
  else if(avg<17.6)count=Math.min(capacity,count+240);
  frames=frameTime=0;
 }
 // Positions are in world space, relative to the center of the viewport.
 const vertices=new Float32Array((capacity+1)*5);
 let used=0;
 function vertex(x,y,z,size,color){
  const offset=used++*5;
  vertices[offset]=x;vertices[offset+1]=y;vertices[offset+2]=z;
  vertices[offset+3]=size;vertices[offset+4]=color;
 }
 function webGLRenderer(gl){
  function compile(type,source){
   const shader=gl.createShader(type);
   gl.shaderSource(shader,source);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
   return shader;
  }
  const program=gl.createProgram();
  gl.attachShader(program,compile(gl.VERTEX_SHADER,`
   attribute vec3 position;
   attribute float diameter, tint;
   uniform vec2 viewport;
   uniform float focal, pixelRatio;
   varying mediump float shade, magnification;
   void main(){
    float distanceToEye=focal-position.z;
    magnification=focal/distanceToEye;
    vec2 clip=position.xy*vec2(2.,-2.)*focal/viewport;
    gl_Position=vec4(clip,-position.z,distanceToEye);
    gl_PointSize=max(1.,diameter*magnification*pixelRatio);
    shade=tint;
   }`));
  gl.attachShader(program,compile(gl.FRAGMENT_SHADER,`
   precision mediump float;
   varying float shade, magnification;
   uniform vec3 mint,blue,violet,ice;
   uniform float dark;
   void main(){
    vec2 uv=gl_PointCoord*2.-1.;
    float r2=dot(uv,uv);
    if(r2>1.)discard;
    vec3 normal=vec3(uv,sqrt(1.-r2));
    float light=max(0.,dot(normal,normalize(vec3(-.45,-.6,.7))));
    vec3 color=shade<.5?mint:shade<1.5?blue:shade<2.5?violet:ice;
    if(shade>3.5){
     vec3 pearl=mix(blue*.22,mint,light)+vec3(.58)*pow(light,15.);
     vec3 obsidian=vec3(.002,.003,.006)+vec3(.024,.027,.034)*pow(light,3.);
     color=mix(pearl,obsidian,dark);
    }else{
     color*=clamp(.80*magnification,.36,1.35)*(.72+.4*light);
    }
    gl_FragColor=vec4(color,1.);
   }`));
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,vertices.byteLength,gl.DYNAMIC_DRAW);
  for(const [name,size,offset] of [['position',3,0],['diameter',1,12],['tint',1,16]]){
   const loc=gl.getAttribLocation(program,name);
   gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,20,offset);
  }
  const u={};
  for(const name of ['viewport','focal','pixelRatio','dark','mint','blue','violet','ice'])u[name]=gl.getUniformLocation(program,name);
  gl.enable(gl.DEPTH_TEST);gl.clearColor(.027,.051,.102,1);
  return (w,h,dpr,focal,colors)=>{
   gl.viewport(0,0,pad.width,pad.height);
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.uniform2f(u.viewport,w,h);gl.uniform1f(u.focal,focal);
   gl.uniform1f(u.pixelRatio,dpr);gl.uniform1f(u.dark,morph);
   ['mint','blue','violet','ice'].forEach((name,i)=>{
    const rgb=parseInt(colors[i+1].slice(1),16);
    gl.uniform3f(u[name],(rgb>>16)/255,((rgb>>8)&255)/255,(rgb&255)/255);
   });
   gl.bufferSubData(gl.ARRAY_BUFFER,0,vertices.subarray(0,used*5));
   gl.drawArrays(gl.POINTS,0,used);
  };
 }
 function softwareRenderer(){
  const ctx=pad.getContext('2d',{alpha:false});
  return (w,h,dpr,focal,colors)=>{
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#070d1a';ctx.fillRect(0,0,w,h);
   for(let pass=0;pass<2;pass++){
    for(let i=0;i<used*5;i+=5){
     const z=vertices[i+2],tint=vertices[i+4];
     if((z>0)!==(pass===1))continue;
     const scale=focal/(focal-z),x=w/2+vertices[i]*scale,y=h/2+vertices[i+1]*scale;
     const size=vertices[i+3]*scale;
     if(tint===4){
      const r=size/2;
      const light=ctx.createRadialGradient(x-r*.38,y-r*.45,0,x,y,r);
      light.addColorStop(0,colors[4]);light.addColorStop(.42,colors[1]);light.addColorStop(1,'#10213d');
      ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=light;ctx.fill();
      ctx.globalAlpha=morph;ctx.fillStyle='#030407';ctx.fill();ctx.globalAlpha=1;
     }else{
      ctx.fillStyle=colors[tint+1];ctx.fillRect(x-size/2,y-size/2,size,size);
     }
    }
   }
  };
 }
 const gl=pad.getContext('webgl',{alpha:false,antialias:true});
 let draw=gl?webGLRenderer(gl):softwareRenderer();
 pad.addEventListener('webglcontextlost',event=>event.preventDefault());
 pad.addEventListener('webglcontextrestored',()=>{draw=webGLRenderer(gl);});
 function frame(now){
  const w=Math.max(1,pad.clientWidth),h=Math.max(1,pad.clientHeight);
  const dpr=Math.min(window.devicePixelRatio||1,1.5);
  if(pad.width!==Math.round(w*dpr)||pad.height!==Math.round(h*dpr)){
   pad.width=Math.round(w*dpr);pad.height=Math.round(h*dpr);
  }
  const ms=last?now-last:16.7;last=now;adapt(ms);
  const dt=Math.min(.06,ms/1000);elapsed+=dt;clock+=dt;
  const present=tracking||hover||pointer!==null||(missingSince!==null&&now-missingSince<180);
  if(!present&&mode==='collapse'){
   mode='orbit';captured=0;
   for(let i=0;i<count;i++){particles[i].hidden=false;particles[i].radius=.02;}
  }
  const engaged=present||mode==='burst';
  attraction=Math.max(0,Math.min(1,attraction+dt*(engaged?1.25:-1.05)));
  morph=Math.max(0,Math.min(1,morph+dt*(mode==='collapse'?1.85:-3.8)));
  const decay=Math.exp(-25*dt),ex=cx-tx,ey=cy-ty;
  const ax=vx+25*ex,ay=vy+25*ey;
  cx=tx+(ex+ax*dt)*decay;cy=ty+(ey+ay*dt)*decay;
  vx=(vx-25*ax*dt)*decay;vy=(vy-25*ay*dt)*decay;
  const span=Math.min(w,h)*.41,focal=span*3.2;
  const px=Math.max(span*.24,Math.min(w-span*.24,cx*w))-w/2;
  const py=Math.max(span*.24,Math.min(h-span*.24,cy*h))-h/2;
  const coreScale=attraction*attraction*(3-2*attraction);
  const coreRadius=span*.174*coreScale*(1-.24*Math.sin(Math.PI*morph)+.28*morph);
  for(const plane of planes){
   const angle=plane.rotation+clock*.13;
   plane.cos=Math.cos(angle);plane.sin=Math.sin(angle);
   plane.tilt=plane.inclination+.095*Math.sin(plane.rotation+clock*.45);
   plane.depth=Math.sqrt(1-plane.tilt*plane.tilt);
  }
  used=0;
  for(let i=0;i<count;i++){
   const p=particles[i];if(p.hidden)continue;
   const plane=p.plane;
   const t=Math.min(1,Math.max(0,(attraction-p.delay)/(1-p.delay)));
   const blend=t*t*(3-2*t);
   if(mode==='collapse'){
    p.radius=Math.max(0,p.radius-dt*morph*(p.fall+.47*p.radius));
   }else if(mode==='burst'){
    p.radius+=dt*((3+p.fall*6)*Math.exp(-elapsed*5)+(p.lane-p.radius)*2.6);
   }else p.radius+=(p.lane-p.radius)*(1-Math.exp(-dt*3));
   p.angle+=dt*blend*(p.speed+morph*2.6/(.24+p.radius))*plane.direction;
   const u=Math.cos(p.angle)*span*p.radius,v=Math.sin(p.angle)*span*p.radius;
   const zOrbit=v*plane.depth;
   const drift=p.phase+clock*(.15+.13*p.fall);
   const zFree=(p.homeZ+.05*Math.cos(drift))*span;
   const freeX=(p.homeX*w+Math.sin(drift)*12)*(1-zFree/focal);
   const freeY=(p.homeY*h+Math.cos(drift*1.3)*10)*(1-zFree/focal);
   // Project the orbital center onto the hand at every depth.
   const xOrbit=px*(1-zOrbit/focal)+u*plane.cos-v*plane.tilt*plane.sin;
   const yOrbit=py*(1-zOrbit/focal)+u*plane.sin+v*plane.tilt*plane.cos;
   const x=freeX+(xOrbit-freeX)*blend,y=freeY+(yOrbit-freeY)*blend;
   const z=zFree+(zOrbit-zFree)*blend;
   if(mode==='collapse'&&blend===1&&p.radius*span<=coreRadius*morph){
    p.hidden=true;captured++;continue;
   }
   const size=p.size*(1.14+.23*Math.sin(p.phase+clock*1.5)+.32*blend);
   vertex(x,y,z,size,i%4);
  }
  if(coreRadius>.5)vertex(px,py,0,coreRadius*2,4);
  draw(w,h,dpr,focal,palettes[palette]);
  if(mode==='burst'&&elapsed>1.3)mode='orbit';
  const label=mode==='collapse'?(captured===count?'Open to release':'Black sphere'):mode==='burst'?'Supernova':present?'Orbital field':'Suspended';
  const metric=mode==='collapse'?captured+' / '+count+' absorbed':count+' particles';
  if(get('reading').textContent!==label)get('reading').textContent=label;
  if(get('metric').textContent!==metric)get('metric').textContent=metric;
  requestAnimationFrame(frame);
 }
 requestAnimationFrame(frame);
})();
