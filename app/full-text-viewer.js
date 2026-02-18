/**
 * Full-Text Scrollable Viewer with Range Selection
 * Loads entire works and allows click-based line range selection
 * 
 * ✅ FIXES:
 * - loadFullText: API は JSON を返すので .json() を使用
 * - loadFullText: textId パラメータを正しく使用
 * - displayFullTextViewer: pgId を優先使用
 * - renderTextViewer: .text-viewer-loading クラスを削除
 */

class FullTextViewer {
    constructor() {
        this.rangeStart = null;
        this.rangeEnd = null;
        this.currentText = null;
        this.currentCandidate = null;
        this.allLines = [];
        this.isSelecting = false;
        this.didInitialScroll = false;
    }

    /**
     * Load and display entire work
     */
    async displayFullTextViewer(candidate, suggestedLines = null) {
        console.log('📖 Loading full text viewer for:', candidate.title);

        try {
            this.currentCandidate = candidate;

            // ✅ FIX: pgId を優先使用
            const textId = candidate.pgId || candidate.id || candidate.source_file;
            const fullText = await this.loadFullText(textId);
            this.allLines = fullText.split('\n');

            console.log(`📄 Loaded ${this.allLines.length} lines from text ID ${textId}`);

            // Create scrollable container with all lines
            await this.renderTextViewer(suggestedLines);

            // Initialize range selection
            this.initRangeSelection();

            // Auto-scroll to suggested range if provided
            if (suggestedLines) {
                await this.scrollToRange(suggestedLines);
                this.setSelection(suggestedLines.start, suggestedLines.end);
            }

            console.log('✅ Full text viewer ready');

        } catch (error) {
            console.error('❌ Error loading full text viewer:', error);
            throw error;
        }
    }

    /**
     * ✅ FIX: API は JSON を返す
     */
    async loadFullText(textId) {
        try {
            const apiUrl = `${window.location.origin}/api/text.php?id=${textId}`;
            console.log(`📡 Fetching from API: ${apiUrl}`);
            
            const response = await fetch(apiUrl);
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            // ✅ FIX: API は JSON を返すので .json() を使用
            const data = await response.json();
            if (!data.success) {
                throw new Error(`API error: ${data.error}`);
            }

            // ✅ FIX: textId を使用（filename は未定義）
            console.log(`📥 Loaded ${data.text.length} characters for text ID ${textId}`);
            return data.text;

        } catch (error) {
            // ✅ FIX: textId を使用
            console.error(`❌ Failed to load text from ID ${textId}:`, error);
            throw error;
        }
    }

    /**
     * ✅ FIX: .text-viewer-loading クラスを削除
     */
    async renderTextViewer(suggestedLines) {
        const container = document.getElementById('text-viewer');
        const scrollContainer = document.querySelector('.text-viewer-container');
        if (!container) {
            throw new Error('Text viewer container not found');
        }

        // ✅ CRITICAL FIX: .text-viewer-loading クラスを削除
        container.classList.remove('text-viewer-loading');

        if (scrollContainer) {
            scrollContainer.scrollTop = 0;
        }

        container.innerHTML = '';

        // ✅ FIX: スタイルを明示的に設定
        container.style.padding = '0';
        container.style.margin = '0';
        container.style.transform = 'none';
        container.style.position = 'relative';
        container.style.top = '0';
        container.style.display = 'block';
        container.style.height = 'auto';
        container.style.minHeight = 'auto';

        // Create lines with proper escaping
        const linesHTML = this.allLines.map((line, index) => {
            const lineNumber = index + 1;
            const isInSuggested = suggestedLines &&
                lineNumber >= suggestedLines.start &&
                lineNumber <= suggestedLines.end;

            return `
                <div class="text-line ${isInSuggested ? 'suggested' : ''}"
                     data-line-number="${lineNumber}">
                    <span class="line-num">${lineNumber}</span>
                    <span class="line-text">${this.escapeHtml(line)}</span>
                </div>
            `;
        }).join('');

        container.innerHTML = linesHTML;

        if (scrollContainer) {
            scrollContainer.scrollTop = 0;
            scrollContainer.style.display = 'block';
            scrollContainer.style.height = 'auto';
        }

        this.updateViewerHeader();

        console.log(`📋 Rendered ${this.allLines.length} lines in text viewer`);
        
        setTimeout(() => {
            const firstLine = document.querySelector('[data-line-number="1"]');
            console.log('Verification - line 1 offsetTop:', firstLine?.offsetTop);
        }, 100);
    }

