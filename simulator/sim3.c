// 台灣16張麻將自我對戰模擬器。用法: ./sim 局數 種子 表格檔(或 -) 輸出檔 模式字串 [讀牌樣本檔]
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <stdint.h>
typedef uint8_t u8; typedef uint64_t u64;
#define N9 1953125
#define N7 78125
static u8 (*T9)[12],(*T7)[12]; // [pair*6+meld]
static int P5[10];
static u64 S[2];
static inline u64 rn(){u64 a=S[0],b=S[1];S[0]=b;a^=a<<23;S[1]=a^b^(a>>17)^(b>>26);return S[1]+b;}
static inline double rf(){return (rn()>>11)*(1.0/9007199254740992.0);}
// ---- 建表: 每一花色要湊成 m 組面子 + p 個眼, 最少還差幾張 ----
typedef struct{u8 v[3][3][2][6];}DP; // a=從i-1起的順子數, b=從i-2起的順子數
static void rec(int i,int key,const DP*d,int n,u8(*T)[12],int seq,int tot){
  if(i==n){for(int p=0;p<2;p++)for(int m=0;m<6;m++)T[key][p*6+m]=d->v[0][0][p][m];return;}
  for(int have=0;have<5&&tot+have<=17;have++){
    DP e;memset(&e,99,sizeof e);
    for(int a=0;a<3;a++)for(int b=0;b<3;b++)for(int p=0;p<2;p++)for(int m=0;m<6;m++){
      int c=d->v[a][b][p][m];if(c>=99)continue;
      for(int s=0;s<(seq&&i<n-2?3:1);s++)for(int t=0;t<2;t++)for(int q=0;q<2-p;q++){
        int need=a+b+s+3*t+2*q,mm=m+s+t;if(need>4||mm>5)continue;
        int cc=c+(need>have?need-have:0);u8*z=&e.v[s][a][p+q][mm];if(cc<*z)*z=cc;}
    }
    rec(i+1,key+have*P5[i],&e,n,T,seq,tot+have);
  }
}
static inline void mrg(const u8*A,const u8*B,u8*R,int M){
  for(int m=0;m<=M;m++){int x=99,y=99;for(int k=0;k<=m;k++){int v=A[k]+B[m-k];if(v<x)x=v;v=A[6+k]+B[m-k];if(v<y)y=v;v=A[k]+B[6+m-k];if(v<y)y=v;}R[m]=x;R[6+m]=y;}
}
static inline int fin(const u8*A,const u8*B,int M){int y=99;for(int k=0;k<=M;k++){int v=A[6+k]+B[M-k];if(v<y)y=v;v=A[k]+B[6+M-k];if(v<y)y=v;}return y;}
static inline const u8* tb(int g,int key){return g<3?T9[key]:T7[key];}
static int G[34],PW[34],RK[34];
typedef struct{int k[4];}Key;
static inline Key mk(const u8*h){Key K={{0,0,0,0}};for(int i=0;i<34;i++)K.k[G[i]]+=h[i]*PW[i];return K;}
static int cost(Key K,int M){u8 a[12],b[12];mrg(tb(0,K.k[0]),tb(1,K.k[1]),a,M);mrg(tb(2,K.k[2]),tb(3,K.k[3]),b,M);return fin(a,b,M);}
static void others(Key K,int M,u8 O[4][12]){u8 a[12],b[12];mrg(tb(0,K.k[0]),tb(1,K.k[1]),a,M);mrg(tb(2,K.k[2]),tb(3,K.k[3]),b,M);
  mrg(tb(1,K.k[1]),b,O[0],M);mrg(tb(0,K.k[0]),b,O[1],M);mrg(a,tb(3,K.k[3]),O[2],M);mrg(a,tb(2,K.k[2]),O[3],M);}
// 進張: 回傳張數, mask=哪些牌
static int uke(Key K,int M,int c,const u8*h,const int*un,u64*mask){u8 O[4][12];others(K,M,O);int n=0;u64 m=0;
  for(int t=0;t<34;t++){if(h[t]>=4)continue;int g=G[t];if(fin(tb(g,K.k[g]+PW[t]),O[g],M)<c){m|=1ull<<t;n+=un[t]>0?un[t]:0;}}
  if(mask)*mask=m;return n;}
// ---- 表格 ----
#define NS 7   // 0..5 向聽, 6=已報聽
#define NW 10
#define NU 7
static double Tten[25][6],Tdan[3][5][4][4],Twin[NS][NW][NU],Tuc[NS][NU],Tsig[3][3],Text[3],Tcor[3][6],TcorV[3][6];static int hasT=0;
static const int UE[2][NU]={{0,2,4,6,8,12,999},{8,16,24,36,52,72,999}};
static inline int zs(int s){return s==0||s==6;}
static inline int ubin(int s,int u){int i=0;while(u>UE[!zs(s)][i])i++;return i;}
static inline int cls(int t){if(t>=27)return 4;int r=RK[t];r=r>4?8-r:r;return r>3?3:r;}
static double winp0(int s,int u,int w){double wx=(w-4)/8.0;if(wx<0)wx=0;if(wx>NW-1)wx=NW-1;int w0=(int)wx;if(w0>NW-2)w0=NW-2;double wf=wx-w0;
  int i=0;const double*c=Tuc[s];while(i<NU-2&&u>c[i+1])i++;double uf=(u-c[i])/(c[i+1]-c[i]);if(uf<0)uf=0;if(uf>1)uf=1;
  #define W(a,b) Twin[s][a][b]
  return (1-wf)*((1-uf)*W(w0,i)+uf*W(w0,i+1))+wf*((1-uf)*W(w0+1,i)+uf*W(w0+1,i+1));}
