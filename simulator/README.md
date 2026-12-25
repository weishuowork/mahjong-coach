# 模擬器

```
gcc -O3 -march=native -o sim3 sim3.c -lm
bash final3.sh
```

`u5.txt` 是起始機率表，`final3.sh` 會跑 100 萬局產生 `u9.txt`、20 萬局校準和各種打法實驗（兩核心電腦約 40 分鐘）。`fit.py` 產生讀牌倍率，`build_book.py` 把結果整理成 Excel。這些程式沿用開發時的資料夾結構，要重跑時請依程式內的路徑擺放檔案。
