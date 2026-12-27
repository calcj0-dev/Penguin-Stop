/* IDEA-064 すべって対戦：交互にすべらせ、自分のペンギンを魚に止めると、その魚を取れる。決めた数を先に取れば勝ち
 * ビルド：gcc -O3 suberu.c -o suberu
 * 使い方：./suberu 岩の組数 並び 検査の深さ 先手の読み 後手の読み 対局数 魚の数(奇数) 勝ちに必要な魚 [種] [1=合格した盤の上半分を書き出す]
 *   最後にもう1つ数字を足すと工夫を試せる：1=同じ形に戻す手は禁止 2=同じペンギンを続けて動かせない 4=20手で魚を2匹足す（足し算で組み合わせ。その前の数は0）
 *   盤は7×7。岩は中心で180度回すと同じ。並び：0=奥の段の2,4,6列  1=1,4,7列  2=3,4,5列
 *   検査の深さ：この手数以内にどちらかが必ず勝てる盤を捨てる */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
static uint64_t S=88172645463325252ULL;static inline int rn(int n){S^=S<<13;S^=S>>7;S^=S<<17;return (int)((S>>20)%n);}
static int NF,ND;
typedef uint64_t U;typedef struct{U o[2],f;int s,w,c[2],l[2];}G;static int VB,NX;static U ext;typedef struct{int8_t f,t;}M;
static U rock,fish;static int nb[49][4];static U salt;
static int slide(U occ,int p,int d){for(;;){int q=nb[p][d];if(q<0||occ>>q&1)return p;p=q;}}
static int gen(G*g,M*m){int n=0;U occ=g->o[0]|g->o[1]|rock;for(U a=g->o[g->s];a;a&=a-1){int f=__builtin_ctzll(a);if((VB&2)&&g->l[g->s]==f)continue;for(int d=0;d<4;d++){int t=slide(occ,f,d);if(t!=f)m[n++]=(M){f,t};}}return n;}
static void mk(G*g,M m){g->o[g->s]^=1ULL<<m.f|1ULL<<m.t;g->l[g->s]=m.t;if(g->f>>m.t&1){g->f^=1ULL<<m.t;if(++g->c[g->s]>=ND)g->w=g->s+1;}g->s=!g->s;}
typedef struct{U h;int16_t v;int8_t d,fl;}E;static E*tt;
#define TM ((1u<<21)-1)
static U hs(G*g){U h=(g->o[0]*0x9E3779B97F4A7C15ULL)^((g->o[1]+77)*0xC2B2AE3D27D4EB4FULL)^salt^(g->s?0x1234567ABCDEFULL:0)^((g->f+3)*0xD6E8FEB86659FD93ULL)^((U)g->c[0]<<50)^((VB&2)?((U)(g->l[0]+2)*0xA24BAED4963EE407ULL)^((U)(g->l[1]+2)*0x9FB21C651E98DF25ULL):0);h^=h>>31;h*=0xBF58476D1CE4E5B9ULL;return h^h>>29;}
static int ab(G*g,int d,int a,int b,int p){if(g->w)return p-1000;M m[12];int n=gen(g,m);if(!n)return p-1000;if(g->c[g->s]==ND-1)for(int i=0;i<n;i++)if(g->f>>m[i].t&1)return 999-p;if(d<=0)return 50*(g->c[g->s]-g->c[!g->s]);U h=hs(g);E*e=&tt[h&TM];if(e->h==h&&e->d==d&&abs(e->v)<800){if(!e->fl||(e->fl==1&&e->v>=b)||(e->fl==2&&e->v<=a))return e->v;}int a0=a,t=-9999;for(int i=0;i<n;i++){G c=*g;mk(&c,m[i]);int v=-ab(&c,d-1,-b,-a,p+1);if(v>t)t=v;if(v>a)a=v;if(a>=b)break;}*e=(E){h,t,d,t<=a0?2:t>=b?1:0};return t;}
static void board(int k){salt=((U)rn(1<<30)<<30)|rn(1<<30);rock=0;for(int i=0;i<k;){int p=7+rn(35);if(p==24||rock>>p&1)continue;rock|=1ULL<<p|1ULL<<(48-p);i++;}fish=1ULL<<24;for(int i=0;i<NF/2;){int p=7+rn(35);if(p==24||(rock|fish)>>p&1)continue;fish|=1ULL<<p|1ULL<<(48-p);i++;}ext=0;for(int i=0;i<1;){int p=7+rn(35);if(p==24||(rock|fish)>>p&1)continue;ext=1ULL<<p|1ULL<<(48-p);i++;}}
static int ST;static void start(G*g){static int C[4][3]={{1,3,5},{0,3,6},{2,3,4},{0,1,5}};memset(g,0,sizeof*g);for(int i=0;i<3;i++){g->o[0]|=1ULL<<C[ST][i];g->o[1]|=1ULL<<(48-C[ST][i]);}g->f=fish;g->l[0]=g->l[1]=-1;}
static int forced(int D,int*len){for(int d=1;d<=D;d++){G g;start(&g);int v=ab(&g,d,-9999,9999,0);if(abs(v)>800){*len=1000-abs(v);return v>0?1:2;}}return 0;}
static U HH[300];static int HP;static M pick(G*g,int D){M m[12];int n=gen(g,m);if(VB&1){int k=0;for(int i=0;i<n;i++){G h=*g;mk(&h,m[i]);U z=hs(&h);int r=0;for(int j=0;j<HP;j++)r|=HH[j]==z;if(!r)m[k++]=m[i];}if(k)n=k;}for(int j=n-1;j>0;j--){int x=rn(j+1);M t=m[j];m[j]=m[x];m[x]=t;}if(!D)return m[0];int bs=-9999;M b=m[0];for(int i=0;i<n;i++){G h=*g;mk(&h,m[i]);int v=-ab(&h,D-1,-9999,-bs,1);if(v>bs)bs=v,b=m[i];}return b;}
int main(int c,char**v){for(int p=0;p<49;p++){nb[p][0]=p%7?p-1:-1;nb[p][1]=p%7<6?p+1:-1;nb[p][2]=p>6?p-7:-1;nb[p][3]=p<42?p+7:-1;}tt=calloc(TM+1,sizeof(E));int K=atoi(v[1]);ST=atoi(v[2]);int D=atoi(v[3]),da=atoi(v[4]),db=atoi(v[5]),N=atoi(v[6]);NF=atoi(v[7]);ND=atoi(v[8]);VB=c>11?atoi(v[11]):0;if(c>9)S^=atoll(v[9])*0x9E3779B97F4A7C15ULL;
 if(c>10&&v[10][0]=='1'){for(int i=0;i<N;){board(K);int l;if(forced(D,&l))continue;i++;for(int p=0;p<24;p++)putchar(rock>>p&1?'r':fish>>p&1?'f':'.');puts("");}return 0;}
 int f[3]={0},w[3]={0},tot=0,sh=0;double L=0;for(int i=0;i<N;){board(K);tot++;int l=0,r=forced(D,&l);f[r]++;if(r&&D){if(tot>N*50)break;continue;}i++;G g;start(&g);U H[300];int p=0;while(p<200&&!g.w){M m[12];if(!gen(&g,m)){g.w=2-g.s;break;}if((VB&4)&&p==20){U z=ext&~(g.o[0]|g.o[1]);g.f|=z;}memcpy(HH,H,sizeof(U)*p);HP=p;mk(&g,pick(&g,g.s?db:da));H[p++]=hs(&g);int q=0;for(int j=0;j<p;j++)q+=H[j]==H[p-1];if(q>=3)break;}w[g.w]++;L+=p;sh+=p<8;}
 int n=w[0]+w[1]+w[2];if(!n)n=1;printf("工夫%d 魚%d匹 %d匹で勝ち 岩%d組 並び%d: %d手以内の必勝 先手%.0f%% 後手%.0f%% なし%.0f%% | 読み%d-%d %d局 先手%.1f%% 後手%.1f%% 引分%.1f%% 平均%.1f手 8手未満%.0f%%\n",VB,NF,ND,K,ST,D,100.*f[1]/tot,100.*f[2]/tot,100.*f[0]/tot,da,db,n,100.*w[1]/n,100.*w[2]/n,100.*w[0]/n,L/n,100.*sh/n);}
