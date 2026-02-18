#!/usr/bin/env python3
"""
CORS対応 HTTP サーバー
ポート 8000 で起動
抽出くんと Gutenberg テキスト両方をホスト
【NEW】/api/text?id=<id> API エンドポイント追加

実行方法:
python3 simple_cors_server.py

API 使用例:
curl "http://localhost:8000/api/text?id=1342"
"""
import http.server
import socketserver
import os
import json
from pathlib import Path
from urllib.parse import urlparse, parse_qs

PORT = 8000


class CORSHandler(http.server.SimpleHTTPRequestHandler):
    """CORS ヘッダーを自動的に付与するハンドラー + API エンドポイント"""

    def end_headers(self):
        # CORS ヘッダーを追加
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, HEAD')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Range')
        self.send_header('Access-Control-Expose-Headers', 'Content-Length, Content-Range')
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def do_GET(self):
        """GET リクエスト処理"""
        # API エンドポイントをチェック
        if self.path.startswith('/api/text'):
            return self.handle_api_text()

        # 通常のファイル配信
        return super().do_GET()

    def handle_api_text(self):
        """
        /api/text?id=<text_id> エンドポイント

        Gutenberg テキストを ID から直接取得して JSON で返す
        例：
        GET /api/text?id=1342
        """
        try:
            parsed_url = urlparse(self.path)
            query_params = parse_qs(parsed_url.query)
            text_id = query_params.get('id', [None])[0]

            if not text_id or not text_id.isdigit():
                return self.send_json_response({'error': 'Invalid or missing text ID'}, 400)

            text_file = self.find_gutenberg_file(int(text_id))

            if not text_file:
                return self.send_json_response({'error': f'Text {text_id} not found'}, 404)

            with open(text_file, 'r', encoding='utf-8', errors='ignore') as f:
                text_content = f.read()

            response_data = {
                'success': True,
                'textId': int(text_id),
                'filename': os.path.basename(text_file),
                'length': len(text_content),
                'text': text_content
            }

            print(f"✅ [API] Loaded PG {text_id} ({len(text_content)} chars)")
            return self.send_json_response(response_data, 200)

        except Exception as e:
            print(f"❌ [API] Error: {e}")
            return self.send_json_response({'error': str(e)}, 500)

    def find_gutenberg_file(self, text_id: int):
        """
        Gutenberg ファイルを ID から探す（再帰検索対応版）

        実際のパス例：
        - texts/gutenberg/1/0/0/0/10007/old/old/20041201-10007-8.txt
        - texts/gutenberg/1/0/0/0/10007/10007-8.txt
        - texts/gutenberg/etext90/1342.txt
        """
        text_id_str = str(text_id)
        cwd = os.getcwd()

        # ─── パターン1: 新しい階層構造（数字ディレクトリ）───
        digits = list(text_id_str)
        # digits[:-1] が空でも *[] で問題なし
        new_style_dir = os.path.join(cwd, 'texts', 'gutenberg', *digits[:-1], text_id_str)

        if os.path.isdir(new_style_dir):
            candidates = []
            for root, _, files in os.walk(new_style_dir):
                for filename in sorted(files):
                    if not filename.endswith('.txt'):
                        continue
                    if text_id_str not in filename:
                        continue
                    candidates.append(os.path.join(root, filename))

            if candidates:
                # 優先順位: -8.txt（UTF-8）> .txt > その他
                for c in candidates:
                    bn = os.path.basename(c)
                    if bn == f'{text_id_str}-8.txt' or bn.endswith(f'-{text_id_str}-8.txt'):
                        print(f"   📂 Found (UTF-8): {c}")
                        return c
                for c in candidates:
                    bn = os.path.basename(c)
                    if bn == f'{text_id_str}.txt' or bn.endswith(f'-{text_id_str}.txt'):
                        print(f"   📂 Found (plain): {c}")
                        return c
                print(f"   📂 Found (fallback): {candidates[0]}")
                return candidates[0]

        # ─── パターン2: etext00-etext99 の構造（古い形式）───
        etext_years = ['90', '91', '92', '93', '94', '95', '96', '97', '98', '99',
                       '00', '01', '02', '03', '04', '05', '06', '07', '08', '09']
        for year in etext_years:
            etext_dir = os.path.join(cwd, 'texts', 'gutenberg', f'etext{year}')
            for filename in [f'{text_id_str}-8.txt', f'{text_id_str}.txt',
                             f'{text_id_str}-0.txt', f'pg{text_id_str}.txt']:
                filepath = os.path.join(etext_dir, filename)
                if os.path.isfile(filepath):
                    print(f"   📂 Found (etext): {filepath}")
                    return filepath

        print(f"   ❌ File not found for ID={text_id_str}")
        return None

    def send_json_response(self, data, status_code: int):
        """JSON レスポンスを送信"""
        self.send_response(status_code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.end_headers()
        json_response = json.dumps(data, ensure_ascii=False, indent=2)
        self.wfile.write(json_response.encode('utf-8'))

    def do_OPTIONS(self):
        """OPTIONS リクエストに対応"""
        self.send_response(200)
        self.end_headers()

    def log_message(self, format, *args):
        """ログ形式をカスタマイズ"""
        if not args:
            return

        client_ip = self.client_address[0]

        try:
            if isinstance(args[0], str):
                request_str = str(args[0])
                if 'favicon.ico' in request_str or 'apple-touch-icon' in request_str:
                    return

            # SimpleHTTPRequestHandler は code を文字列で渡すことがある
            status_code = None
            if len(args) > 1:
                try:
                    status_code = int(args[1])
                except Exception:
                    status_code = args[1]

            if status_code == 200:
                print(f"✅ {client_ip} - {args[0]}")
            elif status_code is not None:
                print(f"⚠️  {client_ip} - {args[0]} (code {status_code})")
            else:
                print(f"📝 {client_ip} - {args[0] if args else 'unknown'}")
        except Exception:
            pass


if __name__ == '__main__':
    cwd = os.getcwd()

    print("=" * 60)
    print("🌐 CORS対応 HTTP サーバー")
    print("=" * 60)
    print(f"📁 Working directory: {cwd}")
    print(f"🚀 Server starting on: http://localhost:{PORT}")
    print()

    print("📂 Available directories:")
    for item in Path(cwd).iterdir():
        if item.is_dir() and not item.name.startswith('.'):
            try:
                size = sum(f.stat().st_size for f in item.rglob('*') if f.is_file()) / (1024 * 1024)
                print(f"   /{item.name}/ ({size:.1f} MB)")
            except Exception:
                print(f"   /{item.name}/ (size unknown)")
    print()

    print("🌐 Access URLs:")
    print(f"   http://localhost:{PORT}/           (root)")
    print(f"   http://localhost:{PORT}/app/        (抽出くん)")
    print(f"   http://localhost:{PORT}/texts/      (テキスト)")
    print()

    print("📡 API Endpoints:")
    print(f"   http://localhost:{PORT}/api/text?id=1342")
    print("   (Gutenberg テキストを JSON で返す)")
    print()

    print("✅ CORS headers enabled")
    print("   Access-Control-Allow-Origin: *")
    print("   All cross-origin requests accepted")
    print()
    print("Press Ctrl+C to stop")
    print("-" * 60)
    print()

    try:
        with socketserver.TCPServer(("0.0.0.0", PORT), CORSHandler) as httpd:
            httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n✅ Server stopped")
    except OSError as e:
        print(f"\n❌ Error: {e}")
        print(f"   Port {PORT} is already in use")
        print(f"   Try: lsof -i :{PORT}")
