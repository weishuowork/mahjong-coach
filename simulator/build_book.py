import sys,json,re,numpy as np
sys.path.insert(0,'sim');import os
from tables3 import load,read
from openpyxl import Workbook
from openpyxl.styles import Font,PatternFill,Alignment
from openpyxl.utils import get_column_letter as L
os.chdir('sim')
A=load(['g_a.txt','g_b.txt']);C=load(['gc_a.txt','gc_b.txt']);R=json.load(open('read.json'));log=open('strat3.log').read()
ten,dan,win,uc,sig,ext,corW,corV=read('u9.txt')
os.chdir('..')
B={}
B['說明']=[['麻將機率教練：數據檔',None],['用途','網頁的每一個機率都從這個檔案讀出。改「使用值」後存檔，網頁的教練就會用新數字。'],['資料來源','台灣 16 張規則、四個機器人自我對戰 1,000,000 局（三種攻守風格同桌，會做牌也會報聽）。這是模擬資料，不是真人牌譜。'],
 ['使用值與實際比率','實際比率＝次數÷樣本數（公式）。使用值＝樣本少時往鄰近平均靠攏後的數字，網頁讀的是這一欄。'],['不要改','工作表名稱、欄位名稱、分類文字。改了網頁會顯示錯誤並沿用舊數據。'],
 ['階段','早盤＝對手第 1–6 巡，中盤＝7–12 巡，晚盤＝13 巡之後'],['向聽數 6','胡牌率工作表裡的向聽數 6 代表「已報聽」'],['關係','現物＝對手打過同一張；全筋＝兩邊都被他打過的牌（差 3）或已見光的牌擋住；半筋＝4、5、6 只擋一邊；無筋＝都沒擋'],['整體結果',f"流局率 {A['tot'][1]/A['tot'][0]:.1%}，平均每家出牌 {A['tot'][2]/A['tot'][0]/4:.1f} 張，每家胡牌率約 {A['k'][:,1].sum()/A['k'][:,0].sum():.1%}，平均 {A['k'][:,7].sum()/A['k'][:,1].sum():.1f} 台，放槍率約 {A['k'][:,3].sum()/A['k'][:,0].sum():.1%}"]]
r=[['巡','副露組數','樣本數','聽牌次數','實際比率','使用值']]
for t in range(1,25):
    for m in range(6):n,y=A['ten'][t,m];r.append([t,m,int(n),int(y),'%',round(float(ten[t,m]),5)])
B['聽牌率']=r
r=[['階段','牌類','關係','其他已見張數','樣本數','放槍次數','實際比率','使用值']];bn=['早盤','中盤','晚盤'];cn=['1、9','2、8','3、7','4、5、6','字牌'];sn=['現物','全筋','半筋','無筋']
for b in range(3):
    for c in range(5):
        for s in range(4):
            if (c==4 and s in(1,2)) or (c<3 and s==2):continue
            for k in range(4):
                if s==0 and k==0:continue
                n,y=A['dan'][b,c,s,k];r.append([bn[b],cn[c],sn[s],k,int(n),int(y),'%',round(float(dan[b,c,s,k]),5)])
B['放槍率']=r
r=[['向聽數','牌牆區','進張區','牌牆剩餘張數','平均進張數','樣本數','胡牌次數','實際比率','使用值']]
for s in range(7):
    for a in range(10):
        for u in range(7):
            n,y=A['win'][s,a,u,:2];r.append([s,a,u,f'{a*8}–{a*8+7}' if a<9 else '72 以上',round(float(uc[s,u]),3),int(n),int(y),'%',round(float(win[s,a,u]),5)])
B['胡牌率']=r
r=[['早打數字','牌A','牌B','樣本數','持有次數','持有率']]
for y in range(10):
    for a in range(9):
        for b in range(a,9):r.append([y,a+1,b+1,int(A['pn'][y]),int(A['pair'][y,a,b]),round(float(A['pair'][y,a,b]/A['pn'][y]),5)])
B['早打讀牌']=r
r=[['組別','序','條件','倍率']]
for c in range(5):
    for b in range(3):r.append(['基本',c*3+b,f'{cn[c]}・{bn[b]}',round(float(np.exp(R['cb'][c][b])),4)])
for k,nm in(('early','早巡打過'),('late','後來打過')):
    for d in range(4):r.append([nm,d,['打過同一張','打過差 1 的牌','打過差 2 的牌','打過差 3 的牌'][d],round(float(np.exp(R[k][d])),4)])
