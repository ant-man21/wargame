// The three looks with depth share one WebGL renderer: a style is a set of colours and whether it's inked.
import { FIELD, GLSL_LAND, PROPS, height } from '../land.ts';
import { STATS, type Kind } from '../units.ts';
import type { Sim } from '../sim.ts';
import type { Fx, Puff } from './fx.ts';
import { type Cam, KINDS, type Look, pose } from './look.ts';
import { Mesh, type PropMesh, soldier, thing } from './models.ts';
import { clamp, hash, lerp, smooth } from '../util.ts';

export type Style = {
  ink: boolean; night: boolean;
  clan: [string, string];
  /** Grass light, grass dark, dry grass, road, sand, water, water shine. */
  ground: [string, string, string, string, string, string, string];
  sky: [string, string]; fog: string; fogAt: [number, number];
  sunCol: string; shade: string; shadow: string; dark: number; sun: [number, number, number];
  /** Colours laid over trees, so pines can be teal at night and flat in print. */
  leaf: string;
};

const VS_COMMON = `#version 300 es
precision highp float;
uniform mat4 uVP; uniform vec3 uEye; uniform float uTime;
`;
const FS_LIGHT = `
uniform vec3 uSun,uSunCol,uShade,uFog,uInkCol; uniform vec2 uFogAt,uRes; uniform float uInk,uNight; uniform vec4 uLamp[12]; uniform vec3 uLampCol[2];
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec3 lamps(vec2 p){vec3 s=vec3(0);for(int i=0;i<12;i++){vec4 l=uLamp[i];float d=length(p-l.xy);s+=uLampCol[int(l.w)]*exp(-d*d/(l.z*l.z));}return s*uNight;}
vec3 lit(vec3 c,vec3 n,vec2 p,float glow){
  float l=dot(n,uSun);
  if(uInk>.5){c*=mix(vec3(1),uShade,1.-smoothstep(-.12,-.02,l));}
  else{float k=smoothstep(-.35,.95,l);c=c*(mix(uShade,uSunCol,k)+lamps(p)*(.75+.35*n.y));}
  return c;
}
vec3 finish(vec3 c,float dist,vec2 fc){
  float f=smoothstep(uFogAt.x,uFogAt.y,dist);
  c=mix(c,uFog,f*(uInk>.5?.82:.9));
  if(uInk>.5){ // washi: long fibres and a soft grain, and the printer's indigo wiped in at the top
    vec2 q=fc*1.7/ (uRes.y/900.);
    float g=vn(q*vec2(.9,.12))*.5+vn(q*vec2(.1,.7)+7.)*.5;
    c*=.93+.09*g; c+=(h21(floor(q*1.1))-.5)*.035;
  }else{vec2 v=fc/uRes-.5;c*=1.-dot(v,v)*.42;}
  return c;
}
`;

const MAN_VS = `${VS_COMMON}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aO; layout(location=3) in vec3 aC; layout(location=4) in vec2 aK;
layout(location=5) in vec4 iA; layout(location=6) in vec4 iB; layout(location=7) in vec4 iC;
uniform vec3 uClan[2]; uniform vec4 uMove; uniform vec3 uPivot; uniform float uHull,uScale; uniform vec4 uCast; uniform vec3 uLeaf;
out vec3 vC,vN,vW; out float vGlow;
void tip(inout vec3 v,float a){float c=cos(a),s=sin(a);v.yz=vec2(v.y*c-v.z*s,v.y*s+v.z*c);}
void main(){
  vec3 p=aP,n=aN,o=aO; int part=int(aK.y+.5); float s=sin(iB.x)*iB.y,big=uScale;
  if(part==1||part==2){float a=(part==1?s:-s)*.75;p.y-=.82;tip(p,a);tip(n,a);tip(o,a);p.y+=.82;}
  else if(part==3){float a=iB.z*uMove.x+iB.w*uMove.y;p-=uPivot;tip(p,a);tip(n,a);tip(o,a);p+=uPivot;p.z+=iB.w*uMove.z;}
  else if(part==4){if(fract(iC.z*7.31)>uMove.w)p=vec3(0.,1.2,0.);else p.x+=(p.x)*.12*sin(uTime*6.+iC.z*40.+p.y*2.);}
  else if(part>=5&&part<=8){float a=((part==5||part==8)?s:-s)*.7;p.y-=1.05;tip(p,a);tip(n,a);tip(o,a);p.y+=1.05;}
  else if(part==9){p.x+=sin(uTime*1.3+iC.z*20.+p.y)*.05*p.y*.3;p.z+=sin(uTime*2.1+p.x*2.+iC.z*9.)*.06*step(.05,p.x);}
  p.y+=abs(cos(iB.x))*iB.y*.07;
  if(iC.x>0.){float a=iC.x*(iC.z>.45?1.45:-1.45);tip(p,a);tip(n,a);tip(o,a);p.y+=.18*iC.x;}
  if(iC.w>0.)big*=iC.w;
  vec2 fw=vec2(cos(iA.w),sin(iA.w)),rt=vec2(fw.y,-fw.x);
  vec3 q=vec3(rt.x*p.x+fw.x*p.z,p.y,-(rt.y*p.x+fw.y*p.z))*big;
  vN=vec3(rt.x*n.x+fw.x*n.z,n.y,-(rt.y*n.x+fw.y*n.z));
  vec3 e=vec3(rt.x*o.x+fw.x*o.z,o.y,-(rt.y*o.x+fw.y*o.z));
  vec3 w=vec3(iA.x,iA.z,-iA.y)+q+e*uHull;
  if(uCast.w>.5){w.x+=uCast.x*max(0.,q.y);w.z+=uCast.y*max(0.,q.y);w.y=iA.z+.07+.02*q.y;}
  int k=int(aK.x+.5);vec3 clan=uClan[int(iC.y+.5)];
  vC=k==1?clan:k==2?clan*.62:k==3?mix(clan,vec3(1.,.95,.85),.35):aC; vGlow=k==4?1.:0.;
  if(part==9&&k==0)vC*=uLeaf;
  vC*=.93+.14*fract(iC.z*13.7);
  vW=w; gl_Position=uVP*vec4(w,1.);
}`;
const MAN_FS = `#version 300 es
precision highp float; in vec3 vC,vN,vW; in float vGlow; out vec4 o; uniform vec3 uEye; uniform int uPass; uniform vec4 uShadowCol;
${FS_LIGHT}
void main(){
  if(uPass==2){o=uShadowCol;return;}
  float d=distance(uEye,vW);
  if(uPass==1){o=vec4(finish(uInkCol,d,gl_FragCoord.xy),1.);return;}
  vec3 n=normalize(vN),c=vGlow>.5?vC*(1.+.5*uNight):lit(vC,n,vec2(vW.x,-vW.z),0.);
  if(uInk<.5){vec3 v=normalize(uEye-vW);c+=uSunCol*vC*pow(1.-max(0.,dot(n,v)),3.)*.35;}
  if(d>620.){vec3 m=finish(c,0.,gl_FragCoord.xy),b=finish(uFog,0.,gl_FragCoord.xy);o=vec4(mix(mix(m,b,uInk>.5?.12:.35),b,smoothstep(46.,2.,vW.y)),1.);return;}
  o=vec4(finish(c,d,gl_FragCoord.xy),1.);
}`;

