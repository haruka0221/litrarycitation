/**
 * corpus-config.js
 * Configuration for remote Gutenberg + local Bible
 */

window.corpusConfig = {
    // Gutenberg: リモートサーバー
    gutenberg: {
        enabled: true,
        serverUrl: 'http://192.168.11.5:8001',  // リモートサーバー
        basePath: '',  // ルートから配信
    },
    
    // Bible: ローカルサーバー
    bible: {
        enabled: true,
        serverUrl: 'http://localhost:8002',  // ローカル
        basePath: '',
        vrefFile: 'vref.txt',
        versions: [
            {
                id: 'kjv',
                file: 'eng-eng-kjv.txt',
                name: 'King James Version',
                language: 'en'
            },
            {
                id: 'vulgate',
                file: 'lat-lat-vul.txt',
                name: 'Vulgate',
                language: 'la'
            },
            {
                id: 'byzantine',
                file: 'grc-grcbyz.txt',
                name: 'Byzantine Greek',
                language: 'grc'
            }
        ]
    }
};

// Helper functions
window.getGutenbergUrl = function(path) {
    const config = window.corpusConfig.gutenberg;
    return config.serverUrl + (path.startsWith('/') ? path : '/' + path);
};

window.getBibleUrl = function(path) {
    const config = window.corpusConfig.bible;
    return config.serverUrl + '/' + path;
};