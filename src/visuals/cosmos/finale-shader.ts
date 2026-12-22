import { PALETTES } from '../palettes';

/** Los seis niveles de una paleta como la cadena de SkSL que elige por `l` (0..5). */
const levels = (era: 'livingEarth' | 'solar' | 'galactic'): string =>
  PALETTES[era]
    .slice(0, 6)
    .map((hex, i) => {
      const [r, g, b] = [1, 3, 5].map((at) =>
        (parseInt(hex.slice(at, at + 2), 16) / 255).toFixed(4),
      );
      return `${i === 0 ? '' : `if(l>${i - 1}.5)`}c=float3(${r},${g},${b});`;
    })
    .join('');

/** Floats de los uniformes, en orden: width, center (2), finA (4). */
export const FINALE_UNIFORM_COUNT = 7;

/**
 * El programa del final (`finale`): mar, primera célula, orilla y ciudad, alejamiento hasta la galaxia y
 * vuelta. Sale de la maqueta aprobada (`docs/superpowers/specs/prototipos/2026-12-22-frente-6-final.html`).
 * Uniformes: `width` y `center` en celdas de mundo (4 dp), como los demás programas;
 * finA = (celdas de mundo por píxel, segundos de la secuencia, cuánto cubre 0..1, 0). Todo lo que se mueve
 * usa los segundos de la secuencia: no hay vuelta de reloj. Las celdas que no cubre salen transparentes.
 */
