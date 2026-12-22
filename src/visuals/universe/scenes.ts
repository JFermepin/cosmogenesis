import type { EraId } from '@/engine';
import { SKSL_HASH } from '../cosmos/hash-sksl';
import { PALETTES } from '../palettes';

/** Las escenas de "Mi universo": el Big Bang, las siete eras y la niebla de lo no descubierto. */
export type UniverseSceneId = 'bigBang' | EraId | 'unknown';

/** Floats de los uniformes, en orden: center (2), unit, t, fade, par. */
export const UNIVERSE_UNIFORM_COUNT = 6;

type Levels = readonly string[];

/** El cielo cuando no hay escena: lo que se ve a mitad de un viaje, igual para todas. */
const SKY: Levels = ['#07050f', '#171029', '#33214f', '#5a3f80', '#8f72b8', '#cbb5e6'];
const BANG: Levels = ['#07050f', '#1d1440', '#4a2f8c', '#8f6ad6', '#e0c4ff', '#ffffff'];

const rgb = (hex: string): string => {
  const [r, g, b] = [1, 3, 5].map((at) => (parseInt(hex.slice(at, at + 2), 16) / 255).toFixed(4));
  return `float3(${r},${g},${b})`;
};
/** Los seis niveles como la cadena de SkSL que elige por `l` (0..5). */
const levels = (name: string, palette: Levels): string =>
  `float3 ${name}(float l){float3 c=${rgb(palette[0])};${palette
    .slice(1, 6)
    .map((hex, i) => `if(l>${i}.5)c=${rgb(hex)};`)
    .join('')}return c;}`;

/**
 * Cielo, ruido y utilidades. Las medidas son unidades de la maqueta (3 dp): `unit` dice cuántas entran en
 * un píxel. `ss` reemplaza a `smoothstep`, que no admite los bordes invertidos; el hash y el ruido son
 * los de `hash-sksl` (`h` siempre con enteros). El contraste de
 * `n3` se baja a 0.667 para que la lava y los mares cubran lo mismo que con el promedio de tres ruidos 2D.
 */
const COMMON = `${SKSL_HASH}uniform float2 center;
uniform float unit;
uniform float t;
uniform float fade;
uniform float par;
float tint=0.;
float sq(float x){return x*x;}
float qd(float x){return x*x*x*x;}
float bayer2(float2 p){p=floor(p);return fract(p.x*.5+p.y*p.y*.75);}
float ss(float a,float b,float x){float k=clamp((x-a)/(b-a),0.,1.);return k*k*(3.-2.*k);}
float h(float2 p){return hash21(p);}
float noise(float2 p){return vnoise(p);}
float n3(float3 q){return .5+(vnoise3(q)-.5)*.667;}
float2 rot(float a,float2 p){float c=cos(a),s=sin(a);return float2(c*p.x+s*p.y,c*p.y-s*p.x);}
float3 spin(float3 q,float a){float c=cos(a),s=sin(a);return float3(q.x*c+q.z*s,q.y,q.z*c-q.x*s);}
float ball(float2 d,float r,float2 L){float l=length(d);if(l>r)return -1.;float3 N=float3(d/r,sqrt(max(0.,1.-l*l/(r*r))));return .16+.8*max(0.,dot(N,normalize(float3(L,.7))));}
float sky(float2 c){float v=0.;for(int i=0;i<3;i++){float f=float(i);float2 q=floor(c+float2(par*(6.+f*13.)+t*(.12+f*.16),f*71.));float s=h(q+11.);
if(s>.9972-f*.0003+f*f*.0003)v=max(v,(.30+.24*f)*(.7+.3*sin(t*(.7+fract(s*977.)*1.6)+s*900.)));}
float2 q=c+float2(par*9.,0.);float n=noise(q*.022+t*.006)*noise(q*.05+7.);return v+max(0.,.34*n*n-.03);}
`;