const LAND_VS = `${VS_COMMON}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; out vec3 vW,vN; void main(){vW=vec3(aP.x,aP.z,-aP.y);vN=vec3(aN.x,aN.z,-aN.y);gl_Position=uVP*vec4(vW,1.);}`;
const LAND_FS = `#version 300 es
precision highp float; in vec3 vW,vN; out vec4 o; uniform vec3 uEye; uniform vec3 uG[7]; uniform float uTime;
${FS_LIGHT}${GLSL_LAND}
float line(float v,float w){float f=fwidth(v);return 1.-smoothstep(w*f,(w+1.)*f,abs(v));}
void main(){
  vec2 p=vec2(vW.x,-vW.z); vec3 n=normalize(vN); float d=distance(uEye,vW);
  float big=vn(p*.045)*.65+vn(p*.13+9.)*.35, sd=streamD(p)+(vn(p*.5)-.5)*1.1, rd=roadD(p)+(vn(p*.7+3.)-.5)*1.; vec3 c;
  if(uInk>.5){
    c=big>.62?uG[2]:big>.4?uG[0]:uG[1];
    c=mix(c,mix(uG[0],uG[1],.5),smoothstep(60.,130.,d)*.3);
    c=mix(c,uG[3],1.-smoothstep(2.1,2.3,rd));
    float ink=max(line(big-.62,.5),line(big-.4,.5))*.35;
    // tufts of grass, three strokes of the brush
    vec2 g=p/vec2(3.4,2.6),id=floor(g),f=fract(g)-.5;float r=h21(id);
    if(r>.62&&rd>3.&&sd>5.){f+=vec2(r-.8,h21(id+3.)-.5)*.5;for(int i=-1;i<=1;i++){float a=float(i)*.09;float t=(f.y+.16)/.3;float x=f.x-a*(.6+t*1.4);if(t>0.&&t<1.)ink=max(ink,(1.-smoothstep(.012*(1.2-t),.03*(1.2-t)+.006,abs(x)))*.75);}}
    float hl=vW.y/1.5; if(vW.y>1.&&n.y<.985)ink=max(ink,line(fract(hl)-.5,.4)*.45*smoothstep(.985,.95,n.y)*smoothstep(.45,.6,vn(p*.16+40.)));
    ink*=1.-smoothstep(90.,200.,d);
    if(sd<4.6)c=uG[4];
    ink=max(ink,line(sd-4.6,.7)*.8);
    if(sd<3.5){c=uG[5];float w=sin(p.x*.22+vn(p*.25+uTime*.25)*3.)*.35;float k=fract((p.y-streamY(p.x)+w)/1.45+.5)-.5;float dash=smoothstep(.35,.5,vn(vec2(p.x*.32-uTime*.8,floor((p.y-streamY(p.x)+w)/1.45+.5)*7.)));c=mix(c,uG[6],line(k,.8)*dash);ink=0.;}
    ink=max(ink,line(sd-3.5,.8)*.9);
    c=lit(c,n,p,0.); c=mix(c,uInkCol,clamp(ink,0.,1.));
  }else{
    float fine=vn(p*1.9)*.5+vn(p*4.7)*.5;
    c=mix(uG[1],uG[0],smoothstep(.2,.75,big*.75+fine*.3)); c=mix(c,uG[2],smoothstep(.55,.8,vn(p*.09+20.))*.7);
    c*=.86+.26*fine;
    float road=1.-smoothstep(1.7,2.9,rd+fine*.7); c=mix(c,uG[3]*(.85+.3*fine),road*.9);
    float bank=1.-smoothstep(4.2,6.4,sd+fine); c=mix(c,uG[4]*(.85+.3*fine),bank);
    c=lit(c,n,p,0.);
    float wet=1.-smoothstep(3.1,3.7,sd);
    if(wet>0.){float w=vn(vec2(p.x*.7-uTime*1.3,p.y*2.))*.6+vn(vec2(p.x*1.6-uTime*2.,p.y*3.4))*.4;vec3 q=mix(uG[5],uG[6],smoothstep(.55,.82,w)*.8+.25*smoothstep(1.2,3.2,sd));q=q*(uNight>.5?1.:1.)+lamps(p)*.25*(.4+w);c=mix(c,q,wet);}
    if(uNight>.5){float m=vn(p*.05+vec2(uTime*.06,0.))*vn(p*.11-vec2(uTime*.04,0.));c=mix(c,uFog*1.5,smoothstep(.2,.55,m)*.5);}
  }
  o=vec4(finish(c,d,gl_FragCoord.xy),1.);
}`;

