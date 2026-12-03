(function (root) {
    'use strict';

    let senData = null;
    let loadingPromise = null;
    let filteredEntries = [];
    let selectedIdx = 0;
    let langMode = 'both'; // 'both' | 'vi' | 'en'
    let searchTimer = null;

    function norm(str) {
        return String(str || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/đ/g, 'd');
    }

    function esc(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function formatBody(text, queryRaw) {
        if (!text) return '<p class="text-slate-500 dark:text-slate-400 italic text-xs">(Không có nội dung)</p>';
        const q = (queryRaw || '').trim();
        let html = esc(text)
            .replace(/\n+/g, '<br>')
            .replace(/(^|<br>)(\s*[•\-–]\s+)/g, '$1<span class="text-cyan-700 dark:text-cyan-400 font-bold">• </span>');
        if (q.length >= 2) {
            try {
                const safeQ = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                const re = new RegExp(`(${safeQ})`, 'gi');
                html = html.replace(re, '<mark class="bg-amber-200/90 dark:bg-amber-500/35 text-slate-950 dark:text-amber-100 px-0.5 rounded">$1</mark>');
            } catch (_) { /* ignore regex errors */ }
        }
        return `<div class="text-[13.5px] leading-relaxed text-slate-900 dark:text-slate-200 space-y-1">${html}</div>`;
    }

    async function ensureLoaded() {
        if (senData) return senData;
        if (loadingPromise) return loadingPromise;

        const listEl = document.getElementById('sen-entries-list');
        const detailEl = document.getElementById('sen-detail-panel');
        if (listEl) {
            listEl.innerHTML = '<div class="py-10 text-center text-xs font-semibold text-slate-600 dark:text-slate-300"><i class="fa-solid fa-spinner fa-spin mr-1.5 text-cyan-600"></i>Đang tải Chú giải SEN AHTN 2022 (615 KB)...</div>';
        }
        if (detailEl) {
            detailEl.innerHTML = '<div class="py-16 text-center text-sm font-semibold text-slate-600 dark:text-slate-300"><i class="fa-solid fa-circle-notch fa-spin mr-2 text-cyan-600"></i>Đang nạp dữ liệu Chú giải bổ sung SEN AHTN 2022...</div>';
        }

        loadingPromise = new Promise((resolve, reject) => {
            if (root.SEN_AHTN_2022_DATA) return resolve(root.SEN_AHTN_2022_DATA);
            const s = document.createElement('script');
            s.src = './sen_data.js?v=20261202';
            s.onload = () => {
                if (root.SEN_AHTN_2022_DATA) resolve(root.SEN_AHTN_2022_DATA);
                else reject(new Error('Dữ liệu SEN rỗng'));
            };
            s.onerror = () => reject(new Error('Không tải được sen_data.js'));
            document.head.appendChild(s);
        })
            .then(data => {
                senData = data;
                // Precompute normalized search strings once
                senData.entries.forEach((e, idx) => {
                    e._idx = idx;
                    e._codesRaw = (e.codes || []).join(' ');
                    e._codesDigits = e._codesRaw.replace(/\./g, '');
                    e._search = norm(e._codesRaw + ' ' + e._codesDigits + ' ' + (e.tv || '') + ' ' + (e.te || '') + ' ' + (e.vi || '') + ' ' + (e.en || ''));
                });
                populateChapterFilter();
                updateMetaBadge();
                return senData;
            })
            .catch(err => {
                loadingPromise = null;
                if (detailEl) {
                    detailEl.innerHTML = `<div class="p-6 text-center space-y-2">
                        <div class="text-rose-700 dark:text-rose-300 font-bold text-sm"><i class="fa-solid fa-triangle-exclamation mr-1.5"></i>Không thể tải sen_data.js (${esc(err.message)})</div>
                        <a href="./sen_ahtn_2022.pdf" target="_blank" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-cyan-700 text-white text-xs font-bold">Mở PDF SEN AHTN 2022 (5.3 MB)</a>
                    </div>`;
                }
                throw err;
            });
        return loadingPromise;
    }

    function updateMetaBadge() {
        const metaEl = document.getElementById('sen-meta-info');
        if (!metaEl || !senData) return;
        const m = senData.meta || {};
        metaEl.textContent = `${m.entries || senData.entries.length} mục chú giải • ${senData.chapters.length} chương • ${m.pages || 387} trang (CV 3866/TCHQ-TXNK)`;
    }

    function populateChapterFilter() {
        const sel = document.getElementById('sen-chapter-filter');
        if (!sel || !senData || sel.dataset.populated) return;
        sel.dataset.populated = '1';
        let opts = `<option value="all">Tất cả ${senData.chapters.length} Chương (${senData.entries.length} mục)</option>`;
        senData.chapters.forEach(c => {
            opts += `<option value="${esc(c.ch)}">${esc(c.label)} (${c.n})</option>`;
        });
        sel.innerHTML = opts;
    }

    function filterEntries() {
        if (!senData) return;
        const qRaw = (document.getElementById('sen-search-input')?.value || '').trim();
        const ch = document.getElementById('sen-chapter-filter')?.value || 'all';
        const qNorm = norm(qRaw);
        const qDigits = qRaw.replace(/[.\s]/g, '');

        filteredEntries = senData.entries.filter(e => {
            if (ch !== 'all' && e.ch !== ch) return false;
            if (!qNorm) return true;
            if (qDigits.length >= 2 && /^\d+$/.test(qDigits)) {
                if (e._codesDigits.includes(qDigits)) return true;
            }
            return e._search.includes(qNorm);
        });

        renderList(qRaw);
        if (filteredEntries.length > 0) {
            selectEntry(0, qRaw);
        } else {
            const detailEl = document.getElementById('sen-detail-panel');
            if (detailEl) {
                detailEl.innerHTML = `<div class="py-16 text-center space-y-2">
                    <i class="fa-solid fa-magnifying-glass text-2xl text-slate-400"></i>
                    <div class="text-sm font-bold text-slate-800 dark:text-slate-200">Không tìm thấy mục SEN phù hợp với "${esc(qRaw)}"</div>
                    <p class="text-xs text-slate-600 dark:text-slate-400">Thử nhập mã HS 4–8 số (vd: <code>0901</code>, <code>0301.99.34</code>, <code>2206</code>) hoặc từ khóa ngắn hơn.</p>
                </div>`;
            }
        }
    }

    function renderList(qRaw) {
        const listEl = document.getElementById('sen-entries-list');
        const countEl = document.getElementById('sen-result-count');
        if (countEl) countEl.textContent = `${filteredEntries.length} mục`;
        if (!listEl) return;

        if (filteredEntries.length === 0) {
            listEl.innerHTML = '<div class="py-8 text-center text-xs text-slate-500 dark:text-slate-400">Không có kết quả</div>';
            return;
        }

        const limit = Math.min(filteredEntries.length, 250);
        let html = '';
        for (let i = 0; i < limit; i++) {
            const e = filteredEntries[i];
            const primaryCode = (e.codes && e.codes[0]) || `Ch.${e.ch}`;
            const extraCount = (e.codes && e.codes.length > 1) ? ` +${e.codes.length - 1}` : '';
            const active = i === selectedIdx;
            const cls = active
                ? 'bg-cyan-700/12 dark:bg-cyan-500/20 border-cyan-600/60 dark:border-cyan-400/60 text-slate-950 dark:text-white'
                : 'float-input border-slate-900/10 dark:border-white/10 hover:border-cyan-500/50 text-slate-900 dark:text-slate-100';
            html += `<button type="button" onclick="SenTabV2.selectEntry(${i})" data-sen-idx="${i}"
                class="sen-list-item w-full text-left px-3 py-2 rounded-xl border transition-all cursor-pointer ${cls}">
                <div class="flex items-center justify-between gap-1.5">
                    <span class="font-mono text-[11.5px] font-extrabold text-cyan-800 dark:text-cyan-300 truncate">${esc(primaryCode)}${esc(extraCount)}</span>
                    <span class="text-[10px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">Tr. ${e.p}</span>
                </div>
                <div class="text-[12px] font-semibold leading-snug line-clamp-2 mt-0.5">${esc(e.tv || e.te)}</div>
            </button>`;
        }
        if (filteredEntries.length > limit) {
            html += `<div class="py-2 text-center text-[11px] font-semibold text-slate-500 dark:text-slate-400">Đang hiển thị ${limit}/${filteredEntries.length} mục — nhập từ khóa để lọc nhanh hơn</div>`;
        }
        listEl.innerHTML = html;
    }

    function selectEntry(idx, qRawOverride) {
        if (!filteredEntries || !filteredEntries[idx]) return;
        selectedIdx = idx;
        const e = filteredEntries[idx];
        const qRaw = qRawOverride !== undefined ? qRawOverride : (document.getElementById('sen-search-input')?.value || '').trim();

        // Update active highlight in list
        document.querySelectorAll('#sen-entries-list .sen-list-item').forEach(btn => {
            const bi = Number(btn.dataset.senIdx);
            if (bi === idx) {
                btn.className = 'sen-list-item w-full text-left px-3 py-2 rounded-xl border transition-all cursor-pointer bg-cyan-700/12 dark:bg-cyan-500/20 border-cyan-600/60 dark:border-cyan-400/60 text-slate-950 dark:text-white';
            } else {
                btn.className = 'sen-list-item w-full text-left px-3 py-2 rounded-xl border transition-all cursor-pointer float-input border-slate-900/10 dark:border-white/10 hover:border-cyan-500/50 text-slate-900 dark:text-slate-100';
            }
        });

        const detailEl = document.getElementById('sen-detail-panel');
        if (!detailEl) return;

        const pdfPageUrl = `./sen_ahtn_2022.pdf#page=${e.p}&navpanes=0&view=FitH`;
        const codeBadges = (e.codes || []).map(c =>
            `<span class="inline-flex items-center px-2 py-0.5 rounded-md font-mono text-xs font-extrabold bg-cyan-700/12 dark:bg-cyan-500/20 text-cyan-900 dark:text-cyan-200 border border-cyan-700/25 dark:border-cyan-400/30">${esc(c)}</span>`
        ).join(' ');

        const chLabel = e.ch === '00' ? 'Lời nói đầu & Viết tắt' : `Chương ${e.ch}`;

        let bodyHtml = '';
        if (langMode === 'both') {
            bodyHtml = `<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div class="p-4 rounded-2xl bg-slate-100/80 dark:bg-slate-900/55 border border-slate-900/10 dark:border-white/10 space-y-2">
                    <div class="text-[11px] font-extrabold uppercase tracking-wider text-cyan-800 dark:text-cyan-300 border-b border-slate-900/10 dark:border-white/10 pb-1.5">
                        <i class="fa-solid fa-language mr-1"></i>Bản Tiếng Việt (AHTN 2022)
                    </div>
                    ${formatBody(e.vi, qRaw)}
                </div>
                <div class="p-4 rounded-2xl bg-slate-100/80 dark:bg-slate-900/55 border border-slate-900/10 dark:border-white/10 space-y-2">
                    <div class="text-[11px] font-extrabold uppercase tracking-wider text-indigo-800 dark:text-indigo-300 border-b border-slate-900/10 dark:border-white/10 pb-1.5">
                        <i class="fa-solid fa-globe mr-1"></i>English Original (ASEAN SEN 2022)
                    </div>
                    ${formatBody(e.en, qRaw)}
                </div>
            </div>`;
        } else if (langMode === 'vi') {
            bodyHtml = `<div class="p-4 rounded-2xl bg-slate-100/80 dark:bg-slate-900/55 border border-slate-900/10 dark:border-white/10 space-y-2">
                <div class="text-[11px] font-extrabold uppercase tracking-wider text-cyan-800 dark:text-cyan-300 border-b border-slate-900/10 dark:border-white/10 pb-1.5">Bản Tiếng Việt (AHTN 2022)</div>
                ${formatBody(e.vi, qRaw)}
            </div>`;
        } else {
            bodyHtml = `<div class="p-4 rounded-2xl bg-slate-100/80 dark:bg-slate-900/55 border border-slate-900/10 dark:border-white/10 space-y-2">
                <div class="text-[11px] font-extrabold uppercase tracking-wider text-indigo-800 dark:text-indigo-300 border-b border-slate-900/10 dark:border-white/10 pb-1.5">English Original (ASEAN SEN 2022)</div>
                ${formatBody(e.en, qRaw)}
            </div>`;
        }

        const pillCls = (mode) => langMode === mode
            ? 'px-2.5 py-1 rounded-full text-xs font-bold bg-cyan-700 text-white cursor-pointer'
            : 'px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-200/80 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-300/80 dark:hover:bg-slate-700 cursor-pointer';

        detailEl.innerHTML = `
            <div class="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-900/15 dark:border-white/15">
                <div class="space-y-1.5 min-w-0">
                    <div class="flex flex-wrap items-center gap-1.5">
                        <span class="px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-slate-200/90 dark:bg-slate-800 text-slate-800 dark:text-slate-200">${esc(chLabel)}</span>
                        ${codeBadges}
                        <span class="text-[11px] font-semibold text-slate-600 dark:text-slate-400">• Trang ${e.p} / 387</span>
                    </div>
                    <h3 class="text-base sm:text-lg font-black text-slate-950 dark:text-white leading-snug">${esc(e.tv || e.te)}</h3>
                    ${e.te && e.te !== e.tv ? `<div class="text-xs font-semibold text-slate-600 dark:text-slate-300">${esc(e.te)}</div>` : ''}
                </div>
                <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                    <div class="inline-flex items-center gap-1 p-0.5 rounded-full bg-slate-200/70 dark:bg-slate-800/80">
                        <button type="button" onclick="SenTabV2.setLangMode('both')" class="${pillCls('both')}">Song ngữ</button>
                        <button type="button" onclick="SenTabV2.setLangMode('vi')" class="${pillCls('vi')}">Việt</button>
                        <button type="button" onclick="SenTabV2.setLangMode('en')" class="${pillCls('en')}">Anh</button>
                    </div>
                    <a href="${pdfPageUrl}" target="_blank" rel="noopener"
                       class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-rose-700/12 dark:bg-rose-500/20 text-rose-800 dark:text-rose-200 border border-rose-700/25 dark:border-rose-400/35 hover:bg-rose-700/20 whitespace-nowrap"
                       title="Mở đúng trang ${e.p} kèm hình ảnh minh họa trong PDF nén">
                        <i class="fa-solid fa-file-pdf"></i><span>Xem hình PDF (Tr.${e.p})</span>
                    </a>
                </div>
            </div>
            ${bodyHtml}
        `;
    }

    function setLangMode(mode) {
        langMode = mode;
        selectEntry(selectedIdx);
    }

    function handleSearchInput() {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => {
            selectedIdx = 0;
            filterEntries();
        }, 120);
    }

    async function init() {
        try {
            await ensureLoaded();
            if (!filteredEntries.length) {
                filterEntries();
            }
        } catch (_) { /* error already shown */ }
    }

    root.SenTabV2 = {
        init,
        filterEntries,
        handleSearchInput,
        selectEntry,
        setLangMode,
    };
})(window);