/** Cada escena: `scene(p)` con p en unidades desde su centro, y el radio de lo que tapa a las estrellas. */
const BODY: Readonly<Record<UniverseSceneId, string>> = {
  bigBang: `const float SOLID=0.;
float scene(float2 p){float r=length(p);float2 n=p/max(r,.01);float ray=noise(n*7.+t*.08+9.)*noise(n*17.-t*.05+31.);
float v=1.5*exp(-r*r/34.)+.55*exp(-r/9.)+1.7*ray*ray*exp(-r/24.);
for(int i=0;i<3;i++){float k=fract(t*.13+float(i)/3.);float x=(r-k*50.-2.*noise(n*4.+float(i)*9.+5.))/(1.+k*3.);v+=.55*(1.-k)*exp(-x*x);}return v;}`,
  quantum: `const float SOLID=0.;
float scene(float2 p){float r=length(p);float2 q=rot(t*.12+r*.018,p);float w=noise(q*.07+t*.12+50.)+.6*noise(q*.17-t*.17+90.);
float m=ss(50.,20.,r+13.*noise(p*.06+t*.1+20.));float v=m*(.10+.42*w*w);
for(int i=0;i<12;i++){float f=float(i);float k=t*(.16+.05*h(float2(f,3.)))+h(float2(f,8.))*9.;float n=floor(k),u=fract(k);
float2 c=(float2(h(float2(n,f+20.)),h(float2(f+40.,n+4.)))-.5)*62.;float rr=1.5+8.*sqrt(u);float x=(length(p-c)-rr)/.8;v+=(1.-u)*.75*exp(-x*x)*ss(0.,.1,u);
float2 o=float2(cos(k*7.),sin(k*7.))*(1.+7.*sin(u*3.14));float A=exp(-dot(p-c-o,p-c-o)/2.6),B=exp(-dot(p-c+o,p-c+o)/2.6);float e=ss(0.,.08,u)*ss(1.,.9,u);v+=1.1*e*(A+B);tint=max(tint,2.*e*B);}
return v;}`,
  nucleosynthesis: `const float SOLID=0.;
float scene(float2 p){float r=length(p);float m=ss(54.,18.,r+14.*noise(p*.05-t*.06+60.));float c=noise(float2(p.x*.07,p.y*.05+t*.16)+noise(p*.05+30.)*1.6+40.);float v=m*(.10+.46*c*c+.10*noise(p*.2+t*.2+70.));
for(int i=0;i<9;i++){float f=float(i);float a=f*2.399+t*(.05+.02*h(float2(f,1.)));float R0=f<.5?0.:13.+f*3.;float2 c0=float2(cos(a),sin(a)*.85)*R0;
float2 d=p-c0;v*=1.-.6*exp(-dot(d,d)/60.);float md=mod(f,3.);float cnt=md<.5?4.:(md<1.5?1.:2.);float s=f<.5?4.4:3.1;
for(int j=0;j<4;j++){float k=float(j);if(k<cnt){float b=k*6.2832/cnt+t*.5+f;float2 o=cnt<1.5?float2(0.):float2(cos(b),sin(b))*s*.85;float q=ball(d-o,s,float2(-.5,-.6));
if(q>0.){v=q;tint=mod(k,2.)*.95;}}}}
return v;}`,
  stellar: `const float SOLID=21.;
float scene(float2 p){float r=length(p);float2 n=p/max(r,.01);float neb=noise(p*.045+t*.02+30.)*noise(p*.09+45.);float v=.91*neb*ss(56.,18.,r);
for(int i=0;i<14;i++){float f=float(i);float a=f*2.4+t*.012;float2 c=float2(cos(a),sin(a)*1.05)*(27.+mod(f*7.3,24.));float2 d=p-c;float s=1.+1.2*h(float2(f,2.));v+=1.1*exp(-dot(d,d)/(s*s))+.22*exp(-length(d)/4.);tint=max(tint,step(mod(f,4.),.5)*1.4*exp(-dot(d,d)/(s*s*1.6)));}
float fl=noise(n*5.+float2(t*.13,0.)+12.)*noise(n*13.-t*.1+400.);v+=.85*exp(-max(r-SOLID,0.)/6.)*(.45+1.5*fl)*step(SOLID,r);
if(r<SOLID){float3 N=float3(p/SOLID,sqrt(max(0.,1.-sq(r/SOLID))));float3 S=spin(N,t*.07);float gr=n3(S*5.+t*.05+20.);v=.50+.62*gr*(.55+.45*N.z)-.12*(1.-N.z);v-=.22*ss(.62,.76,n3(S*2.6+28.));tint=0.;}
return v;}`,
  galactic: `const float SOLID=0.;
float gal(float2 d,float a,float s){d=rot(a,d);d.y/=.55;float r=length(d)/s;return exp(-r*r*5.)+.5*exp(-r*1.9);}
float scene(float2 p){float el=.56+.05*sin(t*.2);float2 d=rot(.42,p);float2 q=float2(d.x,d.y/el);float r=length(q);float2 s=rot(-t*.07,q);float cl=.6+1.5*noise(s*.13+40.)*noise(s*.31+59.)+.4*noise(s*.8+90.);
float ph=2.*atan(q.y,q.x+.001)-4.6*log(max(r,1.)/6.)+t*.25;float arm=pow(.5+.5*cos(ph),1.7)*ss(7.,15.,r);
float v=.95*exp(-r/34.)*cl*(.26+1.05*arm)*ss(58.,36.,r);float kn=ss(.45,.8,arm)*ss(.56,.72,noise(s*.22+81.))*ss(58.,35.,r);tint=kn;v+=.3*kn;
float lane=exp(-sq((d.y-3.4-.0016*d.x*d.x)/1.8))*ss(46.,15.,abs(d.x));v*=1.-.5*lane;v+=exp(-dot(d,d*float2(1.,2.))/75.);
for(int i=0;i<4;i++){float f=float(i);float a=t*.13+f*1.9;float2 c=rot(-.5+f*.7,float2(cos(a)*49.,sin(a)*(24.+f*7.)));v+=.9*gal(p-c,t*.2+f,3.4+f*.7)*(1.-.8*ss(.15,-.15,sin(a))*exp(-dot(c,c)/500.));}return v;}`,
  solar: `const float SOLID=0.;
float scene(float2 p){float2 d=rot(-.22,p);float K=.38;float2 q=float2(d.x,d.y/K);float r=length(q),a=atan(q.y,q.x+.001);float k=floor(r/1.6);float w=a+t*9./pow(k*1.6+6.,1.2)+h(float2(k,2.))*6.28;float du=noise(float2(cos(w),sin(w))*(2.+r*.28)+k*7.3+60.);
float gp=1.-.85*exp(-sq((r-17.)/2.2))-.85*exp(-sq((r-28.)/2.8))-.85*exp(-sq((r-40.)/3.));float v=max(gp,0.)*ss(8.,12.,r)*ss(56.,46.,r)*(.2+.55*exp(-r/26.))*(.4+1.1*du);
float l=length(p);v+=1.3*exp(-qd(l/6.5))+.55*exp(-l/11.);
for(int i=0;i<4;i++){float f=float(i);float rad=f<.5?17.:(f<1.5?28.:(f<2.5?40.:52.));float an=t*1.12/sqrt(rad)+f*2.1;float2 o=float2(cos(an)*rad,sin(an)*rad*K);float s=(f<.5?1.8:(f<1.5?2.5:(f<2.5?5.2:3.8)))*(1.+.18*sin(an));
if(sin(an)>=0.||l>=7.){float2 e=d-o;float b=ball(e,s,-normalize(o));
if(f>2.5){float2 z=rot(.4,e);float x=(length(float2(z.x,z.y/.3))-6.6)/.9;if(b<0.||z.y>0.)v+=.75*exp(-x*x);}
if(b>0.){v=b*.95+(f>1.5?.13*sin(e.y*2.6):0.);tint=f>.5&&f<1.5?1.:(f>1.5&&f<2.5?.35:0.);}}}
return v;}`,
  planet: `const float SOLID=35.;
float terr(float3 q){return n3(q*2.2+20.)*.62+n3(q*6.+25.)*.38;}
float scene(float2 p){float2 e=p/SOLID;float r=length(e);float3 L=normalize(float3(-.55,-.6,.45));float v=0.;
if(r<1.){float3 N=float3(e,sqrt(max(0.,1.-r*r)));float lit=ss(-.15,.9,dot(N,L));float3 S=spin(N,t*.09);float lava=ss(.50,.60,terr(S));float cr=.08+.36*lit*(.45+n3(S*13.+30.));v=mix(cr,.46+.46*n3(S*5.+t*.12+30.),lava)*(.5+.5*ss(0.,.35,N.z))+.24*(1.-N.z)*sq(1.-N.z);}
else v+=.5*exp(-(r-1.)*SOLID/4.5)*(.55+.45*dot(normalize(e),normalize(L.xy)));
for(int i=0;i<16;i++){float f=float(i);float a=t*(.22+.05*h(float2(f,4.)))+f*.93;float2 o=rot(-.3,float2(cos(a)*(45.+7.*h(float2(f,1.))),sin(a)*(10.+3.*h(float2(f,2.)))));if(sin(a)>=0.||length(o)>=SOLID){float2 d=p-o;float s=.9+1.4*h(float2(f,6.));if(length(d)<s)v=.45+.35*h(floor(d)+50.);}}
float u=fract(t/5.);float2 ax=normalize(float2(1.,-1.1));float2 d=p-mix(float2(46.,-52.),float2(20.,-23.),u);float x=dot(d,ax),y=dot(d,float2(-ax.y,ax.x));float tr=step(0.,x)*exp(-max(x,0.)/9.)*exp(-y*y/(1.+max(x,0.)*.2));float me=ss(0.,.2,u)*ss(1.,.93,u);v+=me*(1.2*exp(-dot(d,d)/3.)+.8*tr);tint=max(tint,me*(tr+1.5*exp(-dot(d,d)/6.)));return v;}`,
  livingEarth: `const float SOLID=38.;
float terr(float3 q){return n3(q*2.2+20.)*.62+n3(q*6.+25.)*.38;}
float scene(float2 p){float2 e=p/SOLID;float r=length(e);float3 L=normalize(float3(-.55,-.6,.45));float v=0.;
if(r<1.){float3 N=float3(e,sqrt(max(0.,1.-r*r)));float lit=ss(-.15,.9,dot(N,L));float3 S=spin(N,t*.07);float n=terr(S);float lv=.485;float sea=ss(lv,lv+.012,n);float deep=ss(lv,lv+.14,n);
float w=.13+.42*lit*(1.-.45*deep)+.05*noise(p*.6+t*.6+80.)*lit+.5*pow(max(dot(N,normalize(L+float3(0.,0.,1.))),0.),38.);v=mix(.10+.40*lit*(.45+n3(S*13.+30.)),w,sea);tint=(1.-sea)*(.3+.6*lit);v+=.15*exp(-sq((n-lv)/.01))*lit;
float3 W=S*2.6+float3(t*.015,0.,0.)+.55*float3(n3(S*3.1+29.),n3(S*2.7+41.),n3(S*3.3+22.))+20.;float cl=ss(.56,.71,n3(W*float3(1.,1.9,1.))*.7+n3(W*3.1)*.3);v=mix(v,.16+.8*lit,cl*.9);tint*=1.-cl;
float cyc=floor(t/3.);float k=fract(t/3.);float2 z=p-float2(26.*h(float2(cyc,3.))-4.,30.*h(float2(cyc,9.))-12.);v+=.8*ss(0.,.05,k)*ss(.35,.05,k)*exp(-dot(z,z)/22.);v=v*(.55+.45*ss(0.,.35,N.z))+.26*(1.-N.z)*sq(1.-N.z)*(.35+lit);}
else v+=.55*exp(-(r-1.)*SOLID/4.5)*(.5+.5*dot(normalize(e),normalize(L.xy)));
float a=t*.12+.6;float2 o=float2(cos(a)*50.,-12.+sin(a)*13.);float b=ball(p-o,5.,float2(-.55,-.6));if(b>0.&&(sin(a)>0.||r>1.)){v=b*.9-.2*step(.6,noise((p-o)*.7+44.));tint=0.;}return v;}`,
  unknown: `const float SOLID=0.;
float scene(float2 p){float r=length(p);float n=noise(rot(t*.03+r*.02,p)*.07+43.);float m=ss(47.,22.,r+15.*noise(p*.07+t*.05+60.));float x=(r-27.-3.*noise(p*.1+t*.1+80.))/3.;return m*(.07+.5*n*n)+.2*exp(-x*x);}`,
};

