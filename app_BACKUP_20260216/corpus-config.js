/**
 * corpus-config.js（修正版）
 * CORS エラー解決
 * 
 * 【修正内容】
 * ローカル環境でサーバーURL を '' に変更
 * → 同一オリジンで全てをホスト
 * → CORS エラーなし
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
    
    // ========== ローカル環境用（修正版 - CORS対応） ==========
    if (isLocalhost) {
        return {
            // 修正: 同一サーバーから全をホストするため、serverUrl を空文字に
            // これで CORS エラーが解消される
            serverUrl: '',  // ✅ 修正: 'http://localhost:8000' → ''
            
            // デバッグログ
            logging: {
                enabled: true,
                level: 'debug'
            },
            
            catalog: {
                enabled: false  // ローカルではカタログ機能は不要
            },
            
            // Gutenberg テキスト（ローカル）
            // 修正: /gutenberg → /texts/gutenberg
            // これは ~/litrarycitation/texts/gutenberg を指す
            gutenberg: {
                enabled: true,
                basePath: '/texts/gutenberg',  // ✅ 修正: '/gutenberg' → '/texts/gutenberg'
                catalogPath: '/texts/gutenberg_catalog.csv'
            },
            
            // Bible テキスト（ローカル）
            // 修正: /bible → /texts/bible
            bible: {
                enabled: true,
                basePath: '/texts/bible',      // ✅ 修正: '/bible' → '/texts/bible'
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
            
            catalog: {
                enabled: true,
                path: '/texts/unified_catalog.csv'
            },
            
            // Gutenberg テキスト（Apache Alias で公開）
            // Apache 設定: Alias /texts /media/hdd1
            gutenberg: {
                enabled: true,
                basePath: '/texts/gutenberg',     // /texts/gutenberg/...
                catalogPath: '/texts/gutenberg_catalog.csv'
            },
            
            // Bible テキスト
            bible: {
                enabled: true,
                basePath: '/texts/bible',         // /texts/bible/...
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
    console.log('   Gutenberg:', window.corpusConfig.gutenberg?.enabled ? '✅ enabled' : '❌ disabled');
    console.log('   Bible:', window.corpusConfig.bible?.enabled ? '✅ enabled' : '❌ disabled');
    console.log('   Aozora:', window.corpusConfig.aozora?.enabled ? '✅ enabled' : '❌ disabled');
}