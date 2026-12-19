// Local-space exhibit models. Each vertex stores position, surface normal, pigment and moving group.
const tau = Math.PI * 2;
const gold = [0.85, 0.55, 0.23], warm = [0.99, 0.78, 0.43];
const alloy = [0.72, 0.72, 0.67], ivory = [0.88, 0.86, 0.76];
const dark = [0.18, 0.21, 0.21], indigo = [0.17, 0.24, 0.43], glass = [0.16, 0.43, 0.47];
const add = (a,b) => a.map((v,i) => v+b[i]);
const sub = (a,b) => a.map((v,i) => v-b[i]);
const mul = (a,s) => a.map(v => v*s);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit = a => mul(a, 1/(Math.hypot(...a)||1));

class Mesh {
  data = [];
  group = 0;
  tri(a,b,c,color) {
    const normal = unit(cross(sub(b,a),sub(c,a)));
    for (const p of [a,b,c]) this.data.push(...p,...normal,...color,this.group);
  }
  quad(a,b,c,d,color) {
    this.tri(a,b,c,color);
    this.tri(a,c,d,color);
  }
  box(x,y,z,w,h,d,color) {
    const corners = Array.from({length:8}, (_,i) => [
      x + ((i & 1) ? .5 : -.5) * w,
      y + ((i & 2) ? .5 : -.5) * h,
      z + ((i & 4) ? .5 : -.5) * d
    ]);
    for (const face of [[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[0,1,5,4],[2,6,7,3]]) {
      this.quad(...face.map(i=>corners[i]),color);
    }
  }
  // Revolve a profile around Y. Rings may turn inward to make open apertures and reflectors.
  lathe(profile,color,n=56,center=[0,0,0]) {
    const point=(r,y,i)=>add(center,[r*Math.cos(i*tau/n),y,r*Math.sin(i*tau/n)]);
    for(let j=1;j<profile.length;j++) {
      const [r0,y0]=profile[j-1], [r1,y1]=profile[j];
      for(let i=0;i<n;i++) this.quad(point(r0,y0,i),point(r1,y1,i),point(r1,y1,i+1),point(r0,y0,i+1),color);
    }
  }
  rod(a,b,r,color) {
    const dir=unit(sub(b,a)), u=unit(cross(dir,Math.abs(dir[1])>.9?[1,0,0]:[0,1,0])), v=cross(dir,u);
    const rim=(p,i)=>add(p,add(mul(u,r*Math.cos(i*tau/8)),mul(v,r*Math.sin(i*tau/8))));
    for(let i=0;i<8;i++) this.quad(rim(a,i),rim(a,i+1),rim(b,i+1),rim(b,i),color);
  }
}

function satellite(m) {
  m.box(0,0,0,1.22,1.05,1.14,gold);
  // Faceted thermal blanket between the machined corner rails.
  for (const side of [-1,1]) {
    const point=(i,j)=>[(i/9-.5)*1.2,(j/7-.5)*1.02,side*(.592+.017*Math.sin(i*24.1+j*13.7+i*j*.91))];
    for(let i=0;i<9;i++) for(let j=0;j<7;j++) m.quad(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),warm);
    m.box(0,side*.55,0,1.3,.065,1.2,alloy);
    for(const z of [-.58,.58]) m.rod([side*.61,-.55,z],[side*.61,.55,z],.035,alloy);
    m.rod([side*.6,0,0],[side*.99,0,0],.085,alloy);
    m.group = side===1?1:2;
    for(let p=0;p<2;p++) {
      const x=side*(1.46+p*1.02);
      m.box(x,0,0,1,.065,1.25,alloy);
      for(let i=0;i<4;i++) for(let j=0;j<6;j++) {
        const cellX=x+(i-1.5)*.235, cellZ=(j-2.5)*.196;
        const pigment=mul(indigo,.90+.25*(.5+.5*Math.sin(i*2+j*4+p)));
        m.box(cellX,.044,cellZ,.226,.035,.186,pigment);
        m.box(cellX,.064,cellZ,.012,.002,.181,[.48,.48,.57]);
      }
    }
    m.group=0;
  }
  m.lathe([[.23,.58],[.23,.79],[.13,.81]],dark);
  m.lathe([[.1,.79],[.33,.81],[.56,.91],[.73,1.07],[.72,1.10],[.55,.95],[.32,.86],[.03,.84]],ivory);
  for(let i=0;i<3;i++) m.rod([.65*Math.cos(i*tau/3),1.06,.65*Math.sin(i*tau/3)],[0,1.45,0],.015,alloy);
  m.lathe([[.065,1.4],[.065,1.50],[0,1.50]],gold);
  for(let i=0;i<3;i++) m.box((i-1)*.26,-.26,.61,.18,.23,.075,dark);
  for(const x of [-.5,.5]){
    m.rod([x,.57,-.39],[x*1.38,1.18,-.45],.018,alloy);
    m.rod([x,-.28,.598],[x,.42,.598],.022,ivory);
  }
  for(let j=0;j<6;j++) m.box(.64,(j-2.5)*.093,0,.08,.042,.77,alloy);
  m.box(0,.1,.61,.47,.27,.06,alloy);
  m.box(0,.1,.645,.35,.19,.018,dark);
  for(let j=0;j<6;j++) m.box((j-2.5)*.045,.1,.657,.014,.15,.008,ivory);
}

