// The three looks with depth share one WebGL renderer: a style is a set of colours and whether it's inked.
import { FIELD, GLSL_LAND, type Land, type PropKind, type Season, type Sky, ground, height, land } from '../land.ts';
import { STATS, type Kind } from '../units.ts';
import { STEP, type Sim } from '../sim.ts';
import type { Fx, Puff } from './fx.ts';
import { type Cam, type Look, falling, pose, holds } from './look.ts';
import { type Cast, type Mesh, soldier, thing } from './models.ts';
import { type Pt, clamp, hash, lerp, smooth } from '../util.ts';

export type Style = {
  ink: boolean; night: boolean;
  clan: [string, string];
  /** Grass light, grass dark, dry grass, road, sand, water, water shine. */
  ground: [string, string, string, string, string, string, string];
  sky: [string, string]; fog: string; fogAt: [number, number];
  sunCol: string; shade: string; shadow: string; dark: number; sun: [number, number, number];
  /** Colours laid over trees, so pines can be teal at night and flat in print. */
  leaf: string;
  /** What drifts through the air: petals, leaves, snow. */
  petal?: string;
};

const VS_COMMON = `#version 300 es
precision highp float;
uniform mat4 uVP; uniform vec3 uEye; uniform float uTime;
`;
const FS_LIGHT = `
uniform vec3 uSun,uSunCol,uShade,uFog,uInkCol; uniform vec2 uFogAt,uRes; uniform float uInk,uNight,uMist; uniform vec4 uLamp[12]; uniform vec3 uLampCol[2],uFire[5];
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec3 lamps(vec2 p){vec3 s=vec3(0);for(int i=0;i<12;i++){vec4 l=uLamp[i];float d=length(p-l.xy);s+=uLampCol[int(l.w)]*exp(-d*d/(l.z*l.z));}return s*uNight;}
vec3 lit(vec3 c,vec3 n,vec2 p,float glow){
  float l=dot(n,uSun);
  if(uInk>.5){c*=mix(vec3(1),uShade,1.-smoothstep(-.12,-.02,l));
    // firelight, cut in two blocks like everything else, on whatever faces the fire
    for(int i=0;i<5;i++){vec3 f=uFire[i];if(f.z<=0.)break;vec2 v=f.xy-p;float d=length(v);if(d<f.z){float k=step(.12,dot(n,normalize(vec3(v.x,1.1,-v.y))))*(d<f.z*.6?.8:.42);c=mix(c,c*vec3(1.3,1.08,.72)+vec3(.13,.06,0.),k);}}}
  else{float k=smoothstep(-.35,.95,l);c=c*(mix(uShade,uSunCol,k)+lamps(p)*(.75+.35*n.y));}
  return c;
}
// in fog you only see what's near your own men: the rest goes to paper, in steps, as a printer would do it
vec3 murk(vec3 c,vec2 p){if(uMist<.5)return c;float d=1e3;for(int i=0;i<12;i++){vec4 l=uLamp[i];if(l.z<=0.)break;d=min(d,length(p-l.xy));}float k=smoothstep(30.,54.,d+(vn(p*.07)-.5)*18.);if(uInk>.5)k=floor(k*3.+.5)/3.;return mix(c,uFog,k*.93);}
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
layout(location=5) in vec4 iA; layout(location=6) in vec4 iB; layout(location=7) in vec4 iC;layout(location=8) in vec4 iD;
uniform vec3 uClan[3]; uniform vec4 uMove; uniform vec3 uPivot,uBody; uniform float uHull,uScale,uClear; uniform vec4 uCast; uniform vec3 uLeaf;
out vec3 vC,vN,vW; out float vGlow;
void tip(inout vec3 v,float a){float c=cos(a),s=sin(a);v.yz=vec2(v.y*c-v.z*s,v.y*s+v.z*c);}
void spin(inout vec3 v,float a){float c=cos(a),s=sin(a);v.xz=vec2(v.x*c+v.z*s,v.z*c-v.x*s);}
void roll(inout vec3 v,float a){float c=cos(a),s=sin(a);v.xy=vec2(v.x*c-v.y*s,v.x*s+v.y*c);}
// iA place and heading; iB step, stride, weapon level, blow; iC fallen, side, seed, size; iD lean, twist, kneel, cheer
void main(){
  vec3 p=aP,n=aN,o=aO; int part=int(aK.y+.5); float big=uScale,ph=iB.x,st=iB.y,kneel=iD.z,seed=iC.z,up=0.;
  float hip=uBody.x,mount=uBody.y,g=mount*smoothstep(.55,.95,st); // on a horse: 0 trot, 1 gallop
  if(part==1||part==2){ // legs: the knee folds as the leg swings forward
    float d=part==1?1.:-1.,hy=uBody.z,ky=hy*.53,a=d*sin(ph)*st*.8,kn=max(0.,-d*cos(ph))*st*1.25;
    if(part==1){a-=1.3*kneel;kn+=1.3*kneel;}else kn+=1.45*kneel;
    if(p.y<ky+.02){p.y-=ky;tip(p,kn);tip(n,kn);tip(o,kn);p.y+=ky;}
    p.y-=hy;tip(p,a);tip(n,a);tip(o,a);p.y+=hy;
  }
  else if(part==3){float a=iB.z*uMove.x+iB.w*uMove.y;p-=uPivot;tip(p,a);tip(n,a);tip(o,a);p+=uPivot;p.z+=iB.w*uMove.z;p.y+=iD.w*(.35+.25*sin(uTime*9.+seed*6.));up=1.;}
  else if(part==4){if(fract(seed*7.31)>uMove.w)p=vec3(0.,1.2,0.);else{p.z+=sin(uTime*7.+seed*40.+p.x*7.)*.16*p.x-st*.5*p.x;p.x*=1.-.25*st;}up=1.;}
  else if(part>=5&&part<=8){
    float q=part==5?ph:part==6?ph+mix(3.14,.6,g):part==7?ph+mix(3.14,2.7,g):ph+mix(6.28,3.3,g),a=sin(q)*st*mix(.55,.85,g),kn=max(0.,-cos(q))*st*1.3;
    if(p.y<.52){p.y-=.5;tip(p,kn);tip(n,kn);tip(o,kn);p.y+=.5;}
    p.y-=1.05;tip(p,a);tip(n,a);tip(o,a);p.y+=1.05;
  }
  else if(part==9){p.x+=sin(uTime*1.3+seed*20.+p.y)*.05*p.y*.3;p.z+=sin(uTime*2.1+p.x*2.+seed*9.)*.06*step(.05,p.x);}
  if(hip>0.){ // everybody but the scenery
    float w=part==0?smoothstep(hip-.12,hip+.3,p.y)*(mount>.5?step(p.z,.58)*step(-.6,p.z):1.):up;
    if(mount>.5&&part==0&&p.z>.55&&p.y>1.05){float a=(.13*sin(ph+1.)*st+.05*sin(uTime*.9+seed*30.)*(1.-st)+.12*st)*smoothstep(.55,.95,p.z);p-=vec3(0.,1.25,.6);tip(p,a);tip(n,a);tip(o,a);p+=vec3(0.,1.25,.6);}
    p.y-=hip;spin(p,-iD.y*w);spin(n,-iD.y*w);spin(o,-iD.y*w);tip(p,iD.x*w);tip(n,iD.x*w);tip(o,iD.x*w);p.y+=hip;
    p.y+=w*.012*sin(uTime*2.+seed*50.);
    if(mount<.5){p.y-=.4*kneel*(hip/.88);p.z+=max(0.,iB.w)*.22;p.y+=abs(cos(ph))*st*.09;}
    else{float a=sin(ph+2.)*st*(.03+.07*g);tip(p,a);tip(n,a);tip(o,a);p.y+=st*(.04+.16*g)*abs(sin(ph*.5+.6));}
    p.y+=iD.w*.28*abs(sin(uTime*7.+seed*9.));
    if(iC.x>0.){
      if(mount>.5){float a=iC.x*(seed>.45?1.5:-1.5);roll(p,a);roll(n,a);roll(o,a);p.y+=.3*iC.x;}
      else{float a=iC.x*(seed>.45?1.45:-1.45);tip(p,a);tip(n,a);tip(o,a);p.y+=.18*iC.x;}
    }
  }
  if(iC.w>0.)big*=iC.w;
  if(hip<=0.)big*=smoothstep(uClear*.62,uClear*.86,distance(uEye.xz,vec2(iA.x,-iA.y))); // trees bow out of the way of the eye
  vec2 fw=vec2(cos(iA.w),sin(iA.w)),rt=vec2(fw.y,-fw.x);
  vec3 q=vec3(rt.x*p.x+fw.x*p.z,p.y,-(rt.y*p.x+fw.y*p.z))*big;
  vN=vec3(rt.x*n.x+fw.x*n.z,n.y,-(rt.y*n.x+fw.y*n.z));
  vec3 e=vec3(rt.x*o.x+fw.x*o.z,o.y,-(rt.y*o.x+fw.y*o.z));
  vec3 w=vec3(iA.x,iA.z,-iA.y)+q+e*uHull*(.82+.4*fract(sin(dot(aP,vec3(17.3,9.1,23.7))+floor(uTime*7.)+seed*9.)*91.7));
  if(uCast.w>.5){w.x+=uCast.x*max(0.,q.y);w.z+=uCast.y*max(0.,q.y);w.y=iA.z+.07+.02*q.y;}
  int k=int(aK.x+.5);vec3 clan=uClan[int(iC.y+.5)];
  vC=k==1?clan:k==2?clan*.62:k==3?mix(clan,vec3(1.,.95,.85),.35):aC; vGlow=k==4?1.:0.;
  if(part==9&&k==0)vC*=uLeaf;
  vC*=.93+.14*fract(iC.z*13.7); if(hip>0.)vC=mix(vC,vec3(.66,.62,.52),.55*smoothstep(.8,1.,iC.x)); // the dead fade into the paper
  vW=w; gl_Position=uVP*vec4(w,1.);
}`;
const MAN_FS = `#version 300 es
precision highp float; in vec3 vC,vN,vW; in float vGlow; out vec4 o; uniform vec3 uEye; uniform int uPass; uniform vec4 uShadowCol; uniform float uHaze;
${FS_LIGHT}
void main(){
  if(uPass==2){o=uShadowCol;return;}
  float d=distance(uEye,vW)*uHaze;
  vec2 at=vec2(vW.x,-vW.z); if(uPass==1){o=vec4(finish(murk(uInkCol,at),d,gl_FragCoord.xy),1.);return;}
  vec3 n=normalize(vN),c=vGlow>.5?vC*(1.+.5*uNight):lit(vC,n,vec2(vW.x,-vW.z),0.);
  if(uInk<.5){vec3 v=normalize(uEye-vW);c+=uSunCol*vC*pow(1.-max(0.,dot(n,v)),3.)*.35;}
  if(d>620.){vec3 m=finish(c,0.,gl_FragCoord.xy),b=finish(uFog,0.,gl_FragCoord.xy);if(uMist>.5)m=mix(m,b,.72);o=vec4(mix(mix(m,b,uInk>.5?.12:.35),b,smoothstep(46.,2.,vW.y)),1.);return;}
  o=vec4(finish(murk(c,at),d,gl_FragCoord.xy),1.);
}`;

