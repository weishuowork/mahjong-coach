# 本機小型伺服器：讓網頁能讀同資料夾的 mahjong-data.xlsx。只開放給這台電腦。
import http.server, os, sys, threading, webbrowser
os.chdir(os.path.dirname(os.path.abspath(__file__)))
PORT = 8765
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def log_message(self, *a): pass
try:
    s = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), H)
except OSError:
    sys.exit(f'無法使用 {PORT} 埠，可能已經啟動過了。請直接打開 http://127.0.0.1:{PORT}')
print(f'麻將機率教練已啟動：http://127.0.0.1:{PORT}\n使用期間請不要關閉這個視窗。')
if '--no-open' not in sys.argv: threading.Timer(.8, lambda: webbrowser.open(f'http://127.0.0.1:{PORT}')).start()
try: s.serve_forever()
except KeyboardInterrupt: pass