const SKY_VS = `#version 300 es
layout(location=0) in vec2 aP; out vec2 vP; void main(){vP=aP;gl_Position=vec4(aP,.99999,1.);}`;
const SKY_FS = `#version 300 es
precision highp float; in vec2 vP; out vec4 o; uniform vec3 uSkyA,uSkyB; uniform vec4 uHor; uniform float uTime; uniform vec2 uDisc; uniform float uDiscR,uAsp; uniform vec3 uDiscCol;
${FS_LIGHT}
void main(){
  float k=clamp((vP.y-uHor.x)/uHor.y,0.,1.); vec3 c=mix(uSkyB,uSkyA,uInk>.5?smoothstep(.25,1.,k):sqrt(k));
  vec2 q=(vP-uDisc)*vec2(uAsp,1.); float r=length(q)/uDiscR;
  if(uInk>.5)c=mix(c,uDiscCol,1.-smoothstep(.97,1.,r)); else c=mix(c,uDiscCol,1.-smoothstep(.9,1.,r))+uDiscCol*exp(-r*.9)*(uNight>.5?.35:.3);
  if(uNight>.5){vec2 s=floor(gl_FragCoord.xy/3.);c+=step(.9985,h21(s))*.7*k;}
  float cl=vn(vec2(vP.x*2.*uAsp+uTime*.008,vP.y*9.))*.6+vn(vec2(vP.x*5.*uAsp+uTime*.012,vP.y*20.))*.4;
  if(uInk<.5)c=mix(c,mix(uSkyB,vec3(1.),uNight>.5?.04:.55),smoothstep(.52,.8,cl)*.55*(1.-k*.6));
  o=vec4(finish(c,0.,gl_FragCoord.xy),1.);
}`;

/** Gold cloud bands round the edge of the print, like flats on a stage, as on a painted screen. */
const CLOUD_VS = `${VS_COMMON} layout(location=0) in vec2 aP; layout(location=1) in vec4 iA; layout(location=2) in vec4 iB; out vec2 vP; out vec3 vW; flat out vec4 vB;
void main(){vB=vec4(iA.w,iB.x,iB.y,iB.z);vP=vec2(aP.x*iA.w*1.15,(aP.y*.5+.5)*iB.x);vW=vec3(iA.x+vP.x+sin(uTime*.07+iB.y*9.)*2.,iA.z+vP.y,-iA.y);gl_Position=uVP*vec4(vW,1.);}`;
const CLOUD_FS = `#version 300 es
precision highp float; in vec2 vP; in vec3 vW; flat in vec4 vB; out vec4 o; uniform vec3 uEye,uCloud;
${FS_LIGHT}
void main(){
  float rows=5.,rh=vB.y/rows,d=1e3; int at=int(vP.y/rh);
  for(int j=0;j<5;j++){float k=float(j),r=h21(vec2(k,vB.z*37.)),half_=vB.x*(1.-k*.17)*(.62+.38*r),cx=(h21(vec2(k+9.,vB.z*51.))-.5)*vB.x*.5;vec2 q=vec2(max(0.,abs(vP.x-cx)-half_),vP.y-(k+.5)*rh);d=min(d,length(q)-rh*.56);}
  float f=max(fwidth(d),.001); if(d>0.)discard;
  vec3 c=mix(uCloud,uCloud*vec3(.95,.87,.7),smoothstep(-rh*.55,-rh*.1,d)); float row=abs(fract(vP.y/rh)-.02)*rh; c=mix(c,uInkCol,(1.-smoothstep(f*.8,f*2.,abs(d+f)))*.7);
  o=vec4(finish(c,distance(uEye,vW)*.5,gl_FragCoord.xy),1.);
}`;
const CLOUDS = [[-60, 122, 30, 13], [44, 126, 26, 11], [-8, 131, 34, 8], [-68, 84, 22, 9], [70, 66, 24, 10], [-66, 34, 20, 8], [64, 22, 17, 7], [-60, -14, 15, 6], [59, -34, 15, 6], [-56, -62, 14, 6]];

