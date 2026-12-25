import sys,re,numpy as np
from sklearn.linear_model import LogisticRegression
SH=dict(ten=(25,6,2),dan=(3,5,4,4,2),win=(7,10,7,3),uc=(7,7),sig=(3,3,2),sigE=(3,3),ext=(3,2),cor=(3,6,5),pair=(10,9,9),wait=(16,5),k=(4,10),cV=(12,1),cVs=(12,2))
def load(fs):
    A={}
    for f in fs:
        for l in open(f):
            k,*v=l.split();v=np.array([float(x) for x in v]);A[k]=A.get(k,0)+v
    for k,s in SH.items():A[k]=A[k].reshape(s)
    return A
def pava(v,w):  # 保序迴歸：只准上升
    B=[]
    for a,b in zip(v,w):
        B.append([a,b,1])
        while len(B)>1 and B[-2][0]>B[-1][0]:
            x=B.pop();q=B[-1];B[-1]=[(q[0]*q[1]+x[0]*x[1])/(q[1]+x[1]),q[1]+x[1],q[2]+x[2]]
    return np.concatenate([[b[0]]*b[2] for b in B])
def make(A,old=None):
    n,y=A['ten'][...,0],A['ten'][...,1];ten=np.zeros((25,6))
    for m in range(6):
        prev=0
        for t in range(1,25):
            pr=prev if t>8 else max(prev,ten[t,m-1] if m else 0);p=(y[t,m]+30*pr)/(n[t,m]+30);ten[t,m]=prev=p
    n,y=A['dan'][...,0],A['dan'][...,1];pn,py=n.sum(0),y.sum(0);base=py.sum()/pn.sum();pp=(py+50*base)/(pn+50);dan=(y+80*pp)/(n+80)
    W=A['win'];n,y=W[...,0],W[...,1];uc=A['uc']/np.maximum(n.sum(1),1);win=np.zeros((7,10,7))
    for s in range(7):
        for b in range(7):
            if uc[s,b]==0:uc[s,b]=uc[s,b-1]+1 if b else 0
        if s==6 and n[s].sum()<1000:win[6]=win[0];uc[6]=uc[0];continue
        lu=np.log1p(uc[s]);lw=np.log1p(np.arange(10)*8+4);X,yy,w=[],[],[];F=lambda a,b:[lu[b],lw[a],lw[a]**2]
        for a in range(10):
            for b in range(7):
                for v,c in((1,y[s,a,b]),(0,n[s,a,b]-y[s,a,b])):
                    if c>0:X.append(F(a,b));yy.append(v);w.append(c)
        m=LogisticRegression(C=100,max_iter=5000).fit(X,yy,sample_weight=np.array(w)/sum(w)*20000);c=m.coef_[0].copy();b0=m.intercept_[0]
        if c[0]<.3:tot=(n[s]*lu).sum()/n[s].sum();b0+=(c[0]-.3)*tot;c[0]=.3
        fit=np.array([[1/(1+np.exp(-(b0+np.dot(c,F(a,b))))) for b in range(7)] for a in range(10)])
        g=(y[s]+400*fit)/(n[s]+400);ww=n[s]+400.
        for _ in range(200):
            g=np.array([pava(g[a],ww[a]) for a in range(10)]);g=np.array([pava(g[:,b],ww[:,b]) for b in range(7)]).T
        win[s]=.8*g+.2*np.maximum.accumulate(fit,0)
        if s in(0,6):win[s,:,0]=0
    assert (np.diff(win,axis=2)>=-1e-9).all() and (np.diff(win,axis=1)>=-1e-9).all()
    # 做牌訊號倍率：實際命中 ÷ 一般表預測
    sig=np.ones((3,3));q=A['sig'];
    if A['sigE'].sum()>0:sig=(q[...,1]+20)/(A['sigE']+20)
    e=A['ext'];av=e[:,1].sum()/e[:,0].sum();ext=(e[:,1]+50*av)/(e[:,0]+50)
    C=A['cor'];cw,cv=(np.ones((3,6)),np.ones((3,6))) if old is None else (old[0].copy(),old[1].copy())
    if C[...,1].sum()>0:  # 牌路校正：實際胡牌率÷預測、實際收入÷預測；樣本少時往 1 靠
        nn,p,wi,vp,vr=[C[...,q] for q in range(5)]
        cw=np.clip(cw*(wi+30)/(p+30),.4,1.5);cv=np.clip(cv*(vr+200)/(vp+200),.6,1.6)
    return ten,dan,win,uc,sig,ext,cw,cv
def read(f):
    v=[float(x) for x in open(f).read().split()];o=[];i=0
    for d in((25,6),(3,5,4,4),(7,10,7),(7,7),(3,3),(3,),(3,6),(3,6)):n=int(np.prod(d));o.append(np.array(v[i:i+n]).reshape(d));i+=n
    return o
def show(A):
    tot=A['tot'];print('局',int(tot[0]),'流局%.3f'%(tot[1]/tot[0]),'平均巡%.2f'%(tot[2]/tot[0]/4))
    for r in A['k']:print('胡%.4f 自摸占%.3f 放槍%.4f 聽過%.3f 聽牌巡%.2f 每局點%+.2f 平均台%.2f 報聽%.3f 大牌%.4f'%(r[1]/r[0],r[2]/r[1],r[3]/r[0],r[4]/r[0],r[5]/r[4],r[6]/r[0]*20,r[7]/r[1],r[8]/r[0],r[9]/r[0]))
if __name__=='__main__':
    a=sys.argv;out,old=a[1].split(':') if ':' in a[1] else (a[1],None);A=load(a[2:])
    if out!='/dev/null':
        t=make(A,read(old)[6:8] if old else None)
        with open(out,'w') as f:
            for x in t:f.write(' '.join(f'{v:.6f}' for v in x.ravel())+'\n')
    show(A)
    if out!='/dev/null':
        print('訊號倍率',t[4].round(2).tolist(),'\n對手額外台',t[5].round(2),'\n牌路校正',t[6].round(2).tolist(),t[7].round(2).tolist())
        # 報聽 vs 不報聽 的胡牌率（牆區5）
        print('不報',t[2][0,5].round(3),'\n報聽',t[2][6,5].round(3))
