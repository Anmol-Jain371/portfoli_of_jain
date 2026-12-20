import { starAppearance } from './star.js';
// Geometry targets for the flight scene's single Points object. The same point index
// follows one continuous path through all four targets.
function trace(vertices, t) {
  const lengths=vertices.slice(1).map(([x,y],i)=>Math.hypot(x-vertices[i][0],y-vertices[i][1]));
  let distance=t*lengths.reduce((a,b)=>a+b,0);
  for(let i=0;i<lengths.length;i++){
    if(distance<=lengths[i] || i===lengths.length-1){
      const f=distance/lengths[i], [x,y]=vertices[i], [xx,yy]=vertices[i+1];
      return [x+(xx-x)*f,y+(yy-y)*f];
    }
    distance-=lengths[i];
  }
}
const page=[[-.19,-.26],[-.19,.26],[.08,.26],[.19,.15],[.19,-.26],[-.19,-.26]];
const cloud=[[-.37,-.15],[-.45,-.07],[-.46,.03],[-.4,.13],[-.3,.16],[-.24,.29],[-.12,.37],[.02,.38],[.15,.32],[.24,.20],[.34,.18],[.43,.09],[.45,-.03],[.38,-.13],[.29,-.16],[-.37,-.15]];
export function missionTargets(count){
  const alien=new Float32Array(count*3), pipeline=new Float32Array(count*3);
  for(let i=0;i<count;i++){
    const group=i/count,t=Math.random(),a=t*Math.PI*2,depth=Math.random()-.5;
    let x,y;
    if(group<.38){ // Oval cranium with a tapered chin.
      const h=Math.sin(a);
      x=-.38+Math.cos(a)*(.42+.16*h); y=.15+.56*h;
      const radius=Math.sqrt(1-depth*depth*4);
      x=-.38+(x+.38)*radius; y=.15+(y-.15)*radius;
    }else if(group<.58){
      const side=i%2===0?1:-1;
      x=-.38+side*(.19+.12*Math.cos(a));
      y=.22+.055*Math.sin(a)+.065*Math.cos(a);
    }else if(group<.72){
      [x,y]=trace([[-.56,-.31],[-.74,-.42],[-.87,-.7],[-.05,-.7],[.09,-.48],[.28,-.34],[.37,-.35]],t);
    }else if(group<.84){
      [x,y]=trace([[.52,-.28],[.95,-.28],[.95,.39],[.52,.39],[.52,-.28]],t);
    }else{ x=t; y=(i%3-1)*.07; }
    alien.set([x+.011*depth,y+.011*(Math.random()-.5),depth*.08],i*3);
    if(group<.30){ // Layered input documents with lines of type.
      const layer=i%3;
      [x,y]=i%5===0?[t*.23-.125,(i%4)*.06-.12]:trace(page,t);
      x+=-.87+.046*layer;y+=.06*layer;
    }else if(group<.58){[x,y]=trace(cloud,t);const radius=Math.sqrt(Math.random());x*=radius;y*=radius;}
    else if(group<.78){
      const line=i%4;
      [x,y]=trace([[.60,-.22+line*.14],[.69,-.22+line*.14],[.72,-.18+line*.14],[1.02,-.18+line*.14]],t);
    }else{
      // Three travelling sheets retain their individual folds until the cloud ingests them.
      [x,y]=trace(page,t);
      x*=.32;y*=.32;
    }
    pipeline.set([x+.009*depth,y+.009*(Math.random()-.5),depth*.05],i*3);
  }
  return {alien,pipeline};
}

export function fitModel(attribute){
  const xyz=attribute.array, lo=[Infinity,Infinity,Infinity], hi=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<xyz.length;i++){const axis=i%3;lo[axis]=Math.min(lo[axis],xyz[i]);hi[axis]=Math.max(hi[axis],xyz[i]);}
  const scale=1.95/Math.max(...hi.map((v,k)=>v-lo[k]));
  for(let i=0;i<xyz.length;i++){const k=i%3;xyz[i]=(xyz[i]-(hi[k]+lo[k])*.5)*scale;}
  return attribute;
}

