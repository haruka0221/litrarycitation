#!/usr/bin/env python3
"""
開発用CORSサーバー（シンプル版）
プロジェクトルートから全てを配信

Usage:
    cd ~/litrarycitation
    python3 serve_with_cors.py

本番環境では不要！
"""

from http.server import HTTPServer, SimpleHTTPRequestHandler
import os
from pathlib import Path

class CORSRequestHandler(SimpleHTTPRequestHandler):
    """
    シンプルなCORS対応ハンドラー
    プロジェクトルートから全てを配信
    """
    
    def end_headers(self):
        # CORS許可
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        # キャッシュ
        self.send_header('Cache-Control', 'public, max-age=3600')
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(200)
        self.end_headers()

    def do_GET(self):
        # リクエストをログ出力
        print(f"📥 {self.path}")
        
        try:
            super().do_GET()
        except Exception as e:
            print(f"❌ Error: {e}")
            self.send_error(500, str(e))

    def log_message(self, format, *args):
        # アクセスログを簡潔に
        pass

def verify_structure():
    """
    ディレクトリ構造を確認
    """
    cwd = Path.cwd()
    
    print("\n🔍 Checking directory structure...\n")
    
    checks = [
        ('texts', True, 'Text corpus directory'),
        ('texts/bible', True, 'Bible texts'),
        ('texts/gutenberg', True, 'Gutenberg texts'),
        ('app', True, 'Frontend application'),
        ('gutenberg_feeds/pg_catalog.csv', False, 'Gutenberg catalog'),
    ]
    
    all_ok = True
    for path, required, description in checks:
        full_path = cwd / path
        exists = full_path.exists()
        
        if exists:
            status = '✅'
            if full_path.is_symlink():
                target = full_path.resolve()
                print(f"{status} {path} → {target}")
            else:
                print(f"{status} {path}")
        else:
            status = '❌' if required else '⚠️'
            print(f"{status} {path} (not found)")
            if required:
                all_ok = False
    
    print()
    return all_ok

def run_server(port=8001):
    """
    サーバーを起動
    """
    # プロジェクトルートに移動
    script_dir = Path(__file__).parent.resolve()
    os.chdir(script_dir)
    
    print(f"""
╔════════════════════════════════════════════════════════════╗
║   Literary Citation - Development CORS Server              ║
╠════════════════════════════════════════════════════════════╣
║   URL: http://localhost:{port}                               ║
║                                                            ║
║   Serving from: {str(script_dir):<40} ║
║                                                            ║
║   Available paths:                                         ║
║   • /texts/gutenberg/1/2/3/4/12345/12345-8.txt             ║
║   • /texts/bible/vref.txt                                  ║
║   • /gutenberg_feeds/pg_catalog.csv                        ║
║   • /app/index.html                                        ║
║                                                            ║
║   Frontend: http://localhost:8000/app/                     ║
║                                                            ║
║   Note: This server is for DEVELOPMENT only.               ║
║         In production, use Nginx/Apache (no CORS needed).  ║
║                                                            ║
║   Press Ctrl+C to stop                                     ║
╚════════════════════════════════════════════════════════════╝
    """)
    
    # ディレクトリ構造を確認
    if not verify_structure():
        print("⚠️  Warning: Some directories are missing!")
        print("\nExpected structure:")
        print("  ~/litrarycitation/")
        print("  ├── texts/")
        print("  │   ├── gutenberg/  (link to /mnt/hdd1/gutenberg)")
        print("  │   └── bible/")
        print("  ├── app/")
        print("  └── gutenberg_feeds/")
        print()
        
        response = input("Continue anyway? (y/N): ")
        if response.lower() != 'y':
            print("Exiting...")
            return
    
    print("🚀 Starting server...\n")
    
    # サーバー起動
    server_address = ('', port)
    httpd = HTTPServer(server_address, CORSRequestHandler)
    
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n\n🛑 Server stopped")
        httpd.shutdown()

if __name__ == '__main__':
    import sys
    
    # ポート番号を引数で指定可能
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8001
    
    run_server(port)