export const FINALE_SKSL = `uniform float width;
uniform float2 center;
uniform float4 finA;
float u=0.;
float sq(float x){return x*x;}
float cb(float x){return x*x*x;}
float qd(float x){return x*x*x*x;}
float tint=0.;float3 tc=float3(0.);
float bayer2(float2 p){p=floor(p);return fract(p.x*.5+p.y*p.y*.75);}
float h(float2 p){p=fract(p*float2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*17.17+p.y*p.x*9.1);}
float noise(float2 p){float2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+float2(1,0)),f.x),mix(h(i+float2(0,1)),h(i+float2(1,1)),f.x),f.y);}
float h3(float3 c){return h(c.xy+c.z*float2(37.,17.));}
float n3(float3 q){float3 i=floor(q),f=q-i;f=f*f*(3.-2.*f);
  float a=mix(mix(h3(i),h3(i+float3(1,0,0)),f.x),mix(h3(i+float3(0,1,0)),h3(i+float3(1,1,0)),f.x),f.y);
  float c=mix(mix(h3(i+float3(0,0,1)),h3(i+float3(1,0,1)),f.x),mix(h3(i+float3(0,1,1)),h3(i+float3(1,1,1)),f.x),f.y);
  return .5+(mix(a,c,f.z)-.5)*.75;}
float3 spinY(float3 q,float a){float c=cos(a),s=sin(a);return float3(q.x*c+q.z*s,q.y,q.z*c-q.x*s);}
void paint(float a,float3 c){if(a>tint){tint=min(1.,a);tc=c;}}
float stars(float2 c){float s=h(floor(c)+7.);return s>.988?.4+.35*sin(u*(.6+s)+s*900.):0.;}
const float3 GREEN=float3(.36,.80,.40);const float3 EMER=float3(.32,.88,.54);const float3 WARM=float3(1.,.74,.32);const float3 SOIL=float3(.78,.52,.30);const float3 BLUE=float3(.42,.74,1.);
float ss(float a,float b,float x){float k=clamp((x-a)/(b-a),0.,1.);return k*k*(3.-2.*k);}

const float3 MOON=float3(.72,.74,.82);
void moonAt(float3 ro,float3 rd,float3 M,float R,float3 L,float tg,float k,inout float v){float3 oc=ro-M;float b=dot(oc,rd),d=b*b-dot(oc,oc)+R*R;if(d<=0.)return;float tm=-b-sqrt(d);if(tm<0.||(tg>0.&&tm>tg))return;
  float3 N=(ro+rd*tm-M)/R;float ml=ss(-.2,.9,dot(N,L));float m=noise(N.xy*2.3+4.);v=mix(v,.10+.78*ml*(.62+.55*ss(.35,.6,m)),k);tint*=1.-k;paint(k,MOON);}
float earth(float2 q,float2 px,float D,float pitch,float turn,float green,float night,float low,float orb){
  float3 ro=float3(0.,0.,D);float3 rd=normalize(float3(q,-142.));float cp=cos(pitch),sp=sin(pitch);
  rd=float3(rd.x,rd.y*cp+rd.z*sp,-rd.y*sp+rd.z*cp);
  float la=mix(-.89,-2.12,night);float3 L=normalize(float3(sin(la)*1.,-.45,cos(la)*.9+.05));
  float b=dot(ro,rd),disc=b*b-dot(ro,ro)+100.;float v=.02+.04*noise(q*.05);
  if(disc>0.){float3 N=(ro+rd*(-b-sqrt(disc)))/10.;float3 Nv=float3(N.x,N.y*cp-N.z*sp,N.y*sp+N.z*cp);
    float dl=dot(mix(Nv,N,night),L);float lit=ss(-.15,.9,dl);float3 P=spinY(N,u*.035+turn)*2.1;
    float n=n3(P*1.5)*.62+n3(P*4.6+5.)*.38;float lv=.49;float sea=ss(lv,lv+.012,n),deep=ss(lv,lv+.14,n);
    float3 H=normalize(L+float3(0.,0.,1.));float w=.10+.42*lit*(1.-.45*deep)+.55*pow(max(dot(Nv,H),0.),38.);
    float ln=.08+.40*lit*(.45+n3(P*13.));v=mix(ln,w,sea);
    if(sea<.5){float reach=ss(0.,.5,green*1.25-n3(P*2.2+9.)*.55-(lv-n)*2.2);paint((.35+.65*lit)*(1.-night*(1.-lit)),SOIL);if(reach>.5){tint=0.;paint((.5+.5*lit)*(1.-night*(1.-lit)),GREEN);}
      float dark=ss(.25,-.05,dl);float ct=ss(.56,.70,n3(P*3.2+50.));float g=h(floor(px)+3.);
      float lights=dark*ss(.15,.9,night)*ct*step(.52,g);if(lights>.1){v=max(v,.45+.55*lights*g);tint=0.;paint(1.,WARM);}
      else if(dark>.5&&ct>.2&&night>.3){v+=.13*ct*night;}}
    float cl=ss(.56,.70,n3(P*float3(2.,3.6,2.)+float3(u*.02,3.,0.))*.7+n3(P*7.)*.3)*(1.-.6*night);v=mix(v,.10+.82*lit,cl*.85);tint*=1.-cl;
    v+=.30*cb(1.-Nv.z)*(.25+lit);}
  else{v+=stars(px);float ms=sqrt(max(0.,dot(ro,ro)-b*b))-10.;float ru=ms*142./max(-b,1.);float3 T=normalize(ro+rd*(-b));v+=.6*exp(-ru/4.5)*(.35+.65*max(0.,dot(T,L)));}
  float tg=disc>0.?-b-sqrt(disc):-1.;
  if(low>0.){float3 md=normalize(float3(-29.,-56.,-142.));md=float3(md.x,md.y*cp+md.z*sp,-md.y*sp+md.z*cp);moonAt(ro,rd,ro+md*70.,3.,L,tg,low,v);}
  if(orb>0.){float am=-.95+u*.0+orb*.5;moonAt(ro,rd,float3(cos(am)*13.5,-8.5+sin(am)*2.,-sin(am)*6.),2.7,L,tg,ss(95.,45.,D),v);}
  return v;}

float sabs(float x){return sqrt(x*x+5.)-2.236;}
float cells(float2 q,float2 px){
  float w=max(0.,u-8.2);float m=.62+.30*ss(2.6,4.6,u);m=1./m*exp(.78*w*ss(0.,1.,w));
  float2 q0=q;q=q*m;
  float v=.30-.20*ss(-60.,70.,q0.y)+.05*noise(q0*.06+u*.1);
  for(int i=0;i<4;i++){float f=float(i);float x=-40.+f*27.+8.*sin(u*.2+f*2.)+q0.y*.25;v+=.10*exp(-sq((q0.x-x)/5.))*ss(70.,-70.,q0.y)*(.6+.4*sin(u*.5+f*1.9));}
  float bs=h(float2(floor(q0.x*.75),9.));float by=fract((q0.y+u*(5.+bs*8.))/150.+bs*7.)*150.;v+=step(.72,bs)*step(by,1.4)*.3;
  q+=3.*float2(noise(q*.045+u*.12)-.5,noise(q*.045+20.-u*.1)-.5)*min(m,3.);
  float c1=ss(5.,6.5,u),c2=ss(6.9,8.1,u),c3=ss(8.1,9.,u),c4=ss(8.4,9.2,u),c5=ss(8.7,9.5,u),c6=ss(8.9,9.7,u),c7=ss(9.0,9.7,u),c8=ss(9.1,9.8,u);
  float2 iv=q-sign(q)*float2(22.*c1,22.*c2);q+=ss(8.,9.4,u)*16.*float2(noise(q*.03+5.)-.5,noise(q*.03+40.)-.5);float x=q.x,y=q.y;y=sabs(y)-352.*c8;y=sabs(y)-176.*c7;
  x=sabs(x)-88.*c5;y=sabs(y)-88.*c6;{float an=.55*c5;float xx=cos(an)*x-sin(an)*y;y=sin(an)*x+cos(an)*y;x=xx;}x=sabs(x)-44.*c3;y=sabs(y)-44.*c4;{float an=-.38*c3;float xx=cos(an)*x-sin(an)*y;y=sin(an)*x+cos(an)*y;x=xx;}x=sabs(x)-22.*c1;y=sabs(y)-22.*c2;
  float2 e=float2(x,y);if(u<8.1)e=mix(e,iv,step(length(iv),15.));float a=atan(e.y,e.x+.001);
  float pinch=.10*sin(3.14159*c1)+.10*sin(3.14159*c2);
  float R=19.*(1.-pinch)+.9*sin(a*3.+u*1.1)+.6*sin(a*5.-u*1.6);float d=length(e)-R;
  float edge=1.1*max(1.,m*.55);
  float ap=ss(2.5,4.6,u);
  if(d<0.){float g=noise(e*.55+u*.3);v=mix(v,.17+.20*g+.10*ss(-R,0.,d),ap);paint(ap*(.55+.3*g),EMER);
    float rr=length(e-float2(1.5*sin(u*.7),1.2*cos(u*.6)));float lo=rr-(6.+2.*sin(a*4.+u*.8)+1.2*sin(a*7.-u));float nu=exp(-lo*lo/(1.4*max(1.,m*m*.3)));
    v+=ap*.45*nu;if(nu>.35)paint(ap*nu*1.3,WARM);}
  float mem=exp(-d*d/(edge*edge));float d2=d+3.4;mem+=.6*exp(-d2*d2/(edge*edge*.5));v+=ap*.50*mem;if(d>-1.)paint(ap*mem,EMER);
  v+=ap*.20*exp(-max(d,0.)/9.);
  return v;}

float ground(float2 q,float2 px){
  float w=(u-9.4)*1.18;float rise=ss(16.2,18.2,u);float2 qs=q;q.y-=95.*rise*rise;float ph=w*3.0;float day=.5+.5*cos(ph);float ln=ss(5.0,6.4,w);day*=1.-ln;
  float hor=26.;float v;float g=clamp((q.y+78.)/(hor+78.),0.,1.);
  if(q.y<hor){v=.05+day*(.22+.34*g*g)+(1.-day)*(.04+.10*g*g);
    v+=stars(px)*(1.-day)*1.2;
    float a=q.x*.55+q.y*.83+14.;float mw=exp(-a*a/260.)*ln*ss(hor,-10.,q.y);v+=mw*(.10+.55*noise(q*.13)*noise(q*.35+4.)*1.6);if(mw>.2)paint(mw*.55*noise(q*.09+3.),float3(.78,.62,1.));
    float ms=h(floor(px)+91.);v+=mw*step(.93,ms)*.5;
    float sa=ph;float2 sc=float2(-44.*sin(sa),hor-72.*cos(sa));float sd=length(q-sc);float sv=(1.-ln);v+=sv*(1.1*exp(-qd(sd/6.))+.30*exp(-sd/12.));if(sd<14.)paint(sv*exp(-sd/9.),WARM);
    float cy=noise(float2(q.x*.035-u*.12,q.y*.10));v+=day*.30*ss(.58,.78,cy);}
  if(q.y<hor){float2 mc=float2(-27.,-30.+16.*(1.-ss(4.6,6.6,w)));float md=length(q-mc);float mk=ln;v+=mk*.22*exp(-max(md-8.,0.)/9.);
    if(md<8.){float2 e=(q-mc)/8.;float3 N=float3(e,sqrt(max(0.,1.-dot(e,e))));float ml=ss(-.25,.8,dot(N,normalize(float3(.5,-.35,.75))));v=mix(v,.10+.80*ml*(.62+.55*ss(.35,.6,noise(e*2.3+4.))),mk);tint*=1.-mk;paint(mk,MOON);}}
  else{float Y=q.y-hor;float Z=420./(Y+4.);v=.12+.20*day+.20*ss(.45,.72,noise(float2(q.x*Z*.014+u*.1,Z*.6+u*.5)))*(.4+.6*day);
    float cr=exp(-sq((q.x+27.)/(4.+Y*.28)))*ln;v+=.42*cr*ss(.40,.62,noise(float2(q.x*.3+u*.3,Y*.9-u)));}
  // Orilla lejana: bosque y después ciudad.
  float grow=ss(.3,3.4,w),city=ss(3.4,5.8,w);
  float shore=hor+1.-7.*ss(48.,-20.,q.x)*(.6+.6*noise(float2(q.x*.07,2.)));
  float ci=floor((q.x+60.)/6.);float bh=(8.+30.*pow(h(float2(ci,4.)),1.6))*city*step(.28,h(float2(ci,8.)))*ss(50.,20.,abs(q.x+8.));
  float ti=floor((q.x+60.)/4.);float tx=(fract((q.x+60.)/4.)-.5)*4.;float th=(5.+8.*h(float2(ti,1.)))*grow*(1.-.75*city*step(.5,bh));
  float up=shore-q.y;
  if(up>0.&&up<bh&&fract((q.x+60.)/6.)<.86){v=.05+.10*day;float2 wc=floor(float2(q.x/1.5,q.y/2.25));float wn=h(wc+31.);if(wn>.62&&up<bh-2.){v=mix(v,.62,ss(.1,.8,1.-day)*city);paint(ss(.2,.8,1.-day)*city,WARM);}}
  else if(up>0.&&up<th&&abs(tx)<.4+1.7*(1.-up/max(th,.1))){v=.12+.34*day*h(floor(px));tint=0.;paint(.8,GREEN);}
  else if(up<=0.&&up>-4.&&q.x<40.){v=.10+.25*day;tint=0.;paint(.5+.4*grow,grow>.4?GREEN:SOIL);}
  // Loma cercana, con alguien mirando el cielo.
  float hill=62.-13.*exp(-sq((q.x-20.)/30.))+2.*noise(float2(q.x*.2,5.));
  float gr=grow*2.6*h(float2(floor(q.x*1.333),3.));
  if(q.y>hill-gr){v=.05+.16*day*noise(q*.4)+.12*day*ss(hill+4.,hill,q.y);tint=0.;paint(.30+.5*grow*day,grow>.3?GREEN:SOIL);}
  float who=ss(6.2,7.2,w);float2 f=q-float2(20.,hill-gr);f.y=q.y-49.5;
  if(who>.01){float body=step(abs(f.x),1.6)*step(-8.5,f.y)*step(f.y,1.);float head=step(length(f-float2(.5,-10.4)),2.);float gl=exp(-length(f-float2(0.,-6.))/7.)*who;v+=.16*gl;
    if(max(body,head)>.5){v=mix(v,.02,who);tint=0.;}}
  return v;}

float solar(float2 q,float2 px,float w){
  float k=ss(4.0,7.2,w);float z=mix(6.,.62,ss(0.,1.,pow(k,.55)));
  float ae=1.05;float2 E=float2(cos(ae),sin(ae)*.5)*26.;float2 c=mix(E,float2(0.),ss(4.4,6.6,w));float2 p=c+q/z;
  float v=.03+stars(px)*.9;float2 e=float2(p.x,p.y/.5);float r=length(e);
  for(int i=0;i<6;i++){float f=float(i);float R=9.+f*8.5+f*f*2.2;if(i==2)R=26.;float d=(r-R)*z*.8;v+=.22*exp(-d*d);
    float a=f*2.4+u*.25/(1.+f*.6);if(i==2)a=ae;float2 pc=float2(cos(a),sin(a)*.5)*R;float s=length(p-pc);float rp=(i==4?2.2:1.1)+.6/z;v+=(i==2?0.:.8)*exp(-qd(s/rp));}
  float s=length(p);v+=1.2*exp(-qd(s/4.5))+.45*exp(-s/8.);
  float de=length(p-E)*z;float bl=exp(-qd(de/2.6))+.5*exp(-de/5.);v+=bl*.8;paint(bl*1.4,BLUE);
  return v;}
float galaxy(float2 q,float2 px,float w){
  float k=ss(6.6,9.6,w);float z=mix(5.,1.12,1.-sq(1.-k));float2 S=float2(20.,8.);
  float en=ss(28.9,30.3,u);en*=en;float2 at=S*ss(7.0,9.2,w)*z*(1.-en);float2 p=S+(q-at)/(z*exp(3.2*en));
  float ca=cos(.42),sa=sin(.42);float2 a=float2(ca*p.x+sa*p.y,ca*p.y-sa*p.x);a.y/=.48;float r=length(a);
  float ph=2.*atan(a.y,a.x+.001)-4.6*log(max(r,1.)/6.)+.6+u*.06;float arm=pow(max(0.,.5+.5*cos(ph)),2.2)*ss(6.,14.,r);
  float n=noise(a*.13)*noise(a*.31+9.);float edge=ss(64.,40.,r);
  float v=.04+stars(px)*(1.-edge*.6);v+=exp(-r/30.)*(.35+1.7*n+.4*noise(a*.85))*(.30+1.2*arm)*edge*.62;
  v+=.95*exp(-r*r/60.)+.35*exp(-r/9.);
  float kn=arm*ss(.62,.8,noise(a*.22+31.))*edge;paint(kn*.7,float3(.95,.5,.68));
  float de=length(q-at)/(1.+5.*en);float pu=.72+.28*sin(u*2.4);float moat=exp(-qd(de/9.));v*=1.-.55*moat;tint*=1.-moat;
  float bl=exp(-qd(de/1.9))+pu*.6*exp(-de/3.6);v+=bl;paint(bl*1.5,BLUE);return v;}
half4 main(float2 coord){float2 cell=floor(coord);float th=bayer2(.5*cell)*.25+bayer2(cell)+.03125;
  if(th>=finA.z)return half4(0.);
  u=finA.y;float2 q=((cell+.5)*finA.x-center)*(108./width);float v;float pal=0.;
  if(ss(2.0,2.9,u)<=th){float dv=ss(0.,2.7,u);v=earth(q,cell,mix(15.35,10.28,1.-pow(max(1.-dv,0.),1.6)),mix(.594,0.,ss(.2,2.2,u)),1.2,0.,0.,1.,0.);v+=.25*ss(1.9,2.7,u);}
  else if(ss(9.4,10.3,u)<=th)v=cells(q,cell);
  else if(ss(17.1,18.1,u)<=th)v=ground(q,cell);
  else{float w=u-17.6;
    if(ss(29.6,30.5,u)>th)v=earth(q,cell,mix(60.,15.35,1.-sq(1.-ss(29.6,32.0,u))),mix(0.,.594,ss(30.4,32.0,u)),1.2,1.,0.,ss(30.9,31.9,u),0.);
    else if(ss(7.2,7.9,w)>th){v=galaxy(q,cell,w-.7);pal=2.;}
    else if(ss(4.7,5.4,w)>th){v=solar(q,cell,w-.7);pal=1.;}
    else v=earth(q,cell,mix(12.6,30.,ss(0.,3.4,w))*exp(2.8*sq(ss(3.2,5.5,w))),mix(.60,0.,ss(.2,3.,w)),5.2,1.,.86,0.,.01+w*.16);}
  v=clamp(v,0.,.999);float s=v*5.99,l=floor(s);if(fract(s)>th)l+=1.;l=min(l,5.);
  float3 c;
  if(pal<.5){${levels('livingEarth')}}
  else if(pal<1.5){${levels('solar')}}
  else{${levels('galactic')}}
  if(tint>th)c=l>4.5?mix(tc,float3(1.),.75):(l>2.5?tc:tc*.55);
  return half4(half3(c),1.);}
`;
