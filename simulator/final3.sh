# 正式流程：100 萬局 → 機率表 → 另外 20 萬局校準 → 讀牌樣本 → 打法實驗
X="1,0.4,1,0,1,90/1,0.7,1,0,1,60/1,1.2,1,0,1,30/1,0.7,1,0,1,60"; B="1,0.7,1,0,1,60"
bash r3.sh g 500000 101 u5.txt "$X"; python3 tables3.py u9.txt:u5.txt g_a.txt g_b.txt > g.log
bash r3.sh gc 100000 777 u9.txt "$X"
./sim3 40000 9001 u9.txt rd.txt "$X" rd.bin & ./sim3 15000 9002 u9.txt rd2.txt "$X" rdtest.bin dump.jsonl & wait
i=0; for s in "0,0,3,1,0,0" "0,0,2,1,0,0" "0,0,1,0,0,60" "1,0.7,1,0,0,60" "1,0.7,1,0,1,60" "1,0.7,0,0,1,60" "1,3,1,0,1,60"; do i=$((i+1)); bash r3.sh s$i 50000 $((500+i)) u9.txt "$s/$B/$B/$B"; echo "== $s"; python3 tables3.py /dev/null s${i}_a.txt s${i}_b.txt | sed -n 2p; done > strat3.log
echo ok > DONE3