const PUFF_VS = `${VS_COMMON}
layout(location=0) in vec2 aP; layout(location=1) in vec4 iA; layout(location=2) in vec4 iB; uniform vec3 uR,uU; out vec2 vP; flat out vec4 vB; out vec3 vW;
void main(){float a=iB.z*6.28+(iB.x==4.?uTime*2.*(iB.z-.5)*4.:0.);vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*aP;if(iB.x==4.)q.y*=.45+.5*abs(sin(uTime*3.+iB.z*30.));vP=aP;vB=vec4(iB.xyz,iA.w);vW=vec3(iA.x,iA.z,-iA.y)+(uR*q.x+uU*q.y)*iA.w*(iB.x==4.?smoothstep(12.,26.,distance(uEye,vec3(iA.x,iA.z,-iA.y))):1.);gl_Position=uVP*vec4(vW,1.);}`;
const PUFF_FS = `#version 300 es
precision highp float; in vec2 vP; flat in vec4 vB; in vec3 vW; out vec4 o; uniform vec3 uEye,uSmoke; uniform float uTime,uOnly,uLine;
${FS_LIGHT}
void main(){
  float r=length(vP),a=atan(vP.y,vP.x),k=vB.x,life=vB.y,vW2=vB.w; vec4 c; if(uOnly>.5&&k>1.5)discard;
  float lump=uInk>.5?r+.07*sin(a*4.+vB.z*20.):r+.13*sin(a*5.+vB.z*20.)+.07*sin(a*9.+vB.z*50.);
  if(k<1.5){ // smoke, dust
    vec3 base=k<.5?uSmoke:mix(uSmoke,vec3(.72,.58,.4),.6);
    if(uInk>.5){float edge=.92*(1.-smoothstep(.5,1.,life)*.95);if(uOnly>.5){if(lump>edge)discard;c=vec4(uInkCol,1.);}else{if(lump>edge-uLine/vW2)discard;c=vec4(base,1.);float curl=1.-smoothstep(uLine*.5/vW2,uLine/vW2,abs(lump-edge*.62));if(vB.z>.55&&a>.2&&a<2.6)c.rgb=mix(c.rgb,uInkCol,curl*.55);}}
    else{float s=1.-smoothstep(.15,.95,lump+vn(vP*2.5+vB.z*20.)*.25);vec3 b=base*(.72+.3*smoothstep(-.7,.6,vP.y));if(uNight>.5)b=b*(uShade*1.6+lamps(vec2(vW.x,-vW.z))*.4);c=vec4(b,s*(1.-life)*(1.-life*.3)*(k<.5?.75:.5));}
  }else if(k<2.5){float s=1.-smoothstep(.1,1.,r*(.75+.45*abs(sin(a*4.))));c=vec4(mix(vec3(1.,.55,.15),vec3(1.,.97,.75),s),uInk>.5?step(.35,s):s);}
  else if(k<3.5){c=vec4(1.,.92,.6,1.-smoothstep(.3,1.,r));}
  else if(k<4.5){if(r>.85)discard;c=vec4(uInk>.5?vec3(.95,.66,.7):vec3(1.,.78,.84),1.);}
  else if(k<5.5){float s=exp(-r*r*7.),core=exp(-r*r*50.);float f=sin(life*3.14);c=vec4(mix(vec3(.25,.75,1.),vec3(.9,1.,1.),core),(s*.55+core)*f);}
  else if(k<6.5){c=vec4(1.,.6-.3*life,.15,(1.-smoothstep(.2,1.,r))*(1.-life));}
  else{c=vec4(uInk>.5?vec3(1.,.98,.93):vec3(.85,.93,1.),(1.-smoothstep(.4,1.,r))*(1.-life));}
  c.rgb=finish(c.rgb,k<1.5?distance(uEye,vW)*.8:0.,gl_FragCoord.xy); o=vec4(c.rgb*c.a,c.a);
}`;
const STICK_VS = `${VS_COMMON}
layout(location=0) in vec2 aP; layout(location=1) in vec3 iP; layout(location=2) in vec4 iD; uniform float uPx; out float vT; flat out float vF;
void main(){vec3 a=vec3(iP.x,iP.z,-iP.y),d=vec3(iD.x,iD.z,-iD.y),v=normalize(uEye-a),s=normalize(cross(d,v));vec3 w=a-d*(1.-aP.y)*1.9+s*aP.x*max(.05,uPx*.9);vT=aP.y;vF=iD.w;gl_Position=uVP*vec4(w,1.);}`;
const STICK_FS = `#version 300 es
precision highp float; in float vT; flat in float vF; out vec4 o; uniform vec3 uInkCol; uniform float uInk,uNight;
void main(){vec3 c=uInk>.5?uInkCol:mix(vec3(.93,.9,.82),vec3(.35,.25,.18),smoothstep(.2,.35,vT));if(uNight>.5)c*=.75;if(vF>.5)c=mix(vec3(1.,.4,.1),vec3(1.,.9,.5),vT);o=vec4(c,1.);}`;

const rgb = (h: string): [number, number, number] => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
type Prog = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null };
type Batch = { vao: WebGLVertexArrayObject; n: number; buf: WebGLBuffer; count: number };
const PUFFS: Puff['kind'][] = ['smoke', 'dust', 'flash', 'spark', 'petal', 'wisp', 'ember', 'splash'];
const SIZE = 1.5; // men are drawn half again as large as life, so a phone can show them

