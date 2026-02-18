/**
 * Citation Integration Module - API 版
 * 
 * 修正内容：
 * - generateCatalogCandidates() で /api/text API を使用
 * - OnDemandTextLoader は不要（サーバー側で実装）
 * - 開発環境・本番環境共用
 */

class CitationIntegration {
    constructor() {
        this.selectedCandidate = null;
        this.currentCandidates = [];
        this.currentSourceType = 'all';
        this.currentSearchTerm = '';
        this.catalog = null;
        this.dynamicCatalog = null;
        this.csvCatalog = null;
        this.fullTextViewer = null;
        this.bibleProvider = null;

        // 本番用カタログ + API エンドポイント
        this.unifiedCatalog = null;
        this.catalogIndex = {};
        this.apiBaseUrl = '';  // 開発・本番で自動判定

        this.initializeEventListeners();
        this.initializeCitationEngine();
        this.loadUnifiedCatalog();
    }

    /**
     * Initialize the citation extraction engine
     */
    async initializeCitationEngine() {
        try {
            console.log('🚀 Initializing citation engine...');

            // API base URL を自動判定
            // 開発環境: http://localhost:8000
            // 本番環境: https://www.bunsekisan.jp
            this.apiBaseUrl = window.location.origin;
            console.log(`📡 API base URL: ${this.apiBaseUrl}`);

            // Initialize Bible provider
            if (window.BibleProvider) {
                this.bibleProvider = new window.BibleProvider();
                try {
                    await this.bibleProvider.initialize();
                    console.log('✅ Bible provider initialized');
                } catch (error) {
                    console.warn('⚠️ Bible provider initialization failed:', error);
                }
            }

            // Initialize full-text viewer
            if (window.FullTextViewer) {
                this.fullTextViewer = new window.FullTextViewer();
                console.log('✅ Full-text viewer initialized');
            }

            this.waitForMainApp();
        } catch (error) {
            console.error('❌ Failed to initialize citation engine:', error);
        }
    }

    /**
     * Wait for main app to be available
     */
    waitForMainApp() {
        const checkApp = () => {
            if (window.poetryApp) {
                console.log('Main app instance found and ready');
                return;
            }

            console.log('Waiting for main app to initialize...');
            setTimeout(checkApp, 100);
        };

        checkApp();
    }

    /**
     * 本番用 unified_catalog.csv を読み込む
     */
    async loadUnifiedCatalog() {
        try {
            console.log('📚 Loading unified catalog from catalog/unified_catalog.csv...');
            const response = await fetch('catalog/unified_catalog.csv');

            if (!response.ok) {
                console.warn('⚠️  Unified catalog not found');
                return;
            }

            const csvText = await response.text();
            const lines = csvText.trim().split('\n');

            if (lines.length < 2) {
                console.warn('⚠️  Catalog file is empty');
                return;
            }

            // ヘッダー行をパース
            const headers = this.parseCSVLine(lines[0]);
            const textIdIndex = headers.indexOf('Text#');
            const titleIndex = headers.indexOf('Title');
            const authorsIndex = headers.indexOf('Authors');

            if (textIdIndex === -1 || titleIndex === -1) {
                console.error('❌ Required columns not found in catalog');
                return;
            }

            // 各行をオブジェクトに変換
            this.unifiedCatalog = [];
            for (let i = 1; i < lines.length; i++) {
                const values = this.parseCSVLine(lines[i]);

                const entry = {
                    textId: parseInt(values[textIdIndex]),
                    title: values[titleIndex],
                    authors: values[authorsIndex] || 'Unknown'
                };

                if (entry.textId && entry.title) {
                    this.unifiedCatalog.push(entry);

                    // Title インデックスを作成
                    const titleNorm = entry.title.toLowerCase().trim();
                    if (!this.catalogIndex[titleNorm]) {
                        this.catalogIndex[titleNorm] = entry;
                    }
                }
            }

            console.log(`✅ Loaded ${this.unifiedCatalog.length} works from unified catalog`);

            // サンプル表示
            if (this.unifiedCatalog.length > 0) {
                console.log('📊 Sample works:');
                this.unifiedCatalog.slice(0, 3).forEach(w => {
                    console.log(`   - ${w.title} (ID: ${w.textId}) by ${w.authors}`);
                });
            }

        } catch (error) {
            console.warn('⚠️  Failed to load unified catalog:', error);
            this.unifiedCatalog = [];
        }
    }

