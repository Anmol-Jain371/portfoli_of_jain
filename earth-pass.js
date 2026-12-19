// A ray/sphere intersection per pixel keeps the globe's silhouette continuous at every camera distance.
const vertex=`
attribute vec2 point;
varying vec2 uv;
void main(){uv=point*.5+.5;gl_Position=vec4(point,0.,1.);}`;
const fragment=`
precision highp float;
uniform sampler2D surface;
uniform vec2 viewport;
uniform float pull,time;
varying vec2 uv;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float stars(vec2 sky,float count){
  vec2 s=sky*count,id=floor(s);
  vec2 delta=fract(s)-vec2(hash(id+9.),hash(id+52.));
  return step(.81,hash(id))*exp(-dot(delta,delta)*780.)*pow(hash(id+22.),3.);
}
void main(){
  float aspect=viewport.x/viewport.y;
  vec2 sky=vec2(uv.x*aspect,uv.y);
  float r=mix(1.98,.415,pull);
  vec2 center=vec2(aspect*mix(.74,.77,pull),mix(-1.53,.48,pull));
  vec2 p=(sky-center)/r;
  float d=length(p);
  vec3 light=normalize(vec3(mix(-.14,-.65,pull),mix(.99,.76,pull),mix(-1.35,.18,pull)));
  vec2 sun=center+r*normalize(light.xy)*mix(.995,1.009,smoothstep(0.,2.3,time));
  float dist=length(sky-sun);
  float star=stars(sky+time*.001,96.)*.63+stars(sky+time*.0003,38.)*.52;
  vec3 color=mix(vec3(.010,.023,.057),vec3(.034,.072,.133),1.-uv.y)+star*vec3(.73,.84,1.);
  float limb=exp(-abs(d-1.)*r*66.);
  float facing=max(0.,dot(p/max(d,.001),normalize(light.xy)));
  color+=limb*(.22+.78*facing)*vec3(.18,.48,1.);
  color+=vec3(.78,.57,.37)*(.045/(dist+.07))*exp(-dist*5.);
  if(d<1.){
    vec3 n=vec3(p,sqrt(max(0.,1.-d*d)));
    float a=mix(-.48,-.24,pull);
    vec3 world=vec3(n.x,cos(a)*n.y+sin(a)*n.z,-sin(a)*n.y+cos(a)*n.z);
    vec2 coord=vec2(fract(.67+atan(world.x,world.z)/6.283185+time*.0019),.5-asin(clamp(world.y,-1.,1.))/3.141593);
    vec3 ground=texture2D(surface,vec2(coord.x,clamp(coord.y,.003,.997))).rgb;
    float diffuse=max(0.,dot(n,light));
    float twilight=smoothstep(-.3,.28,dot(n,light));
    color=ground*(vec3(.065,.10,.19)+vec3(1.06,1.04,1.08)*pow(diffuse,.75));
    color+=vec3(.025,.078,.16)*twilight;
    color+=vec3(.15,.49,.91)*pow(1.-n.z,4.)*(.15+.85*facing);
  }
  color+=vec3(1.,.86,.65)*(.5*exp(-dist*110.)+.45*exp(-dist*580.));
  gl_FragColor=vec4(color,1.);
}`;

export function makeEarthPass(canvas,image) {
  const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,powerPreference:'low-power'});
  if(!gl)return null;
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return null;}
  gl.useProgram(program);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const point=gl.getAttribLocation(program,'point');
  gl.enableVertexAttribArray(point);gl.vertexAttribPointer(point,2,gl.FLOAT,false,0,0);
  const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  const viewport=gl.getUniformLocation(program,'viewport'),pull=gl.getUniformLocation(program,'pull'),time=gl.getUniformLocation(program,'time');
  let limit=1440;
  return {
    economical(){limit=960;},
    draw(seconds,travel){
      const width=Math.min(window.innerWidth,limit),height=Math.round(width*window.innerHeight/window.innerWidth);
      if(canvas.width!==width || canvas.height!==height){canvas.width=width;canvas.height=height;gl.viewport(0,0,width,height);}
      gl.uniform2f(viewport,width,height);gl.uniform1f(pull,travel);gl.uniform1f(time,seconds);gl.drawArrays(gl.TRIANGLES,0,3);
    },
    dispose(){gl.deleteTexture(texture);gl.deleteBuffer(buffer);gl.deleteProgram(program);}
  };
}