export class GLLook implements Look {
  canvas = document.createElement('canvas');
  /** Change this and the next picture is in that style. */
  st: Style;
  private g: WebGL2RenderingContext;
  private man: Prog; private land: Prog; private sky: Prog; private cloud: Prog; private puff: Prog; private stick: Prog;
  private men = new Map<string, Batch>(); private props: { b: Batch; k: PropMesh }[] = [];
  private landVao: WebGLVertexArrayObject; private landN = 0; private quad: WebGLBuffer; private skyVao: WebGLVertexArrayObject; private cloudVao: WebGLVertexArrayObject;
  private puffVao: WebGLVertexArrayObject; private puffBuf: WebGLBuffer; private stickVao: WebGLVertexArrayObject; private stickBuf: WebGLBuffer;
  private w = 1; private h = 1; private vp = new Float32Array(16); private last = 0; private eye = [0, 0, 0]; private hor = 1; private away = 1;

  constructor(st: Style) {
    this.st = st;
    const g = this.canvas.getContext('webgl2', { antialias: true, alpha: false, stencil: true, powerPreference: 'high-performance' });
    if (!g) throw new Error('no webgl2');
    this.g = g;
    const prog = (vs: string, fs: string): Prog => {
      const p = g.createProgram()!;
      for (const [t, s] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]] as const) { const o = g.createShader(t)!; g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o) ?? 'shader'); g.attachShader(p, o); }
      g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p) ?? 'link');
      const seen = new Map<string, WebGLUniformLocation | null>();
      return { p, u: (n) => { if (!seen.has(n)) seen.set(n, g.getUniformLocation(p, n)); return seen.get(n)!; } };
    };
    this.man = prog(MAN_VS, MAN_FS); this.land = prog(LAND_VS, LAND_FS); this.sky = prog(SKY_VS, SKY_FS); this.cloud = prog(CLOUD_VS, CLOUD_FS); this.puff = prog(PUFF_VS, PUFF_FS); this.stick = prog(STICK_VS, STICK_FS);
    this.quad = this.buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
    for (const k of KINDS) for (const who of [0, 1, 2]) this.men.set(k + who, this.batch(soldier(k, who === 2))); // 0 you, 1 them, 2 them as the dead
    const groups = new Map<PropMesh, number[]>();
    for (const p of PROPS) { const l = groups.get(p.kind) ?? []; l.push(p.x, p.y, height(p.x, p.y), p.f, 0, 0, 0, 0, 0, p.side ?? 0, p.v, p.s); groups.set(p.kind, l); }
    groups.set('castle', [8, 150, height(8, 150) + 3, -Math.PI / 2, 0, 0, 0, 0, 0, 1, 0.5, 1.15]);
    groups.set('fuji', [-105, 760, -4, 0, 0, 0, 0, 0, 0, 0, 0.5, 1.05]);
    for (const [k, l] of groups) { const b = this.batch(thing(k)); g.bindBuffer(g.ARRAY_BUFFER, b.buf); g.bufferData(g.ARRAY_BUFFER, new Float32Array(l), g.STATIC_DRAW); b.count = l.length / 12; this.props.push({ b, k }); }

    // ---- the ground, finer where the fighting is
    const xs: number[] = [], ys: number[] = [], v: number[] = [], ix: number[] = [];
    for (let x = -230; x <= 230; x += Math.abs(x) < 66 ? 2 : 6) xs.push(x);
    for (let y = -150; y <= 300; y += y > -92 && y < 104 ? 2 : 6) ys.push(y);
    for (const y of ys) for (const x of xs) { const e = 0.8, a = (height(x - e, y) - height(x + e, y)) / (2 * e), b = (height(x, y - e) - height(x, y + e)) / (2 * e), l = Math.hypot(a, b, 1); v.push(x, y, height(x, y), a / l, b / l, 1 / l); }
    for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) { const a = j * xs.length + i, b = a + xs.length; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    this.landVao = g.createVertexArray()!; g.bindVertexArray(this.landVao); this.buffer(new Float32Array(v)); this.attr(0, 3, 24, 0); this.attr(1, 3, 24, 12);
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint32Array(ix), g.STATIC_DRAW); this.landN = ix.length;
    this.skyVao = g.createVertexArray()!; g.bindVertexArray(this.skyVao); g.bindBuffer(g.ARRAY_BUFFER, this.quad); this.attr(0, 2, 8, 0);
    this.cloudVao = g.createVertexArray()!; g.bindVertexArray(this.cloudVao); g.bindBuffer(g.ARRAY_BUFFER, this.quad); this.attr(0, 2, 8, 0); this.buffer(new Float32Array(CLOUDS.flatMap(([x, y, w, h], i) => [x, y, height(x, y) + 1, w, h, hash(i, 5), 0, 0]))); this.attr(1, 4, 32, 0, 1); this.attr(2, 4, 32, 16, 1);
    this.puffVao = g.createVertexArray()!; g.bindVertexArray(this.puffVao); g.bindBuffer(g.ARRAY_BUFFER, this.quad); this.attr(0, 2, 8, 0); this.puffBuf = this.buffer(new Float32Array(8)); this.attr(1, 4, 32, 0, 1); this.attr(2, 4, 32, 16, 1);
    this.stickVao = g.createVertexArray()!; g.bindVertexArray(this.stickVao); this.buffer(new Float32Array([-1, 0, 1, 0, -1, 1, 1, 1])); this.attr(0, 2, 8, 0); this.stickBuf = this.buffer(new Float32Array(7)); this.attr(1, 3, 28, 0, 1); this.attr(2, 4, 28, 12, 1);
    g.bindVertexArray(null);
  }
  private buffer(d: Float32Array): WebGLBuffer { const g = this.g, b = g.createBuffer()!; g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, d, g.STATIC_DRAW); return b; }
  private attr(i: number, n: number, stride: number, off: number, per = 0): void { const g = this.g; g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, stride, off); if (per) g.vertexAttribDivisor(i, per); }
  private batch(m: Mesh): Batch {
    const g = this.g, vao = g.createVertexArray()!; g.bindVertexArray(vao);
    this.buffer(new Float32Array(m.data)); [3, 3, 3, 3, 2].reduce((o, n, i) => (this.attr(i, n, 56, o * 4), o + n), 0);
    const buf = this.buffer(new Float32Array(12)); for (let i = 0; i < 3; i++) this.attr(5 + i, 4, 48, i * 16, 1);
    return { vao, n: m.count, buf, count: 0 };
  }
  resize(w: number, h: number, dpr: number): void { this.w = w; this.h = h; const d = Math.min(dpr, 2); this.canvas.width = Math.round(w * d); this.canvas.height = Math.round(h * d); }

  /** Closer means lower: near the men you see the horizon, far out you see the plan. */
  private look(cam: Cam): number {
    const tall = this.h > this.w, k = smooth(18, 74, cam.span), pitch = lerp(0.15, 0.43, k), fy = tall ? 0.78 : 0.5, asp = this.w / this.h;
    const across = tall ? 2 * Math.tan(fy / 2) * asp : 2 * Math.tan(fy / 2), D = cam.span / across, h = height(cam.x, cam.y) + 1.5;
    const eye = [cam.x, h + Math.sin(pitch) * D, -(cam.y - Math.cos(pitch) * D)];
    eye[1] = Math.max(eye[1], height(cam.x, -eye[2]) + 3);
    const at = [cam.x, h, -cam.y], z = [eye[0] - at[0], eye[1] - at[1], eye[2] - at[2]], l = Math.hypot(...z); z.forEach((v, i) => (z[i] = v / l));
    const x = [z[2], 0, -z[0]], xl = Math.hypot(...x); x.forEach((v, i) => (x[i] = v / xl)); // up × z
    const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], f = 1 / Math.tan(fy / 2), n = 1, F = 1400;
    const V = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -(x[0] * eye[0] + x[1] * eye[1] + x[2] * eye[2]), -(y[0] * eye[0] + y[1] * eye[1] + y[2] * eye[2]), -(z[0] * eye[0] + z[1] * eye[1] + z[2] * eye[2]), 1];
    const P = [f / asp, 0, 0, 0, 0, f, 0, 0, 0, tall ? 0.3 : 0.12, -(F + n) / (F - n), -1, 0, 0, (-2 * F * n) / (F - n), 0]; // the 0.3 sets the picture a little low, to leave room for sky
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k2 = 0; k2 < 4; k2++) s += P[k2 * 4 + r] * V[c * 4 + k2]; this.vp[c * 4 + r] = s; }
    this.away = D; this.eye = eye; this.right = x; this.up = y;
    this.hor = this.clip(cam.x, 16, -300)[1]; // where the land ends
    return cam.span / Math.min(this.w, this.h);
  }
  private right = [1, 0, 0]; private up = [0, 1, 0];
  private clip(x: number, y: number, z: number): [number, number, number] { const m = this.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, w]; }
  project(x: number, y: number, h: number): [number, number] { const [a, b, w] = this.clip(x, h, -y); return w > 0 ? [(a * 0.5 + 0.5) * this.w, (0.5 - b * 0.5) * this.h] : [-999, -999]; }

  private common(p: Prog, time: number): void {
    const g = this.g, s = this.st, u = p.u, [a, b, c] = s.sun, l = Math.hypot(a, b, c);
    g.useProgram(p.p);
    g.uniformMatrix4fv(u('uVP'), false, this.vp); g.uniform3fv(u('uEye'), this.eye); g.uniform1f(u('uTime'), time);
    g.uniform3f(u('uSun'), a / l, b / l, c / l); g.uniform3fv(u('uSunCol'), rgb(s.sunCol).map((v) => v * (s.night ? 1 : 1.18))); g.uniform3fv(u('uShade'), rgb(s.shade)); g.uniform3fv(u('uFog'), rgb(s.fog)); g.uniform2fv(u('uFogAt'), s.fogAt);
    g.uniform2f(u('uRes'), this.canvas.width, this.canvas.height); g.uniform1f(u('uInk'), s.ink ? 1 : 0); g.uniform1f(u('uNight'), s.night ? 1 : 0); g.uniform3fv(u('uInkCol'), rgb('#2b2433'));
    if (s.night) { g.uniform4fv(u('uLamp'), this.lamps); g.uniform3fv(u('uLampCol'), [1.5, 0.8, 0.32, 0.14, 0.75, 1.0]); }
  }
  private lamps = new Float32Array(48);

  draw(sim: Sim, fx: Fx, cam: Cam, time: number): void {
    const g = this.g, s = this.st, dt = clamp(time - this.last, 0, 0.05); this.last = time;
    const px = this.look(cam); // metres per CSS pixel
    if (s.night) { this.lamps.fill(0); sim.units.filter((u) => u.state !== 'gone' && u.men.length).slice(0, 10).forEach((u, i) => this.lamps.set([u.cx, u.cy, u.side ? 13 : 12, u.side], i * 4)); this.lamps.set([-30, -47, 9, 0, 31, -47, 9, 0], 40); for (let i = 0; i < 12; i++) if (!this.lamps[i * 4 + 2]) this.lamps.set([9999, 9999, 1, 0], i * 4); }

    // ---- who stands where. Nobody right in front of the eye: they'd hide the fight
    const clear = Math.max(11, this.away * 0.36) ** 2;
    const data = new Map<string, number[]>(); for (const k of this.men.keys()) data.set(k, []);
    const who = (side: number) => (side && s.night ? 2 : side);
    for (const u of sim.units) if (u.state !== 'gone') { const l = data.get(u.kind + who(u.side))!; for (const m of u.men) { const p = pose(m, dt); if ((m.x - this.eye[0]) ** 2 + (m.y + this.eye[2]) ** 2 + (this.eye[1] - height(m.x, m.y) - 3) ** 2 < clear) continue; l.push(m.x, m.y, height(m.x, m.y), m.f, m.walk, p.stride, p.level, p.hit, 0, u.side, hash(m.id), 1 + (hash(m.id, 3) - 0.5) * 0.1); } }
    for (const f of sim.fallen) data.get(f.kind + who(f.side))!.push(f.x, f.y, height(f.x, f.y), f.f, 0, 0, f.kind === 'yari' ? 1 : 0.2, 0, clamp((sim.time - f.t) * 2.6, 0.02, 1), f.side, hash(f.id), 1);
    for (const [k, l] of data) { const b = this.men.get(k)!; b.count = l.length / 12; if (l.length) { g.bindBuffer(g.ARRAY_BUFFER, b.buf); g.bufferData(g.ARRAY_BUFFER, new Float32Array(l), g.DYNAMIC_DRAW); } }

    g.viewport(0, 0, this.canvas.width, this.canvas.height); g.clearColor(0, 0, 0, 1); g.clearStencil(0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT | g.STENCIL_BUFFER_BIT);
    g.disable(g.BLEND); g.disable(g.CULL_FACE); g.enable(g.DEPTH_TEST); g.depthMask(true);
    // ---- sky
    this.common(this.sky, time); const S = this.sky.u, asp = this.w / this.h;
    g.uniform3fv(S('uSkyA'), rgb(s.sky[0])); g.uniform3fv(S('uSkyB'), rgb(s.sky[1])); g.uniform4f(S('uHor'), this.hor, Math.max(0.25, 1 - this.hor), 0, 0); g.uniform1f(S('uAsp'), asp);
    g.uniform2f(S('uDisc'), 0.55, Math.min(0.72, this.hor + (s.ink ? 0.24 : 0.34))); g.uniform1f(S('uDiscR'), s.ink ? 0.13 : 0.07); g.uniform3fv(S('uDiscCol'), rgb(s.ink ? '#d8432e' : s.night ? '#f4f0d8' : '#fff4cf'));
    g.depthMask(false); g.bindVertexArray(this.skyVao); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); g.depthMask(true);
    // ---- ground
    this.common(this.land, time); g.uniform3fv(this.land.u('uG'), s.ground.flatMap(rgb)); g.bindVertexArray(this.landVao); g.drawElements(g.TRIANGLES, this.landN, g.UNSIGNED_INT, 0);

    // ---- figures: shadows once each, then the outline, then the colour
    this.common(this.man, time); const M = this.man.u, [sx, sy, sz] = s.sun;
    g.uniform3fv(M('uClan'), s.clan.flatMap(rgb)); g.uniform3fv(M('uLeaf'), rgb(s.leaf));
    const each = (shade: boolean) => {
      for (const [k, b] of this.men) if (b.count) {
        const kind = k.slice(0, -1) as Kind;
        g.uniform1f(M('uScale'), SIZE); g.uniform4fv(M('uMove'), MOVES[kind]); g.uniform3fv(M('uPivot'), kind === 'oni' ? [0.98, 1.6, 0.5] : STATS[kind].horse ? [0.36, 1.75, 0.36] : [0.2, 1.15, 0.36]);
        g.bindVertexArray(b.vao); g.drawArraysInstanced(g.TRIANGLES, 0, b.n, b.count);
      }
      g.uniform1f(M('uScale'), 1);
      for (const { b, k } of this.props) if (!(shade && (k === 'castle' || k === 'fuji'))) { g.uniform4f(M('uMove'), 0, 0, 0, 1); g.bindVertexArray(b.vao); g.drawArraysInstanced(g.TRIANGLES, 0, b.n, b.count); }
    };
    g.uniform1f(M('uHull'), 0); g.uniform4f(M('uCast'), -sx / sy, -sz / sy, 0, 1); g.uniform1i(M('uPass'), 2); const sh = rgb(s.shadow); g.uniform4f(M('uShadowCol'), sh[0], sh[1], sh[2], s.dark);
    g.enable(g.STENCIL_TEST); g.stencilFunc(g.EQUAL, 0, 255); g.stencilOp(g.KEEP, g.KEEP, g.INCR); g.enable(g.BLEND); g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA); g.depthMask(false);
    each(true);
    g.disable(g.STENCIL_TEST); g.disable(g.BLEND); g.depthMask(true); g.uniform4f(M('uCast'), 0, 0, 0, 0);
    if (s.ink) { g.uniform1i(M('uPass'), 1); g.uniform1f(M('uHull'), clamp(px * 0.6, 0.016, 0.085)); g.enable(g.CULL_FACE); g.cullFace(g.FRONT); g.frontFace(g.CW); each(false); g.disable(g.CULL_FACE); g.uniform1f(M('uHull'), 0); }
    g.uniform1i(M('uPass'), 0); each(false);

    // ---- arrows in the air
    const a: number[] = [];
    for (const q of sim.shots) { const k = q.t / q.T, up = 4 * k * (1 - k) * q.T * q.T * 2.6, vx = (q.x1 - q.x0) / q.T, vy = (q.y1 - q.y0) / q.T, vh = (q.h1 - q.h0) / q.T + 4 * (1 - 2 * k) * q.T * 2.6, l = Math.hypot(vx, vy, vh) || 1; a.push(q.x0 + (q.x1 - q.x0) * k, q.y0 + (q.y1 - q.y0) * k, q.h0 + (q.h1 - q.h0) * k + up, vx / l, vy / l, vh / l, q.fire ? 1 : 0); }
    if (a.length) { this.common(this.stick, time); g.uniform1f(this.stick.u('uPx'), px); g.bindVertexArray(this.stickVao); g.bindBuffer(g.ARRAY_BUFFER, this.stickBuf); g.bufferData(g.ARRAY_BUFFER, new Float32Array(a), g.DYNAMIC_DRAW); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, a.length / 7); }
    if (s.ink) { this.common(this.cloud, time); g.uniform3fv(this.cloud.u('uCloud'), rgb('#f3dfae')); g.bindVertexArray(this.cloudVao); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, CLOUDS.length); }
    // ---- smoke, far to near
    const p: number[] = [];
    for (const q of [...fx.puffs].sort((m, n) => n.y - m.y)) p.push(q.x, q.y, q.h, q.size * (q.kind === 'smoke' ? 1.15 * (s.ink ? lerp(0.5, 1, smooth(18, 60, cam.span)) : 1) : 1), PUFFS.indexOf(q.kind), q.t / q.T, q.seed, 0);
    if (p.length) { this.common(this.puff, time); const U = this.puff.u; g.uniform3fv(U('uR'), this.right); g.uniform3fv(U('uU'), this.up); g.uniform3fv(U('uSmoke'), rgb(s.ink ? '#fbf3e0' : '#f2ece2')); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.depthMask(false); g.bindVertexArray(this.puffVao); g.bindBuffer(g.ARRAY_BUFFER, this.puffBuf); g.bufferData(g.ARRAY_BUFFER, new Float32Array(p), g.DYNAMIC_DRAW); g.uniform1f(U('uLine'), Math.max(0.05, px * 1.1)); for (const only of s.ink ? [1, 0] : [0]) { g.uniform1f(U('uOnly'), only); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, p.length / 8); } g.depthMask(true); g.disable(g.BLEND); }
    g.bindVertexArray(null);
  }
}
/** How each weapon moves: tilt when lowered, tilt in a blow, thrust in a blow, share of men with a flag. */
const MOVES: Record<Kind, [number, number, number, number]> = {
  yari: [1.38, 0, 0.9, 0.3], katana: [0.55, 1.35, 0.25, 0.4], bow: [-0.12, 0.12, 0, 0.2], teppo: [1.42, -0.22, -0.1, 0.2], cav: [1.25, 0.1, 0.8, 0.6], general: [1.1, 0.4, 0.6, 1], oni: [0.35, 1.5, 0.4, 0],
};
export const EDGE = FIELD;