const LAND_VS = `${VS_COMMON}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; out vec3 vW,vN; void main(){vW=vec3(aP.x,aP.z,-aP.y);vN=vec3(aN.x,aN.z,-aN.y);gl_Position=uVP*vec4(vW,1.);}`;
const LAND_FS = `#version 300 es
precision highp float; in vec3 vW,vN; out vec4 o; uniform vec3 uEye; uniform vec3 uG[7]; uniform float uTime,uTilt;
${FS_LIGHT}${GLSL_LAND}
float line(float v,float w){float f=fwidth(v);return 1.-smoothstep(w*f,(w+1.)*f,abs(v));}
void main(){
  vec2 p=vec2(vW.x,-vW.z); vec3 n=normalize(vN); float d=distance(uEye,vW);
  float big=vn(p*.045+uOff)*.65+vn(p*.13+9.+uOff)*.35, sd=streamD(p)+(vn(p*.5)-.5)*1.1-(uWide-3.4), rd=roadD(p)+(vn(p*.7+3.)-.5)*1.; vec3 c;
  if(uInk>.5){
    c=big>.62?uG[2]:big>.4?uG[0]:uG[1];
    c=mix(c,mix(uG[0],uG[1],.5),smoothstep(60.,130.,d)*.3);
    c=mix(c,uG[3],1.-smoothstep(2.1,2.3,rd));
    float ink=max(line(big-.62,.5),line(big-.4,.5))*.35;
    // tufts of grass, three strokes of the brush
    vec2 g=p/vec2(3.4,2.6),id=floor(g),f=fract(g)-.5;float r=h21(id);
    if(r>.62&&rd>3.&&sd>5.){f+=vec2(r-.8,h21(id+3.)-.5)*.5;for(int i=-1;i<=1;i++){float a=float(i)*.09;float t=(f.y+.16)/.3;float x=f.x-a*(.6+t*1.4);if(t>0.&&t<1.)ink=max(ink,(1.-smoothstep(.012*(1.2-t),.03*(1.2-t)+.006,abs(x)))*.75);}}
    float hl=vW.y/1.5; if(vW.y>1.&&n.y<.985)ink=max(ink,line(fract(hl)-.5,.4)*.45*smoothstep(.985,.95,n.y)*smoothstep(.45,.6,vn(p*.16+40.)));
    // from above it's a map: the high ground is paler, with bolder lines round it
    if(uTilt>0.){float e=vW.y/1.75;c=mix(c,mix(uG[2],vec3(1.,.98,.92),.35),clamp(vW.y/8.,0.,1.)*.62*uTilt);if(vW.y>.9)ink=max(ink,line(fract(e)-.5,.7)*.6*uTilt);}
    ink*=1.-smoothstep(90.,200.,d*(1.-.55*uTilt));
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
  o=vec4(finish(murk(c,p),d,gl_FragCoord.xy),1.);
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
const CLOUD_VS = `${VS_COMMON} layout(location=0) in vec2 aP; layout(location=1) in vec4 iA; layout(location=2) in vec4 iB; uniform float uTilt; out vec2 vP; out vec3 vW; flat out vec4 vB;
void main(){vB=vec4(iA.w,iB.x,iB.y,iB.z);vP=vec2(aP.x*iA.w*1.15,(aP.y*.5+.5)*iB.x);vW=vec3(iA.x+vP.x+sin(uTime*.07+iB.y*9.)*2.,iA.z+vP.y*(1.-uTilt)+9.*uTilt,-iA.y-vP.y*uTilt);gl_Position=uVP*vec4(vW,1.);}`;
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
void main(){float a=(iB.x==8.?iB.w:iB.z*6.28)+(iB.x==4.?uTime*2.*(iB.z-.5)*4.:0.);vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*aP;if(iB.x==4.)q.y*=.45+.5*abs(sin(uTime*3.+iB.z*30.));vP=aP;vB=vec4(iB.xyz,iA.w);vW=vec3(iA.x,iA.z,-iA.y)+(uR*q.x+uU*q.y)*iA.w*(iB.x==4.?smoothstep(12.,26.,distance(uEye,vec3(iA.x,iA.z,-iA.y))):1.);gl_Position=uVP*vec4(vW,1.);}`;
const PUFF_FS = `#version 300 es
precision highp float; in vec2 vP; flat in vec4 vB; in vec3 vW; out vec4 o; uniform vec3 uEye,uSmoke; uniform vec3 uPetal; uniform float uTime,uOnly,uLine;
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
  else if(k<4.5){if(r>.85)discard;c=vec4(uInk>.5?uPetal:vec3(1.,.78,.84),1.);}
  else if(k<5.5){float s=exp(-r*r*7.),core=exp(-r*r*50.);float f=sin(life*3.14);c=vec4(mix(vec3(.25,.75,1.),vec3(.9,1.,1.),core),(s*.55+core)*f);}
  else if(k>7.5&&k<8.5){ // a stroke of the blade
    float in_=length(vP-vec2(.34,0.)),e=min(.96-r,in_-.86);if(e<0.||vP.x>.55-life*.9)discard;c=vec4(uInk>.5&&e<uLine*.8/vW2?uInkCol:vec3(1.,.98,.92),uInk>.5?1.:1.-life);}
  else if(k>8.5){if(r>.8)discard;c=vec4(uInk>.5?uInkCol:vec3(.35,.08,.1),1.);}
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

/** Rain, the way Hiroshige cut it: thin dark lines over everything, falling in two directions. */
const RAIN_VS = `#version 300 es
layout(location=0) in vec2 aP; uniform float uTime,uAsp,uWidth;
void main(){float i=float(gl_InstanceID),a=fract(sin(i*12.9898)*43758.5453),b=fract(sin(i*78.233)*12543.123),k=uTime*(1.5+b)+a*7.,l=.07+.11*b;vec2 d=vec2(mod(i,2.)<.5?-.11:-.19,-1.);
vec2 p=vec2(fract(a*13.7+floor(k)*.377)*(2.5*uAsp)-1.15*uAsp,1.5-fract(k)*3.)+d*l*aP.y+vec2(aP.x*uWidth*(.6+b),0.);gl_Position=vec4(p.x/uAsp,p.y,0.,1.);}`;
const RAIN_FS = `#version 300 es
precision mediump float; out vec4 o; uniform vec4 uCol; void main(){o=uCol;}`;

const rgb = (h: string): [number, number, number] => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
type Prog = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null };
type Shape = { vao: WebGLVertexArrayObject; n: number; buf?: WebGLBuffer };
/** One kind of thing drawn many times: every copy is F numbers in `data`. `far` has fewer corners. */
type Batch = { near: Shape; far: Shape; buf: WebGLBuffer; data: Float32Array; count: number };
const F = 16;
const PUFFS: Puff['kind'][] = ['smoke', 'dust', 'flash', 'spark', 'petal', 'wisp', 'ember', 'splash', 'slash', 'blot'];
const SIZE = 1.5; // men are drawn half again as large as life, so a phone can show them

export class GLLook implements Look {
  canvas = document.createElement('canvas');
  /** Change this and the next picture is in that style. */
  st: Style;
  private g: WebGL2RenderingContext;
  private man: Prog; private land: Prog; private sky: Prog; private cloud: Prog; private puff: Prog; private stick: Prog; private rain: Prog; private boards: Batch;
  /** Who fills the ranks on your side and on theirs. */
  cast: [Cast, Cast] = ['samurai', 'samurai'];
  /** Picture points for each point on the page: less is faster. */
  sharp = 3;
  /** For slow phones: simple figures at every distance, and no shadows. */
  plain = false;
  private men = new Map<string, Batch & { kind: Kind }>(); private props: { b: Batch; k: PropKind; all: Float32Array }[] = [];
  private landVao: WebGLVertexArrayObject | null = null; private landN = 0; private quad: WebGLBuffer; private skyVao: WebGLVertexArrayObject; private cloudVao: WebGLVertexArrayObject;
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
    this.man = prog(MAN_VS, MAN_FS); this.land = prog(LAND_VS, LAND_FS); this.sky = prog(SKY_VS, SKY_FS); this.cloud = prog(CLOUD_VS, CLOUD_FS); this.puff = prog(PUFF_VS, PUFF_FS); this.stick = prog(STICK_VS, STICK_FS); this.rain = prog(RAIN_VS, RAIN_FS); this.boards = this.batch(thing('board'), null, 256);
    this.quad = this.buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
    this.skyVao = g.createVertexArray()!; g.bindVertexArray(this.skyVao); g.bindBuffer(g.ARRAY_BUFFER, this.quad); this.attr(0, 2, 8, 0);
    this.cloudVao = g.createVertexArray()!; g.bindVertexArray(this.cloudVao); g.bindBuffer(g.ARRAY_BUFFER, this.quad); this.attr(0, 2, 8, 0); this.cloudBuf = this.buffer(new Float32Array(8)); this.attr(1, 4, 32, 0, 1); this.attr(2, 4, 32, 16, 1);
    this.puffVao = g.createVertexArray()!; g.bindVertexArray(this.puffVao); g.bindBuffer(g.ARRAY_BUFFER, this.quad); this.attr(0, 2, 8, 0); this.puffBuf = this.buffer(new Float32Array(8)); this.attr(1, 4, 32, 0, 1); this.attr(2, 4, 32, 16, 1);
    this.stickVao = g.createVertexArray()!; g.bindVertexArray(this.stickVao); this.buffer(new Float32Array([-1, 0, 1, 0, -1, 1, 1, 1])); this.attr(0, 2, 8, 0); this.stickBuf = this.buffer(new Float32Array(7)); this.attr(1, 3, 28, 0, 1); this.attr(2, 4, 28, 12, 1);
    g.bindVertexArray(null);
  }
  /** Draws up the land that was last laid down: its ground, everything that stands on it, and its season. */
  private place(): void {
    const g = this.g, l = this.laid = land; this.styled = this.st; this.tone = weather(this.st.ink ? { ...this.st, ...SEASONS[l.season] } : this.st, l.sky ?? 'clear');
    for (const { b } of this.props) { g.deleteVertexArray(b.near.vao); g.deleteBuffer(b.near.buf!); g.deleteBuffer(b.buf); }
    const groups = new Map<PropKind, number[]>();
    for (const p of l.props) { const q = groups.get(p.kind) ?? []; q.push(p.x, p.y, p.h ?? ground(p.x, p.y), p.f, 0, 0, 0, 0, 0, p.side ?? 0, p.v, p.s, 0, 0, 0, 0); groups.set(p.kind, q); }
    this.props = [...groups].map(([k, q]) => { const b = this.batch(thing(k), null, q.length / F); b.data.set(q); b.count = q.length / F; return { b, k, all: new Float32Array(q) }; });

    this.fires = l.props.filter((p) => p.kind === 'fire').slice(0, 5).map((p) => [p.x, p.y]);
    // ---- the ground, finer where the fighting is
    if (this.landVao) { g.deleteVertexArray(this.landVao); for (const b of this.landBufs) g.deleteBuffer(b); }
    const xs: number[] = [], ys: number[] = [], v: number[] = [], ix: number[] = [];
    for (let x = -230; x <= 230; x += Math.abs(x) < 66 ? 2 : 6) xs.push(x);
    for (let y = -150; y <= 300; y += y > -92 && y < 104 ? 2 : 6) ys.push(y);
    for (const y of ys) for (const x of xs) { const e = 0.8, a = (ground(x - e, y) - ground(x + e, y)) / (2 * e), b = (ground(x, y - e) - ground(x, y + e)) / (2 * e), n = Math.hypot(a, b, 1); v.push(x, y, ground(x, y), a / n, b / n, 1 / n); }
    for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) { const a = j * xs.length + i, b = a + xs.length; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    this.landVao = g.createVertexArray()!; g.bindVertexArray(this.landVao); const vb = this.buffer(new Float32Array(v)); this.attr(0, 3, 24, 0); this.attr(1, 3, 24, 12);
    const ib = g.createBuffer()!; g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint32Array(ix), g.STATIC_DRAW); this.landN = ix.length; this.landBufs = [vb, ib];
    const c = l.season === 'dusk' ? CLOUDS.slice(0, 5) : CLOUDS; this.clouds = c.length;
    g.bindVertexArray(null); g.bindBuffer(g.ARRAY_BUFFER, this.cloudBuf); g.bufferData(g.ARRAY_BUFFER, new Float32Array(c.flatMap(([x, y, w, h], i) => { const q = x + 8 * (hash(l.props.length, i) - 0.5); return [q, y, height(q, y) + 1, w, h, hash(i, 5), 0, 0]; })), g.STATIC_DRAW);
  }
  private laid: Land | null = null; private styled: Style | null = null; private landBufs: WebGLBuffer[] = []; private clouds = 0; private cloudBuf!: WebGLBuffer; private tone!: Style;
  private buffer(d: Float32Array): WebGLBuffer { const g = this.g, b = g.createBuffer()!; g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, d, g.STATIC_DRAW); return b; }
  private attr(i: number, n: number, stride: number, off: number, per = 0): void { const g = this.g; g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, stride, off); if (per) g.vertexAttribDivisor(i, per); }
  private batch(m: Mesh, far: Mesh | null, most: number): Batch {
    const g = this.g, buf = g.createBuffer()!, data = new Float32Array(most * F);
    const shape = (q: Mesh): Shape => {
      const vao = g.createVertexArray()!; g.bindVertexArray(vao);
      const own = this.buffer(new Float32Array(q.data)); [3, 3, 3, 3, 2].reduce((o, n, i) => (this.attr(i, n, 56, o * 4), o + n), 0);
      g.bindBuffer(g.ARRAY_BUFFER, buf); for (let i = 0; i < 4; i++) this.attr(5 + i, 4, F * 4, i * 16, 1);
      return { vao, n: q.count, buf: own };
    };
    const near = shape(m), b = { near, far: far ? shape(far) : near, buf, data, count: 0 };
    g.bindVertexArray(null); return b;
  }
  /** Made when the first of them turns up. */
  private crowd(kind: Kind, side: number, room: number): Batch {
    const cast = this.cast[side], key = kind + cast; let b = this.men.get(key);
    if (!b) this.men.set(key, (b = { ...this.batch(soldier(kind, cast), soldier(kind, cast, true), 256), kind }));
    this.room(b, room); return b;
  }
  private room(b: Batch, n: number): void { if ((b.count + n) * F > b.data.length) { const more = new Float32Array((b.count + n) * F * 2); more.set(b.data); b.data = more; } }
  resize(w: number, h: number, dpr: number): void { this.w = w; this.h = h; const d = Math.min(dpr, this.sharp); this.canvas.width = Math.round(w * d); this.canvas.height = Math.round(h * d); }

  /** Closer means lower: near the men you see the horizon, far out you see the plan. */
  private look(cam: Cam): number {
    const tall = this.h > this.w, k = smooth(14, 66, cam.span), pitch = lerp(lerp(0.2, 0.56, k), 1.42, cam.tilt), low = lerp(tall ? 0.46 : 0.2, 0.1, k) * (1 - cam.tilt), fy = tall ? 0.78 : 0.5, asp = this.w / this.h;
    const across = tall ? 2 * Math.tan(fy / 2) * asp : 2 * Math.tan(fy / 2), D = cam.span / across, h = height(cam.x, cam.y) + 1.5;
    const eye = [cam.x, h + Math.sin(pitch) * D, -(cam.y - Math.cos(pitch) * D)];
    eye[1] = Math.max(eye[1], height(cam.x, -eye[2]) + 3);
    const at = [cam.x, h, -cam.y], z = [eye[0] - at[0], eye[1] - at[1], eye[2] - at[2]], l = Math.hypot(...z); z.forEach((v, i) => (z[i] = v / l));
    const x = [z[2], 0, -z[0]], xl = Math.hypot(...x); x.forEach((v, i) => (x[i] = v / xl)); // up × z
    const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], f = 1 / Math.tan(fy / 2), n = 1, far = 1400;
    const V = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -(x[0] * eye[0] + x[1] * eye[1] + x[2] * eye[2]), -(y[0] * eye[0] + y[1] * eye[1] + y[2] * eye[2]), -(z[0] * eye[0] + z[1] * eye[1] + z[2] * eye[2]), 1];
    const P = [f / asp, 0, 0, 0, 0, f, 0, 0, 0, low, -(far + n) / (far - n), -1, 0, 0, (-2 * far * n) / (far - n), 0]; // `low` sets the picture a little low, to leave room for sky
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k2 = 0; k2 < 4; k2++) s += P[k2 * 4 + r] * V[c * 4 + k2]; this.vp[c * 4 + r] = s; }
    this.away = D; this.eye = eye; this.right = x; this.up = y; this.back = z; this.lens = [f / asp, f, low];
    this.hor = this.clip(cam.x, 16, -300)[1]; // where the land ends
    return cam.span / Math.min(this.w, this.h);
  }
  /** Whether something `r` metres big at that spot is in the picture. */
  private seen(x: number, y: number, h: number, r: number): boolean {
    const m = this.vp, z = -y, w = m[3] * x + m[7] * h + m[11] * z + m[15]; if (w < 1) return w > -r;
    const k = r * this.lens[1]; return Math.abs(m[0] * x + m[4] * h + m[8] * z + m[12]) < w + r * this.lens[0] && Math.abs(m[1] * x + m[5] * h + m[9] * z + m[13]) < w + k;
  }
  private right = [1, 0, 0]; private up = [0, 1, 0]; private back = [0, 0, 1]; private lens = [1, 1, 0];
  private clip(x: number, y: number, z: number): [number, number, number] { const m = this.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, w]; }
  project(x: number, y: number, h: number): [number, number] { const [a, b, w] = this.clip(x, h, -y); return w > 0 ? [(a * 0.5 + 0.5) * this.w, (0.5 - b * 0.5) * this.h] : [-999, -999]; }

  pick(sx: number, sy: number): Pt {
    const a = ((sx / this.w) * 2 - 1) / this.lens[0], b = (1 - (sy / this.h) * 2 + this.lens[2]) / this.lens[1], d = [0, 1, 2].map((i) => this.right[i] * a + this.up[i] * b - this.back[i]);
    const e = this.eye, slope = Math.min(d[1], -0.02); let x = 0, y = 0, h = 2;
    for (let i = 0; i < 8; i++) { const t = (h - e[1]) / slope; x = e[0] + d[0] * t; y = -(e[2] + d[2] * t); h += (height(x, y) - h) * 0.7; }
    return { x, y };
  }

  private common(p: Prog, time: number): void {
    const g = this.g, s = this.tone, u = p.u, [a, b, c] = s.sun, l = Math.hypot(a, b, c);
    g.useProgram(p.p);
    g.uniformMatrix4fv(u('uVP'), false, this.vp); g.uniform3fv(u('uEye'), this.eye); g.uniform1f(u('uTime'), time);
    g.uniform3f(u('uSun'), a / l, b / l, c / l); g.uniform3fv(u('uSunCol'), rgb(s.sunCol).map((v) => v * (s.night ? 1 : 1.18))); g.uniform3fv(u('uShade'), rgb(s.shade)); g.uniform3fv(u('uFog'), rgb(s.fog)); g.uniform2fv(u('uFogAt'), s.fogAt.map((v) => v * (1 + this.tilt)));
    g.uniform2f(u('uRes'), this.canvas.width, this.canvas.height); g.uniform1f(u('uInk'), s.ink ? 1 : 0); g.uniform1f(u('uNight'), s.night ? 1 : 0); g.uniform3fv(u('uInkCol'), rgb('#2b2433'));
    const w = land.stream, r = land.road; g.uniform1f(u('uWide'), w ? w.w : 0); g.uniform2f(u('uOff'), land.seed * 0.73, land.seed * 0.31); g.uniform4f(u('uRo'), r.at, r.a, r.p, r.q); if (w) { g.uniform4f(u('uSa'), w.at, w.slope, w.a, w.p); g.uniform4f(u('uSb'), w.q, w.b, w.pb, w.qb); }
    g.uniform3fv(u('uFire'), this.fires.flatMap(([x, y], i) => [x, y, 7.6 + 0.16 * Math.sin(time * 11 + i) + 0.12 * Math.sin(time * 17.3 + i * 2)]).concat([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]).slice(0, 15));
    g.uniform1f(u('uMist'), land.sky === 'fog' ? 1 : 0); if (s.night || land.sky === 'fog') g.uniform4fv(u('uLamp'), this.lamps);
    if (s.night) { g.uniform3fv(u('uLampCol'), [1.5, 0.8, 0.32, 0.14, 0.75, 1.0]); }
  }
  private fires: [number, number][] = []; private lamps = new Float32Array(48); private tilt = 0;

  draw(sim: Sim, fx: Fx, cam: Cam, time: number, part: number): void {
    if (this.laid !== land || this.styled !== this.st) this.place();
    const g = this.g, s = this.tone, dt = clamp(time - this.last, 0, 0.05); this.last = time; this.tilt = cam.tilt;
    const px = this.look(cam); // metres per CSS pixel
    if (s.night) { this.lamps.fill(0); sim.units.filter((u) => u.state !== 'gone' && u.men.length).slice(0, 10).forEach((u, i) => this.lamps.set([u.cx, u.cy, u.side ? 13 : 12, u.side], i * 4)); this.lamps.set([-30, -47, 9, 0, 31, -47, 9, 0], 40); for (let i = 0; i < 12; i++) if (!this.lamps[i * 4 + 2]) this.lamps.set([9999, 9999, 1, 0], i * 4); }

    if (land.sky === 'fog' && !s.night) { this.lamps.fill(0); sim.units.filter((u) => !u.side && u.state !== 'gone' && u.men.length).slice(0, 12).forEach((u, i) => this.lamps.set([u.cx, u.cy, 1, 0], i * 4)); }

    // ---- who stands where. Nobody right in front of the eye: they'd hide the fight
    const clear = Math.max(11, this.away * 0.36) ** 2;
    for (const b of this.men.values()) b.count = 0; this.boards.count = 0;
    const put = (b: Batch, ...v: number[]) => { const o = b.count++ * F; for (let i = 0; i < F; i++) b.data[o + i] = v[i]; };
    for (const u of sim.units) if (u.state !== 'gone' && (!u.side || u.seen)) { const own = this.crowd(u.kind, u.side, u.men.length); if (u.boards) this.room(this.boards, u.men.length); for (const m of u.men) {
      const hand = holds(m), b = hand === u.kind ? own : this.crowd(hand, u.side, u.men.length);
      const p = pose(m, sim, time, dt, part), x = m.px + (m.x - m.px) * part, y = m.py + (m.y - m.py) * part, h = height(x, y);
      if (!this.seen(x, y, h, 6) || (x - this.eye[0]) ** 2 + (y + this.eye[2]) ** 2 + (this.eye[1] - h - 3) ** 2 < clear) continue;
      put(b, x, y, h, m.f, p.walk, p.stride, p.level, p.hit, 0, m.guest ? 2 : u.side, hash(m.id), 1 + (hash(m.id, 3) - 0.5) * 0.1, p.lean, p.twist, p.kneel, p.cheer);
      if (u.boards && hash(m.id, 6) < u.boards + 0.06) put(this.boards, x, y, h, m.f, 0, 0, 0, 0, 0, u.side, hash(m.id), 1, 0, 0, 0, 0);
    } }
    for (const f of sim.fallen) if (this.seen(f.x, f.y, height(f.x, f.y), 5)) { const seed = hash(f.id), t = sim.time - f.t + part * STEP, q = t < 1.2 ? falling(t, seed) : { down: 1, knees: 0 }; put(this.crowd(f.kind, f.side, 1), f.x, f.y, height(f.x, f.y), f.f, 0, 0, f.kind === 'spear' ? 1 : 0.2, 0, Math.max(0.02, q.down), f.side, seed, 1, 0.12, 0, q.knees, 0); }
    for (const b of [...this.men.values(), this.boards]) if (b.count) { g.bindBuffer(g.ARRAY_BUFFER, b.buf); g.bufferData(g.ARRAY_BUFFER, b.data.subarray(0, b.count * F), g.DYNAMIC_DRAW); }
    // only the scenery that's in the picture
    for (const { b, k, all } of this.props) { b.count = 0; const r = BIG[k] ?? 9; for (let i = 0; i < all.length; i += F) if (r > 90 || this.seen(all[i], all[i + 1], all[i + 2], r * all[i + 11])) { if (k === 'door') { const q = sim.gaps.find((o) => Math.abs(o.x - all[i]) < 1); if (q && (q.hp <= 0 || sim.time - (q.ajar ?? -9) < 1.2)) continue; } b.data.set(all.subarray(i, i + F), b.count++ * F); } if (b.count) { g.bindBuffer(g.ARRAY_BUFFER, b.buf); g.bufferData(g.ARRAY_BUFFER, b.data.subarray(0, b.count * F), g.DYNAMIC_DRAW); } }
    const small = this.plain || cam.span > lerp(34, 60, cam.tilt);

    g.viewport(0, 0, this.canvas.width, this.canvas.height); g.clearColor(0, 0, 0, 1); g.clearStencil(0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT | g.STENCIL_BUFFER_BIT);
    g.disable(g.BLEND); g.disable(g.CULL_FACE); g.enable(g.DEPTH_TEST); g.depthMask(true);
    // ---- ground
    this.common(this.land, time); g.uniform3fv(this.land.u('uG'), s.ground.flatMap(rgb)); g.uniform1f(this.land.u('uTilt'), cam.tilt); g.bindVertexArray(this.landVao); g.drawElements(g.TRIANGLES, this.landN, g.UNSIGNED_INT, 0);

    // ---- figures: shadows once each, then the outline, then the colour
    this.common(this.man, time); const M = this.man.u, [sx, sy, sz] = s.sun;
    g.uniform3fv(M('uClan'), [...s.clan, '#a98a4c'].flatMap(rgb)); g.uniform3fv(M('uLeaf'), rgb(s.leaf)); g.uniform1f(M('uClear'), this.away * (1 - cam.tilt));
    const each = (shade: boolean) => {
      g.uniform1f(M('uHaze'), 1);
      for (const b of this.men.values()) if (b.count) {
        const kind = b.kind, q = small || shade ? b.far : b.near, big = kind === 'giant', horse = STATS[kind].mounted;
        g.uniform1f(M('uScale'), SIZE); g.uniform4fv(M('uMove'), MOVES[kind]); g.uniform3fv(M('uPivot'), big ? [0.98, 1.6, 0.5] : horse ? [0.36, 1.75, 0.36] : kind === 'sword' || kind === 'ranger' ? [0, 1.36, 0.05] : [0.2, 1.15, 0.36]);
        g.uniform3f(M('uBody'), big ? 1.25 : horse ? 1.5 : 0.88, horse ? 1 : 0, big ? 1.15 : 0.82);
        g.bindVertexArray(q.vao); g.drawArraysInstanced(g.TRIANGLES, 0, q.n, b.count);
      }
      g.uniform3f(M('uBody'), 0, 0, 0);
      if (this.boards.count) { g.uniform4f(M('uMove'), 0, 0, 0, 1); g.bindVertexArray(this.boards.near.vao); g.drawArraysInstanced(g.TRIANGLES, 0, this.boards.near.n, this.boards.count); }
      g.uniform1f(M('uScale'), 1);
      for (const { b, k } of this.props) if (b.count && !(shade && (k === 'castle' || k === 'fuji' || k === 'ridge' || k === 'paddy'))) { g.uniform1f(M('uHaze'), k === 'castle' ? clamp(1.3 - b.data[11] * 0.6, 0.55, 1) : 1); g.uniform4f(M('uMove'), 0, 0, 0, 1); g.bindVertexArray(b.near.vao); g.drawArraysInstanced(g.TRIANGLES, 0, b.near.n, b.count); }
    };
    g.uniform1f(M('uHull'), 0); g.uniform4f(M('uCast'), -sx / sy, -sz / sy, 0, 1); g.uniform1i(M('uPass'), 2); const sh = rgb(s.shadow); g.uniform4f(M('uShadowCol'), sh[0], sh[1], sh[2], s.dark);
    g.enable(g.STENCIL_TEST); g.stencilFunc(g.EQUAL, 0, 255); g.stencilOp(g.KEEP, g.KEEP, g.INCR); g.enable(g.BLEND); g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA); g.depthMask(false);
    if (!this.plain) each(true);
    g.disable(g.STENCIL_TEST); g.disable(g.BLEND); g.depthMask(true); g.uniform4f(M('uCast'), 0, 0, 0, 0);
    if (s.ink) { g.uniform1i(M('uPass'), 1); g.uniform1f(M('uHull'), clamp(px * 0.6, 0.016, 0.085)); g.enable(g.CULL_FACE); g.cullFace(g.FRONT); g.frontFace(g.CW); each(false); g.disable(g.CULL_FACE); g.uniform1f(M('uHull'), 0); }
    g.uniform1i(M('uPass'), 0); each(false);

    // ---- sky, after everything solid: only what shows of it is worked out, and from above that's none
    this.common(this.sky, time); const S = this.sky.u, asp = this.w / this.h;
    g.uniform3fv(S('uSkyA'), rgb(s.sky[0])); g.uniform3fv(S('uSkyB'), rgb(s.sky[1])); g.uniform4f(S('uHor'), this.hor, Math.max(0.25, 1 - this.hor), 0, 0); g.uniform1f(S('uAsp'), asp);
    g.uniform2f(S('uDisc'), 0.55, Math.min(0.72, this.hor + (s.ink ? 0.24 : 0.34))); g.uniform1f(S('uDiscR'), s.ink ? 0.13 : 0.07); g.uniform3fv(S('uDiscCol'), rgb(land.sky === 'fog' ? '#f3d3ba' : s.ink ? '#d8432e' : s.night ? '#f4f0d8' : '#fff4cf'));
    g.depthMask(false); g.bindVertexArray(this.skyVao); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); g.depthMask(true);
    // ---- arrows in the air
    const a: number[] = [];
    for (const q of sim.shots) { const k = q.t / q.T, up = 4 * k * (1 - k) * q.T * q.T * 2.6, vx = (q.x1 - q.x0) / q.T, vy = (q.y1 - q.y0) / q.T, vh = (q.h1 - q.h0) / q.T + 4 * (1 - 2 * k) * q.T * 2.6, l = Math.hypot(vx, vy, vh) || 1; a.push(q.x0 + (q.x1 - q.x0) * k, q.y0 + (q.y1 - q.y0) * k, q.h0 + (q.h1 - q.h0) * k + up, vx / l, vy / l, vh / l, q.fire ? 1 : 0); }
    if (a.length) { this.common(this.stick, time); g.uniform1f(this.stick.u('uPx'), px); g.bindVertexArray(this.stickVao); g.bindBuffer(g.ARRAY_BUFFER, this.stickBuf); g.bufferData(g.ARRAY_BUFFER, new Float32Array(a), g.DYNAMIC_DRAW); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, a.length / 7); }
    if (s.ink) { this.common(this.cloud, time); g.uniform3fv(this.cloud.u('uCloud'), rgb(land.sky === 'rain' ? '#98a0a4' : land.sky === 'fog' ? '#f6f1e4' : '#f3dfae')); g.uniform1f(this.cloud.u('uTilt'), cam.tilt); g.bindVertexArray(this.cloudVao); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, this.clouds); }
    // ---- smoke, far to near
    const p: number[] = [];
    for (const q of [...fx.puffs].sort((m, n) => n.y - m.y)) p.push(q.x, q.y, q.h, q.size * (q.kind === 'smoke' ? 1.15 * (s.ink ? lerp(0.5, 1, smooth(18, 60, cam.span)) * lerp(1, 0.62, cam.tilt) : 1) : 1), PUFFS.indexOf(q.kind), q.t / q.T, q.seed, q.kind === 'slash' ? Math.atan2(q.vy, q.vx) + (q.seed - 0.5) * 1.6 : 0);
    if (p.length) { this.common(this.puff, time); const U = this.puff.u; g.uniform3fv(U('uR'), this.right); g.uniform3fv(U('uU'), this.up); g.uniform3fv(U('uSmoke'), rgb(s.ink ? '#fbf3e0' : '#f2ece2')); g.uniform3fv(U('uPetal'), rgb(s.petal ?? '#f2a8b2')); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.depthMask(false); g.bindVertexArray(this.puffVao); g.bindBuffer(g.ARRAY_BUFFER, this.puffBuf); g.bufferData(g.ARRAY_BUFFER, new Float32Array(p), g.DYNAMIC_DRAW); g.uniform1f(U('uLine'), Math.max(0.05, px * 1.1)); for (const only of s.ink ? [1, 0] : [0]) { g.uniform1f(U('uOnly'), only); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, p.length / 8); } g.depthMask(true); g.disable(g.BLEND); }
    if (land.sky === 'rain') { const R = this.rain; g.useProgram(R.p); g.uniform1f(R.u('uTime'), time); g.uniform1f(R.u('uAsp'), asp); g.uniform1f(R.u('uWidth'), 1.3 / this.h); g.uniform4fv(R.u('uCol'), [...rgb(s.ink ? '#2b2433' : '#dfe8f4'), s.ink ? 0.42 : 0.3]); g.enable(g.BLEND); g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA); g.disable(g.DEPTH_TEST); g.bindVertexArray(this.skyVao); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, 150); g.enable(g.DEPTH_TEST); g.disable(g.BLEND); }
    g.bindVertexArray(null);
  }
}
/** The same print on a wet day, or a white one. */
function weather(s: Style, sky: Sky): Style {
  if (sky === 'clear') return s;
  const mix = (a: string, b: string, k: number) => { const p = rgb(a), q = rgb(b); return `#${p.map((v, i) => Math.round((v + (q[i] - v) * k) * 255).toString(16).padStart(2, '0')).join('')}`; }, wet = sky === 'rain', to = s.night ? '#26304a' : wet ? '#74828c' : '#e9e4d6';
  return { ...s, ground: s.ground.map((c) => mix(c, to, wet ? 0.3 : 0.2)) as Style['ground'], sky: s.night ? s.sky : wet ? ['#46525e', '#b4b8b0'] : ['#cfcdc2', '#efe9da'], fog: s.night ? s.fog : wet ? '#b1b6b0' : '#ebe6d8', fogAt: wet ? [s.fogAt[0] * 0.7, s.fogAt[1] * 0.75] : [s.fogAt[0] * 0.5, s.fogAt[1] * 0.6], shade: mix(s.shade, '#8a90a0', wet ? 0.5 : 0.1), dark: s.dark * (wet ? 0.7 : 0.5) };
}
/** How each weapon moves: tilt when lowered, tilt in a blow, thrust in a blow, share of men with a flag. */
const MOVES: Record<Kind, [number, number, number, number]> = {
  spear: [1.38, 0, 0.75, 0.3], sword: [-0.35, 1.45, 0.1, 0.4], bow: [-0.4, 0.15, 0, 0.2], gun: [1.42, -0.3, -0.16, 0.2], horse: [1.25, 0.1, 0.8, 0.6], general: [1.1, 0.5, 0.6, 1], giant: [-0.2, 1.7, 0.3, 0], guard: [1.15, 0.9, 0.35, 0.35], ranger: [-0.4, 0.15, 0, 0.45],
};
export const EDGE = FIELD;
/** Metres round things that are bigger than a tree. Over 90: always drawn. */
const BIG: Partial<Record<PropKind, number>> = { house: 11, bridge: 14, gate: 14, door: 9, tower: 14, wall: 7, paddy: 11, tent: 8, fence: 6, fgate: 11, lookout: 11, shrine: 14, cart: 5, maku: 9, torii: 10, castle: 99, fuji: 999, ridge: 999 };
/** The print in other weather: laid over its colours. */
const SEASONS: Record<Season, Partial<Style>> = {
  spring: {},
  summer: { ground: ['#c6d08a', '#9fbd78', '#dfd79c', '#e6d2a0', '#ecdcb0', '#2f7f96', '#e8efe4'], sky: ['#3f86b8', '#f3e8c4'], fog: '#dfe0ba', petal: '#8fb85a', shade: '#a9b0a0' },
  autumn: { ground: ['#e4c98a', '#cfa864', '#efdca6', '#efdcae', '#efe0b8', '#456f92', '#f0e6d2'], sky: ['#a5563c', '#f5deb0'], fog: '#eed4a4', petal: '#d9632f', leaf: '#fff0d8' },
  snow: { ground: ['#f0eee8', '#dce1e6', '#faf8f2', '#e0d6c8', '#e4e0da', '#54809f', '#f4f7f7'], sky: ['#5f7894', '#ece6da'], fog: '#e8e6e0', petal: '#ffffff', shade: '#a8b2c6', shadow: '#5a6480', dark: 0.22, leaf: '#eaf2f6' },
  dusk: { ground: ['#b9a888', '#92917c', '#cdb48c', '#cdb28c', '#d2bc94', '#39577e', '#f0c8a0'], sky: ['#2b2f60', '#f0915a'], fog: '#c9937a', sunCol: '#ffd9b0', shade: '#6f688c', shadow: '#241f40', dark: 0.4, petal: '#f2b05a', leaf: '#a9a8b4', sun: [-0.85, 0.5, 0.25] },
};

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
