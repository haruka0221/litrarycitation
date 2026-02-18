/**
 * Citation Integration Module - 完璧版
 * ローカル環境と本番環境の両方に対応
 * 
 * ✅ FIXES:
 * - corpus-config.js の設定を活用
 * - ローカル環境: /catalog/unified_catalog.csv
 * - 本番環境: /texts/unified_catalog.csv
 * - Find Sources ボタンを正しく検出
 * - selectCandidate を async に変更
 * - showFullTextViewer を await で待つ
 * - モーダル制御を正しく実装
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

        this.unifiedCatalog = null;
        this.catalogIndex = {};
        this.apiBaseUrl = '';

        this.initializeEventListeners();
        this.initializeCitationEngine();
        this.loadUnifiedCatalog();
    }

    /**
     * Initialize citation engine
     */
    async initializeCitationEngine() {
        try {
            console.log('🚀 Initializing citation engine...');

            this.apiBaseUrl = window.location.origin;
            console.log(`📡 API base URL: ${this.apiBaseUrl}`);

            // Initialize Bible provider
            if (window.BibleProvider) {
                this.bibleProvider = new window.BibleProvider();
                try {
                    await this.bibleProvider.initialize();
                    console.log('✅ Bible provider initialized');
                } catch (error) {
                    console.warn('⚠️ Bible provider initialization failed:', error.message);
                }
            }

            // Initialize full-text viewer
            if (window.FullTextViewer) {
                this.fullTextViewer = new window.FullTextViewer();
                console.log('✅ Full-text viewer initialized');
            }

            // Check for main app
            if (window.mainApp) {
                console.log('Main app instance found and ready');
            }

        } catch (error) {
            console.error('❌ Error initializing citation engine:', error);
        }
    }

    /**
 * ✅ FIX: corpus-config.js を活用してカタログを読み込む（キャッシュ対応・エラー修正版）
 */
    async loadUnifiedCatalog() {
        try {
            console.log('📚 Loading unified catalog...');

            // ── キャッシュチェック ──
            const CACHE_KEY = 'unified_catalog_v1';
            const cached = localStorage.getItem(CACHE_KEY);
            if (cached) {
                console.log('📦 Using cached catalog');
                this.unifiedCatalog = JSON.parse(cached);
                console.log(`✅ Loaded ${this.unifiedCatalog.length} works from cache`);
                return;
            }

            // corpus-config から設定を取得
            const config = window.corpusConfig || {};

            if (!config.catalog?.enabled) {
                console.warn('⚠️ Catalog is disabled in corpus-config');
                this.unifiedCatalog = [];
                return;
            }

            // ✅ catalog.path から直接取得（ローカル・本番共通）
            const catalogPath = config.catalog?.path;
            console.log(`📁 Catalog path from config: ${catalogPath}`);

            // ✅ FIX: catalogPathがnullの場合のチェック
            if (!catalogPath) {
                console.warn('⚠️ Catalog path is not defined');
                this.unifiedCatalog = [];
                return;
            }

            let response;
            try {
                console.log(`📡 Fetching from: ${catalogPath}`);
                response = await fetch(catalogPath);
            } catch (error) {
                console.warn(`⚠️ Failed with ${catalogPath}, trying alternate path...`);
                // フォールバック
                try {
                    response = await fetch('/texts/unified_catalog.csv');
                } catch (error2) {
                    try {
                        response = await fetch('/catalog/unified_catalog.csv');
                    } catch (error3) {
                        console.error('❌ All catalog paths failed');
                        this.unifiedCatalog = [];
                        return;
                    }
                }
            }

            if (!response || !response.ok) {
                console.error(`❌ HTTP error: ${response?.status} ${response?.statusText}`);
                this.unifiedCatalog = [];
                return;
            }

            const csvText = await response.text();

            // ✅ FIX: csvTextがnullまたは空の場合のチェック
            if (!csvText || csvText.length === 0) {
                console.error('❌ Catalog file is empty or could not be read');
                this.unifiedCatalog = [];
                return;
            }

            console.log(`📄 Catalog file size: ${csvText.length} bytes`);

            const lines = csvText.trim().split('\n');
            console.log(`📋 Total lines: ${lines.length}`);

            if (lines.length < 2) {
                console.warn('⚠️ Catalog has no data (only header or empty)');
                this.unifiedCatalog = [];
                return;
            }

            console.log(`📋 First line (header): ${lines[0]}`);
            if (lines[1]) {
                console.log(`📋 Second line (sample): ${lines[1].substring(0, 100)}...`);
            }

            this.unifiedCatalog = [];

            // Skip header row
            for (let i = 1; i < lines.length; i++) {
                const line = lines[i].trim();
                if (!line) continue;

                const parts = this.parseCSVLine(line);

                // Text# = parts[0] = Gutenberg ID
                const textNum = parts[0];
                const type = parts[1];
                const issued = parts[2];
                const title = parts[3];
                const language = parts[4];
                const authors = parts[5];
                const source = parts[11] || 'gutenberg';

                if (textNum) {
                    const work = {
                        id: parseInt(textNum),
                        pgId: parseInt(textNum),
                        title: title || '',
                        authors: authors || 'Unknown',
                        source: source.toLowerCase(),
                        type: type || 'literature'
                    };

                    this.unifiedCatalog.push(work);
                    this.catalogIndex[parseInt(textNum)] = work;
                }

                // Stop after 100000 lines
                if (i > 100000) break;
            }

            console.log(`✅ Loaded ${this.unifiedCatalog.length} works from unified catalog`);

            if (this.unifiedCatalog.length > 0) {
                console.log('📊 Sample works:');
                this.unifiedCatalog.slice(0, 5).forEach(work => {
                    console.log(`   - ${work.title} (ID: ${work.pgId}) by ${work.authors}`);
                });
            } else {
                console.warn('⚠️ Catalog is empty - check file path and format');
            }

            // ── キャッシュ保存 ──
            try {
                localStorage.setItem(CACHE_KEY, JSON.stringify(this.unifiedCatalog));
                console.log('💾 Catalog cached to localStorage');
            } catch (e) {
                console.warn('⚠️ Cache failed:', e);
            }

        } catch (error) {
            console.error('❌ Error loading catalog:', error);
            this.unifiedCatalog = [];
        }
    }

    /**
     * Initialize event listeners
     */
    initializeEventListeners() {
        // ✅ FIX: Find Sources ボタンを複数の方法で検出
        const findSourcesSelectors = [
            '#findSourcesBtn',
            '#findSourcesButton',
            'button[id*="findSource"]'
        ];

        let findSourcesButton = null;
        for (const selector of findSourcesSelectors) {
            findSourcesButton = document.querySelector(selector);
            if (findSourcesButton) {
                console.log(`✅ Found Find Sources button: ${selector}`);
                break;
            }
        }

        if (findSourcesButton) {
            // ✅ FIX: ボタンを常に表示
            findSourcesButton.style.display = 'block';
            console.log('✅ Find Sources button is now visible');

            findSourcesButton.addEventListener('click', () => {
                console.log('🔍 Find Sources clicked');
                this.findSources();
            });
        } else {
            console.warn('⚠️ Find Sources button not found in DOM');
        }

        // Citation Modal close
        const closeCitationModal = document.getElementById('closeCitationModal');
        if (closeCitationModal) {
            closeCitationModal.addEventListener('click', () => this.closeAllModals());
        }


        // モーダル内の再検索ボタン
        const searchAgainBtn = document.getElementById('searchAgainBtn');
        const citationSearchInput = document.getElementById('citationSearchInput');
        if (searchAgainBtn && citationSearchInput) {
            const doModalSearch = async () => {
                const term = citationSearchInput.value.trim();
                if (!term) return;
                this.currentSearchTerm = term;
                const loadingEl = document.getElementById('loadingCandidates');
                const candidatesContainer = document.getElementById('candidatesContainer');
                if (loadingEl) loadingEl.style.display = 'flex';
                const candidates = await this.performCitationLookup(term);
                if (loadingEl) loadingEl.style.display = 'none';
                this.currentCandidates = candidates;
                this.displayCitationModal(candidates);
                // モーダルを再表示（displayCitationModalがdisplay:blockにするので不要だが念のため）
                const citationModal = document.getElementById('citationModal');
                if (citationModal) citationModal.style.display = 'block';
            };
            searchAgainBtn.addEventListener('click', doModalSearch);
            citationSearchInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') doModalSearch();
            });
        }

        // Full-text viewer cancel
        const cancelFullTextViewer = document.getElementById('cancelFullTextViewer');
        if (cancelFullTextViewer) {
            cancelFullTextViewer.addEventListener('click', () => this.closeAllModals());
        }

        // Confirm selection
        const confirmSelection = document.getElementById('confirm-selection');
        if (confirmSelection) {
            confirmSelection.addEventListener('click', () => this.confirmSelection());
        }

        // Confirmation modal close
        const closeConfirmationModal = document.getElementById('closeConfirmationModal');
        if (closeConfirmationModal) {
            closeConfirmationModal.addEventListener('click', () => this.closeAllModals());
        }
    }

    /**
     * Find sources (main API) - ✅ Source Text フィールド値を使用
     */
    async findSources() {
        // ✅ FIX: Source Text フィールドから取得
        const sourceTextField = document.getElementById('sourceInfo');
        let selectedText = '';

        // 方法1: Source Text フィールドから取得
        if (sourceTextField && sourceTextField.value.trim()) {
            selectedText = sourceTextField.value.trim();
            console.log('📝 Using Source Text field');
        }

        // 方法2: テキスト選択から取得
        if (!selectedText) {
            selectedText = window.getSelection().toString().trim();
            console.log('🖱️ Using selected text');
        }

        if (!selectedText) {
            alert('Please enter a citation in "Source Text" field or select text from PDF');
            return;
        }

        console.log('🔍 STEP 1: Find Sources clicked');
        console.log('Selected text:', selectedText);

        this.currentSearchTerm = selectedText;

        try {
            console.log('🔧 STEP 2: Starting citation lookup process');

            const candidates = await this.performCitationLookup(selectedText);

            console.log('📊 STEP 3: Citation lookup completed');
            console.log('Candidates found:', candidates.length);

            this.currentCandidates = candidates;

            // Show modal
            this.displayCitationModal(candidates);

        } catch (error) {
            console.error('Error in findSources:', error);
            alert('Error: ' + error.message);
        }
    }

    /**
     * ✅ Parse CSV line properly (handling quoted fields)
     */
    parseCSVLine(line) {
        const result = [];
        let current = '';
        let insideQuotes = false;

        for (let i = 0; i < line.length; i++) {
            const char = line[i];
            const nextChar = line[i + 1];

            if (char === '"') {
                if (insideQuotes && nextChar === '"') {
                    // Escaped quote
                    current += '"';
                    i++;
                } else {
                    // Toggle quote state
                    insideQuotes = !insideQuotes;
                }
            } else if (char === ',' && !insideQuotes) {
                // Field separator
                result.push(current.trim());
                current = '';
            } else {
                current += char;
            }
        }

        // Add last field
        result.push(current.trim());

        return result;
    }

    /**
     * Perform citation lookup
     */
    async performCitationLookup(citationText) {
        console.log('🔧 Generating candidates...');

        const parsed = this.parseCitation(citationText);
        console.log('Parsed citation:', parsed);

        const candidates = await this.generateCatalogCandidates(parsed);

        return candidates;
    }

    /**
     * Parse citation
     */
    parseCitation(citationText) {
        console.log('🔧 Parsing citation:', citationText);

        // Pattern: "Work Name X-Y"
        const pattern = /^(.+?)\s+(\d+)\s*-\s*(\d+)$/;
        const match = citationText.match(pattern);

        if (match) {
            console.log('✅ Pattern 1 matched: work="' + match[1] + '", lines=' + match[2] + '-' + match[3]);
            return {
                work: match[1].toLowerCase(),
                startLine: parseInt(match[2]),
                endLine: parseInt(match[3])
            };
        }

        return { work: citationText.toLowerCase() };
    }

    /**
     * Generate candidates from catalog
     */
    async generateCatalogCandidates(parsed) {
        console.log('🔄 Generating candidates from catalog...');

        if (!this.unifiedCatalog || this.unifiedCatalog.length === 0) {
            console.warn('⚠️ Catalog is empty, cannot generate candidates');
            return [];
        }

        const candidates = [];
        const searchTerm = parsed.work;

        for (const work of this.unifiedCatalog) {
            const titleLower = work.title.toLowerCase();
            const authorsLower = work.authors.toLowerCase();

            let match = false;
            let confidence = 0;

            // Exact match
            if (titleLower === searchTerm) {
                match = true;
                confidence = 0.99;
            }
            // First word match
            else if (titleLower.startsWith(searchTerm.split(' ')[0])) {
                match = true;
                confidence = 0.85;
            }
            // Substring match
            else if (titleLower.includes(searchTerm)) {
                match = true;
                confidence = 0.75;
            }

            if (match) {
                console.log(`✅ Found in catalog: "${work.title}" (ID: ${work.pgId})`);

                // Get text from API
                try {
                    const apiUrl = `${this.apiBaseUrl}/api/text?id=${work.pgId}`;
                    console.log(`📡 Calling API: ${apiUrl}`);

                    const response = await fetch(apiUrl);
                    const data = await response.json();

                    if (data.success) {
                        const lines = data.text.split('\n');
                        console.log(`📏 Total lines: ${lines.length}`);

                        if (parsed.startLine && parsed.endLine) {
                            console.log(`🎯 Extracting lines ${parsed.startLine}-${parsed.endLine}`);
                            console.log('=== EXTRACTED LINES ===');

                            for (let i = parsed.startLine; i <= parsed.endLine; i++) {
                                if (i <= lines.length) {
                                    console.log(`Line ${i}: "${lines[i - 1]}"`);
                                }
                            }
                        }

                        candidates.push({
                            id: work.id,
                            pgId: work.pgId,
                            title: work.title,
                            authors: work.authors,
                            source: `gutenberg:${work.pgId}`,
                            confidence: confidence,
                            type: 'literature',
                            metadata: {
                                textId: work.pgId,
                                lines: parsed.startLine && parsed.endLine
                                    ? `${parsed.startLine}-${parsed.endLine}`
                                    : null,
                                totalLines: lines.length
                            },
                            text: lines.slice(
                                (parsed.startLine || 1) - 1,
                                (parsed.endLine || lines.length)
                            ).join('\n')
                        });
                    }
                } catch (error) {
                    console.error('Error fetching text:', error);
                }

                // Stop after first few matches
                if (candidates.length >= 5) break;
            }
        }

        return candidates;
    }

    /**
     * Display citation modal
     */
    displayCitationModal(candidates) {
        const citationModal = document.getElementById('citationModal');
        if (!citationModal) {
            console.error('Citation modal not found');
            return;
        }

        const container = citationModal.querySelector('.candidates-container') ||
            citationModal.querySelector('#candidatesContainer');

        if (!container) {
            console.error('Candidates container not found');
            return;
        }

        let html = '<div class="candidates-list">';

        if (candidates.length === 0) {
            html += '<div class="no-candidates"><p>No sources found. Try a different search.</p></div>';
        } else {
            candidates.forEach((candidate, index) => {
                const confidencePct = (candidate.confidence * 100).toFixed(0);
                const confidenceColor = confidencePct >= 90 ? '#2ecc71' :
                    confidencePct >= 70 ? '#f39c12' : '#e74c3c';
                html += `
                <div class="candidate-item" style="
                    border: 1px solid #ddd;
                    border-radius: 8px;
                    padding: 12px 16px;
                    margin-bottom: 10px;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    background: ${index === 0 ? '#f0f7ff' : '#fff'};
                    cursor: pointer;
                    transition: background 0.2s;
                " onmouseover="this.style.background='#e8f4fd'" onmouseout="this.style.background='${index === 0 ? '#f0f7ff' : '#fff'}'">
                    <div style="flex: 1;">
                        <div style="font-weight: bold; font-size: 14px; margin-bottom: 4px;">
                            ${index === 0 ? '⭐ ' : ''}${candidate.title}
                        </div>
                        <div style="color: #666; font-size: 12px;">by ${candidate.authors}</div>
                        <div style="margin-top: 4px;">
                            <span style="
                                background: ${confidenceColor};
                                color: white;
                                padding: 2px 8px;
                                border-radius: 12px;
                                font-size: 11px;
                                font-weight: bold;
                            ">Confidence: ${confidencePct}%</span>
                            ${candidate.pgId ? `<span style="color:#999; font-size:11px; margin-left:8px;">PG #${candidate.pgId}</span>` : ''}
                        </div>
                    </div>
                    <button class="select-btn" data-index="${index}" style="
                        background: #4a90e2;
                        color: white;
                        border: none;
                        padding: 8px 18px;
                        border-radius: 6px;
                        cursor: pointer;
                        font-size: 13px;
                        font-weight: bold;
                        margin-left: 12px;
                        white-space: nowrap;
                        transition: background 0.2s;
                    " onmouseover="this.style.background='#357abd'" onmouseout="this.style.background='#4a90e2'">
                        Open Text ▶
                    </button>
                </div>
            `;
            });
        }

        html += '</div>';
        container.innerHTML = html;

        container.querySelectorAll('.select-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const index = parseInt(e.currentTarget.dataset.index);
                this.selectCandidate(index, candidates[index]);
            });
        });

        citationModal.style.display = 'block';
        console.log('Modal opened');
    }

    /**
     * ✅ FIX: selectCandidate を async に
     */
    async selectCandidate(index, candidate) {
        console.log('🎯 STEP 5: Candidate selected');
        console.log('Selected index:', index);
        console.log('Selected candidate:', candidate);

        this.selectedCandidate = candidate;

        // ✅ FIX: await で完了を待つ
        await this.showFullTextViewer(candidate);
    }

    /**
     * ✅ FIX: citationModal を閉じて fullTextModal を開く
     */
    async showFullTextViewer(candidate) {
        console.log('📖 Showing full-text viewer for:', candidate.title);

        if (!this.fullTextViewer) {
            console.error('❌ Full-text viewer not available');
            return;
        }

        try {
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

            // ✅ FIX: Citation sources モーダルを閉じる
            const citationModal = document.getElementById('citationModal');
            if (citationModal) {
                citationModal.style.display = 'none';
            }

            // ✅ FIX: Full-text viewer モーダルを開く
            const viewerModal = document.getElementById('fullTextModal');
            if (viewerModal) {
                viewerModal.style.display = 'block';
            }

        } catch (error) {
            console.error('❌ Error showing full-text viewer:', error);
        }
    }

    /**
     * Confirm selection
     */
    confirmSelection() {
        if (!this.fullTextViewer) {
            console.error('Full-text viewer not available');
            return;
        }

        const selection = this.fullTextViewer.getCurrentSelection();

        if (!selection) {
            console.warn('No selection made');
            return;
        }

        console.log('✅ Selection confirmed:', selection);

        // ── ② sourceInfo 入力ボックスに反映 ──

        const sourceInfoField = document.getElementById('sourceInfo');
        if (sourceInfoField) {
            sourceInfoField.value = selection.text;
            sourceInfoField.dispatchEvent(new Event('input', { bubbles: true }));
            console.log(`📝 sourceInfo updated with ${selection.lineCount} lines of text`);
        }

        // カスタムイベントも維持（app.js 側で使っている場合のため）
        window.dispatchEvent(new CustomEvent('citationSelected', {
            detail: {
                source: this.selectedCandidate?.title,
                authors: this.selectedCandidate?.authors,
                lines: `${selection.start}-${selection.end}`,
                text: selection.text
            }
        }));

        this.closeAllModals();
    }

    /**
     * Close all modals
     */
    closeAllModals() {
        document.querySelectorAll('[id*="Modal"]').forEach(modal => {
            modal.style.display = 'none';
        });
        console.log('All modals closed');
    }
}

// Export
window.CitationIntegration = CitationIntegration;

// Auto-initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.citationIntegration = new CitationIntegration();
});