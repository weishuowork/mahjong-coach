# 獨立驗證：用完全不同的演算法(遞迴拆牌公式)核對 C 引擎的向聽數
import random,subprocess,collections
from functools import lru_cache
def shanten(h,M):
    h=list(h);best=[99]
    def suit(i,m,t,pr):
        while i<34 and h[i]==0:i+=1
        if i==34:
            tt=min(t,M-m) if m<=M else 0
            s=2*(M-m)-tt-(1 if pr else 0)   # M組面子+眼
            best[0]=min(best[0],s);return
        n=i<27;r=i%9
        if h[i]>=3 and m<M:h[i]-=3;suit(i,m+1,t,pr);h[i]+=3
        if n and r<7 and h[i+1] and h[i+2] and m<M:
            h[i]-=1;h[i+1]-=1;h[i+2]-=1;suit(i,m+1,t,pr);h[i]+=1;h[i+1]+=1;h[i+2]+=1
        if h[i]>=2:
            if not pr:h[i]-=2;suit(i,m,t,True);h[i]+=2
            if m+t<M:h[i]-=2;suit(i,m,t+1,pr);h[i]+=2
        if n and r<8 and h[i+1] and m+t<M:h[i]-=1;h[i+1]-=1;suit(i,m,t+1,pr);h[i]+=1;h[i+1]+=1
        if n and r<7 and h[i+2] and m+t<M:h[i]-=1;h[i+2]-=1;suit(i,m,t+1,pr);h[i]+=1;h[i+2]+=1
        h[i]-=1;suit(i,m,t,pr);h[i]+=1
    suit(0,0,0,False);return best[0]
random.seed(5);H=[]
for k in range(1500):
    M=random.choice([5,5,4,3,2]);n=3*M+random.choice([1,2])
    # 一半用集中花色，讓接近胡牌的牌型多一點
    pool=[i for i in range(34) for _ in range(4)] if k%2 else [i for i in range(random.choice([9,18])) for _ in range(4)]
    c=collections.Counter(random.sample(pool,n));H.append(([c[i] for i in range(34)],M))
out=subprocess.run(['./sim','cost','1'],input='\n'.join(''.join(map(str,h))+f' {M}' for h,M in H),text=True,capture_output=True).stdout.split('\n')
bad=0;dist=collections.Counter()
for (h,M),o in zip(H,out):
    a=int(o.split()[0])-1;b=shanten(h,M)
    dist[b]+=1
    if a!=b:
        bad+=1
        if bad<6:print(a,b,h,M)
print('核對',len(H),'手, 不一致',bad,dict(sorted(dist.items())))
import statistics
W=[i for i in range(34) for _ in range(4)];L=[]
for _ in range(20000):
    c=collections.Counter(random.sample(W,16));L.append(''.join(str(c[i]) for i in range(34))+' 5')
o=subprocess.run(['./sim','cost','1'],input='\n'.join(L),text=True,capture_output=True).stdout.split('\n')
s=[int(x.split()[0])-1 for x in o if x];print('起手平均向聽',statistics.mean(s),sorted(collections.Counter(s).items()))