    /**
     * Update header
     */
    updateViewerHeader() {
        const headerTitle = document.getElementById('viewer-title');
        const headerInstructions = document.getElementById('viewer-instructions');

        if (headerTitle && this.currentCandidate) {
            headerTitle.innerHTML = `
                Select Text Range from: <em>${this.currentCandidate.title}</em>
                <div class="work-subtitle">by ${this.currentCandidate.authors || 'Unknown'}</div>
            `;
        }

        if (headerInstructions) {
            headerInstructions.innerHTML = `
                <div class="instruction-item">📍 Click line to start selection</div>
                <div class="instruction-item">⌨️ Shift+Click to extend range</div>
                <div class="instruction-item">📏 Total lines: ${this.allLines.length}</div>
            `;
        }
    }

    /**
     * Initialize click-based range selection
     */
    initRangeSelection() {
        const lines = document.querySelectorAll('.text-line');

        lines.forEach(line => {
            line.addEventListener('click', (e) => {
                this.handleLineClick(e, line);
            });

            line.addEventListener('mouseenter', (e) => {
                if (this.rangeStart && e.shiftKey) {
                    this.previewRange(e, line);
                }
            });
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.clearSelection();
            }
        });

        console.log(`🖱️ Range selection initialized for ${lines.length} lines`);
    }

    /**
     * Handle line click
     */
    handleLineClick(event, line) {
        const lineNum = parseInt(line.dataset.lineNumber);

        if (!this.rangeStart || !event.shiftKey) {
            this.rangeStart = lineNum;
            this.rangeEnd = lineNum;
            console.log(`🎯 Started selection at line ${lineNum}`);
        } else {
            this.rangeEnd = lineNum;
            console.log(`📏 Extended selection to line ${lineNum}`);
        }

        this.updateSelection();
    }

    /**
     * Preview range
     */
    previewRange(event, line) {
        if (!this.rangeStart) return;

        const lineNum = parseInt(line.dataset.lineNumber);
        const start = Math.min(this.rangeStart, lineNum);
        const end = Math.max(this.rangeStart, lineNum);

        document.querySelectorAll('.text-line').forEach(l => {
            l.classList.remove('preview-range');
        });

        for (let i = start; i <= end; i++) {
            const previewLine = document.querySelector(`[data-line-number="${i}"]`);
            if (previewLine) {
                previewLine.classList.add('preview-range');
            }
        }
    }

    /**
     * Update visual selection
     */
    updateSelection() {
        const start = Math.min(this.rangeStart, this.rangeEnd);
        const end = Math.max(this.rangeStart, this.rangeEnd);

        document.querySelectorAll('.text-line').forEach(line => {
            line.classList.remove('selected', 'range-start', 'range-end', 'preview-range');
        });

        for (let i = start; i <= end; i++) {
            const line = document.querySelector(`[data-line-number="${i}"]`);
            if (line) {
                line.classList.add('selected');
                if (i === start) line.classList.add('range-start');
                if (i === end) line.classList.add('range-end');
            }
        }

        this.updateSelectionInfo(start, end);
        this.updateConfirmButton(start, end);

        console.log(`📋 Selection updated: lines ${start}-${end}`);
    }

    /**
     * Set selection
     */
    setSelection(start, end) {
        this.rangeStart = start;
        this.rangeEnd = end;
        this.updateSelection();
        console.log(`🎯 Selection set: lines ${start}-${end}`);
    }

    /**
     * Clear selection
     */
    clearSelection() {
        this.rangeStart = null;
        this.rangeEnd = null;

        document.querySelectorAll('.text-line').forEach(line => {
            line.classList.remove('selected', 'range-start', 'range-end', 'preview-range');
        });

        this.updateSelectionInfo(null, null);
        this.updateConfirmButton(null, null);

        console.log('🧹 Selection cleared');
    }

    /**
     * Scroll to range
     */
    async scrollToRange(suggestedLines) {
        console.log(`📍 Scrolling to line ${suggestedLines.start}`);

        const scrollContainer = document.querySelector('.text-viewer-container');
        const targetLine = document.querySelector(`[data-line-number="${suggestedLines.start}"]`);

        if (!scrollContainer || !targetLine) {
            console.error('Scroll container or target line not found');
            return;
        }

        scrollContainer.scrollTop = 0;
        await new Promise(resolve => setTimeout(resolve, 300));

        const targetOffset = targetLine.offsetTop;
        const scrollPosition = Math.max(0, targetOffset - (scrollContainer.clientHeight / 2));

        console.log('Scroll position:', scrollPosition);

        scrollContainer.scrollTo({
            top: scrollPosition,
            behavior: 'smooth'
        });

        targetLine.classList.add('scroll-target');
        setTimeout(() => {
            targetLine.classList.remove('scroll-target');
        }, 2000);
    }

    /**
     * Update selection info
     */
    updateSelectionInfo(start, end) {
        const selectionInfoElement = document.getElementById('selection-info');
        if (!selectionInfoElement) return;

        if (start === null || end === null) {
            selectionInfoElement.innerHTML = `
                <div class="no-selection">
                    <span class="selection-icon">📄</span>
                    Click lines to make selection
                </div>
            `;
            return;
        }

        const selectedLines = document.querySelectorAll('.text-line.selected');
        const lineCount = selectedLines.length;

        const preview = Array.from(selectedLines)
            .slice(0, 3)
            .map(l => l.querySelector('.line-text').textContent.trim())
            .filter(text => text.length > 0)
            .join(' ');

        const fullText = Array.from(selectedLines)
            .map(l => l.querySelector('.line-text').textContent)
            .join('\n');

        selectionInfoElement.innerHTML = `
            <div class="selection-summary">
                <div class="selection-stats">
                    <span class="stat-item"><strong>Lines:</strong> ${start}-${end} (${lineCount})</span>
                    <span class="stat-item"><strong>Characters:</strong> ${fullText.length}</span>
                    <span class="stat-item"><strong>Words:</strong> ~${fullText.split(/\s+/).length}</span>
                </div>
                <div class="selection-preview"><strong>Preview:</strong> ${preview}${lineCount > 3 ? '...' : ''}</div>
            </div>
        `;
    }

    /**
     * Update confirm button
     */
    updateConfirmButton(start, end) {
        const confirmButton = document.getElementById('confirm-selection');
        if (!confirmButton) return;

        if (start !== null && end !== null && start <= end) {
            confirmButton.disabled = false;
            confirmButton.textContent = `Confirm Selection (${Math.abs(end - start) + 1} lines)`;
        } else {
            confirmButton.disabled = true;
            confirmButton.textContent = 'Confirm Selection';
        }
    }

    /**
     * Get current selection
     */
    getCurrentSelection() {
        if (this.rangeStart === null || this.rangeEnd === null) {
            return null;
        }

        const start = Math.min(this.rangeStart, this.rangeEnd);
        const end = Math.max(this.rangeStart, this.rangeEnd);

        const selectedLines = [];
        for (let i = start; i <= end; i++) {
            if (this.allLines[i - 1] !== undefined) {
                selectedLines.push(this.allLines[i - 1]);
            }
        }

        return {
            start: start,
            end: end,
            lineCount: selectedLines.length,
            text: selectedLines.join('\n'),
            lines: selectedLines
        };
    }

    /**
     * Escape HTML
     */
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

window.FullTextViewer = FullTextViewer;