export const missionVertex=`
attribute vec3 position2,position3,position4;
attribute float scale,opacity;
uniform float chapter,time,aspect,pixelRatio,visibility,compact;
varying vec3 ink;
varying float alpha;
varying float tone;
void main(){
  float t=time, role=opacity, blend=fract(chapter);
  float turn=.24*sin(t*.32), cs=cos(turn), sn=sin(turn);
  mat3 spin=mat3(cs,0.,sn,0.,1.,0.,-sn,0.,cs);
  vec3 sat=spin*position;
  if(role>.945){
    float sweep=fract(t*.19);
    sat=vec3((scale-.5)*1.5*sweep,-.14-.71*sweep+.06*sin(scale*3.14),0.);
  }
  vec3 alien=position2, suit=spin*position3, cloud=position4;
  vec3 ice=vec3(.44,.76,1.), gold=vec3(1.,.66,.29), red=vec3(1.,.28,.18);
  vec3 alienInk=mix(ice,gold,step(.72,role)),cloudInk=mix(ice,gold,step(.58,role));
  if(role>=.84){
    float packet=fract(alien.x+t*.32);
    alien.xy=vec2(mix(.73,-.24,packet),alien.y-.22*sin(packet*3.14));
    alienInk=mix(red,gold,packet)*(.15+1.6*pow(.5+.5*cos((packet-t*.32)*18.85),5.));
  }
  if(role>=.78){
    float packet=fract(floor((role-.78)/.22*3.)/3.+t*.20);
    float flatten=smoothstep(.37,.66,packet);
    float fold=sin(packet*3.14159);
    float lane=(floor((role-.78)/.22*3.)-1.)*.14;
    cloud.xy=vec2(mix(-.72,.86,packet)+cloud.x*cos(fold*2.8),
                  cloud.y*(1.-.89*flatten)+.18*fold+lane*flatten);
    cloudInk=mix(gold,ice,smoothstep(.42,.62,packet));
  }
  float scan=.92*sin(t*.80);
  float fault=(1.-smoothstep(.018,.092,abs(suit.y-scan)))*smoothstep(-.22,.22,suit.x);
  suit.x+=fault*(.07+.085*sin(suit.y*80.+t*4.));
  vec3 suitInk=mix(mix(ice,vec3(.90,.94,1.),scale),red,fault);
  vec3 p=sat,q=alien,c=mix(ice,gold,scale),d=alienInk;
  if(chapter>=1.){p=alien;q=suit;c=alienInk;d=suitInk;}
  if(chapter>=2.){p=suit;q=cloud;c=suitInk;d=cloudInk;}
  if(chapter>=3.){p=cloud;q=cloud;c=cloudInk;d=cloudInk;}
  // Each star keeps its sky address through release, drift and recapture.
  float lag=.09*role;
  float release=smoothstep(.10+lag,.40+lag,blend);
  float capture=smoothstep(.51+lag,.83+lag,blend);
  float scattered=max(1.-visibility,release*(1.-capture));
  float size=mix(min(.66,.42*aspect),min(.40,.80*aspect),compact);
  vec2 centre=mix(vec2(.47,0.),vec2(0.,.37),compact);
  vec2 anchor=centre+mix(p.xy,q.xy,capture)*vec2(size/aspect,size);
  vec2 sky=vec2(scale,role)*2.18-1.09;
  sky+=.026*vec2(cos(t*.24+role*12.),sin(t*.27+scale*12.));
  vec2 arc=vec2(normal.y/aspect,-normal.x)*sin(scattered*3.14159)*.13;
  gl_Position=vec4(mix(anchor,sky,scattered)+arc,0.,1.);
  gl_PointSize=pixelRatio*(1.40+1.35*scale);
  tone=clamp(scale*.58+role*.42,0.,1.);
  ink=mix(c,d,capture);
  alpha=visibility*(.58+.30*scale+.12*smoothstep(-.7,.7,anchor.y-anchor.x*.35))*mix(1.,.016+.70*step(.985,fract(role*173.31+scale*13.17)),scattered);
}`;
export const missionFragment=`
varying float tone;varying float alpha;
${starAppearance}
void main(){gl_FragColor=vec4(starColor(tone),starDisc()*alpha);}`;

const sections=[...document.querySelectorAll('.mission-pass')];
export function updateMission(material,time){
  const height=innerHeight;
  const centers=sections.map(s=>{const r=s.getBoundingClientRect();return (r.top+r.height*.5)/height-.5;});
  for(let i=0;i<sections.length;i++){
    const reveal=Math.min(1,Math.max(0,(.55-centers[i])/.39));
    const value=reveal.toFixed(3);
    if(sections[i].style.getPropertyValue('--entry')!==value)sections[i].style.setProperty('--entry',value);
  }
  const visibility=Math.max(0,Math.min(1,(1-centers[0])*1.6,(1+centers[3])*1.6));
  const u=material.uniforms;
  u.visibility.value=visibility;
  if(!visibility)return false;
  let chapter=0;
  for(let i=0;i<3;i++)chapter+=Math.min(1,Math.max(0,-centers[i]/(centers[i+1]-centers[i])));
  u.chapter.value=chapter;u.time.value=time;u.aspect.value=innerWidth/height;
  u.compact.value=innerWidth<=760?1:0;u.pixelRatio.value=Math.min(devicePixelRatio,2);
  return true;
}