    /**
     * CSV 行をパース
     */
    parseCSVLine(line) {
        const result = [];
        let current = '';
        let inQuotes = false;

        for (let i = 0; i < line.length; i++) {
            const char = line[i];

            if (char === '"') {
                inQuotes = !inQuotes;
            } else if (char === ',' && !inQuotes) {
                result.push(current.trim().replace(/^"|"$/g, ''));
                current = '';
            } else {
                current += char;
            }
        }

        result.push(current.trim().replace(/^"|"$/g, ''));
        return result;
    }

    /**
     * Set up event listeners for the citation integration
     */
    initializeEventListeners() {
        // Find Sources button
        const findSourcesBtn = document.getElementById('findSourcesBtn');
        if (findSourcesBtn) {
            findSourcesBtn.addEventListener('click', () => this.handleFindSources());
        }

        // Source info textarea
        const sourceInfo = document.getElementById('sourceInfo');
        if (sourceInfo) {
            sourceInfo.addEventListener('input', () => this.handleSourceInfoChange());
        }

        // Modal controls
        this.setupModalEventListeners();
        this.setupTabEventListeners();

        // Rating guide toggle
        const showRatingGuideBtn = document.getElementById('showRatingGuide');
        if (showRatingGuideBtn) {
            showRatingGuideBtn.addEventListener('click', (e) => {
                e.preventDefault();
                const ratingGuide = document.getElementById('ratingGuide');
                if (ratingGuide) {
                    if (ratingGuide.style.display === 'none' || !ratingGuide.style.display) {
                        ratingGuide.style.display = 'block';
                        showRatingGuideBtn.textContent = '✕ Close';
                    } else {
                        ratingGuide.style.display = 'none';
                        showRatingGuideBtn.textContent = 'ℹ️ Guide';
                    }
                }
            });
        }

        // Rating selection
        document.addEventListener('change', (e) => {
            if (e.target.name === 'influenceRating') {
                const validation = document.getElementById('ratingValidation');
                if (validation) {
                    validation.style.display = 'none';
                }
            }
        });
    }

    /**
     * Handle changes to the source info textarea
     */
    handleSourceInfoChange() {
        const sourceInfo = document.getElementById('sourceInfo');
        const citationControls = document.getElementById('citationControls');
        const findSourcesBtn = document.getElementById('findSourcesBtn');

        if (sourceInfo && citationControls && findSourcesBtn) {
            const hasText = sourceInfo.value.trim().length > 0;

            if (hasText) {
                citationControls.style.display = 'flex';
                findSourcesBtn.disabled = false;
            } else {
                citationControls.style.display = 'none';
                findSourcesBtn.disabled = true;
            }
        }
    }

    /**
     * Handle the Find Sources button click
     */
    async handleFindSources() {
        const sourceInfo = document.getElementById('sourceInfo');
        if (!sourceInfo) return;

        const citationText = sourceInfo.value.trim();
        if (!citationText) {
            console.warn('⚠️  No citation text provided');
            return;
        }

        console.log('🔍 STEP 1: Find Sources clicked');
        console.log('Selected text:', citationText);

        try {
            await this.performCitationLookup(citationText);
        } catch (error) {
            console.error('❌ Citation lookup error:', error);
        }
    }

    /**
     * Perform citation lookup
     */
    async performCitationLookup(citationText) {
        console.log('🔧 STEP 2: Starting citation lookup process');
        console.log('🔧 STEP 2: Performing citation lookup');

        try {
            // Generate candidates
            const candidates = await this.generateCandidates(citationText);

            console.log('📊 STEP 3: Citation lookup completed');
            console.log(`Candidates found: ${candidates.length}`);

            this.currentCandidates = candidates;
            this.openCitationModal();
            this.renderCandidates(candidates);

        } catch (error) {
            console.error('❌ Citation lookup error:', error);
        }
    }

    /**
     * Generate candidates using catalog
     */
    async generateCandidates(citationText) {
        console.log('🔧 Generating candidates...');

        const parsed = this.parseCitationText(citationText);
        if (!parsed) {
            console.log('❌ Could not parse citation');
            return [];
        }

        console.log('Parsed citation:', parsed);

        // Bible reference をチェック
        if (this.isBibleReference(parsed.work)) {
            console.log('📖 Bible reference detected');
            return await this.generateBibleCandidates(parsed);
        }

        // Catalog から検索
        return await this.generateCatalogCandidates(parsed);
    }