static double winp(int s,int u,int w){double f=1;while(s>5){s--;f*=.6;}return f*winp0(s<0?0:s,u,w);}
// ---- 牌局 ----
typedef struct{int def;double L;int call;int rnd;int tai;int decl;}Pol; // call:0不吃碰 1看分數 2有進就叫 3能碰就碰; tai:看台數; decl:0不報 1看分數 2隨機一半 3看分數+兩成隨機
static Pol pol[4];
typedef struct{u8 k,t;}Meld; // k:0吃 1碰 2明槓/加槓 3暗槓
static u8 h[4][34],fl[4][8];static Meld ml[4][5];static int nop[4],nd[4],dl[4][60],pub[34];static u64 passed[4],wt[4];static int ten[4],own[4][34],dec[4],nfl[4];
static int wall[144],fr,bk,dealer,streak,roundw;static double KAP=.065,GAIN=1.66;
static int WL(){return bk-fr-16;}
static void unseen(int p,int*un){for(int t=0;t<34;t++)un[t]=4-pub[t]-h[p][t];}
static int openM(int p){for(int i=0;i<nop[p];i++)if(ml[p][i].k!=3)return 1;return 0;}
static int hv(int p,int t){return (t>=31)+(t==27+roundw)+(t==27+(p-dealer+4)%4);} // 這張字牌成刻有幾台
static int flTai(int p){int n=0,s=(p-dealer+4)%4;n+=fl[p][s]+fl[p][4+s];for(int o=0;o<8;o+=4)if(fl[p][o]&&fl[p][o+1]&&fl[p][o+2]&&fl[p][o+3])n+=2;return n;}
// ---- 算台(與網頁 engine.js 同規則, 有交叉比對) ----
typedef struct{int self,kong,last,rob,first,waits,tile,decl;}Ctx;
static int bestTai;static int S_k[5],S_t[5];
static void dcp(u8*q,int i,int n,int M,int pair,int p,const Ctx*c,int base){
  while(i<34&&!q[i])i++;
  if(i==34){if(pair<0||n!=M)return;int a=base,tr[5],nt=0,conc=0,chow=0;
    for(int k=0;k<n;k++)if(S_k[k]){tr[nt++]=S_t[k];conc++;}else chow++;
    for(int k=0;k<nop[p];k++)if(ml[p][k].k){tr[nt++]=ml[p][k].t;if(ml[p][k].k==3)conc++;}
    int dr=0,wd=0,wr=0,ws=0,hon=0;for(int k=0;k<nt;k++){if(tr[k]>=31)dr++;else if(tr[k]>=27){wd++;wr|=tr[k]==27+roundw;ws|=tr[k]==27+(p-dealer+4)%4;}hon|=tr[k]>=27;}hon|=pair>=27;
    if(dr==3)a+=8;else if(dr==2&&pair>=31)a+=4;else a+=dr;
    if(wd==4)a+=16;else if(wd==3&&pair>=27&&pair<31)a+=8;else a+=wr+ws;
    if(nt==5)a+=4;
    if(!c->self){int in=0,ch=0;for(int k=0;k<n;k++){if(S_k[k]&&S_t[k]==c->tile)in=1;if(!S_k[k]&&c->tile>=S_t[k]&&c->tile<=S_t[k]+2)ch=1;}if(in&&!ch&&pair!=c->tile)conc--;}
    a+=conc>=5?8:conc==4?5:conc==3?2:0;
    if(!nt&&!hon&&!nfl[p]&&!c->self&&c->waits>1){for(int k=0;k<n;k++)if(!S_k[k]&&((S_t[k]==c->tile&&RK[c->tile]<6)||(S_t[k]+2==c->tile&&RK[c->tile]>2))){a+=2;break;}}
    if(a>bestTai)bestTai=a;return;}
  if(q[i]>=3&&n<M){q[i]-=3;S_k[n]=1;S_t[n]=i;dcp(q,i,n+1,M,pair,p,c,base);q[i]+=3;}
  if(i<27&&RK[i]<7&&q[i+1]&&q[i+2]&&n<M){q[i]--;q[i+1]--;q[i+2]--;S_k[n]=0;S_t[n]=i;dcp(q,i,n+1,M,pair,p,c,base);q[i]++;q[i+1]++;q[i+2]++;}
  if(pair<0&&q[i]>=2){q[i]-=2;dcp(q,i,n,M,i,p,c,base);q[i]+=2;}
}
static int taiOf(int p,u8*H,const Ctx*c){int cl=!openM(p),b=0;b+=cl&&c->self?3:cl||c->self?1:0;b+=flTai(p);int full=nop[p]==5&&!cl;
  if(c->waits==1&&!full)b++;if(c->kong&&c->self)b++;if(c->last)b++;if(c->rob)b++;if(c->first&&c->self)b+=16;if(full)b+=c->self?1:2;if(c->decl)b++;
  int su[4]={0};for(int t=0;t<34;t++)su[G[t]]+=H[t];for(int k=0;k<nop[p];k++)su[G[ml[p][k].t]]+=3;int ns=!!su[0]+!!su[1]+!!su[2];
  if(!ns)b+=16;else if(ns==1)b+=su[3]?4:8;
  bestTai=-1;u8 q[34];memcpy(q,H,34);dcp(q,0,0,5-nop[p],-1,p,c,b);return bestTai<0?b:bestTai;}
