// BibleProvider.js の initialize() メソッドを以下に置き換え

/**
 * Initialize the Bible provider using corpus-config.js
 */


async function initialize(config = null) {
    try {
        console.log('Initializing BibleProvider...');
        
        const bibleConfig = window.corpusConfig?.bible;
        
        if (!bibleConfig) {
            throw new Error('No Bible configuration found');
        }
        
        // Bible用のURL生成
        const getUrl = (file) => window.getBibleUrl(file);
        
        // Load vref
        await this.loadVref(getUrl(bibleConfig.vrefFile));
        
        // Load versions
        for (const version of bibleConfig.versions) {
            await this.loadVersion(
                version.id,
                getUrl(version.file),
                version.name,
                version.language
            );
        }
        
        this.initialized = true;
        console.log(`✅ BibleProvider initialized`);
        
    } catch (error) {
        console.error('❌ BibleProvider failed:', error);
        throw error;
    }
}