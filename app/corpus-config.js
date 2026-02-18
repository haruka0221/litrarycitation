/**
 * corpus-config.js（完璧版）
 * ローカル環境と本番環境の両方に対応
 * 
 * 【修正内容】
 * ✅ ローカル環境: catalog を有効化、テキストサーバーのパスに対応
 * ✅ 本番環境: Apache Alias での /texts パスに対応
 */

window.corpusConfig = (() => {
    // 現在のホスト名を判定
    const hostname = window.location.hostname;
    const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1';
    const isServer = hostname === 'bunsekisan.jp' || hostname === 'www.bunsekisan.jp';
    
    console.log(`📍 Environment Detection:`);
    console.log(`   Hostname: ${hostname}`);
    console.log(`   Is Localhost: ${isLocalhost}`);
    console.log(`   Is Server: ${isServer}`);
    
    // ========== ローカル環境用（修正版 - テキストサーバー対応） ==========
    if (isLocalhost) {
        return {
            // ✅ 修正: 同一サーバーから全をホストするため、serverUrl を空文字に
            serverUrl: '',  // 同一オリジン
            
            // デバッグログ
            logging: {
                enabled: true,
                level: 'debug'
            },
            
            // ✅ 修正: catalog を有効化、パスを修正
            catalog: {
                enabled: true,  // ✅ ローカルでもカタログを読み込む
                path: '/catalog/unified_catalog.csv'  // テキストサーバーのパス
            },
            
            // Gutenberg テキスト（テキストサーバー経由）
            // ローカルテキストサーバー: http://localhost:8001
            // アプリケーションサーバー: http://localhost:8000
            // CORS対応のため、simple_cors_server.py でテキストサーバーをプロキシ
            gutenberg: {
                enabled: true,
                basePath: '/texts/gutenberg',  // テキストサーバーのパス
                catalogPath: '/catalog/gutenberg_catalog.csv'
            },
            
            // Bible テキスト（テキストサーバー経由）
            bible: {
                enabled: true,
                basePath: '/texts/bible',
                vrefFile: '/texts/bible/vref.txt'
            },
            
            aozora: {
                enabled: false
            }
        };
    }
    
    // ========== 本番サーバー用（bunsekisan.jp） ==========
    else if (isServer) {
        return {
            // サーバーURL
            serverUrl: '',  // 同一オリジン
            
            // デバッグログ
            logging: {
                enabled: false,
                level: 'warn'
            },
            
            // 本番環境のカタログパス
            catalog: {
                enabled: true,
                path: '/texts/unified_catalog.csv'  // Apache Alias で公開
            },
            
            // Gutenberg テキスト（Apache Alias で公開）
            // Apache 設定: Alias /texts /media/hdd1
            gutenberg: {
                enabled: true,
                basePath: '/texts/gutenberg',
                catalogPath: '/texts/unified_catalog.csv'
            },
            
            // Bible テキスト
            bible: {
                enabled: true,
                basePath: '/texts/bible',
                vrefFile: '/texts/bible/vref.txt'
            },
            
            aozora: {
                enabled: false
            }
        };
    }
    
    // ========== 不明な環境 ==========
    else {
        console.warn(`⚠️  Unknown hostname: ${hostname}`);
        console.warn(`   Using safe defaults (カタログ機能は無効）`);
        
        return {
            serverUrl: '',
            logging: { enabled: true, level: 'warn' },
            catalog: { enabled: false },
            gutenberg: { enabled: false },
            bible: { enabled: false },
            aozora: { enabled: false }
        };
    }
})();

// ========== ヘルパー関数 ==========

/**
 * 完全な URL を生成
 */
window.getCorpusUrl = function(path) {
    const baseUrl = window.corpusConfig.serverUrl;
    
    if (path.startsWith('http://') || path.startsWith('https://')) {
        return path;
    }
    
    if (!baseUrl) {
        return path;
    }
    
    if (!path.startsWith('/')) {
        path = '/' + path;
    }
    
    return baseUrl + path;
};

/**
 * テキストファイルの完全な URL を生成
 */
window.getTextFileUrl = function(source, filename) {
    const config = window.corpusConfig || {};
    let basePath;
    
    switch(source.toLowerCase()) {
        case 'gutenberg':
            basePath = config.gutenberg?.basePath || '/texts/gutenberg';
            break;
        case 'aozora':
            basePath = config.aozora?.basePath || '/texts/aozora';
            break;
        case 'bible':
            basePath = config.bible?.basePath || '/texts/bible';
            break;
        default:
            basePath = '/texts';
    }
    
    if (basePath.endsWith('/')) {
        return getCorpusUrl(basePath + filename);
    } else {
        return getCorpusUrl(basePath + '/' + filename);
    }
};

// 後方互換性
window.getGutenbergUrl = window.getCorpusUrl;
window.getBibleUrl = window.getCorpusUrl;

// ========== 設定ログ（デバッグ用） ==========

if (window.corpusConfig.logging?.enabled) {
    console.log('📚 corpusConfig loaded:');
    console.log('   serverUrl:', window.corpusConfig.serverUrl || '(同一オリジン) ✅');
    console.log('   Catalog:', window.corpusConfig.catalog?.enabled ? `✅ enabled (${window.corpusConfig.catalog.path})` : '❌ disabled');
    console.log('   Gutenberg:', window.corpusConfig.gutenberg?.enabled ? '✅ enabled' : '❌ disabled');
    console.log('   Bible:', window.corpusConfig.bible?.enabled ? '✅ enabled' : '❌ disabled');
    console.log('   Aozora:', window.corpusConfig.aozora?.enabled ? '✅ enabled' : '❌ disabled');
}