export const STYLES: Record<'print' | 'diorama' | 'yokai', Style> = {
  print: {
    ink: true, night: false, clan: ['#2f5d8c', '#cf4630'],
    ground: ['#d9d9a0', '#b9c78a', '#ecdfb0', '#ead6a6', '#efe0b8', '#3f7fa6', '#e8efe4'],
    sky: ['#2f5f8f', '#f0e2c0'], fog: '#e9dcba', fogAt: [150, 420], sunCol: '#ffffff', shade: '#b9a9a8', shadow: '#4a4458', dark: 0.26, sun: [-0.55, 0.9, -0.1], leaf: '#ffffff',
  },
  diorama: {
    ink: false, night: false, clan: ['#2f62b8', '#c8372c'],
    ground: ['#94b552', '#5f8f45', '#cdb964', '#c39a67', '#dcc290', '#3b86a0', '#d9f0ea'],
    sky: ['#6fb1dc', '#ffe2b4'], fog: '#f1d9b0', fogAt: [130, 430], sunCol: '#fff0cc', shade: '#6d78a4', shadow: '#26305a', dark: 0.42, sun: [-0.8, 0.75, 0.05], leaf: '#ffffff',
  },
  yokai: {
    ink: false, night: true, clan: ['#3f7fd0', '#6a3f8c'],
    ground: ['#4f7a70', '#33585f', '#5f7f68', '#6b6a70', '#6f7f84', '#173f5e', '#8fd0e6'],
    sky: ['#0d1638', '#5a5f9c'], fog: '#36457c', fogAt: [120, 460], sunCol: '#93a9dd', shade: '#2f3b72', shadow: '#060a22', dark: 0.5, sun: [0.6, 0.8, 0.25], leaf: '#7fb0a8',
  },
};