// ---- 做牌訊號: 對手 j 是否像在收單一花色; 回傳 0無 1弱 2強, *g=花色 ----
static int signal_(int j,int*g){int f=-1,n=0;*g=-1;for(int i=0;i<nop[j];i++)if(ml[j][i].k!=3){int s=G[ml[j][i].t];n++;if(s<3){if(f>=0&&f!=s)return 0;f=s;}}
  int c[4]={0};for(int i=0;i<nd[j];i++)c[G[dl[j][i]]]++;
  if(f<0){if(nd[j]<7)return 0;int z=-1;for(int s=0;s<3;s++)if(!c[s]){if(z>=0)return 0;z=s;}if(z<0)return 0;*g=z;return 1;}
  if(nd[j]<4)return 0;*g=f;if(c[f]==0)return n>=2?2:1;if(c[f]==1&&n>=2&&nd[j]>=6)return 1;*g=-1;return 0;}
static int status(int j,int t,const int*un){
  if(own[j][t])return 0;if(t>=27)return 3;int r=RK[t],open=0,sides=0;
  if(r>=3){sides++;if(!own[j][t-3]&&un[t-1]>0&&un[t-2]>0)open++;}
  if(r<=5){sides++;if(!own[j][t+3]&&un[t+1]>0&&un[t+2]>0)open++;}
  if(open==0)return 1;if(open<sides)return 2;return 3;}
static inline int band(int n){return n<=6?0:n<=12?1:2;}
static double tenp(int j){return dec[j]?1:Tten[nd[j]>24?24:nd[j]][nop[j]];}
static double waitp(int p,int j,int t,const int*un,int lv,int g){if(passed[j]>>t&1)return 0;int s=h[p][t]?3-un[t]:4-un[t];if(s<0)s=0;if(s>3)s=3;
  double b=Tdan[band(nd[j])][cls(t)][status(j,t,un)][s];if(lv)b*=Tsig[lv][t>=27?1:G[t]==g?0:2];return b>.95?.95:b;}
typedef struct{int lv[4],g[4];double ten[4],loss[4];}Opp;
static double lossOf(int p,int j,int lv){double v=5+Text[lv]+dec[j]+flTai(j);if(j==dealer||p==dealer)v+=1+2*streak;for(int i=0;i<nop[j];i++)if(ml[j][i].k&&ml[j][i].t>=27)v+=hv(j,ml[j][i].t);return v;}
static void opp(int p,Opp*o){for(int j=0;j<4;j++)if(j!=p){o->lv[j]=signal_(j,&o->g[j]);o->ten[j]=tenp(j);o->loss[j]=lossOf(p,j,o->lv[j]);}}
static double danger(int p,int t,const int*un,const Opp*o,double*pay){double q=1,l=0;for(int j=0;j<4;j++)if(j!=p){double a=o->ten[j]*waitp(p,j,t,un,o->lv[j],o->g[j]);q*=1-a;l+=a*o->loss[j];}if(pay)*pay=l;return 1-q;}
// ---- 牌路: 0一般 1..3混一色(萬筒條) 4..6清一色 7碰碰胡 ----
#define NP 8
static int pungCost(const u8*H,int M){int a=0,b=0,c=0;for(int t=0;t<34;t++){if(H[t]>=3)a++;else if(H[t]==2)b++;else if(H[t])c++;}int need=M+1,s=0,tr=M;
  while(need>0){int v=a?(a--,3):b?(b--,2):c?(c--,1):0;if(!v)break;if(tr>0){s+=v;tr--;}else s+=v>2?2:v;need--;}return 3*M+2-s;}
static int planOk(int p,int k){for(int i=0;i<nop[p];i++){int g=G[ml[p][i].t];if(k<=3){if(g!=3&&g!=k-1)return 0;}else if(k<=6){if(g!=k-4)return 0;}else if(!ml[p][i].k)return 0;}return 1;}
static int planCost(Key K,const u8*H,int M,int k){return k==0?cost(K,M):k<=3?fin(tb(k-1,K.k[k-1]),tb(3,K.k[3]),M):k<=6?tb(k-4,K.k[k-4])[6+M]:pungCost(H,M);}
static int planUke(Key K,u8*H,int M,int k,int c,const int*un){if(k==0)return uke(K,M,c,H,un,0);int n=0;
  if(k<=6){int g=(k-1)%3;for(int i=0;i<9;i++){int t=g*9+i;if(H[t]>=4||un[t]<=0)continue;Key Q=K;Q.k[g]+=PW[t];if(planCost(Q,H,M,k)<c)n+=un[t];}
    if(k<=3)for(int t=27;t<34;t++){if(H[t]>=4||un[t]<=0)continue;Key Q=K;Q.k[3]+=PW[t];if(planCost(Q,H,M,k)<c)n+=un[t];}return n;}
  for(int t=0;t<34;t++)if(un[t]>0&&H[t]<4&&H[t]<3){H[t]++;if(pungCost(H,M)<c)n+=un[t];H[t]--;}return n;}
static double fixedV(int p){double v=5+flTai(p)+dec[p];v+=p==dealer?1+2*streak:(1+2*streak)/3.;return v;}
static double planV(int p,const u8*H,int k){double v=0;for(int t=27;t<34;t++){int x=hv(p,t);if(!x)continue;if(H[t]>=3)v+=x;else if(H[t]==2)v+=x*(k==7?.8:k>=4&&k<=6?0:.4);}
  for(int i=0;i<nop[p];i++)if(ml[p][i].k&&ml[p][i].t>=27)v+=hv(p,ml[p][i].t);
  v+=openM(p)?.33:1.67;
  if(k>=1&&k<=3)v+=4;else if(k>=4&&k<=6)v+=8;else if(k==7){v+=4;int c=0;for(int t=0;t<34;t++)c+=H[t]>=3;for(int i=0;i<nop[p];i++)c+=ml[p][i].k==3;if(c>=2)v+=c>=4?5:c==3?2:.8;}
  return v;}