/** Paleta y color de acento de cada escena. */
function look(id: UniverseSceneId): { palette: Levels; accent: string } {
  if (id === 'bigBang') return { palette: BANG, accent: '#ff4f9a' };
  if (id === 'unknown') return { palette: SKY, accent: '#b79ad6' };
  // En la Tierra el acento es la tierra firme, no el esmeralda de los acentos del juego.
  if (id === 'livingEarth') return { palette: PALETTES.livingEarth, accent: '#d08a50' };
  return { palette: PALETTES[id], accent: PALETTES[id][6] };
}

/**
 * El programa de una escena. Uniformes: `center` = centro de la escena en píxeles de la superficie (ya
 * corrido por el viaje), `unit` = unidades de la maqueta por píxel, `t` = segundos desde que se abrió,
 * `fade` = 0..1 cuánto se ve la escena (en 0 queda solo el cielo, igual para todas: ahí se cambia una por
 * otra sin corte) y `par` = página (con decimales), que corre las tres capas de estrellas.
 */
export function universeSksl(id: UniverseSceneId): string {
  const { palette, accent } = look(id);
  return `${COMMON}${levels('skyAt', SKY)}
${levels('palAt', palette)}
const float3 T=${rgb(accent)};
${BODY[id]}
half4 main(float2 xy){float2 cell=floor(xy);float2 c=(cell+.5)*unit;float2 p=c-center*unit;float o=fade>0.?max(0.,scene(p)):0.;
float solid=SOLID>0.?step(length(p),SOLID):0.;float v=clamp(o*fade+sky(cell)*(1.-max(solid,min(1.,o*1.6))*fade),0.,.999);tint*=fade;
float th=bayer2(.5*cell)*.25+bayer2(cell)+.03125;float s=v*5.99,l=floor(s);if(fract(s)>th)l+=1.;l=min(l,5.);
float3 k=l<.5?mix(palAt(0.),float3(.022,.016,.05),.55):palAt(l);float3 a=l>4.5?mix(T,float3(1.),.75):(l>2.5?T:T*.55);
if(tint>th)k=a;return half4(half3(mix(skyAt(l),k,fade)),1.);}`;
}
