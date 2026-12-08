/**
 * AppUIv2 — Clean, lightweight UI Controller for HSCoder AI v2 (index2.html).
 * Zero legacy offline fallback, zero 127.0.0.1 dead calls, lazy-loaded SheetJS/Mammoth, O(1) Tariff Index.
 */
(function (root) {
    'use strict';

    const STATE = {
        image_b64: '',
        doc_b64: '',
        doc_name: '',
        doc_text: '',
        batchRows: [],
        batchResults: [],
        batchRunning: false,
        wcoList: [],
        wcoReady: false,
        tariffReady: false
    };

    const LOADED_SCRIPTS = new Set();

    function loadScriptOnce(src) {
        if (LOADED_SCRIPTS.has(src)) return Promise.resolve();
        return new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = src;
            s.async = true;
            s.onload = () => { LOADED_SCRIPTS.add(src); resolve(); };
            s.onerror = () => reject(new Error(`Không tải được thư viện: ${src}`));
            document.head.appendChild(s);
        });
    }

    function esc(s) {
        return window.ReportRendererV2 ? window.ReportRendererV2.esc(s) : String(s || '');
    }

    // =========================================================================
    // THEME & TABS
    // =========================================================================
    function initTheme() {
        const saved = localStorage.getItem('hscoder_theme');
        if (saved === 'dark') {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
    }

    function toggleDarkMode() {
        const isDark = document.documentElement.classList.toggle('dark');
        localStorage.setItem('hscoder_theme', isDark ? 'dark' : 'light');
    }

    function switchTab(tabKey) {
        const tabs = ['propose', 'batch', 'tree', 'rules', 'notes', 'sen'];
        tabs.forEach(t => {
            const pane = document.getElementById(`tab-${t}`);
            const btn = document.getElementById(`tab-btn-${t}`);
            if (pane) pane.classList.toggle('hidden', t !== tabKey);
            if (btn) {
                if (t === tabKey) {
                    btn.className = 'tab-btn active px-3 py-1.5 rounded-full text-xs font-bold transition-all duration-150 flex items-center gap-1.5 bg-white text-cyan-900 border border-cyan-200 shadow-md whitespace-nowrap cursor-pointer';
                } else {
                    btn.className = 'tab-btn px-3 py-1.5 rounded-full text-xs font-semibold bg-white/12 text-slate-100 border border-white/20 hover:bg-white/22 hover:border-cyan-300/60 hover:text-white transition-all duration-150 flex items-center gap-1.5 whitespace-nowrap cursor-pointer';
                }
            }
        });
        if (tabKey === 'tree' && !STATE.tariffReady) {
            STATE.tariffReady = true;
            const treeInp = document.getElementById('tree-search-input');
            if (treeInp && !treeInp.dataset.bound && typeof window.handleTreeSearchInput === 'function') {
                treeInp.dataset.bound = '1';
                treeInp.addEventListener('input', window.handleTreeSearchInput);
            }
            if (typeof window.renderTariffTree === 'function') window.renderTariffTree();
        } else if (tabKey === 'notes' && !STATE.wcoReady) {
            STATE.wcoReady = true;
            const wcoInp = document.getElementById('wco-search-input');
            if (wcoInp && !wcoInp.dataset.bound && typeof window.handleWcoSearchInput === 'function') {
                wcoInp.dataset.bound = '1';
                wcoInp.addEventListener('input', window.handleWcoSearchInput);
            }
            if (typeof window.filterWCONotes === 'function') window.filterWCONotes();
        } else if (tabKey === 'sen') {
            if (window.SenTabV2 && typeof window.SenTabV2.init === 'function') window.SenTabV2.init();
        } else if (tabKey === 'batch') {
            if (typeof window.setupExcelDropzone === 'function') window.setupExcelDropzone();
        }
    }

    function switchFormTab(tabKey) {
        ['info', 'image', 'doc'].forEach(t => {
            const pane = document.getElementById(`form-tab-${t}`);
            const btn = document.getElementById(`btn-form-tab-${t}`);
            if (pane) pane.classList.toggle('hidden', t !== tabKey);
            if (btn) {
                if (t === tabKey) {
                    btn.className = 'frameless-tab active text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer';
                } else {
                    btn.className = 'frameless-tab text-xs sm:text-sm text-slate-800 dark:text-slate-200 hover:text-cyan-800 dark:hover:text-cyan-300 flex items-center gap-1.5 cursor-pointer';
                }
            }
        });
    }

    // =========================================================================
    // API KEY MANAGEMENT (Validate via lightweight /v1beta/models endpoint)
    // =========================================================================
    function getActiveApiKey() {
        try {
            const k = (localStorage.getItem('user_gemini_api_key') || '').trim();
            return k.length > 15 ? k : '';
        } catch (e) {
            return '';
        }
    }

    function updateGeminiStatusBadge() {
        const key = getActiveApiKey();
        const label = document.getElementById('gemini-status-label');
        const dot = document.getElementById('gemini-status-dot');
        if (key) {
            if (label) label.textContent = 'Gemini AI';
            if (dot) dot.className = 'w-2 h-2 rounded-full bg-emerald-400 animate-pulse';
        } else {
            if (label) label.textContent = 'Nhập API Key';
            if (dot) dot.className = 'w-2 h-2 rounded-full bg-amber-400 animate-pulse';
        }
    }

    function openApiKeyModal() {
        const modal = document.getElementById('api-key-modal');
        const input = document.getElementById('input-custom-api-key');
        const feedback = document.getElementById('api-key-test-feedback');
        const btn = document.getElementById('btn-test-gemini-key');
        if (feedback) feedback.classList.add('hidden');
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = '<i class="fa-solid fa-bolt"></i> <span>Kiểm tra kết nối (Test)</span>';
        }
        if (input) {
            input.disabled = false;
            input.readOnly = false;
            input.value = getActiveApiKey();
        }
        if (modal) {
            modal.classList.remove('hidden');
            modal.classList.add('flex');
            if (input) setTimeout(() => input.focus(), 50);
        }
    }

    function closeApiKeyModal() {
        const modal = document.getElementById('api-key-modal');
        if (modal) {
            modal.classList.add('hidden');
            modal.classList.remove('flex');
        }
        updateGeminiStatusBadge();
    }

    function toggleApiKeyVisibility() {
        const input = document.getElementById('input-custom-api-key');
        const eye = document.getElementById('eye-api-key');
        if (!input || !eye) return;
        const isPwd = input.type === 'password';
        input.type = isPwd ? 'text' : 'password';
        eye.className = isPwd ? 'fa-solid fa-eye-slash text-purple-500' : 'fa-solid fa-eye';
    }

    async function testGeminiApiKey() {
        const input = document.getElementById('input-custom-api-key');
        const feedback = document.getElementById('api-key-test-feedback');
        const btn = document.getElementById('btn-test-gemini-key');
        const key = input ? input.value.trim() : '';

        if (!key) {
            if (feedback) {
                feedback.className = 'p-3 rounded-xl text-xs font-semibold bg-rose-100 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-300 block';
                feedback.innerHTML = '<i class="fa-solid fa-circle-exclamation mr-1.5"></i>Vui lòng nhập API Key trước khi kiểm tra!';
            }
            return;
        }

        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>Đang kiểm tra...</span>';
        }

        const fetchTimeout = async (url, opts, ms) => {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), ms);
            try {
                return await fetch(url, Object.assign({}, opts || {}, { signal: ctrl.signal }));
            } finally {
                clearTimeout(timer);
            }
        };

        let keyValid = false;
        let authErr = '';
        let okModel = '';
        let busyMsg = '';

        try {
            const listRes = await fetchTimeout(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`, { method: 'GET' }, 8000);
            if (listRes.ok) {
                keyValid = true;
            } else {
                const j = await listRes.json().catch(() => ({}));
                const msg = j?.error?.message || `HTTP ${listRes.status}`;
                if (listRes.status === 400 || listRes.status === 403) authErr = msg;
                else busyMsg = msg;
            }

            if (keyValid) {
                for (const m of ['gemini-2.5-flash-lite', 'gemini-2.5-flash', 'gemini-2.0-flash']) {
                    try {
                        const r = await fetchTimeout(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(key)}`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ contents: [{ parts: [{ text: 'ping' }] }] })
                        }, 6500);
                        if (r.ok) { okModel = m; break; }
                        const j = await r.json().catch(() => ({}));
                        busyMsg = j?.error?.message || `HTTP ${r.status}`;
                    } catch (e) {
                        busyMsg = e.name === 'AbortError' ? 'Timeout' : e.message;
                    }
                }
            }
        } catch (e) {
            authErr = e.name === 'AbortError' ? 'Quá thời gian kết nối (timeout 8s)' : e.message;
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '<i class="fa-solid fa-bolt"></i> <span>Kiểm tra kết nối (Test)</span>';
            }
        }

        if (feedback) {
            feedback.classList.remove('hidden');
            if (okModel) {
                feedback.className = 'p-3 rounded-xl text-xs font-semibold bg-emerald-100 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 block';
                feedback.innerHTML = `<i class="fa-solid fa-circle-check mr-1.5"></i><strong>Kết nối thành công!</strong> API Key hợp lệ và model <strong>${esc(okModel)}</strong> đang hoạt động tốt.`;
            } else if (keyValid) {
                feedback.className = 'p-3 rounded-xl text-xs font-semibold bg-amber-100 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 block';
                feedback.innerHTML = `<i class="fa-solid fa-circle-check mr-1.5 text-emerald-500"></i><strong>API Key hợp lệ!</strong> Hiện máy chủ Gemini đang cao điểm tạm thời (${esc(busyMsg || '503 High Demand')}) — anh vẫn có thể bấm <strong>Lưu & Kích hoạt</strong> ngay.`;
            } else {
                feedback.className = 'p-3 rounded-xl text-xs font-semibold bg-rose-100 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-300 block';
                feedback.innerHTML = `<i class="fa-solid fa-circle-xmark mr-1.5"></i><strong>Lỗi xác thực Key:</strong> ${esc(authErr || busyMsg || 'Key không hợp lệ')}`;
            }
        }
    }

    function saveApiKeySetting() {
        const input = document.getElementById('input-custom-api-key');
        const feedback = document.getElementById('api-key-test-feedback');
        if (!input) return closeApiKeyModal();
        const val = input.value.trim();
        if (!val) {
            try { localStorage.removeItem('user_gemini_api_key'); } catch (e) {}
            updateGeminiStatusBadge();
            return closeApiKeyModal();
        }
        if (val.length <= 15) {
            if (feedback) {
                feedback.classList.remove('hidden');
                feedback.className = 'p-3 rounded-xl text-xs font-semibold bg-rose-100 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-300 block';
                feedback.innerHTML = '<i class="fa-solid fa-circle-exclamation mr-1.5"></i>API Key quá ngắn (bắt đầu bằng AIzaSy...).';
            }
            return;
        }
        try { localStorage.setItem('user_gemini_api_key', val); } catch (e) {}
        if (window.HSClassifierV2 && typeof window.HSClassifierV2.resetApiState === 'function') {
            window.HSClassifierV2.resetApiState();
        }
        updateGeminiStatusBadge();
        if (feedback) {
            feedback.classList.remove('hidden');
            feedback.className = 'p-3 rounded-xl text-xs font-semibold bg-emerald-100 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 block';
            feedback.innerHTML = '<i class="fa-solid fa-circle-check mr-1.5"></i><strong>Đã lưu & kích hoạt Gemini API Key thành công!</strong>';
        }
        setTimeout(() => closeApiKeyModal(), 400);
    }

    // =========================================================================
    // FORM, ATTACHMENTS & COMPLETENESS METER
    // =========================================================================
    function updateCompletenessMeter() {
        const name = (document.getElementById('input-name')?.value || '').trim();
        const specs = (document.getElementById('input-specs')?.value || '').trim();
        const use = (document.getElementById('input-use')?.value || '').trim();
        const hasAtt = Boolean(STATE.image_b64 || STATE.doc_b64 || STATE.doc_text);
        let score = 0;
        if (name.length >= 4) score += 34;
        if (specs.length >= 6 || hasAtt) score += 33;
        if (use.length >= 6 || hasAtt) score += 33;
        const bar = document.getElementById('wco-meter-bar');
        const txt = document.getElementById('wco-meter-text');
        if (bar) bar.style.width = `${score}%`;
        if (txt) {
            txt.textContent = score >= 100 ? '100% Chuẩn WCO 2022' : score >= 67 ? '67% Khá đầy đủ' : score > 0 ? `${score}% Nên bổ sung thêm` : '0% Chưa nhập';
        }
    }

    function loadSample(sampleKey) {
        const samples = {
            bolt: {
                name: 'Bu lông đầu lục giác bằng thép không gỉ',
                specs: 'Đường kính ren M12, chiều dài 50mm, bước ren 1.75mm, có ren suốt, cấp bền A2-70',
                use: 'Dùng để liên kết kết cấu khung máy công nghiệp'
            },
            magnifier: {
                name: 'Kính lúp cầm tay có khung nhựa',
                specs: 'Thấu kính thủy tinh quang học đường kính 75mm, độ phóng đại 5X, không gắn đèn LED',
                use: 'Dùng để phóng to hình ảnh kiểm tra bề mặt sản phẩm'
            },
            plastic_cover: {
                name: 'Ốp nhựa bảo vệ mô tơ và trục quay',
                specs: 'Nhựa ABS đúc định hình, chiều dài 167mm, đường kính ngoài 40mm',
                use: 'Bộ phận vỏ bảo vệ dùng riêng cho dụng cụ siết ốc cầm tay chạy điện'
            },
            switch_10a: {
                name: 'Công tắc bật tắt điện 2 cực',
                specs: 'Điện áp định mức 250V AC, cường độ dòng điện định mức 10A, vỏ nhựa cách điện',
                use: 'Dùng đóng ngắt mạch điện điều khiển trong thiết bị điện dân dụng'
            },
            vague: {
                name: 'Phụ tùng máy',
                specs: '',
                use: ''
            }
        };
        const s = samples[sampleKey];
        if (!s) return;
        const elName = document.getElementById('input-name');
        const elSpecs = document.getElementById('input-specs');
        const elUse = document.getElementById('input-use');
        if (elName) elName.value = s.name;
        if (elSpecs) elSpecs.value = s.specs;
        if (elUse) elUse.value = s.use;
        updateCompletenessMeter();
    }

    function resetForm() {
        ['input-name', 'input-specs', 'input-use'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = '';
        });
        clearImageAttachment();
        clearDocAttachment();
        const out = document.getElementById('result-container');
        if (out) out.innerHTML = '';
        updateCompletenessMeter();
        focusInputForm();
    }

    function focusInputForm() {
        switchTab('propose');
        switchFormTab('info');
        const el = document.getElementById('input-specs') || document.getElementById('input-name');
        if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.focus(); }
    }

    function handleImageUpload(inputEl) {
        const file = inputEl && inputEl.files && inputEl.files[0];
        if (!file) return;
        if (file.size > 6 * 1024 * 1024) {
            alert('Ảnh vượt quá 6MB, vui lòng chọn ảnh nhẹ hơn.');
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            STATE.image_b64 = String(reader.result || '');
            const prev = document.getElementById('image-preview-box');
            const img = document.getElementById('image-preview-el');
            const lbl = document.getElementById('image-file-name');
            if (img) img.src = STATE.image_b64;
            if (lbl) lbl.textContent = `${file.name} (${(file.size / 1024).toFixed(0)} KB)`;
            if (prev) prev.classList.remove('hidden');
            updateCompletenessMeter();
        };
        reader.readAsDataURL(file);
    }

    function clearImageAttachment() {
        STATE.image_b64 = '';
        const inp = document.getElementById('input-image-file');
        const prev = document.getElementById('image-preview-box');
        if (inp) inp.value = '';
        if (prev) prev.classList.add('hidden');
        updateCompletenessMeter();
    }

    async function handleDocUpload(inputEl) {
        const file = inputEl && inputEl.files && inputEl.files[0];
        if (!file) return;
        if (file.size > 10 * 1024 * 1024) {
            alert('Tài liệu vượt quá 10MB, vui lòng chọn file nhẹ hơn.');
            return;
        }
        STATE.doc_name = file.name;
        STATE.doc_b64 = '';
        STATE.doc_text = '';

        const status = document.getElementById('doc-preview-box');
        const lbl = document.getElementById('doc-file-name');
        if (lbl) lbl.textContent = `Đang đọc: ${file.name}...`;
        if (status) status.classList.remove('hidden');

        try {
            const lower = file.name.toLowerCase();
            if (lower.endsWith('.docx')) {
                await loadScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js');
                const buf = await file.arrayBuffer();
                const res = await window.mammoth.extractRawText({ arrayBuffer: buf });
                STATE.doc_text = (res.value || '').trim();
                if (lbl) lbl.textContent = `${file.name} (đã trích xuất ${STATE.doc_text.length} ký tự Word)`;
            } else if (lower.endsWith('.txt') || lower.endsWith('.csv')) {
                STATE.doc_text = (await file.text()).trim();
                if (lbl) lbl.textContent = `${file.name} (${STATE.doc_text.length} ký tự)`;
            } else {
                // PDF or Image datasheet -> send directly via inlineData
                const dataUrl = await new Promise((resolve, reject) => {
                    const r = new FileReader();
                    r.onload = () => resolve(String(r.result || ''));
                    r.onerror = reject;
                    r.readAsDataURL(file);
                });
                STATE.doc_b64 = dataUrl;
                if (lbl) lbl.textContent = `${file.name} (${(file.size / 1024).toFixed(0)} KB — gửi trực tiếp cho Gemini AI)`;
            }
            updateCompletenessMeter();
        } catch (e) {
            if (lbl) lbl.textContent = `Lỗi đọc file ${file.name}: ${e.message}`;
        }
    }

    function clearDocAttachment() {
        STATE.doc_b64 = '';
        STATE.doc_name = '';
        STATE.doc_text = '';
        const inp = document.getElementById('input-doc-file');
        const prev = document.getElementById('doc-preview-box');
        if (inp) inp.value = '';
        if (prev) prev.classList.add('hidden');
        updateCompletenessMeter();
    }

    // =========================================================================
    // MAIN CLASSIFICATION ACTION (Dual-Mode: Gemini AI if Key present, else Offline Safe)
    // =========================================================================
    async function handleAnalyzeSubmit(noCache, forceOffline) {
        const name = (document.getElementById('input-name')?.value || '').trim();
        const specs = (document.getElementById('input-specs')?.value || '').trim();
        const use = (document.getElementById('input-use')?.value || '').trim();
        const container = document.getElementById('result-container');
        const btn = document.getElementById('btn-analyze-submit');

        const inputData = {
            name,
            desc: '',
            specs,
            use,
            model_en: '',
            image_b64: STATE.image_b64,
            doc_b64: STATE.doc_b64,
            doc_name: STATE.doc_name,
            doc_text: STATE.doc_text
        };

        // Pre-Gate runs before requiring API key so empty/vague input fails instantly in 0ms
        const pre = window.HSClassifierV2.checkDeterministicPreGate(inputData);
        if (pre.blocked) {
            if (container) container.innerHTML = window.ReportRendererV2.renderInsufficient(pre.result);
            return;
        }

        const apiKey = forceOffline ? '' : getActiveApiKey();
        const isOffline = !apiKey || apiKey.length <= 15;

        if (btn) {
            btn.disabled = true;
            btn.innerHTML = isOffline
                ? '<i class="fa-solid fa-circle-notch fa-spin"></i> <span>Đang tra cứu Chế độ Cục bộ...</span>'
                : '<i class="fa-solid fa-circle-notch fa-spin"></i> <span>Đang phân tích 6 bước GRI...</span>';
        }

        const renderProgress = (msg) => {
            if (!container) return;
            container.innerHTML = `
            <div class="rounded-2xl border border-cyan-500/30 bg-white dark:bg-slate-900/90 p-7 text-center space-y-3 shadow-lg">
                <div class="w-11 h-11 mx-auto rounded-full bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 flex items-center justify-center text-xl">
                    <i class="fa-solid fa-circle-notch fa-spin"></i>
                </div>
                <div class="text-sm font-bold text-slate-800 dark:text-slate-100">${esc(msg)}</div>
                <div class="text-[11px] text-slate-500 dark:text-slate-400">Tuân thủ tuyệt đối 6 Quy tắc GRI, 100% Chú giải WCO 2022 & Biểu thuế XNK 2026</div>
            </div>`;
        };

        if (!isOffline) {
            renderProgress('Đang khởi tạo phân tích pháp lý HS Code bằng Gemini AI...');
        }

        try {
            const res = await window.HSClassifierV2.classify(inputData, {
                apiKey,
                forceOffline: Boolean(forceOffline),
                env: window,
                noCache: Boolean(noCache),
                onProgress: renderProgress
            });
            if (container) container.innerHTML = window.ReportRendererV2.renderReport(res, inputData);
        } catch (err) {
            const msg = (err && err.message) ? err.message : 'Lỗi kết nối không xác định';
            if (container) {
                if (/HTTP 40[03]|API_KEY_INVALID|Chưa cấu hình.*API Key/i.test(msg) && !/quá tải|hạn mức|503|429/i.test(msg)) {
                    container.innerHTML = window.ReportRendererV2.renderApiKeyRequired(msg);
                } else {
                    container.innerHTML = window.ReportRendererV2.renderTransientError(msg);
                }
            }
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles text-amber-300"></i> <span>Tự Động Phân Tích & Xuất Báo Cáo HS Code</span>';
            }
        }
    }

    function copyText(text, btnEl) {
        if (!navigator.clipboard) return;
        navigator.clipboard.writeText(text).then(() => {
            if (!btnEl) return;
            const old = btnEl.innerHTML;
            btnEl.innerHTML = '<i class="fa-solid fa-check text-emerald-500 mr-1"></i>Đã sao chép';
            setTimeout(() => { btnEl.innerHTML = old; }, 1200);
        }).catch(() => {});
    }

    // =========================================================================
    // TAB: BIỂU THUẾ 98 CHƯƠNG (O(1) + Cached Lowercase Search)
    // =========================================================================
    function initTariffTab() {
        STATE.tariffReady = true;
        const chSel = document.getElementById('tariff-chapter-filter');
        if (chSel && chSel.options.length <= 1) {
            for (let i = 1; i <= 98; i++) {
                if (i === 77) continue;
                const s = String(i).padStart(2, '0');
                const opt = document.createElement('option');
                opt.value = s;
                opt.textContent = `Chương ${s}`;
                chSel.appendChild(opt);
            }
        }
        searchTariff();
    }

    function searchTariff() {
        const q = (document.getElementById('tariff-search-input')?.value || '').trim();
        const ch = (document.getElementById('tariff-chapter-filter')?.value || '').trim();
        const tbody = document.getElementById('tariff-table-body');
        const countEl = document.getElementById('tariff-result-count');
        if (!tbody) return;

        const idx = window.HSClassifierV2.buildTariffIndex(window.HS_DATABASE || []);
        const normQ = window.HSClassifierV2.normalizeText(q);
        const tokens = normQ ? normQ.split(/\s+/).filter(Boolean) : [];
        const matches = [];

        for (let i = 0; i < idx.searchRows.length; i++) {
            const item = idx.searchRows[i];
            if (ch && item.ch !== ch) continue;
            if (tokens.length > 0) {
                let ok = true;
                for (let t = 0; t < tokens.length; t++) {
                    if (!item.hay.includes(tokens[t])) { ok = false; break; }
                }
                if (!ok) continue;
            }
            matches.push(item.row);
            if (matches.length >= 60) break;
        }

        if (countEl) countEl.textContent = `Hiển thị ${matches.length}${matches.length >= 60 ? '+' : ''} dòng (Tổng ${idx.searchRows.length.toLocaleString()} dòng Biểu thuế 2026)`;

        if (matches.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="px-4 py-8 text-center text-xs text-slate-500">Không tìm thấy dòng thuế phù hợp.</td></tr>';
            return;
        }

        tbody.innerHTML = matches.map(r => {
            const c = String(r.c || '');
            const isHead = c.replace(/\D/g, '').length === 4;
            return `
            <tr class="${isHead ? 'bg-cyan-50/70 dark:bg-cyan-950/30 font-bold' : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'}">
                <td class="px-3 py-2 font-mono text-xs ${isHead ? 'text-cyan-700 dark:text-cyan-300' : 'text-slate-800 dark:text-slate-200'} whitespace-nowrap">${esc(c || '—')}</td>
                <td class="px-3 py-2 text-xs text-slate-800 dark:text-slate-200">${esc(r.vn || r.en || '')}</td>
                <td class="px-3 py-2 text-xs text-center font-semibold text-cyan-700 dark:text-cyan-300 whitespace-nowrap">${esc(r.mfn || '—')}</td>
                <td class="px-3 py-2 text-xs text-center text-slate-700 dark:text-slate-300 whitespace-nowrap">${esc(r.vat || '—')}</td>
                <td class="px-3 py-2 text-xs text-center text-emerald-700 dark:text-emerald-300 whitespace-nowrap">${esc(r.atiga || '—')}</td>
                <td class="px-3 py-2 text-xs text-center text-indigo-700 dark:text-indigo-300 whitespace-nowrap">${esc(r.evfta || '—')}</td>
            </tr>`;
        }).join('');
    }

    // =========================================================================
    // TAB: CHÚ GIẢI WCO 2022 (Sections + Chapters + Headings)
    // =========================================================================
    function initWcoTab() {
        STATE.wcoReady = true;
        const list = [];
        const secs = window.WCO_SECTIONS_DATA || {};
        const chs = window.WCO_CHAPTERS_DATA || {};
        const notes = window.WCO_NOTES_DATA || {};

        Object.keys(secs).forEach(k => {
            const s = secs[k];
            if (s) list.push({ type: 'PHẦN', code: k, title: s.name || k, content: s.notes || '', hay: window.HSClassifierV2.normalizeText(`${k} ${s.name || ''} ${s.notes || ''}`) });
        });
        Object.keys(chs).sort().forEach(k => {
            const c = chs[k];
            if (c) list.push({ type: 'CHƯƠNG', code: k.replace('CH_', 'Ch.'), title: c.title || k, content: c.notes || '', hay: window.HSClassifierV2.normalizeText(`${k} ${c.title || ''} ${c.notes || ''}`) });
        });
        Object.keys(notes).sort().forEach(k => {
            const n = notes[k];
            if (n) list.push({ type: 'NHÓM', code: k, title: n.title || '', content: n.official_note || '', hay: window.HSClassifierV2.normalizeText(`${k} ${n.title || ''} ${n.official_note || ''}`) });
        });
        STATE.wcoList = list;
        searchWcoNotes();
    }

    function searchWcoNotes() {
        const q = (document.getElementById('wco-search-input')?.value || '').trim();
        const typeFilter = (document.getElementById('wco-type-filter')?.value || '').trim();
        const listEl = document.getElementById('wco-list-container');
        if (!listEl) return;

        const normQ = window.HSClassifierV2.normalizeText(q);
        const tokens = normQ ? normQ.split(/\s+/).filter(Boolean) : [];
        const matched = [];
        for (let i = 0; i < STATE.wcoList.length; i++) {
            const it = STATE.wcoList[i];
            if (typeFilter && it.type !== typeFilter) continue;
            if (tokens.length && !tokens.every(t => it.hay.includes(t))) continue;
            matched.push({ idx: i, item: it });
            if (matched.length >= 60) break;
        }

        if (matched.length === 0) {
            listEl.innerHTML = '<div class="p-4 text-xs text-slate-500 text-center">Không tìm thấy Chú giải WCO phù hợp.</div>';
            return;
        }

        listEl.innerHTML = matched.map(({ idx, item }) => `
            <button type="button" onclick="AppUIv2.viewWcoItem(${idx})" class="w-full text-left px-3 py-2.5 rounded-xl border border-slate-200/70 dark:border-slate-800 hover:border-cyan-400 hover:bg-cyan-50/50 dark:hover:bg-cyan-950/30 transition-all cursor-pointer space-y-0.5">
                <div class="flex items-center justify-between gap-2">
                    <span class="font-mono font-bold text-xs text-cyan-700 dark:text-cyan-300">${esc(item.code)}</span>
                    <span class="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300">${esc(item.type)}</span>
                </div>
                <div class="text-xs text-slate-700 dark:text-slate-200 line-clamp-2">${esc(item.title)}</div>
            </button>`).join('');

        if (matched.length > 0 && !document.getElementById('wco-detail-content')?.dataset.loaded) {
            viewWcoItem(matched[0].idx);
        }
    }

    function viewWcoItem(idx) {
        const it = STATE.wcoList[idx];
        const box = document.getElementById('wco-detail-content');
        if (!it || !box) return;
        box.dataset.loaded = '1';
        box.innerHTML = `
            <div class="space-y-3">
                <div class="border-b border-slate-200 dark:border-slate-800 pb-3">
                    <span class="px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 text-[10px] font-bold">${esc(it.type)} · ${esc(it.code)}</span>
                    <h3 class="text-sm font-extrabold text-slate-900 dark:text-white mt-1.5">${esc(it.title)}</h3>
                </div>
                <div class="text-xs leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-line">${esc(it.content || 'Không có nội dung chú giải chi tiết.')}</div>
            </div>`;
    }

    // =========================================================================
    // TAB: BATCH EXCEL (Lazy-loaded SheetJS, Pure HSClassifierV2, Zero Offline Guess)
    // =========================================================================
    async function handleBatchFile(inputEl) {
        const file = inputEl && inputEl.files && inputEl.files[0];
        if (!file) return;
        const info = document.getElementById('batch-file-info');
        const btnRun = document.getElementById('btn-batch-run');
        if (info) info.textContent = `Đang đọc file ${file.name}...`;

        try {
            await loadScriptOnce('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js');
            const buf = await file.arrayBuffer();
            const wb = window.XLSX.read(buf, { type: 'array' });
            const ws = wb.Sheets[wb.SheetNames[0]];
            const rows = window.XLSX.utils.sheet_to_json(ws, { defval: '' });
            STATE.batchRows = rows.map((r, i) => {
                const keys = Object.keys(r);
                const pick = (patterns) => {
                    for (const k of keys) {
                        const nk = window.HSClassifierV2.normalizeText(k);
                        if (patterns.some(p => nk.includes(p))) return String(r[k] || '').trim();
                    }
                    return '';
                };
                return {
                    stt: i + 1,
                    name: pick(['ten hang', 'product', 'item', 'name', 'mo ta', 'description']) || String(r[keys[0]] || '').trim(),
                    specs: pick(['thong so', 'quy cach', 'chat lieu', 'cau tao', 'spec', 'material', 'size']),
                    use: pick(['cong dung', 'cong nang', 'muc dich', 'use', 'function', 'application'])
                };
            }).filter(x => x.name);

            STATE.batchResults = [];
            if (info) info.textContent = `Đã nạp ${STATE.batchRows.length} dòng hàng từ ${file.name}. Sẵn sàng phân tích bằng Gemini AI (Zero-Guessing).`;
            if (btnRun) btnRun.disabled = STATE.batchRows.length === 0;
            renderBatchTable();
        } catch (e) {
            if (info) info.textContent = `Lỗi đọc Excel: ${e.message}`;
        }
    }

    function renderBatchTable() {
        const tbody = document.getElementById('batch-table-body');
        if (!tbody) return;
        if (STATE.batchRows.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="px-4 py-8 text-center text-xs text-slate-500">Chưa có dữ liệu Excel. Tải lên file .xlsx / .xls có cột Tên hàng, Thông số, Công dụng.</td></tr>';
            return;
        }
        tbody.innerHTML = STATE.batchRows.map((r, i) => {
            const res = STATE.batchResults[i];
            let statusHtml = '<span class="text-slate-400">Chờ xử lý</span>';
            let codeHtml = '—';
            let taxHtml = '—';
            let noteHtml = '';
            if (res) {
                if (res._error) {
                    statusHtml = '<span class="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-300 font-bold text-[10px]">DỪNG AN TOÀN (LỖI AI)</span>';
                    noteHtml = res._error;
                } else if (res.is_insufficient_info || !res.clean_code) {
                    statusHtml = '<span class="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold text-[10px]">CẤP 0 — THIẾU DỮ KIỆN</span>';
                    noteHtml = (res.missing_criteria || []).join('; ') || res.warning_title || '';
                } else if (res.decision_level === 4 || res.decision_level === 6) {
                    statusHtml = `<span class="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold text-[10px]">DỪNG ${res.decision_level} SỐ</span>`;
                    codeHtml = res.hs_code;
                    noteHtml = (res.missing_criteria || []).join('; ') || res._auto_downgraded_reason || '';
                } else {
                    statusHtml = '<span class="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold text-[10px]">CHỐT 8 SỐ</span>';
                    codeHtml = res.hs_code;
                    taxHtml = `MFN ${res.mfn || '0%'} / VAT ${res.vat || '8%'}`;
                    noteHtml = res.gri1 || '';
                }
            }
            return `
            <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <td class="px-3 py-2 text-xs text-slate-500">${r.stt}</td>
                <td class="px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200">${esc(r.name)}<div class="text-[11px] font-normal text-slate-500">${esc([r.specs, r.use].filter(Boolean).join(' · '))}</div></td>
                <td class="px-3 py-2 text-xs whitespace-nowrap">${statusHtml}</td>
                <td class="px-3 py-2 font-mono font-bold text-xs text-cyan-700 dark:text-cyan-300 whitespace-nowrap">${esc(codeHtml)}</td>
                <td class="px-3 py-2 text-xs whitespace-nowrap text-slate-700 dark:text-slate-300">${esc(taxHtml)}</td>
                <td class="px-3 py-2 text-xs text-slate-600 dark:text-slate-400 max-w-xs truncate" title="${esc(noteHtml)}">${esc(noteHtml)}</td>
            </tr>`;
        }).join('');
    }

    async function runBatchAnalysis() {
        if (STATE.batchRunning || STATE.batchRows.length === 0) return;
        const apiKey = getActiveApiKey();
        if (!apiKey) {
            openApiKeyModal();
            return;
        }
        STATE.batchRunning = true;
        const btnRun = document.getElementById('btn-batch-run');
        const btnExp = document.getElementById('btn-batch-export');
        const info = document.getElementById('batch-file-info');
        if (btnRun) btnRun.disabled = true;

        for (let i = 0; i < STATE.batchRows.length; i++) {
            const r = STATE.batchRows[i];
            if (info) info.textContent = `Đang phân tích dòng ${i + 1}/${STATE.batchRows.length}: ${r.name}...`;
            try {
                const res = await window.HSClassifierV2.classify({
                    name: r.name, desc: r.specs, specs: r.specs, use: r.use
                }, { apiKey, env: window });
                STATE.batchResults[i] = res;
            } catch (e) {
                STATE.batchResults[i] = { _error: e.message || 'Lỗi kết nối AI' };
            }
            renderBatchTable();
            if (i < STATE.batchRows.length - 1) {
                await new Promise(ok => setTimeout(ok, 1200)); // Gentle Free-Tier RPM pacing
            }
        }

        STATE.batchRunning = false;
        if (btnRun) btnRun.disabled = false;
        if (btnExp) btnExp.disabled = false;
        if (info) info.textContent = `Hoàn tất phân tích ${STATE.batchRows.length} dòng hàng theo chuẩn Zero-Guessing.`;
    }

    async function exportBatchExcel() {
        if (STATE.batchResults.length === 0) return;
        await loadScriptOnce('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js');
        const rows = STATE.batchRows.map((r, i) => {
            const res = STATE.batchResults[i] || {};
            return {
                'STT': r.stt,
                'Tên hàng': r.name,
                'Thông số / Cấu tạo': r.specs,
                'Công dụng': r.use,
                'Cấp quyết định': res._error ? 'LỖI AI (DỪNG AN TOÀN)' : (res.is_insufficient_info ? 'CẤP 0 (THIẾU DỮ KIỆN)' : `CẤP ${res.decision_level || 0} SỐ`),
                'Mã HS đề xuất': res.hs_code || '',
                'Thuế NK (MFN)': res.mfn || '',
                'VAT': res.vat || '',
                'Phân tích GRI 1': res.gri1 || res._error || '',
                'Phân tích GRI 6': res.gri6 || '',
                'Thông số cần bổ sung': Array.isArray(res.missing_criteria) ? res.missing_criteria.join('; ') : ''
            };
        });
        const ws = window.XLSX.utils.json_to_sheet(rows);
        const wb = window.XLSX.utils.book_new();
        window.XLSX.utils.book_append_sheet(wb, ws, 'KET_QUA_HS_CODE');
        window.XLSX.writeFile(wb, `HSCoder_AI_V2_${new Date().toISOString().slice(0, 10)}.xlsx`);
    }

    function openGuideModal() {
        const m = document.getElementById('guide-modal');
        if (m) { m.classList.remove('hidden'); m.classList.add('flex'); }
    }

    function closeGuideModal() {
        const m = document.getElementById('guide-modal');
        if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
    }

    // Boot
    document.addEventListener('DOMContentLoaded', () => {
        initTheme();
        updateGeminiStatusBadge();
        updateCompletenessMeter();
        ['input-name', 'input-specs', 'input-use'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('input', updateCompletenessMeter);
        });
        const scrollBtn = document.getElementById('btn-scroll-top');
        if (scrollBtn) {
            const toggleScrollBtn = () => {
                const show = window.scrollY > 120;
                scrollBtn.dataset.shown = show ? '1' : '0';
                scrollBtn.style.opacity = show ? '1' : '0';
                scrollBtn.style.pointerEvents = show ? 'auto' : 'none';
                scrollBtn.style.transform = show ? 'translateY(0)' : 'translateY(10px)';
            };
            scrollBtn.addEventListener('click', () => {
                window.scrollTo({ top: 0, behavior: 'smooth' });
            });
            window.addEventListener('scroll', toggleScrollBtn, { passive: true });
            toggleScrollBtn();
        }
    });

    root.AppUIv2 = {
        toggleDarkMode,
        switchTab,
        switchFormTab,
        openApiKeyModal,
        closeApiKeyModal,
        toggleApiKeyVisibility,
        testGeminiApiKey,
        saveApiKeySetting,
        openGuideModal,
        closeGuideModal,
        updateCompletenessMeter,
        loadSample,
        resetForm,
        focusInputForm,
        handleImageUpload,
        clearImageAttachment,
        handleDocUpload,
        clearDocAttachment,
        handleAnalyzeSubmit,
        copyText,
        searchTariff,
        searchWcoNotes,
        viewWcoItem,
        handleBatchFile,
        runBatchAnalysis,
        exportBatchExcel
    };
})(window);