// 聽牌時直接對每張等的牌算台
static double exactV(int p,u8*H,Key K,int M,const int*un){u64 m;uke(K,M,1,H,un,&m);int w=__builtin_popcountll(m);double s=0,n=0;Ctx c={0};c.waits=w;
  for(int t=0;t<34;t++)if((m>>t&1)&&un[t]>0){H[t]++;c.tile=t;c.self=0;double a=taiOf(p,H,&c);c.self=1;double b=taiOf(p,H,&c);H[t]--;s+=un[t]*(.67*a+.33*b);n+=un[t];}
  return n?s/n-flTai(p):0;}
typedef struct{int t,s,u,k,ns,nu;double sc,w,d,v,ev;}Ch; // k=牌路, ns/nu=一般牌路的向聽/進張
static int plans(int p,Key K,const u8*H,int M,int*c,int slack){int c0=planCost(K,H,M,0);c[0]=c0;for(int k=1;k<NP;k++){c[k]=99;if(!pol[p].tai||!planOk(p,k))continue;int x=planCost(K,H,M,k);if(x<=c0+slack)c[k]=x;}return c0;}
static inline double cor(int k,int s){int a=k==0?0:k==7?2:1;return Tcor[a][s>5?5:s<0?0:s];}
static inline double corV(int k,int s){int a=k==0?0:k==7?2:1;return TcorV[a][s>5?5:s<0?0:s];}
// 評估「打完後的16張」: 所有牌路取期望值最高
static void evalState(int p,u8*H,Key K,int M,const int*un,const int*c,const int*mn,const double*top,Ch*o){
  o->ev=-1;double fx=fixedV(p);int wl=WL();
  for(int k=0;k<NP;k++){if(c[k]>=90)continue;int s=c[k]-1,u=planUke(K,H,M,k,c[k],un);double w=winp(s,u,wl);if(mn&&c[k]>mn[k]&&w>top[k]*.9)w=top[k]*.9;
    if(k==0){o->ns=s;o->nu=u;}
    double v=pol[p].tai?(k==0&&s==0?exactV(p,H,K,M,un):planV(p,H,k)):1.5;if(k&&s==0)continue; // 聽牌後由一般牌路的精算台數代表
    w*=cor(k,s);if(w>.97)w=.97;v=(fx+v)*corV(k,s);double ev=w*v;if(ev>o->ev){o->ev=ev;o->w=w;o->v=v;o->s=s;o->u=u;o->k=k;}}}
static Ch choose(int p){int un[34];unseen(p,un);int M=5-nop[p];Key K=mk(h[p]);Ch b;memset(&b,0,sizeof b);b.t=-1;b.sc=-1e9;
  if(pol[p].rnd||!hasT){int cs[34],mn=99;for(int t=0;t<34;t++)if(h[p][t]){Key Q=K;Q.k[G[t]]-=PW[t];cs[t]=cost(Q,M);if(cs[t]<mn)mn=cs[t];}
    for(int t=0;t<34;t++)if(h[p][t]&&cs[t]==mn){Key Q=K;Q.k[G[t]]-=PW[t];h[p][t]--;int u=pol[p].rnd?0:uke(Q,M,mn,h[p],un,0);h[p][t]++;double sc=pol[p].rnd?rf():u-0.01*(t<27?5-abs(RK[t]-4):0)+1e-6*rf();if(sc>b.sc){b.sc=sc;b.t=t;b.s=b.ns=mn-1;b.u=b.nu=u;}}
    return b;}
  int cs[34][NP],mn[NP];double top[NP];for(int k=0;k<NP;k++){mn[k]=99;top[k]=0;}
  for(int t=0;t<34;t++)if(h[p][t]){Key Q=K;Q.k[G[t]]-=PW[t];h[p][t]--;plans(p,Q,h[p],M,cs[t],3);h[p][t]++;for(int k=0;k<NP;k++)if(cs[t][k]<mn[k])mn[k]=cs[t][k];}
  int wl=WL();for(int t=0;t<34;t++)if(h[p][t]){Key Q=K;Q.k[G[t]]-=PW[t];h[p][t]--;for(int k=0;k<NP;k++)if(cs[t][k]==mn[k]&&mn[k]<90){double w=winp(mn[k]-1,planUke(Q,h[p],M,k,mn[k],un),wl);if(w>top[k])top[k]=w;}h[p][t]++;}
  Opp o;opp(p,&o);double hb=(wl-24)/36.;if(hb>1)hb=1;
  for(int t=0;t<34;t++)if(h[p][t]){Key Q=K;Q.k[G[t]]-=PW[t];h[p][t]--;Ch c;memset(&c,0,sizeof c);c.t=t;evalState(p,h[p],Q,M,un,cs[t],mn,top,&c);h[p][t]++;
    double pay=0;c.d=pol[p].def?danger(p,t,un,&o,&pay):0;
    c.sc=c.ev*GAIN*(1-c.d)-pol[p].L*pay+1e-4*c.u-1e-4*(t>=27?0:5-abs(RK[t]-4))-5e-3*(cs[t][0]-mn[0]);
    if(t>=27&&h[p][t]==1&&c.s>=1&&c.k==0&&hb>0)c.sc+=KAP*hb*(hv(p,t)?.95:1);
    if(c.sc>b.sc)b=c;}
  return b;}
