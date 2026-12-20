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
const figure=document.querySelector('.about-portrait');
const photo=figure.querySelector('img');
photo.loading='eager';
await photo.decode();
const sampler=document.createElement('canvas');
sampler.width=240; sampler.height=320;
const context=sampler.getContext('2d');
context.drawImage(photo,0,0,240,320);
const pixels=context.getImageData(0,0,240,320).data;
function sampleFace(count){
  const result=new Float32Array(count*3);
  for(let i=0;i<count;){
    const x=Math.random(), y=Math.random();
    const k=(Math.floor(y*320)*240+Math.floor(x*240))*4;
    const light=(pixels[k]*.3+pixels[k+1]*.59+pixels[k+2]*.11)/255;
    if(Math.min(pixels[k],pixels[k+1],pixels[k+2])>160 && pixels[k]-pixels[k+2]<58)continue;
    const weight=.026+.93*light*light;
    if(Math.random()>weight*Math.min(1,(1-y)*12,x*14,(1-x)*14))continue;
    result.set([(x-.5)*1.5,(.53-y)*2,light],i++*3);
  }
  return result;
}
export function missionTargets(count){
  const alien=new Float32Array(count*3), pipeline=new Float32Array(count*3);
  for(let i=0;i<count;i++){
    const group=i/count,t=Math.random(),a=t*Math.PI*2,depth=Math.random()-.5;
    let x,y;
    if(group<.38){ // Oval cranium with a tapered chin.
      const h=Math.sin(a);
      x=-.38+Math.cos(a)*(.42+.16*h); y=.15+.56*h;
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
    }else if(group<.58){[x,y]=trace(cloud,t);y+=.035*Math.sin(t*40);}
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
  return {alien,pipeline,face:sampleFace(count)};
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
attribute vec3 face;
uniform float portrait,faceX,faceY,faceSize;
attribute float scale,opacity;
uniform float chapter,time,aspect,pixelRatio,visibility,compact;
varying vec3 ink;
varying float alpha;
void main(){
  float t=time, role=opacity, blend=fract(chapter);
  float turn=.24*sin(t*.32), cs=cos(turn), sn=sin(turn);
  mat3 spin=mat3(cs,0.,sn,0.,1.,0.,-sn,0.,cs);
  vec3 sat=spin*position;
  if(role>.96){float a=scale*6.283+t*.12;sat=vec3(cos(a)*1.18,sin(a)*.26-.60+.16*cos(a),0.);}
  vec3 alien=position2, suit=spin*position3, cloud=position4;
  vec3 ice=vec3(.251,.537,.867), gold=vec3(.956,.549,.094), red=vec3(.871,.275,.431);
  vec3 alienInk=mix(ice,gold,step(.72,role)),cloudInk=mix(ice,gold,step(.58,role));
  if(role>=.84){
    float packet=fract(alien.x+t*.32);
    alien.xy=vec2(mix(.73,-.23,packet),alien.y-.19*sin(packet*3.14));
    alienInk=mix(red,gold,packet)*(.15+1.6*pow(.5+.5*cos((packet-t*.32)*18.85),5.));
  }
  if(role>=.78){
    float packet=fract(floor((role-.78)/.22*3.)/3.+t*.20);
    float flatten=smoothstep(.37,.66,packet);
    cloud.xy=vec2(mix(-.72,.86,packet)+cloud.x,cloud.y*(1.-.89*flatten)+.075*sin(6.283*packet));
    cloudInk=mix(gold,ice,smoothstep(.42,.62,packet));
  }
  float scan=.95*sin(t*.80);
  float fault=(1.-smoothstep(.018,.092,abs(suit.y-scan)))*smoothstep(-.22,.22,suit.x);
  suit.x+=fault*(.07+.085*sin(suit.y*80.+t*4.));
  vec3 suitInk=mix(mix(ice,vec3(.90,.94,1.),scale),red,fault);
  vec3 p=sat,q=alien,c=mix(ice,gold,scale),d=alienInk;
  if(chapter>=1.){p=alien;q=suit;c=alienInk;d=suitInk;}
  if(chapter>=2.){p=suit;q=cloud;c=suitInk;d=cloudInk;}
  if(chapter>=3.){p=cloud;q=cloud;c=cloudInk;d=cloudInk;}
  float f=smoothstep(.22,.72,blend);
  vec3 point=mix(p,q,f)+normal*.45*sin(f*3.14159);
  float size=mix(min(.66,.42*aspect),min(.40,.80*aspect),compact);
  vec2 centre=mix(vec2(.47,0.),vec2(0.,.37),compact);
  float flip=smoothstep(.23,.77,chapter)-smoothstep(1.23,1.77,chapter);
  centre.x*=1.-2.*flip*(1.-compact);
  vec2 target=centre+point.xy*vec2(size/aspect,size);
  vec2 sky=vec2(fract(normal.x*91.71+t*.003*(.3+scale)),fract(normal.y*78.19+t*.002))*2.-1.;
  float subject=step(.054,role);
  vec2 pos=mix(sky,target,visibility*subject);
  pos=mix(pos,vec2(faceX,faceY)+face.xy*vec2(faceSize/aspect,faceSize),portrait*subject);
  gl_Position=vec4(pos,0.,1.);
  gl_PointSize=pixelRatio*(1.50+2.65*scale);
  ink=sqrt(color);
  float detail=mix(.55,.98,scale);
  if(chapter>1.8 && chapter<2.2)detail+=fault*.40;
  alpha=mix((1.-subject)*detail,detail,visibility*subject);
  alpha=mix(alpha,.34+.66*face.z,portrait*subject);
}`;
export const missionFragment=`
varying vec3 ink;varying float alpha;
void main(){float dotAlpha=1.-smoothstep(.15,.5,length(gl_PointCoord-.5));gl_FragColor=vec4(ink,dotAlpha*alpha);}`;

const sections=[...document.querySelectorAll('.mission-pass')];
const about=document.querySelector('#about');
export function updateMission(material,time){
  const height=innerHeight;
  const centers=sections.map(s=>{const r=s.getBoundingClientRect();return (r.top+r.height*.5)/height-.5;});
  const aboutRect=about?.getBoundingClientRect();
  const aboutClear=aboutRect ? Math.min(1,Math.max(0,(.48-aboutRect.bottom/height)/.43)) : 1;
  const visibility=aboutClear*Math.max(0,Math.min(1,(1-centers[0])*1.6,(1+centers[3])*1.6));
  const u=material.uniforms;
  const bounds=figure.getBoundingClientRect();
  const middle=bounds.top+bounds.height*.5;
  const distance=Math.abs(middle-height*.52)/height;
  u.portrait.value=Math.min(1,Math.max(0,(.62-distance)/.27));
  u.faceX.value=(bounds.left+bounds.width*.5)/innerWidth*2-1;
  u.faceY.value=1-middle/height*2;
  u.faceSize.value=Math.min(bounds.width/.75,bounds.height)/height;
  figure.classList.add('is-rendering');
  u.visibility.value=visibility;
  let chapter=0;
  for(let i=0;i<3;i++)chapter+=Math.min(1,Math.max(0,-centers[i]/(centers[i+1]-centers[i])));
  u.chapter.value=chapter;u.time.value=time;u.aspect.value=innerWidth/height;
  u.compact.value=innerWidth<=760?1:0;u.pixelRatio.value=Math.min(devicePixelRatio,2);
  return true;
}
