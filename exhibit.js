import { makeInstrument } from './instruments.js';

const vertexSource = `
attribute vec3 pos, normal, pigment;
attribute float part;
uniform vec2 viewport, angles;
uniform float roll, assembly, kind, zoom;
uniform vec3 offset;
uniform vec2 bearing;
uniform mediump float assemblyScan, pointPass;
varying vec3 n, rgb, localPos, eye;
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
  vec3 p=pos;
  vec3 norm=normal;
  float grain=fract(sin(dot(pos,vec3(83.1,21.7,54.3)))*4375.5);
  p+=pointPass*(1.-assemblyScan)*vec3(grain-.5,fract(grain*17.)-.5,fract(grain*31.)-.5)*.85;
  if(kind<0.5 && part>0.5){
    float pivot=part<1.5?0.9:-0.9;
    float angle=(part<1.5?1.0:-1.0)*assembly*0.68;
    p.x-=pivot; p.xy=turn(angle)*p.xy; p.x+=pivot;
    norm.xy=turn(angle)*norm.xy;
  }else if(kind>0.5){
    p.y+=(part-1.5)*assembly*0.48;
  }
  p.xz=turn(angles.x)*p.xz; norm.xz=turn(angles.x)*norm.xz;
  p.yz=turn(angles.y)*p.yz; norm.yz=turn(angles.y)*norm.yz;
  p.xy=turn(roll)*p.xy; norm.xy=turn(roll)*norm.xy;
  p+=offset;
  p.xz=turn(bearing.x)*p.xz; p.yz=turn(bearing.y)*p.yz;
  norm.xz=turn(bearing.x)*norm.xz; norm.yz=turn(bearing.y)*norm.yz;
  p/=zoom;
  float scale=min(viewport.x/6.65, viewport.y/4.55);
  float depth=8.4-p.z;
  gl_Position=vec4(p.xy*16.8*scale/viewport,depth*0.58-3.0,depth);
  gl_PointSize=1.35+grain*1.25;
  n=norm; rgb=pigment; localPos=pos; eye=vec3(0.,0.,8.4)-p;
}`;
const fragmentSource = `
precision mediump float;
varying vec3 n,rgb,localPos,eye;
uniform mediump float assemblyScan, pointPass;
void main(){
  float edgeX=mix(-3.2,3.2,assemblyScan);
  if(pointPass>.5){
    if(localPos.x<edgeX-.08 || length(gl_PointCoord-.5)>.5)discard;
    gl_FragColor=vec4(mix(vec3(.31,.63,1.),vec3(.95,.81,.53),rgb.r),1.);return;
  }
  if(localPos.x>edgeX)discard;
  vec3 N=normalize(n), V=normalize(eye);
  if(dot(N,V)<0.) N=-N;
  vec3 L=normalize(vec3(-.55,.82,.63));
  float diffuse=max(dot(N,L),0.);
  vec3 halfDir=normalize(V+L);
  float spec=pow(max(dot(N,halfDir),0.),28.);
  float edge=pow(1.-max(dot(N,V),0.),3.);
  float brushing=.014*sin(localPos.x*245.+localPos.z*62.);
  vec3 color=rgb*(.48+.50*diffuse+brushing)+vec3(1.,.94,.82)*(.32*spec+.095*edge);
  color+=vec3(.38,.68,1.)*(1.-smoothstep(0.,.12,abs(localPos.x-edgeX)));
  gl_FragColor=vec4(color,1.);
}`;