static double stayEV(int p,Ch*o){int un[34];unseen(p,un);int M=5-nop[p],c[NP];Key K=mk(h[p]);plans(p,K,h[p],M,c,3);memset(o,0,sizeof *o);evalState(p,h[p],K,M,un,c,0,0,o);return o->ev*GAIN;}
// 報聽划不划算: 已聽牌且打完(16張)
static double declGain(int p,int u,double v,double w0){return winp0(6,u,WL())*(v+1)-w0*v;}
// ---- 統計 ----
typedef long long ll;
static ll sTen[25][6][2],sDan[3][5][4][4][2],sWin[NS][NW][NU][3];static double sUc[NS][NU];static ll sSig[3][3][2];static double sSigE[3][3],sExt[3][2],sCor[3][6][5];
static ll sPair[10][9][9],sPn[10],sWait[16][5],nTaiH[3][20];
static double K_[4][10]; // 局,胡,自摸,放槍,聽過牌,聽牌巡和,點數(台為單位),台數和,報聽局,大牌局
static ll nDraw,nHand,calD[20][2],calT[20][2],calW[20][2],calA[20][2];static double calDs[20],calTs[20],calWs[20],calAs[20];
static ll calV[12][1];static double calVs[12][2];
static ll sLen;static FILE*rd,*dump;
typedef struct{int p,s,w,u,k,ks;double pw,ev,v;}Rec;static Rec rc[400];static int nr;
static int firstT[4],ftype[4],fcount[4];
static void cal(ll c[][2],double*s,double p,int y){static const double e[20]={.002,.005,.01,.015,.02,.03,.04,.05,.07,.1,.13,.16,.2,.25,.3,.4,.5,.6,.75,2};int i=0;while(p>e[i])i++;c[i][0]++;c[i][1]+=y;s[i]+=p;}
static int comp(int p,int a,int b,int M){if(!h[p][a])return 0;h[p][a]--;int ok=0;if(h[p][b]){h[p][b]--;ok=cost(mk(h[p]),M)==0;h[p][b]++;}h[p][a]++;return ok;}
static int wtype(int p,u64 m){int M=5-nop[p],w[34],n=0;for(int t=0;t<34;t++)if(m>>t&1)w[n++]=t;
  if(n>=3)return 10;if(n==1){int t=w[0];if(t>=27)return 8;int r=RK[t];
    if(r==2&&comp(p,t-2,t-1,M-1))return 0;if(r==6&&comp(p,t+1,t+2,M-1))return 0;
    if(r>0&&r<8&&comp(p,t-1,t+1,M-1))return 1; return 9;}
  if(w[1]-w[0]==3&&G[w[0]]==G[w[1]]&&w[0]<27&&comp(p,w[0]+1,w[0]+2,M-1))return 2+RK[w[0]];
  if(h[p][w[0]]>=2&&h[p][w[1]]>=2)return 11;return 12;}
static int drawT(int p,int back){for(;;){if(WL()<=0)return -1;int t=back?wall[--bk]:wall[fr++];if(t<34){h[p][t]++;return t;}fl[p][t-34]=1;nfl[p]++;back=1;}}
static int winner(int from,int t){for(int k=1;k<4;k++){int j=(from+k)%4;if(ten[j]&&(wt[j]>>t&1))return j;}return -1;}
static void refresh(int p){int un[34];unseen(p,un);int M=5-nop[p];Key Q=mk(h[p]);int c=cost(Q,M);ten[p]=0;wt[p]=0;if(c==1){u64 m;uke(Q,M,1,h[p],un,&m);if(m){ten[p]=1;wt[p]=m;}}}
static void dumpS(int p,Ch c){fprintf(dump,"{\"p\":%d,\"dealer\":%d,\"streak\":%d,\"round\":%d,\"live\":%d,\"L\":%g,\"t\":%d,\"sc\":%.9g,\"w\":%.9g,\"d\":%.9g,\"v\":%.9g,\"k\":%d,\"s\":%d,\"u\":%d,\"pub\":[",p,dealer,streak,roundw,WL(),pol[p].L,c.t,c.sc,c.w,c.d,c.v,c.k,c.s,c.u);
  for(int t=0;t<34;t++)fprintf(dump,"%s%d",t?",":"",pub[t]);fprintf(dump,"],\"pl\":[");
  for(int j=0;j<4;j++){fprintf(dump,"%s{\"h\":[",j?",":"");for(int t=0;t<34;t++)fprintf(dump,"%s%d",t?",":"",h[j][t]);fprintf(dump,"],\"m\":[");for(int i=0;i<nop[j];i++)fprintf(dump,"%s[%d,%d]",i?",":"",ml[j][i].k,ml[j][i].t);
    fprintf(dump,"],\"d\":[");for(int i=0;i<nd[j];i++)fprintf(dump,"%s%d",i?",":"",dl[j][i]);fprintf(dump,"],\"f\":[");int z=0;for(int i=0;i<8;i++)if(fl[j][i])fprintf(dump,"%s%d",z++?",":"",34+i);fprintf(dump,"],\"pass\":[");z=0;for(int t=0;t<34;t++)if(passed[j]>>t&1)fprintf(dump,"%s%d",z++?",":"",t);fprintf(dump,"],\"dec\":%d}",dec[j]);}
  fprintf(dump,"]}\n");}