function privacy(m) {
  // A cutaway signal filter with three perforated baffles.
  for(const x of [-.9,.9]) for(const z of [-.72,.72]) {
    m.rod([x,-1.0,z],[x,1.05,z],.045,gold);
    m.lathe([[.08,1],[.08,1.1],[0,1.1]],alloy,8,[x,0,z]);
  }
  m.box(0,-1,0,2.1,.16,1.76,dark);
  for(let j=0;j<3;j++) {
    m.group=j+1;
    const y=-.67+j*.69;
    for(const z of [-.85,.85]) m.box(0,y,z,2.1,.17,.14,alloy);
    for(const x of [-.99,.99]) m.box(x,y,0,.12,.17,1.64,alloy);
    for(let i=-6;i<=6;i++) m.box(i*.14,y,0,.052,.09,1.6,j===1?gold:glass);
    for(let i=-4;i<=4;i++) m.box(0,y+.042,i*.17,1.88,.03,.028,dark);
  }
  m.group=0;
}
function camera(m) {
  // A sectional optical barrel, including shrouds, lens coatings and focus-ring knurling.
  m.box(0,-.87,0,1.88,.64,1.7,ivory);
  m.lathe([[0,-.65],[1.03,-.65],[1.03,-.28],[.90,-.24]],dark);
  for(let j=0;j<3;j++) {
    m.group=j+1;
    const y=-.16+j*.46, r=1.04-j*.08;
    m.lathe([[r-.1,y-.13],[r,y-.10],[r,y+.08],[r-.09,y+.13],[r-.19,y+.13],[r-.19,y-.11]],j===1?gold:alloy);
    m.lathe([[r-.20,y+.01],[r*.65,y+.095],[r*.3,y+.14],[0,y+.15]],j===2?glass:indigo);
    for(let i=0;i<60;i++) {
      const a=i*tau/60;
      m.rod([r*Math.cos(a),y-.08,r*Math.sin(a)],[r*Math.cos(a+.01),y+.065,r*Math.sin(a+.01)],.011,dark);
    }
  }
  m.group=0;
}
function relay(m) {
  for(let i=0;i<4;i++) {
    m.group=i;
    const y=-.96+i*.54;
    m.box(0,y,0,2.24,.24,1.65,i===0?gold:alloy);
    m.box(0,y+.15,0,1.99,.08,1.43,glass);
    for(let j=0;j<3;j++) {
      m.box((j-1)*.61,y+.24,.17,.44,.12,.43,dark);
      for(let k=0;k<5;k++) m.box((j-1)*.61+(k-2)*.087,y+.32,.17,.045,.07,.43,alloy);
    }
    for(let j=0;j<8;j++) m.box((j-3.5)*.22,y,.84,.12,.055,.04,dark);
  }
  m.group=0;
  for(const x of [-1.04,1.04]) for(const z of [-.74,.74]) m.rod([x,-1.1,z],[x,1.15,z],.045,gold);
}
export function makeInstrument(index) {
  const mesh = new Mesh();
  [satellite,privacy,camera,relay][index](mesh);
  return new Float32Array(mesh.data);
}