    /**
     * 【修正版】Catalog から候補を生成（API 経由）
     */
    async generateCatalogCandidates(parsed) {
        console.log('🔄 Generating candidates from catalog...');

        if (!this.unifiedCatalog || this.unifiedCatalog.length === 0) {
            console.warn('⚠️  Catalog not loaded');
            return [];
        }

        const workNorm = parsed.work.toLowerCase().trim();

        // 完全マッチを試す
        let entry = this.catalogIndex[workNorm];

        // 部分マッチを試す
        if (!entry) {
            entry = this.unifiedCatalog.find(row => {
                const titleLower = row.title.toLowerCase();
                // 完全一致を優先
                if (titleLower === workNorm) return true;
                // 最初の単語の一致を優先
                const firstWord = titleLower.split(/[,;\s]+/)[0];
                if (firstWord === workNorm) return true;
                // 部分一致（タイトルに検索語が含まれる）
                if (titleLower.includes(workNorm)) return true;
                return false;
            });
        }

        if (!entry) {
            console.error(`❌ Work not found in catalog: ${parsed.work}`);
            return [];
        }

        console.log(`✅ Found in catalog: "${entry.title}" (ID: ${entry.textId})`);

        // 【修正】API から テキストを取得
        try {
            const apiUrl = `${this.apiBaseUrl}/api/text.php?id=${entry.textId}`;
            console.log(`📡 Calling API: ${apiUrl}`);

            const response = await fetch(apiUrl);

            if (!response.ok) {
                throw new Error(`API error: ${response.status}`);
            }

            const result = await response.json();

            if (!result.success) {
                console.error(`❌ API returned error: ${result.error}`);
                return [];
            }

            const lines = result.text.split('\n');

            console.log(`📏 Total lines: ${lines.length}`);
            console.log(`🎯 Extracting lines ${parsed.startLine}-${parsed.endLine}`);

            // Line range を抽出
            if (parsed.startLine < 1 || parsed.endLine > lines.length) {
                console.error(`❌ Invalid line range: ${parsed.startLine}-${parsed.endLine}`);
                return [];
            }

            const extractedLines = lines.slice(parsed.startLine - 1, parsed.endLine);
            const extractedText = extractedLines.join('\n');

            console.log('=== EXTRACTED LINES ===');
            extractedLines.forEach((line, index) => {
                console.log(`Line ${parsed.startLine + index}: "${line.substring(0, 100)}"`);
            });

            return [{
                id: entry.textId,
                pgId: entry.textId,
                source: `gutenberg:${entry.textId}`,
                confidence: 0.95,
                text: extractedText,
                title: entry.title,
                authors: entry.authors,
                metadata: {
                    lines: `${parsed.startLine}-${parsed.endLine}`,
                    textId: entry.textId,
                    title: entry.title,
                    authors: entry.authors,
                    totalLines: lines.length,
                    source: 'gutenberg'
                },
                type: 'literature'
            }];

        } catch (error) {
            console.error(`❌ Error calling API for work ${entry.textId}:`, error);
            return [];
        }
    }

