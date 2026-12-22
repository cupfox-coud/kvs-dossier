// Thin fern frost. All branches grow on the same pane, in 1080-high coordinates.
// The albedo of the lettering uses the pane's exact crystal field.
#include <algorithm>
#include <cmath>
#include <vector>
#include <random>
#include <cstdint>
using namespace std;
namespace{
inline float sat(float x){return min(1.f,max(0.f,x));}
inline float sm(float a){a=sat(a);return a*a*(3-2*a);}
inline float sq(float x){return x*x;}
inline float mix(float a,float b,float m){return a+(b-a)*m;}
inline float hash2(int x,int y){
 uint32_t s=uint32_t(x)*0x175a3da3u+uint32_t(y)*0x923db55du;
 s^=s>>16;s*=0x7feb352du;s^=s>>15;s*=0x846ca68bu;s^=s>>16;
 return float(s&65535)/65535.f;
}
float grain(float x,float y){
 int i=(int)floorf(x),j=(int)floorf(y);
 float u=sm(x-i),v=sm(y-j);
 return mix(mix(hash2(i,j),hash2(i+1,j),u),mix(hash2(i,j+1),hash2(i+1,j+1),u),v);
}
struct Field{
 int w=0,h=0;float k,W; vector<float> crystal,veil,salt,edge;
 mt19937 gen{80008};
 float rnd(){return (gen()&65535)/65535.f;}
 // The blade is tapered, with a diffuse hem on one side and sharp light on the other.
 void needle(float x0,float y0,float x1,float y1,float radius,float a,int side){
    x0*=k;y0*=k;x1*=k;y1*=k;
    float rx=x1-x0,ry=y1-y0,inv=1/sqrtf(.01f+rx*rx+ry*ry);
    rx*=inv;ry*=inv;
    radius*=k;
    int l=max(0,int(min(x0,x1)-radius-2)),r=min(w,int(max(x0,x1)+radius+3));
    int b=max(0,int(min(y0,y1)-radius-2)),t=min(h,int(max(y0,y1)+radius+3));
    for(int j=b;j<t;j++)for(int i=l;i<r;i++){
       float x=i-x0,y=j-y0,q=(x*rx+y*ry)*inv;
       if(q<0||q>=1)continue;
       float d=(x*ry-y*rx)*side,rr=(.21f+.97f*(1-q))*radius;
       float f=sat((rr+.68f-fabsf(d))/.99f)*sat(rr*1.98f);
       float v=a*f*(.99f-.28f*q)*(.57f+.6f*sat(.52f+d));
       float &c=crystal[w*j+i]; c=min(1.f,c+v*(1.f-.73f*c));
    }
 }
 void spray(float x,float y,float ang,float L,float thick,float energy,int n){
    float bend=(rnd()-.5f)*.93f;
    int N=max(5,int(L/(n==2?5.2f:2.96f)));
    float pitch=(.48f+.32f*rnd()),side=(rnd()>.5f?1:-1);
    for(int i=0;i<N;i++){
        float u=float(i+.45f)/N;
        ang+=bend/N+(rnd()-.5f)*.078f;
        float nx=x+cosf(ang)*L/N,ny=y+sinf(ang)*L/N;
        needle(x,y,nx,ny,thick*(1-.8f*u),energy,1);
        if(n>0){
            for(int d:{-1,1}){
                if(rnd()<.06f)continue;
                float spread=d*(pitch+.09f*(rnd()-.5f)+.21f*(1-u));
                float len=L*(n==2?.34f:.29f)*(1-.93f*u)*(.51f+.69f*rnd())*(d==side?1.f:.74f);
                if(len<1.3f)continue;
                float phase=rnd(),sx=x+(nx-x)*phase,sy=y+(ny-y)*phase;
                if(n>1&&len>11)
                    spray(sx,sy,ang+spread,len,thick*.49f,energy*(.66f+.30f*rnd()),n-1);
                else {
                    float ti=ang+spread;
                    needle(sx,sy,sx+cosf(ti)*len,sy+sinf(ti)*len,thick*.46f,energy*(.62f+.45f*rnd()),d);
                }
            }
        }
        x=nx;y=ny;
    }
 }
 void fern(float x,float y,float a,float L,float e){
    for(int j=-2;j<=2;j++){
       spray(x,y,a+j*.36f+rnd()*.18f,L*(1.08f-.24f*abs(j))*(.78f+.43f*rnd()),.98f+.96f*rnd(),e*(.84f+.16f*rnd()),2);
    }
 }
 void init(int width,int height){
    if(w==width&&h==height)return;
    w=width;h=height;gen.seed(32889);k=h/1080.f;W=w/k;
    crystal.assign(w*h,0.f);veil.resize(w*h);salt.resize(w*h);edge.resize(w*h);
    for(int d:{-1,1}){
       float x=d<0?0.f:W;
       fern(x,1067,d<0?-.83f:-2.4f,d<0?412:396,.99f);
       fern(x,29,d<0?.48f:2.54f,d<0?340:289,.84f);
       fern(x,676,d<0?-.56f:-2.23f,d<0?276:382,.87f);
       fern(x-d*162,1094,d<0?-.31f:-2.94f,331,.72f);
       fern(x-d*284,-5,d<0?.54f:2.93f,188,.77f);
       for(int j=0;j<39;j++) {
          float y=rnd()*1080;
          spray(x,y,(d<0?0:3.14159f)+1.82f*(rnd()-.5f),72+122*rnd(),1.7f,.63f,2);
       }
    }
    for(int j=0;j<128;j++){
       float x=rnd()*W,lo=(j%2==0);
       spray(x,lo?1084:-2,(lo?-1.f:1.f)*(1.f+rnd()*1.34f),36+109*rnd(),1.35f,.42f+.4f*rnd(),2);
    }
    // Crystals form at independent nucleation sites across the title plate.
    for(int j=0;j<165;j++){
       float x=rnd()*W,y=542.f+370*rnd(),a=rnd()*6.283f;
       spray(x,y,a,58+135*rnd(),1.42f,.78f,2);
    }
    vector<float> raw=crystal;
    for(int j=0;j<h;j++)for(int i=0;i<w;i++){
       int id=j*w+i;
       float x=i/k,y=j/k;
       float m=grain(x*.0063f,y*.008f),b=grain(x*.030f+21,y*.024f+18);
       float c=grain((x-.63f*y)*.11f,(y+.49f*x)*.042f);
       float f=grain(x*.51f,y*.47f),p=hash2(i,j);
       float n=.47f*m+.25f*b+.14f*c+.09f*f+.05f*p;
       float dist=min(min(x,W-x),min(y,1080.f-y));
       float corner=sq(sat(1.f-min(x,W-x)/535))*sat(1.12f-min(y,1080.f-y)/392);
       float pad=dist-88.f*corner;
       float halo=sm(.93f-pad/186.f+1.55f*(n-.52f));
       float white=sm(1.28f-pad/85.f+2.24f*(n-.55f));
       veil[id]=sat((.21f*halo+.48f*white)*(.61f+.81f*f)+.13f*halo*p);
       salt[id]=sat(.5f+(n-.52f)*1.55f+(f-.5f)*.27f+(p-.5f)*.25f);
       edge[id]=sm(1.32f-dist/233.f+.41f*corner+.42f*(m-.47f));
       int xx=clamp(int(i+.5f+k*((b-.5f)*6+(f-.5f)*.54f)),0,w-1);
       int yy=clamp(int(j+.5f+k*((c-.5f)*3+(p-.5f)*.35f)),0,h-1);
       crystal[id]=sat(raw[yy*w+xx]*(1.25f+.55f*(p-.5f)));
    }
 }
} pane;
}
// Blend modes on straight sRGB. The two factors are monotone in local time.
// The underprint always contributes. No colour plate is alpha-keyed on top.
inline float overlay(float base,float pigment){
 return base + (2.f*pigment-1.f)*min(base,1.f-base);
}
inline float reflect(float base,float light){return base+(1.f-base)*light;}
inline float rising(float age,float delay,float duration){
 return sm((age-delay)/duration);
}
extern "C" void letter(uint8_t* data,const uint8_t* blur,int w,int h,int W,int H,int bx,int by,float age){
 if(age<=0.f)return;
 pane.init(W,H);
 for(int j=0;j<h;j++)for(int i=0;i<w;i++){
    int idx=j*w+i;auto *c=data+idx*4;
    if(!c[3])continue;
    int id=clamp(j+by,0,H-1)*W+clamp(i+bx,0,W-1);
    float grain=pane.salt[id],branch=pane.crystal[id];
    float bevel=1.f-blur[idx]/255.f;
    float outer=sat(abs(float(i+bx)/W-.5f)*2.f);
    float phase=sat(.16f+.34f*(1-outer)+.33f*(1-grain)-bevel*.47f-.24f*branch);
    float cover=rising(age,.68f*phase,.40f);
    if(cover==0)continue;
    float v=sat((grain-.50f)*2.3f+.49f+branch*.85f-.56f*bevel);
    float dust=cover*(.34f*sm((grain-.49f)*6.f)+.50f*branch);
    float a=c[3];
    for(int l=0;l<3;l++){
        float base=c[l]/a;
        float ink=overlay(base,sat(v+.12f-.095f*l));
        float lit=reflect(mix(base,ink,.93f*cover),dust);
        c[l]=uint8_t(sat(lit)*a+.5f);
    }
 }
}
extern "C" void glass(uint8_t* data,int W,int H,float opacity,float cx,float cy,float ww,float hh,float age){
 if(age<=0.f)return;
 pane.init(W,H);
 for(int j=0;j<H;j++)for(int i=0;i<W;i++){
    int id=j*W+i;
    auto* p=data+4*id;
    float x=i/pane.k,y=j/pane.k;
    float grain=pane.salt[id],edge=pane.edge[id],cr=pane.crystal[id];
    float gate=sm(1.52f-abs(y-cy)/(hh*.90f))*sm((ww*.57f-abs(x-cx))/75.f);
    float dist=sat(min(min(x,pane.W-x),min(y,1080.f-y))/390.f);
    float phase=sat(.62f*dist+.21f*(1-grain)+.105f*(1.f-y/1080.f)-cr*.067f);
    float grow=rising(age,phase*.77f,.29f);
    float scatter=grow*(.44f+.56f*age);
    float strength=opacity*sat(.23f+.84f*edge+.25f*gate);
    // Quiet area for the narrow format.
    if(W*3==H*4)strength*=1.f-.82f*sm((505.f-abs(x-cx))/111.f)*sm((86.f-abs(y-cy-161.f))/50.f);
    float m=strength*scatter;
    if(m<.001f)continue;
    float haze=pane.veil[id];
    float v=sat(.48f+(.48f+.66f*edge)*(grain-.46f)+.68f*haze+cr*.91f);
    float glint=sat(cr*(.64f+.30f*grain)+.15f*haze*grain);
    float power=m*(.28f+.46f*edge+.23f*gate+.16f*haze);
    for(int l=0;l<3;l++){
       float base=p[l]/255.f;
       float ink=overlay(base,sat(v+.128f-.072f*l));
       float lit=reflect(mix(base,ink,power),m*glint*(.84f-l*.108f));
       p[l]=uint8_t(sat(lit)*255.f+.5f);
    }
 }
}