for q in range(6):r.append(['做牌訊號',q,['有點像','很像'][q//3]+'在收同花色・'+['同花色','字牌','其他花色'][q%3],round(float(np.exp(R['sig'][q])),4)])
B['讀牌倍率']=r
lv=['沒有','有點像','很像'];rl=['同花色','字牌','其他花色']
B['做牌訊號']=[['訊號','牌的關係','樣本數','放槍次數','倍率']]+[[lv[a],rl[b],int(A['sig'][a,b,0]),int(A['sig'][a,b,1]),round(float(sig[a,b]),4)] for a in(1,2) for b in range(3)]
B['對手台數']=[['訊號','放槍胡牌次數','平均台數']]+[[lv[a],int(A['ext'][a,0]),round(float(ext[a]),4)] for a in range(3)]
B['牌路校正']=[['牌路','向聽數','樣本數','胡牌率倍率','收入倍率']]+[[['一般牌型','混一色／清一色','碰碰胡'][a],q,int(A['cor'][a,q,0]),round(float(corW[a,q]),4),round(float(corV[a,q]),4)] for a in range(3) for q in range(6)]
nm=[('邊張','89 等 7'),('嵌張','46 等 5'),('兩面 1、4','23 等 1、4'),('兩面 2、5','34 等 2、5'),('兩面 3、6','45 等 3、6'),('兩面 4、7','56 等 4、7'),('兩面 5、8','67 等 5、8'),('兩面 6、9','78 等 6、9'),('單吊字牌','單張東 等東'),('單吊數牌','單張 5 等 5'),('三種以上','23456 等 1、4、7'),('雙碰','33、77 等 3、7'),('其他兩種','3456 等 3、6')]
r=[['名稱','例子','次數','平均剩餘張數','胡牌率','自摸率','放槍率']]
for k,(a,b) in enumerate(nm):z=A['wait'][k];r.append([a,b,int(z[0]),round(z[4]/z[0],2)]+[round(z[q]/z[0],5) for q in(1,2,3)])
B['聽牌型']=r
st=[('見牌就吃碰','能吃能碰就拿，出牌不看進張'),('只看向聽','有進展才吃碰，出牌不看進張張數'),('看進張','選進張最多的打法，不防守、不看台數'),('進張＋防守','加上放槍率一起評分，但不看台數（上一版教練）'),('進張＋防守＋台數','再加上能胡幾台，也就是現在的教練'),('不吃不碰','同現在的教練，但完全不吃碰'),('過度防守','同現在的教練，但把放槍看得 4 倍嚴重')]
r=[['打法','說明','局數','胡牌率','放槍率','聽牌率','平均台數','每局點數']]
for (a,b),l in zip(st,re.findall(r'胡([\d.]+) 自摸占[\d.]+ 放槍([\d.]+) 聽過([\d.]+) 聽牌巡[\d.]+ 每局點([+-][\d.]+) 平均台([\d.]+)',log)):r.append([a,b,100000,float(l[0]),float(l[1]),float(l[2]),float(l[4]),float(l[3])])
assert len(r)==8;B['打法實驗']=r
r=[['項目','預測','實際','樣本數']]
for k,n in(('cA','放槍率'),('cT','對手聽牌率'),('cW','胡牌率')):
    c=C[k].reshape(20,2);s=C[k+'s']
    for q in range(20):
        if c[q,0]>0:r.append([n,round(s[q]/c[q,0],5),round(c[q,1]/c[q,0],5),int(c[q,0])])
for q in range(12):
    n=C['cV'][q,0]
    if n>200:r.append(['胡牌時的收入（台，含底 5 台）',round(C['cVs'][q,0]/n,3),round(C['cVs'][q,1]/n,3),int(n)])
for n,p,y in R['cal']:r.append(['讀牌（有沒有這張）',round(p,5),round(y,5),n])
B['校準']=r
w0=A['win']
B['報聽']=[['牌牆剩餘張數','剩幾張可胡','不報聽的胡牌率','報聽的胡牌率']]+[[f'{a*8}–{a*8+7}',['1–2','3–4','5–6','7–8','9–12'][u-1],round(float(win[0,a,u]),4),round(float(win[6,a,u]),4)] for a in(1,2,3,4,5,6) for u in range(1,6)]
B['文獻']=[['來源','論文的做法','這裡怎麼用','網址'],
['水上直紀、鶴岡慶雅（2015，東京大學）','從高手牌譜分別預測「對手有沒有聽牌」與「在等哪張」，相乘得到放槍率，再和胡牌機會一起評分。','放槍率公式與打法分數都照這個架構，機率改用台灣規則的模擬結果。','https://www.logos.ic.i.u-tokyo.ac.jp/~tsuruoka/papers/cig2015mizukami.pdf'],
['電腦麻將防放槍機制之研究（2022，臺北大學資工系專題）','針對台灣 16 張：用剩餘張數算每張牌的危險「熱度」，再依筋牌與同巡是否有人打過來修正。','放槍率表依「已見幾張、是不是筋牌」分格；同巡剛打過且沒人胡的牌視為安全。','https://www.csie.ntpu.edu.tw/uploads/file/project/110/PRJ-NTPUCSIE-110-001.pdf'],
['林典餘，麻將人工智慧之研究（2008，交通大學碩論）','先求最少上聽數，再比有效牌張數；用自我對戰統計對手的狀態，並用蒙地卡羅避開危險牌。','向聽與進張的算法，以及「自我對戰產生統計」的做法。','https://ir.lib.nycu.edu.tw/bitstream/11536/40106/1/051001.pdf'],
['沈庭瑋，電腦麻將程式 TaKe（2014，臺灣師範大學碩論）','用貝氏信賴網路結合高手打法，專門降低放槍。','讀牌倍率：看到對手打過什麼，就調整他持有相鄰牌的機率。','https://etds.lib.ntnu.edu.tw/thesis/detail/acd694320c320434ec2c1210ebf8467c'],
["Li、Yan，Let's Play Mahjong!（2019）",'用數學定義一手牌離胡牌還差幾次換牌，並據此選擇該打哪張。','「還差幾張」的定義與驗證方式。','https://arxiv.org/pdf/1903.03294'],
['An Efficient Method for Assessing the Strength of Mahjong Programs（2025）','整理台灣麻將規則，並用上萬局對戰估計程式強弱。','牌牆剩 16 張流局的規則；用大量對局比較打法。','https://scitepress.org/Papers/2025/131125/131125.pdf'],
['Path of Houou（2020，日本麻將牌譜分析）','約 120 萬場天鳳高段牌譜，依 1、9／2、8／3、7／4–6 與筋牌分類統計放槍率。','借用牌的分類方式。數字沒有採用，因為日本有振聽規則，台灣沒有。','https://pathofhouou.blogspot.com/2020/05/analysis-tile-deal-in-rates-by-live-suji.html']]
if len(sys.argv)>1:B['驗證']=json.load(open(sys.argv[1]))
# 給網頁的同一份資料（公式欄換成數值）
J={k:[[ (None if x=='%' else x) for x in row] for row in t] for k,t in B.items() if k!='說明'}
for k,t in J.items():
    if '實際比率' in t[0]:
        q=t[0].index('實際比率');n=t[0].index('樣本數')
        for row in t[1:]:row[q]=round(row[n+1]/row[n],5) if row[n] else None
open('web/data.js','w').write('/* 內建數據：和 mahjong-data.xlsx 完全相同，由 100 萬局模擬產生 */\nwindow.MJ_BOOK={\n'+',\n'.join(json.dumps(k,ensure_ascii=False)+':[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in t)+']' for k,t in J.items())+'};\n')
wb=Workbook();wb.remove(wb.active);F='Microsoft JhengHei'
for k,t in B.items():
    ws=wb.create_sheet(k)
    for a,row in enumerate(t,1):
        for b,x in enumerate(row,1):
            if x=='%':q=t[0].index('樣本數')+1;x=f'=IF({L(q)}{a}=0,"",{L(q+1)}{a}/{L(q)}{a})'
            c=ws.cell(a,b,x);c.font=Font(name=F,size=11);h=t[0][b-1]
            if isinstance(h,str):
                if h in('實際比率','使用值','持有率','胡牌率','自摸率','放槍率','聽牌率','不報聽的胡牌率','報聽的胡牌率'):c.number_format='0.0%' if h not in('使用值','實際比率') else '0.00%'
                elif h in('樣本數','次數','聽牌次數','放槍次數','胡牌次數','持有次數','局數'):c.number_format='#,##0'
                elif h in('倍率','胡牌率倍率','收入倍率','平均台數'):c.number_format='0.00'
                elif h=='每局點數':c.number_format='+0.0;-0.0;0.0'
            if a==1 and k!='說明':c.font=Font(name=F,size=11,bold=True,color='FFFFFF');c.fill=PatternFill('solid',fgColor='14606E')
            elif h in('使用值','倍率','胡牌率倍率','收入倍率') or (k=='對手台數' and h=='平均台數') or (k=='早打讀牌' and h=='持有率'):c.fill=PatternFill('solid',fgColor='FFF4C2')
            if k in('說明','文獻','驗證','打法實驗'):c.alignment=Alignment(wrap_text=True,vertical='top')
    for b in range(1,len(t[0])+1):
        w=max(sum(2 if ord(ch)>255 else 1 for ch in str(r[b-1] or '')) for r in t);ws.column_dimensions[L(b)].width=min(60,max(10,w+3)) if k not in('說明',) else [20,90][b-1]
    if k=='說明':ws['A1'].font=Font(name=F,size=16,bold=True);[setattr(ws.cell(q,1),'font',Font(name=F,size=11,bold=True)) for q in range(2,len(t)+1)]
    else:ws.freeze_panes='A2';ws.auto_filter.ref=ws.dimensions
wb.save('data/mahjong-data.xlsx')