    /**
     * Parse citation text
     */
    parseCitationText(citation) {
        console.log('🔧 Parsing citation:', citation);

        const cleaned = citation.toLowerCase().trim()
            .replace(/[.,;:!?]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();

        const patterns = [
            /^(.+?)\s+(\d+)-(\d+)$/,
            /^(.+?)\s+(\d+)$/,
            /^(.+?)\s+lines?\s+(\d+)-(\d+)$/,
            /^(.+?)\s+line\s+(\d+)$/,
        ];

        for (let i = 0; i < patterns.length; i++) {
            const pattern = patterns[i];
            const match = cleaned.match(pattern);
            if (match) {
                const work = match[1].trim();
                const startLine = parseInt(match[2]);
                const endLine = match[3] ? parseInt(match[3]) : startLine;

                console.log(`✅ Pattern ${i + 1} matched: work="${work}", lines=${startLine}-${endLine}`);
                return { work, startLine, endLine };
            }
        }

        console.error('❌ Failed to parse citation');
        return null;
    }

    /**
     * Check if it's a Bible reference
     */
    isBibleReference(workName) {
        const bookNames = [
            'genesis', 'gen', 'exodus', 'leviticus', 'numbers', 'deuteronomy',
            'joshua', 'judges', 'ruth', 'samuel', 'kings', 'chronicles',
            'ezra', 'nehemiah', 'esther', 'job', 'psalms', 'proverbs',
            'ecclesiastes', 'isaiah', 'jeremiah', 'lamentations', 'ezekiel',
            'daniel', 'hosea', 'joel', 'amos', 'obadiah', 'jonah', 'micah',
            'nahum', 'habakkuk', 'zephaniah', 'haggai', 'zechariah', 'malachi',
            'matthew', 'mark', 'luke', 'john', 'acts', 'romans', 'corinthians',
            'galatians', 'ephesians', 'philippians', 'colossians', 'thessalonians',
            'timothy', 'titus', 'philemon', 'hebrews', 'james', 'peter', 'jude',
            'revelation'
        ];

        const normalized = workName.toLowerCase().trim();
        return bookNames.some(book => normalized.includes(book));
    }

    /**
     * Generate Bible candidates
     */
    async generateBibleCandidates(parsed) {
        console.log('📖 Generating Bible candidates for:', parsed.work);

        if (!this.bibleProvider) {
            console.warn('⚠️  Bible provider not available');
            return [];
        }

        try {
            const chapter = parsed.startLine;
            const verse = parsed.endLine;

            const results = await this.bibleProvider.getVerses(parsed.work, chapter, verse, verse);

            if (results.length === 0) {
                console.warn(`❌ No verses found for: ${parsed.work} ${chapter}:${verse}`);
                return [];
            }

            return [{
                source: 'bible:kjv',
                confidence: 0.95,
                text: results.map(r => r.text).join('\n'),
                metadata: {
                    book: results[0].book,
                    chapter: chapter,
                    verses: verse,
                    version: results[0].version
                },
                type: 'bible'
            }];

        } catch (error) {
            console.error('❌ Error generating Bible candidates:', error);
            return [];
        }
    }

    /**
     * Open citation modal
     */
    openCitationModal() {
        const modal = document.getElementById('citationModal');
        if (modal) {
            modal.style.display = 'block';
            console.log('Modal opened');
        }
    }

    /**
     * Close all modals
     */
    closeAllModals() {
        document.querySelectorAll('[id$="Modal"]').forEach(modal => {
            modal.style.display = 'none';
        });
        console.log('All modals closed');
    }

    /**
     * Render candidates
     */
    renderCandidates(candidates) {
        const container = document.getElementById('citationCandidates');
        if (!container) return;

        container.innerHTML = '';

        if (candidates.length === 0) {
            container.innerHTML = '<p>No candidates found</p>';
            return;
        }

        candidates.forEach((candidate, index) => {
            const div = document.createElement('div');
            div.className = 'candidate-item';
            div.innerHTML = `
                <div class="candidate-header">
                    <strong>${candidate.title || candidate.source}</strong>
                    <span class="confidence">Confidence: ${(candidate.confidence * 100).toFixed(0)}%</span>
                </div>
                <div class="candidate-preview">${candidate.text.substring(0, 200)}...</div>
                <button class="select-btn" data-index="${index}">Select</button>
            `;

            div.querySelector('.select-btn').addEventListener('click', () => {
                this.selectCandidate(index, candidate);
            });

            container.appendChild(div);
        });
    }

    /**
     * Select a candidate
     */
    selectCandidate(index, candidate) {
        console.log('🎯 STEP 5: Candidate selected');
        console.log('Selected index:', index);
        console.log('Selected candidate:', candidate);

        this.selectedCandidate = candidate;

        // Show full-text viewer
        this.showFullTextViewer(candidate);

        // Close modal
        this.closeAllModals();
    }

    /**
     * Show full-text viewer
     */
    async showFullTextViewer(candidate) {
        console.log('📖 Showing full-text viewer for:', candidate.title);

        if (!this.fullTextViewer) {
            console.error('❌ Full-text viewer not available');
            return;
        }

        try {
            // Display viewer with pgId
            await this.fullTextViewer.displayFullTextViewer(
                {
                    pgId: candidate.pgId || candidate.id,
                    title: candidate.title,
                    authors: candidate.authors,
                    source_file: candidate.metadata?.textId
                },
                {
                    start: candidate.metadata?.lines?.split('-')[0],
                    end: candidate.metadata?.lines?.split('-')[1]
                }
            );

            // Open viewer modal
            const viewerModal = document.getElementById('fullTextViewerModal');
            if (viewerModal) {
                viewerModal.style.display = 'block';
            }

        } catch (error) {
            console.error('❌ Error showing full-text viewer:', error);
        }
    }

    /**
     * Setup modal event listeners
     */
    setupModalEventListeners() {
        // Close buttons
        document.querySelectorAll('.close-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const modal = e.target.closest('[id$="Modal"]');
                if (modal) {
                    modal.style.display = 'none';
                }
            });
        });

        // Outside click
        window.addEventListener('click', (e) => {
            if (e.target.classList.contains('modal')) {
                e.target.style.display = 'none';
            }
        });
    }

    /**
     * Setup tab event listeners
     */
    setupTabEventListeners() {
        const tabButtons = document.querySelectorAll('.tab-btn');

        tabButtons.forEach(button => {
            button.addEventListener('click', () => {
                tabButtons.forEach(btn => btn.classList.remove('active'));
                button.classList.add('active');

                this.currentSourceType = button.dataset.tab;
                this.renderCandidates(this.currentCandidates);
            });
        });
    }
}

// Export
window.CitationIntegration = CitationIntegration;

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.citationIntegration = new CitationIntegration();
});
