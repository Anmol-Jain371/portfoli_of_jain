import { starAppearance } from './_astro/star.js';
const vertex = `
attribute vec2 cell;
uniform vec2 grid, resolution, frameScale, origin;
uniform float gather;
varying vec2 sampleUV;
varying float brightness;
varying float tone;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
  vec2 seed=vec2(hash(cell),hash(cell+41.7));
  tone=clamp(seed.x*.55+.45*(.5+.5*sin(cell.x/grid.x*5.+cell.y/grid.y*4.)),0.,1.);
  sampleUV=(cell+.5+(seed-.5)*.38)/grid;
  vec2 target=(sampleUV-.5)*vec2(1.72,-1.84);
  float phase=smoothstep(0.,.84,gather-.15*seed.x);
  float angle=seed.y*6.283185;
  vec2 sky=seed*2.15-1.075;
  vec2 arc=vec2(cos(angle),sin(angle))*.13*sin(phase*3.14159);
  gl_Position=vec4(mix(sky,origin+target*frameScale,phase)+arc,0.,1.);
  gl_PointSize=mix(1.7,resolution.x*frameScale.x/grid.x*1.02,phase);
  brightness=mix(.02+.65*step(.985,seed.y),1.,phase);
}`;
const fragment = `
precision mediump float;
uniform sampler2D photo;
varying vec2 sampleUV;
varying float brightness;
varying float tone;
${starAppearance}
void main(){
  vec3 c=texture2D(photo,sampleUV).rgb;
  float edge=length(gl_PointCoord-.5);
  float fade=smoothstep(0.,.065,min(min(sampleUV.x,1.-sampleUV.x),min(sampleUV.y,1.-sampleUV.y)));
  float paper=smoothstep(.51,.68,min(c.r,min(c.g,c.b)))*(1.-smoothstep(.13,.24,c.r-c.b));
  float light=dot(c,vec3(.30,.59,.11));
  float alpha=starDisc()*fade*brightness*(1.-paper)*smoothstep(.035,.77,light);
  gl_FragColor=vec4(starColor(tone),alpha);
}`;

export function mountPortrait() {
  const figure=document.querySelector('.about-portrait');
  const image=figure.querySelector('img'), canvas=figure.querySelector('canvas');
  const section=figure.closest('section');
  let visible=false, frame=0, draw;
  function tick(){
    frame=0;
    if(!visible || !draw || document.hidden)return;
    draw();
    frame=requestAnimationFrame(tick);
  }
  function wake(){if(!frame)tick();}
  async function setup(){
    await image.decode();
    const gl=canvas.getContext('webgl',{alpha:true,depth:false,antialias:false});
    if(!gl)return;
    const program=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))return;
    gl.useProgram(program);
    const cols=innerWidth<760?108:166,rows=Math.round(cols*4/3);
    const cells=new Float32Array(cols*rows*2);
    for(let i=0;i<cols*rows;i++){cells[i*2]=i%cols;cells[i*2+1]=Math.floor(i/cols);}
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,cells,gl.STATIC_DRAW);
    const attr=gl.getAttribLocation(program,'cell');
    gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);
    for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform2f(gl.getUniformLocation(program,'grid'),cols,rows);
    const resolution=gl.getUniformLocation(program,'resolution'),gather=gl.getUniformLocation(program,'gather');
    section.prepend(canvas);
    const frameScale=gl.getUniformLocation(program,'frameScale'),origin=gl.getUniformLocation(program,'origin');
    let last=-1;
    draw=()=>{
      const rect=section.getBoundingClientRect();
      const travel=(innerHeight-rect.top)/(innerHeight+rect.height);
      const amount=Math.max(0,Math.min(1,(travel-.04)/.32,(.98-travel)/.28));
      const scale=Math.min(devicePixelRatio,1.5);
      const w=Math.round(canvas.clientWidth*scale),h=Math.round(canvas.clientHeight*scale);
      if(canvas.width===w && canvas.height===h && Math.abs(last-amount)<.0002)return;
      last=amount;
      if(canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);}
      const box=figure.getBoundingClientRect(),area=canvas.getBoundingClientRect();
      gl.uniform2f(frameScale,box.width/area.width,box.height/area.height);
      gl.uniform2f(origin,2*(box.left+box.width/2-area.left)/area.width-1,1-2*(box.top+box.height/2-area.top)/area.height);
      gl.uniform2f(resolution,w,h);gl.uniform1f(gather,amount);
      gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.POINTS,0,cols*rows);
      figure.classList.add('is-rendering');
    };
    canvas.addEventListener('webglcontextlost',()=>{draw=null;figure.classList.remove('is-rendering');});
    document.addEventListener('visibilitychange',wake);
    wake();
  }
  let started=false;
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(visible && !started){started=true;setup().catch(()=>{});}
    wake();
  },{rootMargin:'120px'}).observe(section);
}
