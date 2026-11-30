/**
 * ReportRendererV2 — Executive Legal Report Renderer & Exporter for HSClassifierV2.
 * Features (upgraded from legacy index.html without any offline guessing or dead server calls):
 *   - Supports all 4 Zero-Guessing decision levels (0 / 4 / 6 / 8 digits)
 *   - 6-Step Executive Layout (4-Card Tech Breakdown, GRI 1-5 + WCO 2022 PDF links,
 *     Customs Rulings precedent match, GRI 6 Tariff Lineage + gri6_steps sibling table,
 *     Legal Exclusions + Competing Candidates, Full 2026 FTA Tax Matrix, KTCN & Disclaimer)
 *   - Clean A4 Preview Modal (`openA4Modal`)
 *   - Client-side PDF Export via lazy-loaded `html2pdf.js` (`downloadPdfReport`)
 *   - Offline-ready MS Word `.doc` Export (`downloadWordReport`)
 *   - Clean A4 iframe Print (`printA4Report`)
 *   - Copy HS Code & Copy Full Legal Report Text (`copyFullReportText`)
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.ReportRendererV2 = factory();
    }
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const _loadedScripts = {};

    function loadScriptOnce(src) {
        if (_loadedScripts[src]) return _loadedScripts[src];
        _loadedScripts[src] = new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = src;
            s.async = true;
            s.onload = () => resolve(true);
            s.onerror = () => {
                delete _loadedScripts[src];
                reject(new Error('Không tải được thư viện: ' + src));
            };
            document.head.appendChild(s);
        });
        return _loadedScripts[src];
    }

    function esc(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function nl2br(str) {
        return esc(str).replace(/\n/g, '<br>');
    }

    function formatHS(code) {
        const c = String(code || '').replace(/\D/g, '');
        if (c.length === 8) return `${c.slice(0, 4)}.${c.slice(4, 6)}.${c.slice(6, 8)}`;
        if (c.length === 6) return `${c.slice(0, 4)}.${c.slice(4, 6)}`;
        if (c.length === 4) return `${c.slice(0, 2)}.${c.slice(2, 4)}`;
        return String(code || '');
    }

    function fmtRate(v, fallback) {
        const s = String(v == null ? '' : v).trim();
        if (!s || s === '-' || s === '—') return fallback || '—';
        if (/^\d+(\.\d+)?$/.test(s)) return s + '%';
        return s;
    }

    function todayVN() {
        try {
            const d = new Date();
            const dd = String(d.getDate()).padStart(2, '0');
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            const yyyy = d.getFullYear();
            return `${dd}/${mm}/${yyyy}`;
        } catch (_) {
            return '2026';
        }
    }

    // =========================================================================
    // TARIFF LINEAGE, RULINGS & WCO 2022 METADATA HELPERS (100% OFFICIAL DATA)
    // =========================================================================
    function buildTariffLineage(cleanCode) {
        const db = (typeof window !== 'undefined' && Array.isArray(window.HS_DATABASE)) ? window.HS_DATABASE : [];
        const c = String(cleanCode || '').replace(/\D/g, '');
        if (!c || c.length < 4 || db.length === 0) return [];
        const h4 = c.slice(0, 4);
        const h4Fmt = `${h4.slice(0, 2)}.${h4.slice(2, 4)}`;
        const out = [];

        // Find heading row
        const headRow = db.find(r => {
            const rc = String(r.c || '').replace(/\D/g, '');
            return rc === h4;
        });
        if (headRow) {
            out.push({ code: h4Fmt, desc: headRow.vn || headRow.en || '', level: 0 });
        }

        if (c.length >= 6) {
            const s6 = c.slice(0, 6);
            const sub6Row = db.find(r => {
                const rc = String(r.c || '').replace(/\D/g, '');
                return rc === s6;
            });
            if (sub6Row) {
                out.push({ code: `${s6.slice(0, 4)}.${s6.slice(4, 6)}`, desc: sub6Row.vn || sub6Row.en || '', level: 1 });
            }
        }

        if (c.length === 8) {
            const leafRow = db.find(r => String(r.c || '').replace(/\D/g, '') === c);
            if (leafRow) {
                out.push({ code: formatHS(c), desc: leafRow.vn || leafRow.en || '', level: 2, isLeaf: true });
            }
        }
        return out;
    }

    function findMatchedRulings(cleanCode, input) {
        const rulings = (typeof window !== 'undefined' && Array.isArray(window.CUSTOMS_RULINGS_DATABASE))
            ? window.CUSTOMS_RULINGS_DATABASE : [];
        const c = String(cleanCode || '').replace(/\D/g, '');
        if (!c || c.length < 4 || rulings.length === 0) return [];
        const h4 = c.slice(0, 4);
        const s6 = c.length >= 6 ? c.slice(0, 6) : '';

        const norm = (s) => (window.HSClassifierV2 && window.HSClassifierV2.normalizeText)
            ? window.HSClassifierV2.normalizeText(s) : String(s || '').toLowerCase();
        const stop = new Set(['dung', 'cho', 'may', 'bang', 'loai', 'khac', 'hang', 'moi', 'phu', 'tung', 'thiet', 'bo', 'phan', 'cua', 'va', 'co', 'khong', 'trong']);
        const qToks = input
            ? norm(`${input.name || ''} ${input.desc || ''} ${input.specs || ''}`).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length >= 2 && !stop.has(w) && !/^\d+$/.test(w))
            : [];
        const qSet = new Set(qToks);

        const scored = [];
        for (let i = 0; i < rulings.length; i++) {
            const r = rulings[i];
            const rc = String(r.hs || r.hs_code || '').replace(/\D/g, '');
            if (!rc) continue;
            let codeScore = 0;
            if (c.length === 8 && rc === c) codeScore = 100;
            else if (s6 && rc.startsWith(s6)) codeScore = 70;
            else if (rc.startsWith(h4)) codeScore = 40;
            if (codeScore === 0) continue;

            if (qSet.size > 0) {
                const rToks = norm(`${r.name || r.product_name || ''} ${r.desc || ''}`).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/);
                const matched = new Set();
                for (let k = 0; k < rToks.length; k++) {
                    if (qSet.has(rToks[k])) matched.add(rToks[k]);
                }
                if (matched.size < 2) continue;
                scored.push({ r, score: codeScore + matched.size * 25 });
            } else {
                scored.push({ r, score: codeScore });
            }
        }
        scored.sort((a, b) => b.score - a.score);
        return scored.slice(0, 3).map(x => x.r);
    }

    function getWcoLinksForCode(cleanCode) {
        const c = String(cleanCode || '').replace(/\D/g, '');
        if (c.length < 4) return null;
        const ch = c.slice(0, 2);
        const h4 = c.slice(0, 4);
        const notesMap = (typeof window !== 'undefined' && window.WCO_NOTES_DATA) ? window.WCO_NOTES_DATA : {};
        const chMap = (typeof window !== 'undefined' && window.WCO_CHAPTERS_DATA) ? window.WCO_CHAPTERS_DATA : {};
        const note = notesMap[h4] || null;
        const chNote = chMap['CH_' + ch] || null;
        const chPdf = `pdf_docs/chapters/ch_${ch}.pdf` + (note && note.chapter_page ? `#page=${note.chapter_page}` : '');
        const hqkv8Page = (note && note.page_hqkv8) || (chNote && chNote.page_hqkv8) || null;
        const hqkv8Pdf = hqkv8Page ? `pdf_docs/hqkv8.pdf#page=${hqkv8Page}` : '';
        return {
            chapter: ch,
            heading: `${h4.slice(0, 2)}.${h4.slice(2, 4)}`,
            title: (note && note.title) || (chNote && chNote.title) || '',
            chPdf,
            hqkv8Pdf,
            hqkv8Page,
            page1810: note && note.page_1810 ? note.page_1810 : null,
            chapterPage: note && note.chapter_page ? note.chapter_page : null
        };
    }

    function getOfficialTaxRows(res, cleanCode) {
        const isSafeStop = (Number(res.decision_level) === 4 || Number(res.decision_level) === 6 || String(cleanCode).length < 8);
        if (isSafeStop) return [];
        const db = (typeof window !== 'undefined' && Array.isArray(window.HS_DATABASE)) ? window.HS_DATABASE : [];
        const row = db.find(r => String(r.c || '').replace(/\D/g, '') === cleanCode) || {};

        const mfn = fmtRate(res.mfn || row.mfn, '—');
        const vat = fmtRate(res.vat || row.vat, '—');
        const atiga = fmtRate(res.atiga || row.atiga, '—');
        const acfta = fmtRate(res.acfta || row.acfta, '—');
        const vjepa = fmtRate(res.vjepa || row.vjepa, '—');
        const evfta = fmtRate(res.evfta || row.evfta, '—');
        const cptpp = fmtRate(res.cptpp || row.cptpp, '—');
        const rcep = fmtRate(res.rcep || row.rcep, '—');

        const rows = [
            ['Thuế Nhập khẩu Ưu đãi (MFN)', mfn, 'Nghị định 26/2023/NĐ-CP & Biểu thuế XNK 2026'],
            ['Thuế Giá trị Gia tăng (VAT)', vat, 'Luật Thuế GTGT & Nghị định giảm thuế GTGT hiện hành'],
            ['Hiệp định ATIGA (ASEAN)', atiga, 'Nghị định 126/2022/NĐ-CP (C/O Form D)'],
            ['Hiệp định ACFTA (ASEAN - Trung Quốc)', acfta, 'Nghị định 118/2022/NĐ-CP (C/O Form E)'],
            ['Hiệp định EVFTA (Việt Nam - EU)', evfta, 'Nghị định 116/2022/NĐ-CP (C/O Form EUR.1 / REX)'],
            ['Hiệp định VJEPA (Việt Nam - Nhật Bản)', vjepa, 'Nghị định 120/2022/NĐ-CP (C/O Form VJ)'],
            ['Hiệp định CPTPP', cptpp, 'Nghị định 115/2022/NĐ-CP (C/O Form CPTPP)'],
            ['Hiệp định RCEP', rcep, 'Nghị định 129/2022/NĐ-CP (C/O Form RCEP)']
        ];
        return rows;
    }

    function getDefaultSpecializedPolicy(res, cleanCode) {
        if (res.specialized_policy && String(res.specialized_policy).trim()) {
            return String(res.specialized_policy).trim();
        }
        const ch = parseInt(String(cleanCode || '').slice(0, 2), 10);
        if (cleanCode.startsWith('9026') || cleanCode.startsWith('9030') || cleanCode.startsWith('9031')) {
            return 'Đối chiếu Thông tư 23/2013/TT-BKHCN và Thông tư 07/2019/TT-BKHCN của Bộ Khoa học & Công nghệ về phương tiện đo nhóm 2 (nếu dùng kiểm soát nội bộ không thuộc danh mục đo bắt buộc kiểm định thì thực hiện thông quan theo quy định hiện hành).';
        }
        if (ch >= 28 && ch <= 38) {
            return 'Đối chiếu Luật Hóa chất 69/2025/QH15 và Nghị định 26/2026/NĐ-CP (trên cổng Tra cứu Hóa chất) để kiểm tra nghĩa vụ khai báo hóa chất / giấy phép tiền chất trước khi thông quan.';
        }
        return 'Đối chiếu Danh mục Kiểm tra Chuyên ngành 2026 (cổng KTCN 2026) theo mã HS 8 số để xác nhận điều kiện nhập khẩu / kiểm tra chất lượng trước khi mở tờ khai hải quan.';
    }

    // =========================================================================
    // STATE ERROR & INSUFFICIENT CARDS
    // =========================================================================
    function renderApiKeyRequired(detailMsg) {
        return `
        <div class="rounded-2xl border border-amber-400/50 bg-amber-50 dark:bg-amber-950/30 p-6 shadow-lg space-y-4">
            <div class="flex items-start gap-4">
                <div class="w-11 h-11 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center text-xl shrink-0">
                    <i class="fa-solid fa-key"></i>
                </div>
                <div class="space-y-1.5 flex-1">
                    <div class="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">Yêu cầu kích hoạt Gemini AI (Zero-Guessing)</div>
                    <h3 class="text-base font-extrabold text-slate-900 dark:text-white">Chưa cấu hình Google Gemini API Key hợp lệ</h3>
                    <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        Hệ thống <strong>tuyệt đối không dùng bộ lọc từ khóa offline để đoán mò mã HS</strong>. Vui lòng nhập Google Gemini API Key miễn phí từ Google AI Studio để kích hoạt quy trình phân loại 6 bước chuẩn GRI 1–6 &amp; Chú giải WCO 2022.
                    </p>
                    ${detailMsg ? `<div class="mt-2 p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 font-mono text-[11px]">${esc(detailMsg)}</div>` : ''}
                </div>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-amber-300/40 dark:border-amber-800/50">
                <span class="text-[11px] text-slate-500 dark:text-slate-400">Khóa API chỉ lưu cục bộ trên trình duyệt của anh (localStorage).</span>
                <button type="button" onclick="AppUIv2.openApiKeyModal()" class="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow cursor-pointer flex items-center gap-1.5">
                    <i class="fa-solid fa-key"></i>
                    <span>Nhập Gemini API Key ngay</span>
                </button>
            </div>
        </div>`;
    }

    function renderTransientError(errMsg) {
        return `
        <div class="rounded-2xl border border-amber-500/45 bg-amber-50 dark:bg-amber-950/30 p-6 shadow-lg space-y-4">
            <div class="flex items-start gap-3.5">
                <div class="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center text-lg shrink-0">
                    <i class="fa-solid fa-triangle-exclamation"></i>
                </div>
                <div class="space-y-1.5 flex-1">
                    <div class="font-extrabold text-sm text-amber-800 dark:text-amber-300">Gemini AI tạm thời không phản hồi — Hệ thống dừng an toàn</div>
                    <div class="text-xs text-slate-700 dark:text-amber-100/90 leading-relaxed">${esc(errMsg)}</div>
                    <div class="text-[11px] text-slate-500 dark:text-slate-400">Theo nguyên tắc Zero-Guessing, hệ thống không rơi xuống chế độ đoán mò offline khi AI chưa kết nối được.</div>
                </div>
            </div>
            <div class="flex flex-wrap items-center gap-2 pt-1">
                <button type="button" onclick="AppUIv2.handleAnalyzeSubmit(true)" class="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer flex items-center gap-1.5 shadow">
                    <i class="fa-solid fa-rotate-right"></i>
                    <span>Thử lại Gemini AI</span>
                </button>
                <button type="button" onclick="AppUIv2.handleAnalyzeSubmit(false, true)" class="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs cursor-pointer flex items-center gap-1.5 shadow">
                    <i class="fa-solid fa-database"></i>
                    <span>Chạy tạm Chế độ Cục bộ</span>
                </button>
                <button type="button" onclick="AppUIv2.openApiKeyModal()" class="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold text-xs cursor-pointer flex items-center gap-1.5">
                    <i class="fa-solid fa-key"></i>
                    <span>Kiểm tra / Đổi API Key</span>
                </button>
            </div>
        </div>`;
    }

    function renderInsufficient(res) {
        const missing = Array.isArray(res.missing_criteria) ? res.missing_criteria : [];
        const cands = Array.isArray(res.candidates) ? res.candidates : [];
        return `
        <div class="rounded-2xl border border-rose-400/50 bg-rose-50 dark:bg-rose-950/25 p-6 shadow-lg space-y-4">
            <div class="flex items-start gap-4">
                <div class="w-11 h-11 rounded-xl bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center text-xl shrink-0">
                    <i class="fa-solid fa-shield-halved"></i>
                </div>
                <div class="space-y-1.5 flex-1">
                    <div class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 text-[11px] font-bold">
                        <i class="fa-solid fa-hand"></i> DỪNG CẤP 0 — ZERO-GUESSING (KHÔNG ĐỀ XUẤT MÃ)
                    </div>
                    <h3 class="text-base font-extrabold text-slate-900 dark:text-white">${esc(res.warning_title || 'Chưa đủ dữ kiện kỹ thuật để xác định mã HS')}</h3>
                    <p class="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">${nl2br(res.warning_message || '')}</p>
                </div>
            </div>

            ${missing.length ? `
            <div class="rounded-xl bg-white/85 dark:bg-slate-900/75 border border-rose-200 dark:border-rose-900/60 p-4 space-y-2">
                <div class="text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                    <i class="fa-solid fa-list-check"></i> Thông tin bắt buộc cần bổ sung để áp dụng GRI 1–6:
                </div>
                <ul class="space-y-1.5 text-xs text-slate-700 dark:text-slate-200 list-disc pl-5">
                    ${missing.map(m => `<li>${esc(m)}</li>`).join('')}
                </ul>
            </div>` : ''}

            ${cands.length ? renderCandidatesTable(cands, 'Các nhánh HS có thể liên quan (chỉ mang tính tham khảo khi chưa đủ dữ kiện)', true) : ''}

            <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-rose-200/70 dark:border-rose-900/50">
                <span class="text-[11px] text-slate-500 dark:text-slate-400"><i class="fa-solid fa-scale-balanced mr-1"></i>${esc(res.legal_basis || 'Quy tắc 1 & Quy tắc 6 (GRI 1–6)')}</span>
                <button type="button" onclick="AppUIv2.focusInputForm()" class="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs cursor-pointer flex items-center gap-1.5">
                    <i class="fa-solid fa-pen-to-square"></i>
                    <span>Bổ sung thông số ngay</span>
                </button>
            </div>
        </div>`;
    }

    // =========================================================================
    // SUB-COMPONENTS FOR ON-SCREEN REPORT
    // =========================================================================
    function renderCandidatesTable(candidates, title, isSafeStop) {
        if (!Array.isArray(candidates) || candidates.length === 0) return '';
        return `
        <div class="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/85 overflow-hidden shadow-sm">
            <div class="px-4 py-2.5 bg-slate-100 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
                <span class="text-xs font-bold text-slate-800 dark:text-slate-200"><i class="fa-solid fa-code-branch text-cyan-500 mr-1.5"></i>${esc(title || 'Bảng so sánh các nhánh cạnh tranh (GRI 6)')}</span>
                <span class="text-[11px] text-slate-500 dark:text-slate-400">${candidates.length} nhánh</span>
            </div>
            <div class="overflow-x-auto">
                <table class="w-full text-left text-xs border-collapse">
                    <thead class="bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                        <tr>
                            <th class="px-3.5 py-2.5 font-bold whitespace-nowrap">Mã HS</th>
                            <th class="px-3.5 py-2.5 font-bold">Mô tả phân nhóm</th>
                            <th class="px-3.5 py-2.5 font-bold">Điều kiện kỹ thuật / Căn cứ</th>
                            <th class="px-3.5 py-2.5 font-bold whitespace-nowrap text-center">Thuế MFN | VAT</th>
                            ${isSafeStop ? '<th class="px-3.5 py-2.5 font-bold whitespace-nowrap text-right no-print">Thao tác</th>' : ''}
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-200/70 dark:divide-slate-800">
                        ${candidates.map(c => {
                            const codeStr = c.hs_code || c.code || '—';
                            const labelStr = c.label || c.name || c.desc || '—';
                            const condStr = c.condition || c.apply_condition || '—';
                            const hintPayload = esc(`${labelStr}${condStr && condStr !== '—' ? ' — ' + condStr : ''}`).replace(/'/g, '&#39;');
                            return `
                        <tr class="hover:bg-cyan-50/50 dark:hover:bg-cyan-950/20 transition-colors">
                            <td class="px-3.5 py-2.5 font-mono font-bold text-cyan-700 dark:text-cyan-300 whitespace-nowrap align-top">${esc(codeStr)}</td>
                            <td class="px-3.5 py-2.5 text-slate-800 dark:text-slate-200 align-top">${esc(labelStr)}</td>
                            <td class="px-3.5 py-2.5 text-slate-600 dark:text-slate-300 align-top">${esc(condStr)}</td>
                            <td class="px-3.5 py-2.5 whitespace-nowrap text-center font-mono text-slate-700 dark:text-slate-300 align-top">${c.mfn ? `${esc(fmtRate(c.mfn))} | ${esc(fmtRate(c.vat, '8%'))}` : '—'}</td>
                            ${isSafeStop ? `
                            <td class="px-3.5 py-2.5 text-right whitespace-nowrap align-top no-print">
                                <button type="button" onclick="ReportRendererV2.applyMissingCriterion('${hintPayload}')" class="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-bold text-[11px] cursor-pointer" title="Điền tiêu chí nhánh này vào ô Thông số để phân tích lại">
                                    <i class="fa-solid fa-plus mr-1"></i>Bổ sung nhánh này
                                </button>
                            </td>` : ''}
                        </tr>`;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        </div>`;
    }

    function renderGri6StepsTable(steps) {
        if (!Array.isArray(steps) || steps.length === 0) return '';
        const statusBadge = (st) => {
            const s = String(st || '').toUpperCase();
            if (s === 'DAT') return '<span class="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold text-[10px]">ĐẠT</span>';
            if (s === 'LOAI') return '<span class="px-2 py-0.5 rounded-full bg-slate-500/15 text-slate-600 dark:text-slate-400 font-semibold text-[10px]">LOẠI</span>';
            return '<span class="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold text-[10px]">THIẾU DỮ KIỆN</span>';
        };
        return `
        <div class="space-y-3 mt-3">
            ${steps.map((st, idx) => `
            <div class="rounded-xl border border-slate-200 dark:border-slate-700/80 overflow-hidden bg-white dark:bg-slate-900">
                <div class="px-3.5 py-2 bg-slate-100 dark:bg-slate-800/80 text-xs font-bold text-slate-800 dark:text-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <span>Cấp gạch nối #${esc(st.level || (idx + 1))} (Nhóm cha: <span class="font-mono text-cyan-600 dark:text-cyan-300">${esc(st.parent_code || '—')}</span>)</span>
                    <span class="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Tiêu chí: ${esc(st.criterion || '—')}</span>
                </div>
                <div class="overflow-x-auto">
                    <table class="w-full text-left text-xs">
                        <tbody class="divide-y divide-slate-200/70 dark:divide-slate-800">
                            ${(Array.isArray(st.branches) ? st.branches : []).map(b => `
                            <tr class="${String(b.status || '').toUpperCase() === 'DAT' ? 'bg-emerald-50/70 dark:bg-emerald-950/20' : ''}">
                                <td class="px-3 py-2 font-mono font-bold whitespace-nowrap text-slate-800 dark:text-slate-200">${esc(b.code || '—')}</td>
                                <td class="px-3 py-2 text-slate-700 dark:text-slate-300">${esc(b.desc || '—')}</td>
                                <td class="px-3 py-2 whitespace-nowrap">${statusBadge(b.status)}</td>
                                <td class="px-3 py-2 text-slate-600 dark:text-slate-400">${esc(b.reason || '')}</td>
                            </tr>`).join('')}
                        </tbody>
                    </table>
                </div>
            </div>`).join('')}
        </div>`;
    }

    function renderLineageBox(lineage) {
        if (!lineage || lineage.length === 0) return '';
        return `
        <div class="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800/80 text-xs space-y-1.5">
            <div class="text-[10px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400 font-mono">
                <i class="fa-solid fa-sitemap mr-1"></i>Chuỗi phả hệ phân tầng Biểu thuế XNK 2026 (Lineage):
            </div>
            <div class="space-y-1">
                ${lineage.map(n => {
                    const pad = n.level === 0 ? '' : (n.level === 1 ? 'pl-4' : 'pl-8');
                    const prefix = n.level === 0 ? 'Nhóm ' : (n.level === 1 ? '↳ Phân nhóm ' : '↳↳ Mã 8 số ');
                    const cls = n.isLeaf ? 'font-bold text-cyan-700 dark:text-cyan-300' : 'text-slate-700 dark:text-slate-300';
                    return `<div class="${pad} ${cls} leading-relaxed"><span class="font-mono font-bold">${prefix}${esc(n.code)}</span>: ${esc(n.desc)}</div>`;
                }).join('')}
            </div>
        </div>`;
    }

    function renderRulingsBox(rulings, cleanCode) {
        if (!rulings || rulings.length === 0) {
            return `
            <div class="p-3.5 rounded-xl bg-amber-50/50 dark:bg-slate-800/40 border border-amber-200/70 dark:border-amber-900/40 text-xs text-slate-600 dark:text-slate-300">
                <i class="fa-solid fa-landmark text-amber-600 dark:text-amber-400 mr-1.5"></i>
                Không ghi nhận thông báo kết quả phân loại TCHQ trùng khớp trực tiếp cho nhóm <strong class="font-mono">${esc(formatHS(String(cleanCode).slice(0, 4)))}</strong> trong kho tiền lệ cục bộ. Phân loại căn cứ trực tiếp theo 6 Quy tắc GRI và Chú giải WCO 2022.
            </div>`;
        }
        return `
        <div class="rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 p-4 space-y-2.5">
            <div class="text-xs font-extrabold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                <i class="fa-solid fa-landmark"></i> Tiền lệ Thông báo Kết quả Phân loại Hải quan (TCHQ) liên quan (${rulings.length}):
            </div>
            <div class="space-y-2">
                ${rulings.map(r => `
                <div class="p-2.5 rounded-lg bg-white/90 dark:bg-slate-900/75 border border-amber-200/70 dark:border-amber-800/50 text-xs space-y-0.5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="font-mono font-extrabold text-cyan-700 dark:text-cyan-300">${esc(formatHS(r.hs || r.hs_code || ''))}</span>
                        <span class="text-[10px] font-semibold text-amber-700 dark:text-amber-300">${esc(r.doc || r.decision_no || 'Thông báo KQPL TCHQ')}</span>
                    </div>
                    <div class="font-semibold text-slate-800 dark:text-slate-100">${esc(r.name || r.product_name || '')}</div>
                    ${r.basis || r.reason ? `<div class="text-[11px] text-slate-600 dark:text-slate-400">${esc(r.basis || r.reason)}</div>` : ''}
                </div>`).join('')}
            </div>
        </div>`;
    }

    // =========================================================================
    // MAIN ON-SCREEN EXECUTIVE REPORT RENDERER
    // =========================================================================
    function renderReport(res, input) {
        if (!res) return renderTransientError('Không có dữ liệu kết quả.');
        if (res.is_insufficient_info || Number(res.decision_level) === 0 || !res.clean_code) {
            return renderInsufficient(res);
        }

        // Persist latest report for A4 Modal, PDF, Word, Print, Copy actions
        if (typeof window !== 'undefined') {
            window.LAST_REPORT_V2 = { res, input: input || {} };
        }

        const cleanCode = String(res.clean_code || '').replace(/\D/g, '');
        const level = Number(res.decision_level) || cleanCode.length;
        const isSafeStop = (level === 4 || level === 6);
        const hsFmt = res.hs_code || formatHS(cleanCode);
        const declName = res.decl_name || (input && input.name) || 'Hàng hóa nhập khẩu';
        const missing = Array.isArray(res.missing_criteria) ? res.missing_criteria : [];
        const tech = res.step1_tech_review || {};
        const heads = Array.isArray(res._discovered_headings) ? res._discovered_headings : [];
        const lineage = buildTariffLineage(cleanCode);
        const rulings = findMatchedRulings(cleanCode, input);
        const wcoLink = getWcoLinksForCode(cleanCode);
        const taxRows = getOfficialTaxRows(res, cleanCode);
        const policyText = getDefaultSpecializedPolicy(res, cleanCode);

        const heroGradient = isSafeStop
            ? 'from-amber-600 via-orange-600 to-amber-700 shadow-amber-500/20'
            : 'from-[#0a4a5e] via-[#0c6882] to-[#0891b2] shadow-cyan-500/20';

        const statusPill = isSafeStop
            ? `<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-950/35 border border-amber-200/40 text-amber-100 text-[11px] font-extrabold uppercase tracking-wider"><i class="fa-solid fa-shield-halved text-amber-300"></i> Dừng An Toàn ${level} Số (Zero-Guessing)</span>`
            : `<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-white text-[11px] font-extrabold uppercase tracking-wider"><i class="fa-solid fa-circle-check text-emerald-300"></i> Đề Xuất Mã HS 8 Số Chuẩn GRI 1–6</span>`;

        const imgHtml = (input && input.image_b64) ? `
            <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-2">
                <div class="text-xs font-bold text-cyan-700 dark:text-cyan-300 uppercase"><i class="fa-solid fa-image mr-1.5"></i>Hình ảnh sản phẩm đính kèm:</div>
                <img src="${esc(input.image_b64)}" alt="Hình ảnh sản phẩm" class="max-h-60 rounded-xl object-contain mx-auto border border-slate-200 dark:border-slate-700 shadow-sm">
            </div>` : '';

        const docHtml = (input && input.doc_name) ? `
            <div class="px-4 py-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/25 border border-indigo-200 dark:border-indigo-900/50 text-xs flex items-center gap-2 text-indigo-800 dark:text-indigo-200">
                <i class="fa-solid fa-file-lines text-indigo-500"></i>
                <span><strong>Tài liệu kỹ thuật đối chiếu:</strong> ${esc(input.doc_name)}</span>
            </div>` : '';

        const offlineBanner = (res._mode === 'offline_safe') ? `
            <div class="no-print px-4 py-2.5 rounded-2xl bg-sky-50/90 dark:bg-sky-950/35 border border-sky-300/70 dark:border-sky-800/70 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div class="flex items-center gap-2 text-sky-900 dark:text-sky-200">
                    <i class="fa-solid fa-database text-sky-600 dark:text-sky-400"></i>
                    <span>Đang chạy <strong>Chế độ Cục bộ (không cần API Key)</strong> trên Biểu thuế XNK 2026 &amp; WCO 2022. Nhập Gemini API Key miễn phí để AI phân tích sâu hơn &amp; chuẩn xác nhất.</span>
                </div>
                <button type="button" onclick="AppUIv2.openApiKeyModal()" class="px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold text-[11px] cursor-pointer whitespace-nowrap">
                    <i class="fa-solid fa-key mr-1"></i>Nhập API Key
                </button>
            </div>` : '';

        return `
        <div id="propose-report-container" class="space-y-5">
            ${offlineBanner}
            <!-- HERO BANNER + EXPORT ACTION BAR -->
            <div class="p-5 sm:p-6 rounded-3xl bg-gradient-to-r ${heroGradient} text-white shadow-xl space-y-4">
                <div class="space-y-2">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="flex flex-wrap items-center gap-2">
                            ${statusPill}
                            ${res._model ? `<span class="px-2.5 py-0.5 rounded-full bg-black/20 border border-white/15 text-sky-100 text-[10px] font-mono">${esc(res._model)}${res._from_cache ? ' · cache' : ''}</span>` : ''}
                            ${heads.length ? `<span class="px-2.5 py-0.5 rounded-full bg-black/20 border border-white/15 text-sky-100 text-[10px]">Nhóm đối chiếu: ${esc(heads.join(', '))}</span>` : ''}
                        </div>
                        <span class="text-[11px] font-mono text-sky-100 bg-white/10 px-2.5 py-0.5 rounded-full border border-white/20">Biểu Thuế XNK 2026</span>
                    </div>
                    <h2 class="text-xl sm:text-2xl font-black text-white tracking-tight leading-snug">${esc(declName)}</h2>
                    <p class="text-xs text-sky-100/95 leading-relaxed">
                        <strong>Mô tả Biểu thuế 2026:</strong> ${esc(res.item_description || '—')}
                        ${res.unit ? ` <span class="mx-1.5 text-white/40">|</span> <strong>ĐVT:</strong> ${esc(res.unit)}` : ''}
                    </p>
                </div>

                <!-- HS CODE BOX + UNIFIED EXPORT BUTTONS -->
                <div class="pt-4 border-t border-white/20 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div class="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white/15 border border-white/25 self-start shadow-inner">
                        <div class="w-9 h-9 rounded-xl bg-amber-400/20 text-amber-200 flex items-center justify-center text-base shrink-0">
                            <i class="fa-solid fa-barcode"></i>
                        </div>
                        <div>
                            <span class="text-[10px] text-sky-100 block font-bold uppercase tracking-wider">${isSafeStop ? `MÃ HS DỪNG AN TOÀN (${level} SỐ)` : 'MÃ HS ĐỀ XUẤT (8 SỐ)'}</span>
                            <span class="text-2xl sm:text-3xl font-black text-amber-300 font-mono tracking-wider">${esc(hsFmt)}</span>
                        </div>
                    </div>

                    <div class="no-print flex flex-wrap items-center gap-2">
                        <button type="button" onclick="ReportRendererV2.openA4Modal()" class="h-9 px-4 rounded-xl bg-white hover:bg-sky-50 text-slate-900 font-extrabold text-xs shadow-md flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors" title="Xem trước báo cáo định dạng A4 chuẩn">
                            <i class="fa-solid fa-file-lines text-cyan-700"></i>
                            <span>Xem Bản A4</span>
                        </button>
                        <button type="button" onclick="ReportRendererV2.downloadPdfReport(this)" class="h-9 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-md flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors" title="Tải file PDF báo cáo A4 về máy">
                            <i class="fa-solid fa-file-pdf"></i>
                            <span>Tải PDF</span>
                        </button>
                    </div>
                </div>
            </div>

            ${isSafeStop ? `
            <!-- ZERO-GUESSING SAFE-STOP BOX -->
            <div class="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-400/60 p-5 space-y-3 shadow-sm">
                <div class="text-xs font-extrabold text-amber-800 dark:text-amber-200 flex items-center gap-2 uppercase tracking-wide">
                    <i class="fa-solid fa-shield-halved text-amber-500"></i>
                    <span>Lý do hệ thống dừng an toàn ở ${level} số (tuyệt đối không đoán mò 8 số):</span>
                </div>
                ${res._auto_downgraded_reason ? `<div class="text-xs text-amber-900 dark:text-amber-100 leading-relaxed">${nl2br(res._auto_downgraded_reason)}</div>` : ''}
                ${missing.length ? `
                <div class="space-y-1.5">
                    <div class="text-[11px] font-bold text-amber-800 dark:text-amber-300">Bấm chọn hoặc bổ sung các thông số còn thiếu sau để chốt mã 8 số:</div>
                    <div class="flex flex-wrap gap-2">
                        ${missing.map(m => `
                        <button type="button" onclick="ReportRendererV2.applyMissingCriterion('${esc(m).replace(/'/g, '&#39;')}')" class="no-print px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-amber-100 dark:hover:bg-amber-900/40 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-xs font-semibold cursor-pointer flex items-center gap-1.5">
                            <i class="fa-solid fa-plus-circle text-amber-500"></i><span>${esc(m)}</span>
                        </button>`).join('')}
                    </div>
                </div>` : ''}
                <div class="pt-1">
                    <button type="button" onclick="AppUIv2.focusInputForm()" class="no-print px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer">
                        <i class="fa-solid fa-pen-to-square mr-1"></i>Nhập thêm thông số kỹ thuật để chốt 8 số
                    </button>
                </div>
            </div>` : `
            <!-- QUICK TAX SUMMARY STRIP (LEVEL 8) -->
            <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                <div class="p-3 rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 shadow-xs">
                    <div class="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">Thuế NK (MFN)</div>
                    <div class="text-lg font-black text-cyan-700 dark:text-cyan-300 mt-0.5 font-mono">${esc(fmtRate(res.mfn, '0%'))}</div>
                </div>
                <div class="p-3 rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 shadow-xs">
                    <div class="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">Thuế GTGT (VAT)</div>
                    <div class="text-lg font-black text-sky-700 dark:text-sky-300 mt-0.5 font-mono">${esc(fmtRate(res.vat, '8%'))}</div>
                </div>
                <div class="p-3 rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 shadow-xs">
                    <div class="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">ATIGA (Form D)</div>
                    <div class="text-lg font-black text-emerald-700 dark:text-emerald-300 mt-0.5 font-mono">${esc(fmtRate(res.atiga, '0%'))}</div>
                </div>
                <div class="p-3 rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 shadow-xs">
                    <div class="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">ACFTA (Form E)</div>
                    <div class="text-lg font-black text-emerald-700 dark:text-emerald-300 mt-0.5 font-mono">${esc(fmtRate(res.acfta, '0%'))}</div>
                </div>
                <div class="p-3 rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 shadow-xs">
                    <div class="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">EVFTA (EU)</div>
                    <div class="text-lg font-black text-indigo-700 dark:text-indigo-300 mt-0.5 font-mono">${esc(fmtRate(res.evfta, '0%'))}</div>
                </div>
                <div class="p-3 rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 shadow-xs">
                    <div class="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">CPTPP / RCEP</div>
                    <div class="text-sm font-black text-purple-700 dark:text-purple-300 mt-1.5 font-mono">${esc(fmtRate(res.cptpp, '—'))} / ${esc(fmtRate(res.rcep, '—'))}</div>
                </div>
            </div>`}

            ${imgHtml}
            ${docHtml}

            <!-- 6-STEP LEGAL REPORT BODY -->
            <div class="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/95 p-5 sm:p-7 shadow-xl space-y-7">

                <!-- BƯỚC 1: 4 TIÊU CHUẨN KỸ THUẬT -->
                <div class="space-y-3">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <h3 class="text-sm font-extrabold uppercase tracking-wide text-slate-900 dark:text-cyan-300 flex items-center gap-2">
                            <span class="w-6 h-6 rounded-lg bg-cyan-600 text-white flex items-center justify-center text-xs font-black">1</span>
                            <span>Bước 1: Phân Rã Thuộc Tính (4 Tiêu Chuẩn Kỹ Thuật Chuẩn Mực)</span>
                        </h3>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div class="p-3.5 rounded-2xl bg-sky-50/70 dark:bg-slate-800/60 border border-sky-200 dark:border-sky-900/60 space-y-1.5">
                            <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold bg-sky-100 dark:bg-sky-900/40 text-sky-700 dark:text-sky-300 font-mono">
                                <i class="fa-solid fa-tag"></i>1. Tên gọi định danh
                            </span>
                            <p class="text-xs text-slate-800 dark:text-slate-100 font-semibold leading-relaxed">${esc(tech.trade_name || (input && input.name) || '—')}</p>
                        </div>
                        <div class="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-slate-800/60 border border-indigo-200 dark:border-indigo-900/60 space-y-1.5">
                            <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 font-mono">
                                <i class="fa-solid fa-cubes"></i>2. Bản chất &amp; Chất liệu
                            </span>
                            <p class="text-xs text-slate-800 dark:text-slate-100 font-semibold leading-relaxed">${esc(tech.material || 'Chưa nêu rõ trong hồ sơ')}</p>
                        </div>
                        <div class="p-3.5 rounded-2xl bg-purple-50/70 dark:bg-slate-800/60 border border-purple-200 dark:border-purple-900/60 space-y-1.5">
                            <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 font-mono">
                                <i class="fa-solid fa-ruler-combined"></i>3. Quy cách &amp; Thông số
                            </span>
                            <p class="text-xs text-slate-800 dark:text-slate-100 font-semibold leading-relaxed">${esc(tech.dimensions_specs || (input && input.specs) || 'Chưa nêu rõ trong hồ sơ')}</p>
                        </div>
                        <div class="p-3.5 rounded-2xl bg-teal-50/70 dark:bg-slate-800/60 border border-teal-200 dark:border-teal-900/60 space-y-1.5">
                            <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 font-mono">
                                <i class="fa-solid fa-gears"></i>4. Công dụng &amp; Cơ cấu
                            </span>
                            <p class="text-xs text-slate-800 dark:text-slate-100 font-semibold leading-relaxed">${esc(tech.function_transmission || (input && input.use) || 'Chưa nêu rõ trong hồ sơ')}</p>
                        </div>
                    </div>
                </div>

                <!-- BƯỚC 2: GRI 1 - GRI 5 -->
                <div class="space-y-3">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <h3 class="text-sm font-extrabold uppercase tracking-wide text-slate-900 dark:text-cyan-300 flex items-center gap-2">
                            <span class="w-6 h-6 rounded-lg bg-indigo-600 text-white flex items-center justify-center text-xs font-black">2</span>
                            <span>Bước 2: Quy Tắc GRI 1–5 — Định Vị Nhóm 4 Số &amp; Chú Giải Pháp Lý</span>
                        </h3>
                        <span class="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                            Nhóm ${esc(formatHS(cleanCode.slice(0, 4)))}
                        </span>
                    </div>

                    <div class="p-4 rounded-2xl bg-indigo-50/50 dark:bg-slate-800/75 border border-indigo-100 dark:border-indigo-900/50 space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                        <div class="flex items-center gap-2">
                            <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-600 text-white font-mono">GRI 1</span>
                            <strong class="text-slate-900 dark:text-white">Căn cứ Tên Nhóm 4 số &amp; Chú giải Phần / Chương:</strong>
                        </div>
                        <div>${nl2br(res.gri1 || '—')}</div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                        <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/60">
                            <span class="font-bold text-slate-900 dark:text-white block text-[10px] uppercase font-mono mb-1">GRI 2 (Tháo rời / Hỗn hợp)</span>
                            <div class="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">${nl2br(res.gri2 || 'Không áp dụng')}</div>
                        </div>
                        <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/60">
                            <span class="font-bold text-slate-900 dark:text-white block text-[10px] uppercase font-mono mb-1">GRI 3 (Đặc trưng nhất)</span>
                            <div class="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">${nl2br(res.gri3 || 'Không áp dụng')}</div>
                        </div>
                        <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/60">
                            <span class="font-bold text-slate-900 dark:text-white block text-[10px] uppercase font-mono mb-1">GRI 4 (Giống nhất)</span>
                            <div class="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">${nl2br(res.gri4 || 'Không áp dụng')}</div>
                        </div>
                        <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/60">
                            <span class="font-bold text-slate-900 dark:text-white block text-[10px] uppercase font-mono mb-1">GRI 5 (Bao bì / Hộp đựng)</span>
                            <div class="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">${nl2br(res.gri5 || 'Không áp dụng')}</div>
                        </div>
                    </div>
                </div>

                <!-- BƯỚC 3: CHÚ GIẢI WCO 2022 & TIỀN LỆ TCHQ -->
                <div class="space-y-3">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <h3 class="text-sm font-extrabold uppercase tracking-wide text-slate-900 dark:text-cyan-300 flex items-center gap-2">
                            <span class="w-6 h-6 rounded-lg bg-amber-600 text-white flex items-center justify-center text-xs font-black">3</span>
                            <span>Bước 3: Chú Giải WCO 2022 (CV 1810 &amp; HQKV8) &amp; Tiền Lệ Hải Quan</span>
                        </h3>
                        ${wcoLink ? `
                        <div class="no-print flex flex-wrap items-center gap-1.5">
                            <a href="${esc(wcoLink.chPdf)}" target="_blank" rel="noopener" class="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-[11px] font-bold flex items-center gap-1">
                                <i class="fa-solid fa-book-open"></i><span>PDF Chương ${esc(wcoLink.chapter)}${wcoLink.chapterPage ? ` (tr.${wcoLink.chapterPage})` : ''}</span>
                            </a>
                            ${wcoLink.hqkv8Pdf ? `
                            <a href="${esc(wcoLink.hqkv8Pdf)}" target="_blank" rel="noopener" class="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-800 dark:text-cyan-300 border border-cyan-500/30 text-[11px] font-bold flex items-center gap-1">
                                <i class="fa-solid fa-file-pdf"></i><span>HQKV8 tr.${esc(wcoLink.hqkv8Page)}</span>
                            </a>` : ''}
                        </div>` : ''}
                    </div>

                    <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                        <div class="font-bold text-cyan-700 dark:text-cyan-300 flex items-center gap-1.5">
                            <i class="fa-solid fa-book-bookmark"></i>
                            <span>Trích dẫn Chú giải chi tiết HS 2022 WCO (Nhóm ${esc(formatHS(cleanCode.slice(0, 4)))}):</span>
                        </div>
                        <div>${nl2br(res.explanatory_notes || 'Đối chiếu Chú giải Phần, Chú giải Chương và Chú giải Nhóm trong Bộ Chú giải HS 2022 WCO.')}</div>
                    </div>

                    ${renderRulingsBox(rulings, cleanCode)}
                </div>

                <!-- BƯỚC 4: GRI 6 - PHÂN NHÓM CÙNG CẤP GẠCH NỐI -->
                <div class="space-y-3">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <h3 class="text-sm font-extrabold uppercase tracking-wide text-slate-900 dark:text-cyan-300 flex items-center gap-2">
                            <span class="w-6 h-6 rounded-lg bg-teal-600 text-white flex items-center justify-center text-xs font-black">4</span>
                            <span>Bước 4: Quy Tắc GRI 6 — Đối Chiếu Cùng Cấp Gạch Nối (- / -- / ---)</span>
                        </h3>
                    </div>

                    <div class="p-4 rounded-2xl bg-teal-50/50 dark:bg-slate-800/60 border border-teal-200 dark:border-teal-900/60 space-y-3 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                        <div>${nl2br(res.gri6 || '—')}</div>
                        ${renderLineageBox(lineage)}
                    </div>
                </div>

                <!-- BƯỚC 5: LOẠI TRỪ PHÁP LÝ & NHÁNH CẠNH TRANH -->
                <div class="space-y-3">
                    <h3 class="text-sm font-extrabold uppercase tracking-wide text-slate-900 dark:text-cyan-300 flex items-center gap-2">
                        <span class="w-6 h-6 rounded-lg bg-rose-600 text-white flex items-center justify-center text-xs font-black">5</span>
                        <span>Bước 5: Lập Luận Loại Trừ Pháp Lý &amp; So Sánh Nhóm Cạnh Tranh</span>
                    </h3>

                    ${res.exclusions ? `
                    <div class="p-4 rounded-2xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/50 space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                        <div class="font-extrabold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                            <i class="fa-solid fa-ban"></i>
                            <span>Lý do pháp lý loại trừ các nhóm ứng viên đối thủ:</span>
                        </div>
                        <div class="pl-3 border-l-2 border-rose-400 dark:border-rose-600">${nl2br(res.exclusions)}</div>
                    </div>` : ''}

                    ${(res.candidates && res.candidates.length) ? renderCandidatesTable(res.candidates, isSafeStop ? 'Các nhánh 8 số tiềm năng (chọn theo thông số bổ sung)' : 'Bảng so sánh các nhánh cạnh tranh đã đối chiếu', isSafeStop) : ''}
                </div>

                <!-- BƯỚC 6: BIỂU THUẾ FTA 2026 & KẾT LUẬN -->
                <div class="space-y-4">
                    <h3 class="text-sm font-extrabold uppercase tracking-wide text-slate-900 dark:text-cyan-300 flex items-center gap-2">
                        <span class="w-6 h-6 rounded-lg bg-emerald-600 text-white flex items-center justify-center text-xs font-black">6</span>
                        <span>Bước 6: Biểu Thuế Ưu Đãi FTA 2026, Chính Sách KTCN &amp; Kết Luận</span>
                    </h3>

                    ${taxRows.length ? `
                    <div class="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-700/80 shadow-xs">
                        <table class="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr class="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 uppercase text-[11px] font-extrabold border-b border-slate-200 dark:border-slate-700">
                                    <th class="px-4 py-2.5">Loại thuế / Hiệp định FTA</th>
                                    <th class="px-4 py-2.5 text-center whitespace-nowrap">Mức thuế 2026</th>
                                    <th class="px-4 py-2.5">Căn cứ Pháp lý &amp; C/O áp dụng</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-slate-200/70 dark:divide-slate-800 bg-white dark:bg-slate-900">
                                ${taxRows.map(tr => {
                                    const isZero = tr[1] === '0%';
                                    return `
                                <tr>
                                    <td class="px-4 py-2 font-semibold text-slate-800 dark:text-slate-200">${esc(tr[0])}</td>
                                    <td class="px-4 py-2 text-center font-mono font-extrabold ${isZero ? 'text-emerald-600 dark:text-emerald-400' : 'text-cyan-700 dark:text-cyan-300'}">${esc(tr[1])}</td>
                                    <td class="px-4 py-2 text-slate-600 dark:text-slate-400">${esc(tr[2])}</td>
                                </tr>`;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>` : ''}

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        <div class="p-4 rounded-2xl bg-teal-50/70 dark:bg-teal-950/25 border border-teal-200 dark:border-teal-800/60 space-y-1.5">
                            <div class="font-extrabold text-teal-700 dark:text-teal-300 uppercase tracking-wide text-[11px] flex items-center gap-1.5">
                                <i class="fa-solid fa-clipboard-check"></i> Chính sách Quản lý Chuyên ngành (KTCN)
                            </div>
                            <div class="text-slate-700 dark:text-slate-200 leading-relaxed">${nl2br(policyText)}</div>
                        </div>
                        <div class="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/60 space-y-1.5">
                            <div class="font-extrabold text-emerald-700 dark:text-emerald-300 uppercase tracking-wide text-[11px] flex items-center gap-1.5">
                                <i class="fa-solid fa-lightbulb"></i> Kết luận &amp; Khuyến nghị Khai báo
                            </div>
                            <div class="text-slate-700 dark:text-slate-200 leading-relaxed">
                                ${nl2br(res.recommendations || 'Chuẩn bị đầy đủ Catalogue/Datasheet kỹ thuật và C/O ưu đãi hợp lệ (Form D, E, EUR.1, VJ, CPTPP, RCEP) để hưởng mức thuế nhập khẩu ưu đãi đặc biệt.')}
                            </div>
                        </div>
                    </div>

                    <div class="p-3.5 rounded-2xl bg-amber-500/5 dark:bg-amber-400/5 border border-amber-500/20 text-[11px] text-slate-600 dark:text-slate-400 space-y-1">
                        <div class="font-bold text-amber-700 dark:text-amber-400 uppercase flex items-center gap-1.5">
                            <i class="fa-solid fa-shield-halved"></i> Lưu ý Pháp lý &amp; Giá trị Tham khảo
                        </div>
                        <p>Mã số HS, mức thuế và lập luận pháp lý phục vụ tham khảo nghiệp vụ xuất nhập khẩu. Kết quả phân loại chính thức cuối cùng căn cứ theo thực tế hàng hóa thông quan và phán quyết của Cơ quan Hải quan có thẩm quyền.</p>
                    </div>
                </div>
            </div>
        </div>`;
    }

    // =========================================================================
    // CLEAN A4 DOCUMENT BUILDER (SHARED BY MODAL, PDF, WORD & PRINT)
    // =========================================================================
    function buildCleanA4ReportHtml(res, input) {
        const cleanCode = String(res.clean_code || '').replace(/\D/g, '');
        const level = Number(res.decision_level) || cleanCode.length;
        const isSafeStop = (level === 4 || level === 6);
        const hsFmt = res.hs_code || formatHS(cleanCode);
        const declName = res.decl_name || (input && input.name) || 'Hàng hóa nhập khẩu';
        const tech = res.step1_tech_review || {};
        const lineage = buildTariffLineage(cleanCode);
        const rulings = findMatchedRulings(cleanCode, input);
        const taxRows = getOfficialTaxRows(res, cleanCode);
        const policyText = getDefaultSpecializedPolicy(res, cleanCode);
        const cands = Array.isArray(res.candidates) ? res.candidates : [];
        const gri6Steps = Array.isArray(res.gri6_steps) ? res.gri6_steps : [];
        const missing = Array.isArray(res.missing_criteria) ? res.missing_criteria : [];

        const imgBlock = (input && input.image_b64)
            ? `<div style="text-align:center; margin: 8pt 0;"><img src="${esc(input.image_b64)}" style="max-height:170px; max-width:90%; border:1px solid #cbd5e1; border-radius:4px;" /></div>`
            : '';

        const highlightBox = isSafeStop
            ? `<div style="margin: 8pt 0 10pt 0; padding: 8pt 12pt; border: 1.5px solid #d97706; border-radius: 4px; background-color: #fffbeb; text-align: center;">
                   <div style="font-size: 11pt; font-weight: bold; color: #b45309; text-transform: uppercase;">DỪNG AN TOÀN ${level} SỐ (ZERO-GUESSING): ${esc(hsFmt)}</div>
                   <div style="font-size: 8.5pt; color: #78350f; margin-top: 3pt;">Chưa đủ thông số định thuế bắt buộc để chốt mã 8 số.${missing.length ? ' Cần bổ sung: ' + esc(missing.join('; ')) : ''}</div>
               </div>`
            : `<div style="margin: 8pt 0 10pt 0; padding: 8pt 12pt; border: 1.5px solid #004080; border-radius: 4px; background-color: #f0f7ff; text-align: center;">
                   <div style="font-size: 11.5pt; font-weight: bold; color: #b91c1c; text-transform: uppercase; letter-spacing: 0.4px;">MÃ HS ĐỀ XUẤT ÁP DỤNG: ${esc(hsFmt)}</div>
                   <div style="font-size: 8.5pt; font-weight: bold; color: #1e3a8a; margin-top: 3pt;">Thuế NK Ưu đãi (MFN): ${esc(fmtRate(res.mfn, '0%'))} | VAT: ${esc(fmtRate(res.vat, '8%'))} | ATIGA: ${esc(fmtRate(res.atiga, '0%'))} | ACFTA: ${esc(fmtRate(res.acfta, '0%'))} | EVFTA: ${esc(fmtRate(res.evfta, '0%'))}</div>
               </div>`;

        const lineageHtml = lineage.length
            ? `<div style="margin: 4pt 0 6pt 12pt; padding: 5pt 8pt; background:#f8fafc; border-left: 3px solid #0f766e; font-size: 8.5pt;">
                   <div style="font-weight:bold; color:#0f766e; margin-bottom:2pt;">Chuỗi phả hệ Biểu thuế XNK 2026:</div>
                   ${lineage.map(n => `<div style="margin-left:${n.level * 12}pt; ${n.isLeaf ? 'font-weight:bold; color:#003366;' : ''}">${esc(n.code)}: ${esc(n.desc)}</div>`).join('')}
               </div>`
            : '';

        const gri6TableHtml = gri6Steps.length
            ? `<table style="width:100%; border-collapse:collapse; margin: 4pt 0 6pt 0; font-size: 8.2pt;">
                   <thead>
                       <tr>
                           <th style="background:#003366; color:#fff; border:1px solid #cbd5e1; padding:4pt; width:15%;">Mã nhánh</th>
                           <th style="background:#003366; color:#fff; border:1px solid #cbd5e1; padding:4pt; width:35%;">Mô tả phân nhóm</th>
                           <th style="background:#003366; color:#fff; border:1px solid #cbd5e1; padding:4pt; width:14%;">Kết quả</th>
                           <th style="background:#003366; color:#fff; border:1px solid #cbd5e1; padding:4pt; width:36%;">Căn cứ đối chiếu</th>
                       </tr>
                   </thead>
                   <tbody>
                       ${gri6Steps.map(st => (Array.isArray(st.branches) ? st.branches : []).map(b => {
                           const s = String(b.status || '').toUpperCase();
                           const lbl = s === 'DAT' ? 'ĐẠT' : (s === 'LOAI' ? 'LOẠI' : 'THIẾU DỮ KIỆN');
                           const col = s === 'DAT' ? '#047857' : (s === 'LOAI' ? '#64748b' : '#b45309');
                           return `<tr style="${s === 'DAT' ? 'background:#ecfdf5;' : ''}">
                               <td style="border:1px solid #cbd5e1; padding:3.5pt 5pt; font-weight:bold;">${esc(b.code || '—')}</td>
                               <td style="border:1px solid #cbd5e1; padding:3.5pt 5pt;">${esc(b.desc || '—')}</td>
                               <td style="border:1px solid #cbd5e1; padding:3.5pt 5pt; text-align:center; font-weight:bold; color:${col};">${lbl}</td>
                               <td style="border:1px solid #cbd5e1; padding:3.5pt 5pt;">${esc(b.reason || '')}</td>
                           </tr>`;
                       }).join('')).join('')}
                   </tbody>
               </table>`
            : '';

        const rulingsText = rulings.length
            ? rulings.map(r => `• <b>${esc(formatHS(r.hs || r.hs_code || ''))}</b> (${esc(r.doc || r.decision_no || 'TB KQPL TCHQ')}): ${esc(r.name || r.product_name || '')}${r.basis ? ' — ' + esc(r.basis) : ''}`).join('<br>')
            : `Không có thông báo KQPL TCHQ trùng khớp trực tiếp trong kho cục bộ cho nhóm ${esc(formatHS(cleanCode.slice(0, 4)))}. Phân loại căn cứ trực tiếp vào GRI 1–6 và Chú giải WCO 2022.`;

        const candTableHtml = cands.length
            ? `<table style="width:100%; border-collapse:collapse; margin: 4pt 0 6pt 0; font-size: 8.3pt;">
                   <thead>
                       <tr>
                           <th style="background:#003366; color:#fff; border:1px solid #cbd5e1; padding:4pt; width:16%;">Mã HS</th>
                           <th style="background:#003366; color:#fff; border:1px solid #cbd5e1; padding:4pt; width:30%;">Mô tả phân nhóm</th>
                           <th style="background:#003366; color:#fff; border:1px solid #cbd5e1; padding:4pt; width:15%;">MFN | VAT</th>
                           <th style="background:#003366; color:#fff; border:1px solid #cbd5e1; padding:4pt; width:39%;">Điều kiện / Đánh giá</th>
                       </tr>
                   </thead>
                   <tbody>
                       ${cands.map((c, i) => `<tr style="background:${i % 2 === 0 ? '#f8fafc' : '#ffffff'};">
                           <td style="border:1px solid #cbd5e1; padding:4pt 5pt; font-weight:bold; color:#003366;">${esc(c.hs_code || c.code || '—')}</td>
                           <td style="border:1px solid #cbd5e1; padding:4pt 5pt;">${esc(c.label || c.name || c.desc || '—')}</td>
                           <td style="border:1px solid #cbd5e1; padding:4pt 5pt; text-align:center;">${c.mfn ? `${esc(fmtRate(c.mfn))} | ${esc(fmtRate(c.vat, '8%'))}` : '—'}</td>
                           <td style="border:1px solid #cbd5e1; padding:4pt 5pt;">${esc(c.condition || c.apply_condition || '—')}</td>
                       </tr>`).join('')}
                   </tbody>
               </table>`
            : '';

        const taxTableHtml = taxRows.length
            ? `<table style="width:100%; border-collapse:collapse; margin: 4pt 0 6pt 0; font-size: 8.4pt;">
                   <thead>
                       <tr>
                           <th style="background:#003366; color:#fff; border:1px solid #cbd5e1; padding:4.5pt; width:40%;">Loại thuế / Hiệp định FTA</th>
                           <th style="background:#003366; color:#fff; border:1px solid #cbd5e1; padding:4.5pt; width:16%;">Mức thuế</th>
                           <th style="background:#003366; color:#fff; border:1px solid #cbd5e1; padding:4.5pt; width:44%;">Căn cứ Pháp lý &amp; C/O áp dụng</th>
                       </tr>
                   </thead>
                   <tbody>
                       ${taxRows.map((r, i) => `<tr style="background:${i % 2 === 0 ? '#f7f9fb' : '#ffffff'};">
                           <td style="border:1px solid #cbd5e1; padding:4pt 6pt;">${esc(r[0])}</td>
                           <td style="border:1px solid #cbd5e1; padding:4pt 6pt; text-align:center; font-weight:bold; color:${r[1] === '0%' ? '#047857' : '#991b1b'};">${esc(r[1])}</td>
                           <td style="border:1px solid #cbd5e1; padding:4pt 6pt;">${esc(r[2])}</td>
                       </tr>`).join('')}
                   </tbody>
               </table>`
            : `<div style="margin: 0 0 6pt 12pt; font-size: 8.8pt; color:#78350f;">Chưa chốt mức thuế suất 8 số cụ thể do hệ thống đang dừng an toàn ở ${level} số. Vui lòng bổ sung thông số kỹ thuật để xác định mã 8 số và mức thuế chính xác.</div>`;

        return `
        <div id="clean-a4-document" style="box-sizing:border-box; width:100%; max-width:720px; margin:0 auto; background:#ffffff; color:#1e293b; padding:18px 22px; font-family: Arial, 'Segoe UI', sans-serif; font-size: 9.3pt; line-height: 1.42; word-break: break-word; overflow-wrap: break-word;">
            <div style="text-align:center; margin-bottom:10pt; border-bottom: 2px solid #003366; padding-bottom: 7pt;">
                <h1 style="font-size:14pt; font-weight:bold; color:#003366; margin:0 0 4pt 0; text-transform:uppercase; line-height:1.3;">BÁO CÁO PHÂN TÍCH VÀ ĐỀ XUẤT MÃ SỐ HS CODE</h1>
                <div style="font-size:9.2pt; font-weight:bold; color:#334155; text-transform:uppercase;">MẶT HÀNG: ${esc(declName)}</div>
                <div style="font-size:8pt; color:#64748b; margin-top:3pt;">Ngày lập báo cáo: ${todayVN()} &nbsp;|&nbsp; Căn cứ: Biểu thuế XNK 2026 &amp; Chú giải HS 2022 WCO (CV 1810/TCHQ-TXNK)</div>
            </div>

            ${highlightBox}

            <div style="font-size:10.3pt; font-weight:bold; color:#004080; margin:8pt 0 4pt 0;">1. Mô Tả Chi Tiết Mặt Hàng (Commercial &amp; Technical Description)</div>
            <div style="margin:0 0 3pt 12pt;"><b>• Tên thương mại &amp; Định danh:</b> ${esc(tech.trade_name || (input && input.name) || declName)}</div>
            <div style="margin:0 0 3pt 12pt;"><b>• Bản chất &amp; Chất liệu chính:</b> ${esc(tech.material || 'Theo hồ sơ kỹ thuật')}</div>
            <div style="margin:0 0 3pt 12pt;"><b>• Cấu tạo, Quy cách &amp; Thông số kỹ thuật:</b> ${esc(tech.dimensions_specs || (input && input.specs) || 'Theo hồ sơ kỹ thuật')}</div>
            <div style="margin:0 0 3pt 12pt;"><b>• Công dụng &amp; Cơ chế hoạt động:</b> ${esc(tech.function_transmission || (input && input.use) || 'Theo hồ sơ kỹ thuật')}</div>
            <div style="margin:0 0 4pt 12pt;"><b>• Mô tả theo Biểu thuế XNK 2026:</b> ${esc(res.item_description || '—')}${res.unit ? ` (ĐVT: ${esc(res.unit)})` : ''}</div>
            ${imgBlock}

            <div style="font-size:10.3pt; font-weight:bold; color:#004080; margin:8pt 0 4pt 0;">2. Phân Tích Phân Loại Theo 6 Quy Tắc Tổng Quát (GRI 1–6)</div>
            <div style="margin:0 0 3pt 12pt; text-align:justify;"><b>• Quy tắc 1 (GRI 1):</b> ${nl2br(res.gri1 || '—')}</div>
            <div style="margin:0 0 3pt 12pt; text-align:justify;"><b>• Quy tắc 2 (GRI 2):</b> ${nl2br(res.gri2 || 'Không áp dụng.')}</div>
            <div style="margin:0 0 3pt 12pt; text-align:justify;"><b>• Quy tắc 3 (GRI 3):</b> ${nl2br(res.gri3 || 'Không áp dụng.')}</div>
            <div style="margin:0 0 3pt 12pt; text-align:justify;"><b>• Quy tắc 4 (GRI 4):</b> ${nl2br(res.gri4 || 'Không áp dụng.')}</div>
            <div style="margin:0 0 3pt 12pt; text-align:justify;"><b>• Quy tắc 5 (GRI 5):</b> ${nl2br(res.gri5 || 'Không áp dụng.')}</div>
            <div style="margin:0 0 4pt 12pt; text-align:justify;"><b>• Quy tắc 6 (GRI 6):</b> ${nl2br(res.gri6 || '—')}</div>
            ${lineageHtml}

            <div style="font-size:10.3pt; font-weight:bold; color:#004080; margin:8pt 0 4pt 0;">3. Chú Giải Chi Tiết HS 2022 WCO &amp; Tiền Lệ Hải Quan</div>
            <div style="margin:0 0 4pt 12pt; text-align:justify;"><b>• Chú giải WCO 2022 (Nhóm ${esc(formatHS(cleanCode.slice(0, 4)))}):</b><br>${nl2br(res.explanatory_notes || 'Đối chiếu Chú giải Phần, Chương, Nhóm trong Bộ Chú giải HS 2022 WCO.')}</div>
            <div style="margin:0 0 5pt 12pt; font-size:8.6pt; text-align:justify; color:#334155;"><b>• Đối chiếu Tiền lệ Thông báo KQPL TCHQ:</b><br>${rulingsText}</div>

            <div style="font-size:10.3pt; font-weight:bold; color:#004080; margin:8pt 0 4pt 0;">4. Lập Luận Loại Trừ &amp; So Sánh Các Nhánh HS Cạnh Tranh</div>
            ${res.exclusions ? `<div style="margin:0 0 5pt 12pt; text-align:justify; color:#7f1d1d;"><b>• Lý do loại trừ các nhóm ứng viên đối thủ:</b><br>${nl2br(res.exclusions)}</div>` : ''}
            ${candTableHtml}

            <div style="font-size:10.3pt; font-weight:bold; color:#004080; margin:8pt 0 4pt 0;">5. Biểu Thuế Xuất Nhập Khẩu &amp; Ưu Đãi FTA 2026</div>
            ${taxTableHtml}

            <div style="font-size:10.3pt; font-weight:bold; color:#004080; margin:8pt 0 4pt 0;">6. Kết Luận, Chính Sách Chuyên Ngành &amp; Khuyến Nghị</div>
            <div style="margin:0 0 3pt 12pt;"><b>• Tên khai báo hải quan chuẩn hóa:</b> “${esc(declName)}”</div>
            <div style="margin:0 0 3pt 12pt;"><b>• Mã số HS đề xuất:</b> <b style="color:#b91c1c;">${esc(hsFmt)}</b>${isSafeStop ? ` (Dừng an toàn ${level} số)` : ''}</div>
            <div style="margin:0 0 3pt 12pt; text-align:justify;"><b>• Chính sách Quản lý Chuyên ngành (KTCN):</b> ${nl2br(policyText)}</div>
            <div style="margin:0 0 6pt 12pt; text-align:justify;"><b>• Khuyến nghị dành cho Doanh nghiệp:</b> ${nl2br(res.recommendations || 'Chuẩn bị đầy đủ Catalogue/Datasheet kỹ thuật và C/O ưu đãi hợp lệ để áp dụng thuế suất ưu đãi đặc biệt.')}</div>

            <div style="margin-top:8pt; padding:6pt 8pt; border-radius:4px; background-color:#f8fafc; border:1px solid #cbd5e1; font-size:8pt; color:#475569; line-height:1.38;">
                <div style="font-weight:bold; color:#b45309; margin-bottom:2pt; text-transform:uppercase;">Lưu ý Pháp lý &amp; Giá trị Tham khảo:</div>
                <div>• Mã số HS, mức thuế và lập luận pháp lý phục vụ tham khảo nghiệp vụ xuất nhập khẩu nội bộ. Kết quả phân loại chính thức cuối cùng căn cứ theo thực tế hàng hóa thông quan và phán quyết của Cơ quan Hải quan có thẩm quyền.</div>
            </div>
        </div>`;
    }

    // =========================================================================
    // A4 PREVIEW MODAL + PDF / WORD / PRINT / COPY ACTIONS
    // =========================================================================
    function getLastReport() {
        return (typeof window !== 'undefined' && window.LAST_REPORT_V2) ? window.LAST_REPORT_V2 : null;
    }

    function openA4Modal() {
        const last = getLastReport();
        if (!last || !last.res) return;
        const cleanCode = String(last.res.clean_code || '').replace(/\D/g, '');
        const hsFmt = last.res.hs_code || formatHS(cleanCode);
        const a4Html = buildCleanA4ReportHtml(last.res, last.input);

        let modal = document.getElementById('a4-report-modal-v2');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'a4-report-modal-v2';
            modal.className = 'fixed inset-0 z-[100] bg-slate-950/80 flex items-center justify-center p-2 sm:p-4';
            document.body.appendChild(modal);
            window.addEventListener('keydown', (ev) => {
                if (ev.key === 'Escape') closeA4Modal();
            });
        }

        modal.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-4xl h-[93vh] flex flex-col overflow-hidden">
                <div class="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-slate-950">
                    <div class="flex items-center gap-3 min-w-0">
                        <div class="w-9 h-9 rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 flex items-center justify-center text-base shrink-0">
                            <i class="fa-solid fa-file-invoice"></i>
                        </div>
                        <div class="truncate">
                            <h3 class="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">Báo Cáo Phân Loại HS (${esc(hsFmt)}) — Bản A4 Chuẩn</h3>
                            <p class="text-[11px] text-slate-500 dark:text-slate-400">6 Quy tắc GRI, Chú giải WCO 2022 &amp; Biểu thuế XNK 2026</p>
                        </div>
                    </div>
                    <div class="flex flex-wrap items-center gap-2 shrink-0">
                        <button type="button" onclick="ReportRendererV2.downloadPdfReport(this)" class="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer shadow-xs">
                            <i class="fa-solid fa-file-pdf"></i><span>Tải PDF</span>
                        </button>
                        <button type="button" onclick="ReportRendererV2.closeA4Modal()" class="w-8 h-8 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-rose-100 hover:text-rose-600 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer" title="Đóng">
                            <i class="fa-solid fa-xmark"></i>
                        </button>
                    </div>
                </div>
                <div class="flex-1 bg-slate-100 dark:bg-slate-950 p-3 sm:p-5 overflow-y-auto">
                    <div class="max-w-[780px] mx-auto bg-white rounded-2xl shadow-xl border border-slate-200 p-2 sm:p-4">
                        ${a4Html}
                    </div>
                </div>
            </div>`;

        modal.onclick = (e) => {
            if (e.target === modal) closeA4Modal();
        };
        modal.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
    }

    function closeA4Modal() {
        const modal = document.getElementById('a4-report-modal-v2');
        if (modal) modal.classList.add('hidden');
        document.body.style.overflow = '';
    }

    function printA4Report() {
        const last = getLastReport();
        if (!last || !last.res) {
            window.print();
            return;
        }
        const a4Html = buildCleanA4ReportHtml(last.res, last.input);
        const frame = document.createElement('iframe');
        frame.style.position = 'fixed';
        frame.style.left = '-9999px';
        frame.style.top = '-9999px';
        document.body.appendChild(frame);

        const doc = frame.contentWindow.document;
        doc.open();
        doc.write(`<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Báo Cáo HS Code ${esc(last.res.clean_code || '')}</title><style>@page{size:A4 portrait;margin:10mm;}body{margin:0;background:#fff;color:#1e293b;font-family:Arial,'Segoe UI',sans-serif;}</style></head><body>${a4Html}</body></html>`);
        doc.close();

        setTimeout(() => {
            try {
                frame.contentWindow.focus();
                frame.contentWindow.print();
            } finally {
                setTimeout(() => { if (frame.parentNode) frame.parentNode.removeChild(frame); }, 1500);
            }
        }, 250);
    }

    async function downloadPdfReport(btnEl) {
        const last = getLastReport();
        if (!last || !last.res) return;
        const cleanCode = String(last.res.clean_code || 'HS_CODE').replace(/\D/g, '') || 'HS_CODE';
        const origHtml = btnEl ? btnEl.innerHTML : '';
        if (btnEl) {
            btnEl.disabled = true;
            btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i><span>Đang xuất PDF...</span>';
        }

        let mount = null;
        try {
            if (!window.html2pdf) {
                await loadScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js');
            }
            const a4Html = buildCleanA4ReportHtml(last.res, last.input);
            mount = document.createElement('div');
            mount.id = 'temp-pdf-mount-v2';
            mount.style.cssText = 'position:fixed; left:-9999px; top:0; width:720px; background:#ffffff; color:#1e293b; z-index:-1;';
            mount.innerHTML = a4Html;
            document.body.appendChild(mount);

            const target = mount.querySelector('#clean-a4-document') || mount;
            const opt = {
                margin: [10, 10, 10, 10],
                filename: `${cleanCode}_Bao_Cao_HS.pdf`,
                image: { type: 'jpeg', quality: 0.96 },
                html2canvas: { scale: 2, useCORS: true, logging: false, backgroundColor: '#ffffff' },
                jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
                pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
            };
            await window.html2pdf().set(opt).from(target).save();
        } catch (err) {
            console.warn('PDF export fallback to A4 print:', err);
            printA4Report();
        } finally {
            if (mount && mount.parentNode) mount.parentNode.removeChild(mount);
            if (btnEl) {
                btnEl.disabled = false;
                btnEl.innerHTML = origHtml;
            }
        }
    }

    function downloadWordReport(btnEl) {
        const last = getLastReport();
        if (!last || !last.res) return;
        const cleanCode = String(last.res.clean_code || 'HS_CODE').replace(/\D/g, '') || 'HS_CODE';
        const a4Html = buildCleanA4ReportHtml(last.res, last.input);

        const wordDoc = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="vi">
<head>
<meta charset="utf-8">
<title>Báo Cáo Phân Loại HS Code ${esc(cleanCode)}</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
<style>
@page { size: A4 portrait; margin: 1.5cm 1.5cm 1.5cm 1.8cm; }
body { font-family: Arial, 'Times New Roman', sans-serif; font-size: 10pt; color: #1e293b; background: #ffffff; }
table { border-collapse: collapse; width: 100%; }
th, td { border: 1px solid #94a3b8; padding: 4pt 6pt; }
</style>
</head>
<body>${a4Html}</body>
</html>`;

        const blob = new Blob(['\ufeff', wordDoc], { type: 'application/msword;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${cleanCode}_Bao_Cao_HS.doc`;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
            URL.revokeObjectURL(url);
            if (a.parentNode) a.parentNode.removeChild(a);
        }, 1000);

        if (btnEl) {
            const orig = btnEl.innerHTML;
            btnEl.innerHTML = '<i class="fa-solid fa-check"></i><span>Đã tải .doc</span>';
            setTimeout(() => { btnEl.innerHTML = orig; }, 1600);
        }
    }

    function copyFullReportText(btnEl) {
        const last = getLastReport();
        if (!last || !last.res) return;
        const r = last.res;
        const inp = last.input || {};
        const cleanCode = String(r.clean_code || '').replace(/\D/g, '');
        const hsFmt = r.hs_code || formatHS(cleanCode);
        const declName = r.decl_name || inp.name || '';
        const taxRows = getOfficialTaxRows(r, cleanCode);

        const lines = [
            'BÁO CÁO PHÂN TÍCH VÀ ĐỀ XUẤT MÃ SỐ HS CODE',
            `Ngày lập: ${todayVN()}`,
            '--------------------------------------------------',
            `Mặt hàng: ${declName}`,
            `Mã HS đề xuất: ${hsFmt}${r.is_six_digit_proposed ? ` (Dừng an toàn ${r.decision_level} số - Zero-Guessing)` : ''}`,
            `Mô tả Biểu thuế 2026: ${r.item_description || '—'}`,
            '',
            '1. PHÂN TÍCH 6 QUY TẮC GRI:',
            `- GRI 1: ${r.gri1 || '—'}`,
            `- GRI 2: ${r.gri2 || 'Không áp dụng'}`,
            `- GRI 3: ${r.gri3 || 'Không áp dụng'}`,
            `- GRI 4: ${r.gri4 || 'Không áp dụng'}`,
            `- GRI 5: ${r.gri5 || 'Không áp dụng'}`,
            `- GRI 6: ${r.gri6 || '—'}`,
            '',
            '2. CHÚ GIẢI WCO 2022:',
            r.explanatory_notes || '—',
            '',
            '3. LOẠI TRỪ PHÁP LÝ:',
            r.exclusions || '—',
            '',
            '4. BIỂU THUẾ 2026:',
            ...(taxRows.length ? taxRows.map(tr => `- ${tr[0]}: ${tr[1]} (${tr[2]})`) : ['Chưa chốt thuế suất 8 số do cần bổ sung thông số kỹ thuật.']),
            '',
            '5. CHÍNH SÁCH KTCN & KHUYẾN NGHỊ:',
            `- KTCN: ${getDefaultSpecializedPolicy(r, cleanCode)}`,
            `- Khuyến nghị: ${r.recommendations || 'Chuẩn bị đầy đủ Catalogue/Datasheet và C/O ưu đãi.'}`
        ];

        const text = lines.join('\n');
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(() => {
                if (btnEl) {
                    const orig = btnEl.innerHTML;
                    btnEl.innerHTML = '<i class="fa-solid fa-check text-emerald-300"></i><span>Đã chép!</span>';
                    setTimeout(() => { btnEl.innerHTML = orig; }, 1600);
                }
            }).catch(() => {});
        }
    }

    function applyMissingCriterion(text) {
        const specsEl = document.getElementById('input-specs');
        if (!specsEl) return;
        const clean = String(text || '').trim();
        if (!clean) return;
        const cur = specsEl.value.trim();
        if (!cur.toLowerCase().includes(clean.toLowerCase())) {
            specsEl.value = cur ? `${cur}; ${clean}` : clean;
        }
        specsEl.focus();
        specsEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (window.AppUIv2 && typeof window.AppUIv2.updateCompletenessMeter === 'function') {
            window.AppUIv2.updateCompletenessMeter();
        }
    }

    return {
        esc,
        formatHS,
        renderApiKeyRequired,
        renderTransientError,
        renderInsufficient,
        renderReport,
        buildCleanA4ReportHtml,
        openA4Modal,
        closeA4Modal,
        printA4Report,
        downloadPdfReport,
        downloadWordReport,
        copyFullReportText,
        applyMissingCriterion
    };
});
