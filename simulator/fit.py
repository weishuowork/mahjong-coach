# 讀牌模型：Poisson 對數線性迴歸。E[張數]=未見張數×手牌/未見總數×exp(係數)
import numpy as np,json
def rd(f):
    a=np.fromfile(f,dtype=np.float32).reshape(-1,14);return a
a=rd('rd.bin');a=a[a[:,1]>0]
def X(a):
    n=len(a);cb=np.zeros((n,15),np.float32);cb[np.arange(n),(a[:,2]*3+a[:,3]).astype(int)]=1
    sg=np.zeros((n,6),np.float32);lv=a[:,12].astype(int);m=lv>0;sg[np.where(m)[0],((lv-1)*3+a[:,13].astype(int))[m]]=1
    return np.hstack([cb,a[:,4:12],sg])
Z=X(a);y=a[:,0].astype(float);off=np.log(a[:,1].astype(float));b=np.zeros(Z.shape[1])
for it in range(12):  # IRLS
    mu=np.exp(off+Z@b);H=(Z*mu[:,None]).T@Z+1e-3*np.eye(len(b));g=Z.T@(y-mu)-1e-3*b;d=np.linalg.solve(H,g);b+=d
    if abs(d).max()<1e-6:break
print(len(a),'筆 iter',it);print('class×band exp',np.exp(b[:15]).reshape(5,3).round(2));print('早巡 d0-3',np.exp(b[15:19]).round(3),'晚巡',np.exp(b[19:23]).round(3),'做牌訊號',np.exp(b[23:29]).round(2))
t=rd('rdtest.bin');t=t[t[:,1]>0];mu=np.exp(np.log(t[:,1].astype(float))+X(t)@b);yt=t[:,0]
ph=1-np.exp(-mu);h=yt>0;u=1-np.exp(-t[:,1].astype(float))
bins=[0,.05,.1,.2,.3,.4,.5,.6,.8,1.01]
cal=[]
for lo,hi in zip(bins,bins[1:]):
    m=(ph>=lo)&(ph<hi)
    if m.sum()>100:cal.append([int(m.sum()),float(ph[m].mean()),float(h[m].mean())]);print('%.2f-%.2f n%d 預測%.3f 實際%.3f'%(lo,hi,m.sum(),ph[m].mean(),h[m].mean()))
ll=lambda p:-np.mean(np.where(h,np.log(np.clip(p,1e-6,1)),np.log(np.clip(1-p,1e-6,1))))
print('logloss 模型%.4f 只看剩餘張數%.4f'%(ll(ph),ll(u)))
json.dump({'cb':b[:15].reshape(5,3).tolist(),'early':b[15:19].tolist(),'late':b[19:23].tolist(),'sig':b[23:29].tolist(),'cal':cal,'ll':[float(ll(ph)),float(ll(u))],'n':len(a)},open('read.json','w'))