static void play(int dl0){
  dealer=dl0;{double r=rf();streak=r<.7?0:r<.9?1:2;}roundw=rn()%4;
  memset(h,0,sizeof h);memset(fl,0,sizeof fl);memset(nfl,0,sizeof nfl);memset(nop,0,sizeof nop);memset(nd,0,sizeof nd);memset(pub,0,sizeof pub);memset(passed,0,sizeof passed);memset(ten,0,sizeof ten);memset(own,0,sizeof own);memset(dec,0,sizeof dec);memset(firstT,0,sizeof firstT);nr=0;
  for(int i=0;i<144;i++)wall[i]=i<136?i/4:34+i-136;for(int i=143;i>0;i--){int j=rn()%(i+1);int x=wall[i];wall[i]=wall[j];wall[j]=x;}
  fr=0;bk=144;for(int p=0;p<4;p++)for(int k=0;k<16;k++)drawT(p,0);
  int p=dealer,win=-1,from=-1,last=-1,wtile=-1,kong=0,rob=0,first=1,need=1,claimed=0;int trueT[4]={0},sigL[4];
  for(int j=0;j<4;j++)refresh(j);
  for(;;){
    if(need){last=drawT(p,0);if(last<0)break;kong=0;}
    need=1;int M=5-nop[p];
    if(!claimed){
      again:
      if(cost(mk(h[p]),M)==0){win=p;from=p;wtile=last;break;}
      first=0;
      if(WL()>0&&!dec[p])for(int t=0;t<34;t++){int pg=-1;for(int i=0;i<nop[p];i++)if(ml[p][i].k==1&&ml[p][i].t==t)pg=i;
        if(h[p][t]==4){int c0=99;Key Q=mk(h[p]);for(int d=0;d<34;d++)if(h[p][d]){Key R=Q;R.k[G[d]]-=PW[d];int c=cost(R,M);if(c<c0)c0=c;}
          h[p][t]=0;int c1=cost(mk(h[p]),M-1);if(c1<=c0){ml[p][nop[p]++]=(Meld){3,t};pub[t]=4;M--;last=drawT(p,1);if(last<0)goto out;kong=1;goto again;}h[p][t]=4;}
        else if(h[p][t]==1&&pg>=0){h[p][t]=0;pub[t]=4;ml[p][pg].k=2;int w=winner(p,t);if(w>=0){win=w;from=p;wtile=t;rob=1;goto out;}for(int j=0;j<4;j++)if(j!=p)passed[j]|=1ull<<t;last=drawT(p,1);if(last<0)goto out;kong=1;goto again;}
      }
    }
    first=0;
    int un[34];unseen(p,un);Opp o;if(hasT)opp(p,&o);
    if(!pol[p].rnd)for(int j=0;j<4;j++)if(j!=p&&nd[j]>0){int g,lv=signal_(j,&g);
      if(!dec[j]){int n=nd[j]>24?24:nd[j];sTen[n][nop[j]][0]++;sTen[n][nop[j]][1]+=ten[j];if(hasT)cal(calT,calTs,tenp(j),ten[j]);}
      if(ten[j])for(int t=0;t<34;t++)if(h[p][t]&&!(passed[j]>>t&1)){int s=3-un[t];if(s<0)s=0;int y=wt[j]>>t&1;
        if(!lv){ll*z=sDan[band(nd[j])][cls(t)][status(j,t,un)][s];z[0]++;z[1]+=y;}
        else if(hasT){int c=t>=27?1:G[t]==g?0:2;sSig[lv][c][0]++;sSig[lv][c][1]+=y;sSigE[lv][c]+=Tdan[band(nd[j])][cls(t)][status(j,t,un)][s];}}
    }
    if(rd&&rf()<0.02){for(int j=0;j<4;j++)if(j!=p&&nd[j]>1){int U=0,hs=0,g,lv=signal_(j,&g);for(int t=0;t<34;t++){U+=un[t];hs+=h[j][t];}
      for(int t=0;t<34;t++)if(un[t]>0){float r[14]={0};r[0]=h[j][t];r[1]=(float)un[t]*hs/U;r[2]=cls(t);r[3]=band(nd[j]);
        for(int d=0;d<nd[j];d++){int x=dl[j][d];if(G[x]!=G[t]&&x!=t)continue;if(t>=27&&x!=t)continue;int k=abs(x-t);if(k>3)continue;r[4+k+(d>=5?4:0)]++;}
        r[12]=lv;r[13]=lv?(t>=27?1:G[t]==g?0:2):0;fwrite(r,4,14,rd);}}}
    Ch c;int t;
    if(dec[p]){t=last;memset(&c,0,sizeof c);c.t=t;c.s=0;c.k=-1;}
    else{c=choose(p);t=c.t;if(dump&&!pol[p].rnd&&pol[p].tai&&rf()<.02)dumpS(p,c);}
    if(hasT&&!pol[p].rnd){if(!dec[p]){int y=0;for(int j=0;j<4;j++)if(j!=p&&ten[j]&&(wt[j]>>t&1))y=1;cal(calD,calDs,danger(p,t,un,&o,0),y);}
      if(nr%3==0)for(int x=0;x<34;x++)if(h[p][x]){int z=0;for(int j=0;j<4;j++)if(j!=p&&ten[j]&&(wt[j]>>x&1))z=1;cal(calA,calAs,danger(p,x,un,&o,0),z);}}
    h[p][t]--;pub[t]++;dl[p][nd[p]++]=t;if(!own[p][t])own[p][t]=nd[p];
    if(!dec[p])passed[p]=0;passed[p]|=1ull<<t;refresh(p);
    // 報聽
    int justD=0;if(ten[p]&&!dec[p]&&pol[p].decl&&WL()>=4&&!pol[p].rnd){int u2=0;int uu[34];unseen(p,uu);for(int x=0;x<34;x++)if(wt[p]>>x&1)u2+=uu[x];
      int yes=0;if(pol[p].decl==2||!hasT)yes=rf()<.5;else{if(pol[p].decl==3&&rf()<.2)yes=rf()<.5;else yes=(pol[p].decl<10||rf()*100<pol[p].decl)&&u2>0&&declGain(p,u2,c.v>0?c.v:6.5,winp0(0,u2,WL()))>0;}if(yes){dec[p]=1;justD=1;}}
    if(c.k>=0||!hasT){if(!hasT){c.ns=c.s;c.nu=c.u;}int si=justD?6:c.ns<0?0:c.ns>5?5:c.ns;
      rc[nr++]=(Rec){p,si,WL(),c.nu,c.k==0?0:c.k==7?2:1,c.s>5?5:c.s<0?0:c.s,hasT?(justD?winp0(6,c.nu,WL()):c.w):0,c.ev,c.v};}
    if(ten[p]&&!firstT[p]){firstT[p]=nd[p];ftype[p]=wtype(p,wt[p]);int uu[34];unseen(p,uu);int z=0;for(int x=0;x<34;x++)if(wt[p]>>x&1)z+=uu[x]>0?uu[x]:0;fcount[p]=z;}
    if(nd[p]==8)for(int g=0;g<3;g++){u8*q=h[p]+g*9;for(int y=0;y<=9;y++){if(y){int oo=own[p][g*9+y-1];if(!oo||oo>4)continue;}sPn[y]++;for(int a=0;a<9;a++)for(int b=a;b<9;b++)if(a==b?q[a]>0:(q[a]&&q[b]))sPair[y][a][b]++;}}
    int w=winner(p,t);if(w>=0){win=w;from=p;wtile=t;break;}
    for(int j=0;j<4;j++)if(j!=p)passed[j]|=1ull<<t;
    if(WL()<=0)break;
    int who=-1,kind=0,ca=0,cb=0;
    for(int k=1;k<4&&who<0;k++){int j=(p+k)%4;if(!pol[j].call||dec[j]||h[j][t]<2)continue;int Mj=5-nop[j];int c0=cost(mk(h[j]),Mj);
      if(h[j][t]==3){h[j][t]=0;int c1=cost(mk(h[j]),Mj-1);h[j][t]=3;if(c1<=c0){who=j;kind=2;break;}}
      Ch st;double sv=pol[j].call==1&&hasT?stayEV(j,&st):0;
      h[j][t]-=2;pub[t]+=2;ml[j][nop[j]++]=(Meld){1,t};Ch a=choose(j);nop[j]--;h[j][t]+=2;pub[t]-=2;
      int yes=pol[j].call==3?1:pol[j].call==1&&hasT?a.sc>sv:a.ns<c0-1;
      if(yes){who=j;kind=1;}}
    if(who<0){int j=(p+1)%4;if(pol[j].call&&!dec[j]&&t<27){int r=RK[t];int Mj=5-nop[j];int c0=cost(mk(h[j]),Mj);Ch st;double sv=0,bs=-1e9;int bss=99,got=0;
      for(int oo=-2;oo<=0;oo++){if(r+oo<0||r+oo+2>8)continue;int x=-1,y=-1;for(int q=0;q<3;q++)if(oo+q){if(x<0)x=t+oo+q;else y=t+oo+q;}if(!h[j][x]||!h[j][y])continue;
        if(!got){got=1;if(pol[j].call==1&&hasT)sv=stayEV(j,&st);}
        h[j][x]--;h[j][y]--;pub[x]++;pub[y]++;ml[j][nop[j]++]=(Meld){0,t+oo};Ch a=choose(j);nop[j]--;h[j][x]++;h[j][y]++;pub[x]--;pub[y]--;if(a.t==t)continue;if(a.sc>bs){bs=a.sc;bss=a.ns;ca=x;cb=y;}}
      if(bs>-1e8){int yes=pol[j].call==3?1:(pol[j].call==1&&hasT)?bs>sv:bss<c0-1;if(yes){who=j;kind=3;}}}}
    if(who>=0){int j=who;if(kind==1){h[j][t]-=2;pub[t]+=2;ml[j][nop[j]++]=(Meld){1,t};}else if(kind==2){h[j][t]=0;pub[t]=4;ml[j][nop[j]++]=(Meld){2,t};}else{h[j][ca]--;h[j][cb]--;pub[ca]++;pub[cb]++;int lo=ca<t?ca:t;ml[j][nop[j]++]=(Meld){0,lo};}
      ten[j]=0;p=j;need=0;claimed=1;if(kind==2){last=drawT(p,1);if(last<0)break;kong=1;claimed=0;}continue;}
    claimed=0;p=(p+1)%4;
  }
  out:
  nHand++;sLen+=nd[0]+nd[1]+nd[2]+nd[3];if(win<0)nDraw++;
  int tai=0,total=0;double pt[4]={0};
  if(win>=0){int self=win==from;if(!self)h[win][wtile]++;int un1[34];for(int i=0;i<34;i++)un1[i]=1;h[win][wtile]--;u64 m;uke(mk(h[win]),5-nop[win],1,h[win],un1,&m);h[win][wtile]++;
    Ctx c={self,kong,WL()<=0,rob,first,__builtin_popcountll(m),wtile,dec[win]};tai=taiOf(win,h[win],&c);int dt=1+2*streak;
    for(int j=0;j<4;j++)if(j!=win&&(self||j==from)){double v=5+tai+(j==dealer||win==dealer?dt:0);pt[j]-=v;pt[win]+=v;}
    total=5+tai+(win==dealer?dt:0);
    int g,lv=signal_(win,&g);double known=flTai(win)+dec[win];for(int i=0;i<nop[win];i++)if(ml[win][i].k&&ml[win][i].t>=27)known+=hv(win,ml[win][i].t);
    if(!self){sExt[lv][0]++;sExt[lv][1]+=tai-known;}}
  (void)trueT;(void)sigL;
  for(int q=0;q<4;q++){double*z=K_[q];z[0]++;if(firstT[q]){z[4]++;z[5]+=firstT[q];}z[6]+=pt[q];z[8]+=dec[q];
    if(win==q){z[1]++;z[2]+=from==q;z[7]+=tai;z[9]+=tai>=4;}else if(win>=0&&from==q)z[3]++;
    if(firstT[q]&&!pol[q].rnd){ll*y=sWait[ftype[q]];y[0]++;y[1]+=win==q;y[2]+=win==q&&from==q;y[3]+=win>=0&&win!=q&&from==q;y[4]+=fcount[q];}}
  for(int i=0;i<nr;i++){Rec*r=&rc[i];if(pol[r->p].rnd)continue;int wb=r->w/8;if(wb>NW-1)wb=NW-1;int ub=ubin(r->s,r->u);
    if(r->k==0||r->s==0||r->s==6){ll*z=sWin[r->s][wb][ub];z[0]++;z[1]+=win==r->p;sUc[r->s][ub]+=r->u;}
    if(hasT&&r->s!=6){cal(calW,calWs,r->pw,win==r->p);double*c=sCor[r->k][r->ks];c[0]++;c[1]+=r->pw;if(win==r->p){c[2]++;c[3]+=r->v;c[4]+=(double)total+(win==dealer?0:(1+2*streak)/3.);}
      if(win==r->p&&r->v>0){int b=(int)r->v-5;if(b<0)b=0;if(b>11)b=11;calV[b][0]++;calVs[b][0]+=r->v;calVs[b][1]+=total+(win==dealer?0:(1+2*streak)/3.);}}}
}
int main(int ac,char**av){
  ll n=atoll(av[1]);S[0]=atoll(av[2])*0x9E3779B97F4A7C15ull+1;S[1]=S[0]^0xD1B54A32D192ED03ull;for(int i=0;i<50;i++)rn();
  P5[0]=1;for(int i=1;i<10;i++)P5[i]=P5[i-1]*5;for(int t=0;t<34;t++){G[t]=t<27?t/9:3;RK[t]=t<27?t%9:t-27;PW[t]=P5[RK[t]];}
  T9=malloc(N9*12);T7=malloc(N7*12);memset(T9,99,N9*12);memset(T7,99,N7*12);DP d;memset(&d,99,sizeof d);d.v[0][0][0][0]=0;rec(0,0,&d,9,T9,1,0);rec(0,0,&d,7,T7,0,0);
  if(!strcmp(av[1],"cost")){char b[64];int M;while(scanf("%63s %d",b,&M)==2){u8 q[34]={0};for(int i=0;b[i]&&i<34;i++)q[i]=b[i]-'0';int un[34];for(int i=0;i<34;i++)un[i]=4-q[i];Key X=mk(q);int c=cost(X,M);printf("%d %d\n",c,uke(X,M,c,q,un,0));}return 0;}
  if(strcmp(av[3],"-")){FILE*f=fopen(av[3],"r");hasT=1;double x;
    #define RDA(a) do{for(size_t i=0;i<sizeof(a)/8;i++){if(fscanf(f,"%lf",&x)!=1){fprintf(stderr,"bad table\n");return 1;}((double*)a)[i]=x;}}while(0)
    RDA(Tten);RDA(Tdan);RDA(Twin);RDA(Tuc);RDA(Tsig);RDA(Text);RDA(Tcor);RDA(TcorV);fclose(f);}
  {char*q=strdup(av[5]),*s=strtok(q,"/");for(int i=0;i<4&&s;i++,s=strtok(0,"/"))sscanf(s,"%d,%lf,%d,%d,%d,%d",&pol[i].def,&pol[i].L,&pol[i].call,&pol[i].rnd,&pol[i].tai,&pol[i].decl);}
  if(ac>6&&strcmp(av[6],"-"))rd=fopen(av[6],"wb");if(ac>7)dump=fopen(av[7],"w");
  for(ll i=0;i<n;i++)play(i%4);
  FILE*o=fopen(av[4],"w");
  #define ARR(nm,a) do{fprintf(o,"%s",nm);for(size_t i=0;i<sizeof(a)/8;i++)fprintf(o," %lld",((ll*)a)[i]);fprintf(o,"\n");}while(0)
  #define ARD(nm,a) do{fprintf(o,"%s",nm);for(size_t i=0;i<sizeof(a)/8;i++)fprintf(o," %.6f",((double*)a)[i]);fprintf(o,"\n");}while(0)
  ARR("ten",sTen);ARR("dan",sDan);ARR("win",sWin);ARD("uc",sUc);ARR("sig",sSig);ARD("sigE",sSigE);ARD("ext",sExt);ARD("cor",sCor);ARR("pair",sPair);ARR("pn",sPn);ARR("wait",sWait);ARD("k",K_);
  ARR("cD",calD);ARD("cDs",calDs);ARR("cT",calT);ARD("cTs",calTs);ARR("cW",calW);ARD("cWs",calWs);ARR("cA",calA);ARD("cAs",calAs);ARR("cV",calV);ARD("cVs",calVs);fprintf(o,"tot %lld %lld %lld\n",nHand,nDraw,sLen);fclose(o);return 0;}