export function mountExhibit(canvas,onUnavailable,onProject=()=>{}) {
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,powerPreference:'low-power'});
  if(!gl) return null;
  function compile(type,source) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    return shader;
  }
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertexSource],[gl.FRAGMENT_SHADER,fragmentSource]]) {
    const shader=compile(type,source);
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const attributes=['pos','normal','pigment','part'].map(name=>gl.getAttribLocation(program,name));
  const uniforms=Object.fromEntries(['viewport','angles','roll','assembly','kind','zoom','offset','bearing','assemblyScan','pointPass'].map(k=>[k,gl.getUniformLocation(program,k)]));
  const meshes=new Map();
  const overviewYaw=[-.34,.55,.28,.55];
  const stations=[[-7,.4,2],[-2,.8,-7],[7,-.1,-2],[2,-.7,7]];
  let selected=0, yaw=overviewYaw[0], pitch=.62, targetYaw=yaw,targetPitch=pitch;
  let frame=0, previous=0, visible=true, held=false, lost=false, paused=false;
  let map=false, bearing=0, targetBearing=0, elevation=0, zoom=1;
  const center=[...stations[0]];
  let pointer=null, clock=0, slow=0, resolution=Math.min(devicePixelRatio,1.75);
  let assembly=0, inspecting=false, gaze=0, targetGaze=0, filmRoll=null,scan=1;
  function resize() {
    canvas.width=Math.max(1,Math.round(canvas.clientWidth*resolution));
    canvas.height=Math.max(1,Math.round(canvas.clientHeight*resolution));
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform2f(uniforms.viewport,canvas.width,canvas.height);
  }
  function drawModel(rendered) {
    if(!meshes.has(rendered)){
      const vertices=makeInstrument(rendered), buffer=gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
      meshes.set(rendered,{buffer,count:vertices.length/10});
    }
    const mesh=meshes.get(rendered);
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
    attributes.forEach((loc,i)=>{
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc,i===3?1:3,gl.FLOAT,false,40,i*12);
    });
    gl.uniform2f(uniforms.angles,rendered===selected?yaw+gaze:overviewYaw[rendered],pitch);
    gl.uniform1f(uniforms.roll,filmRoll??(-.19+Math.sin(clock*.33)*.024));
    gl.uniform3fv(uniforms.offset,stations[rendered].map((v,i)=>v-center[i]));
    gl.uniform2f(uniforms.bearing,bearing,elevation);
    gl.uniform1f(uniforms.zoom,zoom);
    gl.uniform1f(uniforms.kind,rendered);
    gl.uniform1f(uniforms.assembly,rendered===selected?assembly:0);
    gl.uniform1f(uniforms.assemblyScan,scan);
    gl.uniform1f(uniforms.pointPass,0);
    gl.drawArrays(gl.TRIANGLES,0,mesh.count);
    if(scan<1){
      gl.uniform1f(uniforms.pointPass,1);
      gl.drawArrays(gl.POINTS,0,mesh.count);
    }
  }
  function draw() {
    gl.clearColor(0,0,0,0);
    gl.enable(gl.DEPTH_TEST);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    stations.forEach((station,i)=>{
      // Cull distant instruments in inspection view and load geometry when first visible.
      if(!map && i!==selected && Math.hypot(...station.map((v,j)=>v-center[j]))>zoom*4.6)return;
      drawModel(i);
      if(!map)return;
      const [x,y,z]=station.map((v,j)=>v-center[j]);
      const rx=x*Math.cos(bearing)-z*Math.sin(bearing), rz=x*Math.sin(bearing)+z*Math.cos(bearing);
      const ry=y*Math.cos(elevation)-rz*Math.sin(elevation), depth=y*Math.sin(elevation)+rz*Math.cos(elevation);
      const scale=Math.min(canvas.clientWidth/6.65,canvas.clientHeight/4.55)*8.4/(zoom*8.4-depth);
      onProject(i,canvas.clientWidth/2+rx*scale,canvas.clientHeight/2-ry*scale+.83*scale);
    });
  }
  function tick(time) {
    frame=0;
    const elapsed=previous?time-previous:16;
    previous=time;
    const dt=Math.min(.05,elapsed/1000), ease=1-Math.exp(-dt*10);
    if(!paused) clock+=dt;
    if(elapsed>26) slow++;else slow=Math.max(0,slow-1);
    if(slow>24 && resolution>1){resolution=Math.max(1,resolution-.25);slow=0;resize();}
    if(!held && !paused && !map) targetYaw+=dt*.095;
    yaw+=(targetYaw-yaw)*ease;pitch+=(targetPitch-pitch)*ease;
    gaze+=(targetGaze-gaze)*ease;
    assembly+=((inspecting?1:0)-assembly)*ease;
    const destination=map?[0,0,0]:stations[selected];
    const distance=Math.hypot(...destination.map((v,i)=>v-center[i]));
    const flight=1-Math.exp(-dt*4.6);
    center.forEach((v,i)=>center[i]+=(destination[i]-v)*flight);
    const targetZoom=map?3.55:1+Math.min(2.2,distance*.36);
    zoom+=(targetZoom-zoom)*flight;
    bearing+=((map?targetBearing:0)-bearing)*flight;
    elevation+=((map?.49:0)-elevation)*flight;
    draw();
    if(!paused || distance+Math.abs(zoom-targetZoom)+Math.abs(bearing-(map?targetBearing:0))+Math.abs(elevation-(map?.49:0))>.002 ||
      Math.abs(yaw-targetYaw)+Math.abs(pitch-targetPitch)+Math.abs(assembly-Number(inspecting))+Math.abs(targetGaze-gaze)>.003) wake();
  }
  function wake() {
    if(!lost && visible && !document.hidden && !frame && filmRoll===null) frame=requestAnimationFrame(tick);
  }
  function suspend() {cancelAnimationFrame(frame);frame=previous=0;}
  const resizeObserver=new ResizeObserver(()=>{resize();wake();});
  resizeObserver.observe(canvas);
  const observer=new IntersectionObserver(entries=>{
    visible=entries[0].isIntersecting;
    if(visible) wake();else suspend();
  });
  observer.observe(canvas);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();else wake();});
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();lost=true;suspend();observer.disconnect();resizeObserver.disconnect();onUnavailable();
  });
  canvas.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;
    canvas.setPointerCapture(event.pointerId);held=true;pointer=[event.clientX,event.clientY];
  });
  canvas.addEventListener('pointermove',event=>{
    if(held && pointer){
      if(map) targetBearing+=(event.clientX-pointer[0])*.008;
      else {
        targetYaw+=(event.clientX-pointer[0])*.009;
        targetPitch=Math.max(-1.38,Math.min(1.38,targetPitch+(event.clientY-pointer[1])*.008));
      }
      pointer=[event.clientX,event.clientY];
    }else targetGaze=(event.offsetX/canvas.clientWidth-.5)*.13;
    wake();
  });
  canvas.addEventListener('lostpointercapture',()=>{held=false;pointer=null;});
  canvas.addEventListener('pointerleave',()=>{targetGaze=0;wake();});
  canvas.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;
    event.preventDefault();
    if(event.key==='ArrowLeft'){if(map)targetBearing-=.25;else targetYaw-=.25;}
    if(event.key==='ArrowRight'){if(map)targetBearing+=.25;else targetYaw+=.25;}
    if(event.key==='ArrowUp')targetPitch=Math.max(-1.38,targetPitch-.18);
    if(event.key==='ArrowDown')targetPitch=Math.min(1.38,targetPitch+.18);
    wake();
  });
  resize();draw();wake();
  return {
    filmPose(angle,tilt,roll,fold,reveal){
      if(lost)return;
      suspend();selected=0;map=false;zoom=1;bearing=elevation=gaze=targetGaze=0;
      center.splice(0,3,...stations[0]);
      yaw=targetYaw=angle;pitch=targetPitch=tilt;filmRoll=roll;assembly=fold;scan=reveal;draw();
    },
    endFilm(){filmRoll=null;scan=1;resize();wake();},
    select(index){selected=index;map=false;targetYaw=overviewYaw[index];targetPitch=.62;wake();},
    overview(value){map=value;wake();},
    inspect(value){inspecting=value;wake();},
    pause(value){paused=value;wake();}
  };
}
