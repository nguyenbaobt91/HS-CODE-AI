/**
 * HSClassifierV2 — Clean 5-Tier Legal HS Code Classification Engine (WCO HS 2022 & VN Tariff 2026)
 *
 * Design principles:
 * 1. Zero product-specific rules & zero offline keyword guessing.
 * 2. Strict 6-step legal workflow (GRI 1-6) grounded on 100% full WCO Section/Chapter/Heading Notes,
 *    official VN Tariff 2026 Tree, and matching Customs Rulings (reference only).
 * 3. Multimodal ready: supports product text + image (inlineData) + PDF/Word technical datasheet.
 * 4. 4-Level Zero-Guessing Gate (0 / 4 / 6 / 8 digits) enforced deterministically in JS postAuditResult.
 * 5. Resilient & lightweight: Sticky Model + 60s Cooldown for 503/429, Pass 1 (flash-lite) / Pass 2 (flash),
 *    dynamic /v1beta/models discovery, Session LRU Cache, O(1) lazy tariff index.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.HSClassifierV2 = factory();
    }
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const PASS1_MODELS = [
        'gemini-2.5-flash-lite',
        'gemini-flash-lite-latest',
        'gemini-2.5-flash',
        'gemini-flash-latest',
        'gemini-2.0-flash-lite',
        'gemini-2.0-flash'
    ];

    const PASS2_MODELS = [
        'gemini-2.5-flash',
        'gemini-flash-latest',
        'gemini-2.5-flash-lite',
        'gemini-flash-lite-latest',
        'gemini-2.0-flash',
        'gemini-2.0-flash-lite'
    ];

    const DEFAULT_MODELS = PASS2_MODELS;

    // Runtime state: O(1) tariff index, per-tier sticky models (p1 vs p2), 60s cooldown map, dead 404 set, discovered models, session LRU cache
    let _indexCache = null;
    const _stickyModelByTier = { p1: '', p2: '' };
    const _cooldownUntil = Object.create(null);
    const _dead404Models = new Set();
    let _discoveredModelsCache = { key: '', models: null, ts: 0 };
    const _resultCache = new Map();
    const MAX_CACHE_ENTRIES = 30;

    function normalizeText(str) {
        return String(str || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/đ/g, 'd')
            .replace(/Đ/g, 'D')
            .toLowerCase()
            .trim();
    }

    function formatHS(code) {
        const clean = String(code || '').replace(/\D/g, '');
        if (clean.length === 8) return `${clean.slice(0, 4)}.${clean.slice(4, 6)}.${clean.slice(6, 8)}`;
        if (clean.length === 6) return `${clean.slice(0, 4)}.${clean.slice(4, 6)}`;
        if (clean.length === 4) return `${clean.slice(0, 2)}.${clean.slice(2, 4)}`;
        return clean;
    }

    function buildTariffIndex(db) {
        if (_indexCache && _indexCache._src === db) return _indexCache;
        const byClean = Object.create(null);
        const byHead4 = Object.create(null);
        const bySub6 = Object.create(null);
        const headTitles = Object.create(null);
        const searchRows = [];

        if (Array.isArray(db)) {
            for (let i = 0; i < db.length; i++) {
                const row = db[i];
                const clean = String(row.c || '').replace(/\D/g, '');
                if (!clean) continue;
                byClean[clean] = row;
                const h4 = clean.substring(0, 4);
                if (clean.length === 4) {
                    headTitles[h4] = row.vn || row.en || '';
                }
                if (h4.length === 4) {
                    if (!byHead4[h4]) byHead4[h4] = [];
                    byHead4[h4].push(row);
                }
                if (clean.length >= 6) {
                    const s6 = clean.substring(0, 6);
                    if (!bySub6[s6]) bySub6[s6] = [];
                    bySub6[s6].push(row);
                }
                searchRows.push({
                    row,
                    clean,
                    h4,
                    ch: clean.substring(0, 2),
                    hay: normalizeText(`${clean} ${row.vn || ''} ${row.en || ''}`)
                });
            }
        }

        _indexCache = { _src: db, byClean, byHead4, bySub6, headTitles, searchRows };
        return _indexCache;
    }

    function parseDataUrl(dataUrl) {
        if (!dataUrl || typeof dataUrl !== 'string') return null;
        const m = dataUrl.match(/^data:([^;]+);base64,([\s\S]+)$/);
        if (!m) return null;
        return { mimeType: m[1].trim(), data: m[2].trim() };
    }

    function buildMultimodalParts(prompt, input) {
        const parts = [{ text: prompt }];
        const img = parseDataUrl(input && input.image_b64);
        if (img && /^image\//i.test(img.mimeType)) {
            parts.push({ inlineData: { mimeType: img.mimeType, data: img.data } });
        }
        const doc = parseDataUrl(input && input.doc_b64);
        if (doc && /^(application\/pdf|image\/)/i.test(doc.mimeType)) {
            parts.push({ inlineData: { mimeType: doc.mimeType, data: doc.data } });
        }
        return parts;
    }

    function buildInsufficientResult(title, message, missingCriteria, candidates, legalBasis) {
        return {
            _engine: 'HSClassifierV2',
            is_insufficient_info: true,
            decision_level: 0,
            hs_code: '',
            clean_code: '',
            is_six_digit_proposed: false,
            warning_title: title || 'Chưa đủ dữ kiện kỹ thuật để đề xuất mã HS',
            warning_message: message || 'Thông tin hiện tại chưa đủ căn cứ pháp lý theo 6 Quy tắc GRI để xác định mã HS.',
            missing_criteria: Array.isArray(missingCriteria) && missingCriteria.length > 0
                ? missingCriteria
                : [
                    'Tên gọi kỹ thuật cụ thể và bản chất vật liệu cấu tạo chính',
                    'Cơ chế vận hành / công năng cụ thể của mặt hàng',
                    'Thông số kỹ thuật định lượng (kích thước, điện áp, công suất, thành phần %...)'
                ],
            candidates: Array.isArray(candidates) ? candidates : [],
            legal_basis: legalBasis || 'Quy tắc 1 & Quy tắc 6 (GRI 1–6) — Nguyên tắc Zero-Guessing'
        };
    }

    /**
     * Tier 0 — Deterministic Pre-Gate (0 ms, 0 API calls):
     * Immediately blocks empty or ultra-vague inputs unless an image or technical doc is attached.
     */
    function checkDeterministicPreGate(input) {
        const name = String(input.name || '').trim();
        const desc = String(input.desc || '').trim();
        const specs = String(input.specs || '').trim();
        const use = String(input.use || '').trim();
        const docText = String(input.doc_text || '').trim();
        const hasAttachment = Boolean(input.image_b64 || input.doc_b64 || docText.length >= 20);

        const combined = `${name} ${desc} ${specs} ${use} ${docText}`.trim();
        const norm = normalizeText(combined);
        const tokens = norm.split(/[^a-z0-9]+/).filter(t => t.length >= 2);

        if (!hasAttachment && (combined.length < 3 || tokens.length === 0)) {
            return {
                blocked: true,
                result: buildInsufficientResult(
                    'Chưa nhập thông tin mô tả hàng hóa',
                    'Vui lòng cung cấp tên hàng, bản chất vật liệu, công năng và thông số kỹ thuật (hoặc đính kèm ảnh/tài liệu kỹ thuật) trước khi phân loại.',
                    [
                        'Tên hàng hóa cụ thể (tiếng Việt / tiếng Anh)',
                        'Bản chất vật liệu cấu tạo chính',
                        'Công năng, nguyên lý hoạt động và lĩnh vực sử dụng',
                        'Thông số kỹ thuật định lượng (kích thước, điện áp, công suất, thành phần %...)'
                    ]
                )
            };
        }

        const ultraGenericSet = new Set([
            'phu tung', 'phu tung may', 'linh kien', 'linh kien may', 'linh kien dien tu',
            'chi tiet', 'chi tiet may', 'bo phan', 'bo phan may', 'vat tu', 'hang hoa',
            'san pham', 'thiet bi', 'dung cu', 'may moc', 'phu kien', 'hang mau',
            'part', 'parts', 'spare part', 'spare parts', 'component', 'components',
            'accessory', 'accessories', 'item', 'goods', 'product', 'device', 'machine', 'tool'
        ]);

        const nameNorm = normalizeText(name);
        const hasExtraDetail = hasAttachment || (desc.length >= 6) || (specs.length >= 4) || (use.length >= 6);
        if (!hasExtraDetail && (ultraGenericSet.has(nameNorm) || tokens.length < 2)) {
            return {
                blocked: true,
                result: buildInsufficientResult(
                    'Mô tả hàng hóa quá chung chung — chưa đủ dữ kiện pháp lý',
                    `Mô tả "${name}" chưa nêu rõ bản chất vật liệu, cấu tạo và công năng cụ thể nên không thể áp dụng Quy tắc 1 (GRI 1) để định nhóm HS.`,
                    [
                        'Tên gọi kỹ thuật cụ thể của sản phẩm (không dùng từ chung chung như linh kiện, phụ tùng, thiết bị)',
                        'Chất liệu cấu tạo chính (thép, đồng, nhôm, nhựa, cao su, gốm, thủy tinh, dệt may, hóa chất...)',
                        'Chức năng, nguyên lý hoạt động và công dụng thực tế',
                        'Thông số kỹ thuật định lượng để phân nhánh GRI 6 (nếu có)'
                    ]
                )
            };
        }

        return { blocked: false };
    }

    // Lazy cache for full verbatim WCO 2022 chapter JSONs (wco_chapters/chXX.json) — 0 MB extra RAM at startup!
    const _fullWcoChapterCache = Object.create(null);

    async function preloadFullWcoForHeadings(headings4, env, fetchImpl) {
        const doFetch = fetchImpl || (typeof fetch === 'function' ? fetch : null);
        if (!doFetch || !Array.isArray(headings4) || headings4.length === 0) return;
        // Skip fetch on file:// protocol (CORS blocks fetch; wco_data.js already has 100% full SEC + CH!)
        if (typeof window !== 'undefined' && window.location && window.location.protocol === 'file:') return;

        const chPads = [];
        for (const h4 of headings4.slice(0, 5)) {
            const pad = String(h4 || '').replace(/\D/g, '').substring(0, 2);
            if (pad.length === 2 && !chPads.includes(pad) && !_fullWcoChapterCache[pad]) {
                chPads.push(pad);
            }
        }
        if (chPads.length === 0) return;

        await Promise.all(chPads.map(async (pad) => {
            try {
                const resp = await doFetch(`wco_chapters/ch${pad}.json`);
                if (resp && resp.ok) {
                    const data = await resp.json();
                    if (data && typeof data === 'object') {
                        _fullWcoChapterCache[pad] = data;
                    }
                }
            } catch (_) {
                // Silent fallback to env.WCO_NOTES_DATA
            }
        }));
    }

    /**
     * Tier 2 — Full 3-Tier Legal Context Injection (100% Verbatim Section -> Chapter -> Heading Notes + Full VN Tariff 2026 Tree + Relevant Rulings)
     * ZERO truncation of WCO Exclusions! Automatically injects Section XV Note 2 when classifying parts of Section XVI/XVII/Ch.90.
     */
    function buildLegalContext(headings4, env, input) {
        const wcoSections = env.WCO_SECTIONS_DATA || {};
        const wcoChapters = env.WCO_CHAPTERS_DATA || {};
        const wcoNotes = env.WCO_NOTES_DATA || {};
        const rulingsDb = Array.isArray(env.CUSTOMS_RULINGS_DATABASE) ? env.CUSTOMS_RULINGS_DATABASE : [];
        const idx = buildTariffIndex(env.HS_DATABASE || []);

        const seenSections = new Set();
        const seenChapters = new Set();
        const sectionBlocks = [];
        const chapterBlocks = [];
        const headingBlocks = [];
        const tariffBlocks = [];
        const rulingCandidates = [];

        const validHeads = headings4.slice(0, 5);
        const qToks = input ? tokenizeOffline(`${input.name || ''} ${input.desc || ''} ${input.specs || ''}`).unigrams : [];
        const qTokSet = new Set(qToks);
        let needsSecXV = false;

        for (const h4 of validHeads) {
            const chNum = parseInt(h4.substring(0, 2), 10);
            const chPad = String(chNum).padStart(2, '0');
            const chKey = `CH_${chPad}`;
            if ((chNum >= 84 && chNum <= 90)) needsSecXV = true;

            // 1. Section Notes — 100% FULL VERBATIM (fix: chPad is String matching sec.chapters, field is legal_notes/title)
            for (const secKey in wcoSections) {
                const sec = wcoSections[secKey];
                const chList = sec && Array.isArray(sec.chapters) ? sec.chapters.map(c => String(c).padStart(2, '0')) : [];
                if (chList.includes(chPad)) {
                    const secText = sec.legal_notes || sec.notes || '';
                    if (!seenSections.has(secKey) && secText) {
                        seenSections.add(secKey);
                        sectionBlocks.push(`[CHÚ GIẢI ${sec.title || sec.name || secKey} — NGUYÊN VĂN 100%]\n${String(secText)}`);
                    }
                    break;
                }
            }

            // 2. Chapter Notes — 100% FULL VERBATIM (fix: field is legal_notes)
            const chObj = wcoChapters[chKey];
            const chText = chObj ? (chObj.legal_notes || chObj.notes || '') : '';
            if (chObj && !seenChapters.has(chKey) && chText) {
                seenChapters.add(chKey);
                chapterBlocks.push(`[CHÚ GIẢI CHƯƠNG ${chPad} — ${chObj.title || ''} — NGUYÊN VĂN 100%]\n${String(chText)}`);
            }

            // 3. Heading Notes — 100% FULL VERBATIM (prefer lazy-loaded full wco_chapters/chXX.json, fallback to WCO_NOTES_DATA)
            const fullChData = _fullWcoChapterCache[chPad];
            const hNote = (fullChData && fullChData[h4]) ? fullChData[h4] : wcoNotes[h4];
            if (hNote && hNote.official_note) {
                headingBlocks.push(`[CHÚ GIẢI NHÓM ${h4} — ${hNote.title || ''} — NGUYÊN VĂN 100%]\n${String(hNote.official_note)}`);
            }

            // 4. Full Official VN Tariff 2026 Tree (ZERO truncation of final '- Loại khác' branches!)
            const rows = idx.byHead4[h4] || [];
            if (rows.length > 0) {
                const lines = rows.map(r => {
                    const code = String(r.c || '');
                    const descText = r.vn || r.en || '';
                    return `  ${code || '(gạch nối)'} | ${descText}`;
                });
                tariffBlocks.push(`[CÂY BIỂU THUẾ 2026 — NHÓM ${h4} (đủ ${rows.length} dòng)]\n${lines.join('\n')}`);
            }

            // 5. Collect keyword-relevant official Customs Rulings for reference (reads summary/basis/name, never random items!)
            if (rulingsDb.length > 0) {
                for (let i = 0; i < rulingsDb.length; i++) {
                    const r = rulingsDb[i];
                    const rhs = String(r.hs || '').replace(/\D/g, '');
                    if (!rhs.startsWith(h4)) continue;
                    let overlap = 0;
                    if (qTokSet.size > 0) {
                        const rToks = tokenizeOffline(`${r.name || r.product_name || ''} ${r.summary || ''} ${r.basis || ''} ${r.desc || ''}`).unigrams;
                        const seenT = new Set();
                        for (let k = 0; k < rToks.length; k++) {
                            if (qTokSet.has(rToks[k]) && !seenT.has(rToks[k])) {
                                seenT.add(rToks[k]);
                                overlap++;
                            }
                        }
                    }
                    if (qTokSet.size === 0 || overlap >= 2) {
                        rulingCandidates.push({
                            overlap,
                            line: `- ${r.doc || 'Tiền lệ'}: ${r.name || ''} -> HS ${formatHS(rhs)} (${r.basis || r.summary || ''})`.substring(0, 260)
                        });
                    }
                }
            }
        }

        // Auto-inject Section XV Note 2 (Bộ phận có công dụng chung) whenever evaluating Section XVI/XVII/Ch.90 parts!
        if (needsSecXV && !seenSections.has('SEC_XV') && wcoSections.SEC_XV) {
            const secXVText = wcoSections.SEC_XV.legal_notes || wcoSections.SEC_XV.notes || '';
            if (secXVText) {
                seenSections.add('SEC_XV');
                sectionBlocks.push(`[CHÚ GIẢI ${wcoSections.SEC_XV.title || 'PHẦN XV'} — ĐỐI CHIẾU BỘ PHẬN CÓ CÔNG DỤNG CHUNG (CHÚ GIẢI 2 PHẦN XV)]\n${String(secXVText)}`);
            }
        }

        rulingCandidates.sort((a, b) => b.overlap - a.overlap);
        const rulingBlocks = rulingCandidates.slice(0, 3).map(x => x.line);

        return {
            sectionText: sectionBlocks.join('\n\n'),
            chapterText: chapterBlocks.join('\n\n'),
            headingText: headingBlocks.join('\n\n'),
            tariffText: tariffBlocks.join('\n\n'),
            rulingText: rulingBlocks.length > 0
                ? `[TIỀN LỆ PHÂN LOẠI THAM KHẢO (chỉ tham khảo, luôn tuân theo Chú giải WCO & Biểu thuế)]\n${rulingBlocks.join('\n')}`
                : ''
        };
    }

    function formatInputSummary(input) {
        const lines = [
            `- Tên hàng: ${input.name || '(Chưa ghi — xem ảnh/tài liệu đính kèm nếu có)'}`,
            `- Model / Tên tiếng Anh: ${input.model_en || 'Không ghi'}`,
            `- Cấu tạo & Chất liệu: ${input.desc || 'Chưa cung cấp'}`,
            `- Kích thước & Thông số kỹ thuật: ${input.specs || 'Chưa cung cấp'}`,
            `- Công năng & Thiết bị/Máy móc liên quan: ${input.use || 'Chưa cung cấp'}`
        ];
        if (input.doc_text) {
            lines.push(`- Nội dung trích xuất từ tài liệu kỹ thuật (${input.doc_name || 'file'}):\n${String(input.doc_text).substring(0, 2500)}`);
        }
        if (input.image_b64) {
            lines.push('- Đính kèm: Có hình ảnh thực tế sản phẩm (hãy quan sát kỹ hình ảnh đính kèm).');
        }
        if (input.doc_b64) {
            lines.push(`- Đính kèm: Có file tài liệu kỹ thuật (${input.doc_name || 'PDF/ảnh'}).`);
        }
        return lines.join('\n');
    }

    /**
     * Tier 1 — Pass 1 Prompt (Information Sufficiency Gate + Independent Top 2-3 Heading Discovery)
     */
    function buildPass1Prompt(input) {
        return `Bạn là Chuyên gia Phân loại Hàng hóa XNK theo Hệ thống Hài hòa WCO HS 2022 & Biểu thuế XNK Việt Nam 2026.

NHIỆM VỤ (BƯỚC SÀNG LỌC & KHOANH VÙNG NHÓM 4 SỐ):
1. Đọc kỹ toàn bộ mô tả văn bản (và hình ảnh/tài liệu đính kèm nếu có).
2. Kiểm tra xem thông tin đã đủ để khoanh vùng Nhóm 4 số (theo Quy tắc 1 - GRI 1) chưa.
   - Đọc gộp toàn bộ hồ sơ: nếu tên vật phẩm, chất liệu, thông số hoặc công năng đã nêu sẵn ngay trong dòng "Tên hàng" (dù các ô khác ghi "Chưa cung cấp") thì vẫn tính là đã cung cấp; chỉ trả "is_insufficient": true khi tổng thể hồ sơ vẫn quá mơ hồ, không đủ định hướng Nhóm 4 số (như tên chung chung không rõ bản chất vật liệu lẫn công năng cụ thể) và liệt kê rõ "missing_criteria".
   - Tuyệt đối KHÔNG tự bịa thông số kỹ thuật không có trong hồ sơ.
3. Nếu đủ để định hướng Nhóm 4 số -> đề xuất TỪ 2 ĐẾN 3 NHÓM 4 SỐ cạnh tranh hợp lý nhất (định dạng 4 chữ số, ví dụ ["9013", "9002", "7014"]).
   - BẮT BUỘC đưa cả Nhóm theo vật liệu (ví dụ Chương 39, 70, 73...) VÀ Nhóm theo công năng/bộ phận máy (ví dụ Chương 84, 85, 87, 90...) nếu có giao thoa để Bước 2 đối chiếu Chú giải loại trừ.
   - ĐẶC BIỆT (Nguyên tắc Chú giải 2 Phần XVI & Chú giải 2 Phần XV): Nếu hàng là linh kiện/bộ phận dùng cho máy móc, BẮT BUỘC phải đưa đồng thời: (i) Nhóm định danh cụ thể bản thân linh kiện/cơ cấu đó (theo Chú giải 2(a) Phần XVI hoặc Bộ phận có công dụng chung Phần XV), VÀ (ii) Nhóm bộ phận của máy gốc (theo Chú giải 2(b) Phần XVI) để Bước 2 đối chiếu đúng thứ tự ưu tiên pháp lý.
   - KHÔNG chọn Chương 98.

HỒ SƠ HÀNG HÓA:
${formatInputSummary(input)}

CHỈ TRẢ VỀ JSON THUẦN (không markdown, không giải thích ngoài JSON):
{
  "is_insufficient": false,
  "headings": ["xxxx", "yyyy"],
  "missing_criteria": [],
  "brief_reason": "Lý do ngắn gọn theo bản chất hàng hóa và GRI 1"
}`;
    }

    /**
     * Tier 3 — Pass 2 Prompt (Strict 6-Step GRI 1-6 Legal Analysis on 100% Verbatim WCO Notes & VN Tariff 2026 Tree)
     */
    function buildPass2Prompt(input, legalCtx) {
        const blocks = [
            legalCtx.sectionText,
            legalCtx.chapterText,
            legalCtx.headingText,
            legalCtx.tariffText,
            legalCtx.rulingText
        ].filter(Boolean).join('\n\n');

        return `Bạn là Chuyên gia Cao cấp Phân loại Mã số HS Hải quan Việt Nam theo WCO HS 2022 và Biểu thuế XNK 2026.

HỒ SƠ HÀNG HÓA CẦN PHÂN LOẠI:
${formatInputSummary(input)}

--- DỮ LIỆU PHÁP LÝ CHÍNH THỨC (BẮT BUỘC ĐỐI CHIẾU 100%) ---
${blocks}
--- HẾT DỮ LIỆU PHÁP LÝ ---

BẮT BUỘC THỰC HIỆN ĐỦ 6 BƯỚC PHÂN LOẠI CHUẨN PHÁP LÝ:
- BƯỚC 1 (Phân tích bản chất & Thuộc tính): Xác định vật liệu, cấu tạo, nguyên lý hoạt động, công năng, trạng thái hoàn chỉnh dựa ĐÚNG trên hồ sơ (và ảnh/tài liệu đính kèm nếu có); ghi rõ những thông số nào CHƯA CÓ. Tuyệt đối KHÔNG tự suy diễn hoặc bịa thông số.
- BƯỚC 2 (Chú giải Phần & Chương — GRI 1): Đối chiếu nguyên văn Chú giải Phần và Chú giải Chương ở trên (phân loại theo thực tế bản chất hàng hóa theo NĐ 08/2015/NĐ-CP, TT 14/2015/TT-BTC, TT 17/2021/TT-BTC — không theo tên thương mại tự đặt). Kiểm tra toàn bộ Chú giải loại trừ (Exclusions). Nhóm ứng viên nào bị Chú giải Phần/Chương loại trừ PHẢI loại bỏ ngay và nêu rõ số thứ tự Chú giải. ĐỐI VỚI BỘ PHẬN/LINH KIỆN MÁY MÓC, XE CỘ, THIẾT BỊ QUANG HỌC/ĐO LƯỜNG: BẮT BUỘC áp dụng đúng thứ tự pháp lý phổ quát WCO: (1) Chú giải 2 Phần XV (Bộ phận có công dụng chung) -> (2) Chú giải 2(a) Phần XVI / Chú giải 2(a) Chương 90 / Chú giải 2 Phần XVII (nhóm định danh cụ thể bản thân linh kiện/cơ cấu) -> (3) CHỈ KHI không thuộc (1) và (2) mới được áp dụng Chú giải 2(b) Phần XVI / Chương 90 / Chú giải 3 Phần XVII (bộ phận chuyên dùng của máy/xe gốc) -> (4) Chú giải 2(c). Tuyệt đối KHÔNG nhảy tắt sang 2(b) khi đã có nhóm ứng viên phù hợp theo 2(a) hoặc Bộ phận có công dụng chung!
- BƯỚC 3 (Chốt Nhóm 4 số — GRI 1 đến 5): Chốt Nhóm 4 số chính xác trong các nhóm đã nạp dữ liệu ở trên. Áp dụng GRI 2, GRI 3, GRI 4, GRI 5 nếu phát sinh. Nếu thiếu dữ kiện chốt Nhóm 4 số -> trả "decision_level": 0, "is_insufficient_info": true, "clean_code": "".
- BƯỚC 4 (Chú giải Nhóm & Phân nhóm): Đối chiếu Chú giải Nhóm 4 số đã chốt và Chú giải Phân nhóm liên quan.
- BƯỚC 5 (Phân nhánh GRI 6 cùng cấp gạch nối): Đi tuần tự từng cấp gạch nối (-) -> (--) -> (---) trên CÂY BIỂU THUẾ 2026 ở trên. Ở mỗi cấp, liệt kê các nhánh anh em cùng cấp và chấm trạng thái:
  + "DAT": hồ sơ khớp rõ ràng tiêu chí nhánh này.
  + "LOAI": hồ sơ loại trừ rõ ràng nhánh này.
  + "THIEU_DU_KIEN": hồ sơ KHÔNG nêu thông số phân tách (ví dụ: không rõ chất liệu cụ thể, điện áp, công suất, đường kính, có/không có chi tiết X, dùng cho ô tô hay máy công nghiệp...).
- BƯỚC 6 (Quyết định cấp mã — NGUYÊN TẮC ZERO-GUESSING):
  + Không đủ dữ kiện chốt Nhóm 4 số -> "decision_level": 0, "is_insufficient_info": true, "clean_code": "".
  + Chốt được Nhóm 4 số nhưng thiếu dữ kiện để chọn Phân nhóm 6 số -> "decision_level": 4, "clean_code": "xxxx" (4 chữ số) + liệt kê "missing_criteria" và "candidates".
  + Chốt được Phân nhóm 6 số nhưng thiếu thông số để chọn mã 8 số -> "decision_level": 6, "clean_code": "xxxxxx" (6 chữ số) + liệt kê "missing_criteria" và "candidates".
  + CHỈ đề xuất mã 8 số ("decision_level": 8, "clean_code": "xxxxxxxx") khi dữ kiện đã loại trừ hết các nhánh cạnh tranh VÀ mã 8 số đó CÓ THẬT trong CÂY BIỂU THUẾ ở trên.

CHỈ TRẢ VỀ MỘT JSON DUY NHẤT (không markdown, không văn bản ngoài JSON):
{
  "is_insufficient_info": false,
  "decision_level": 8,
  "hs_code": "xxxx.xx.xx hoặc xxxx.xx hoặc xx.xx hoặc rỗng",
  "clean_code": "8, 6, 4 chữ số liền nhau hoặc rỗng",
  "is_six_digit_proposed": false,
  "warning_title": "",
  "warning_message": "",
  "missing_criteria": [],
  "candidates": [
    {"code": "xxxx.xx.xx", "label": "Mô tả nhánh cạnh tranh", "condition": "Điều kiện kỹ thuật cần bổ sung để chọn nhánh này"}
  ],
  "decl_name": "Tên hàng khai báo hải quan chuẩn hóa",
  "item_description": "Mô tả chính thức theo Biểu thuế XNK 2026",
  "step1_tech_review": {
    "trade_name": "",
    "material": "",
    "dimensions_specs": "",
    "function_transmission": "",
    "missing_attributes": []
  },
  "gri1": "Bước 2 & 3: Đối chiếu tên nhóm, Chú giải Phần, Chú giải Chương và Chú giải loại trừ...",
  "gri2": "Đánh giá GRI 2...",
  "gri3": "Đánh giá GRI 3...",
  "gri4": "Đánh giá GRI 4...",
  "gri5": "Đánh giá GRI 5...",
  "gri6": "Bước 5: Phân tích tuần tự cùng cấp gạch nối (-) -> (--) -> (---)...",
  "gri6_steps": [
    {
      "level": 1,
      "parent_code": "xxxx",
      "criterion": "Tiêu chí phân tách ở cấp này",
      "branches": [
        {"code": "xxxx.xx", "desc": "Mô tả nhánh", "status": "DAT | LOAI | THIEU_DU_KIEN", "reason": "Lý do ngắn"}
      ]
    }
  ],
  "explanatory_notes": "Trích dẫn Chú giải Phần, Chương, Nhóm WCO 2022 đã đối chiếu...",
  "exclusions": "Các nhóm ứng viên đã loại trừ và căn cứ Chú giải cụ thể...",
  "specialized_policy": "Lưu ý chính sách mặt hàng / kiểm tra chuyên ngành (nếu có)...",
  "recommendations": "Khuyến nghị kiểm tra thực tế hoặc thông số cần bổ sung để chốt mã 8 số..."
}`;
    }

    function normalizeCandidates(rawCandidates, idx) {
        const list = Array.isArray(rawCandidates) ? rawCandidates : [];
        const seen = new Set();
        const out = [];
        for (const c of list) {
            if (!c) continue;
            const rawCode = String(c.clean_code || c.code || c.hs_code || '').replace(/\D/g, '');
            const key = rawCode || String(c.label || c.name || '').trim();
            if (!key || seen.has(key)) continue;
            seen.add(key);
            const dbRow = rawCode ? idx.byClean[rawCode] : null;
            const fmt = rawCode ? formatHS(rawCode) : '';
            const label = c.label || c.name || (dbRow ? (dbRow.vn || dbRow.en) : '') || '';
            const cond = c.condition || c.apply_condition || c.legal_basis || '';
            out.push({
                code: fmt || rawCode,
                hs_code: fmt || rawCode,
                clean_code: rawCode,
                label: label,
                name: label,
                desc: dbRow ? (dbRow.vn || dbRow.en || label) : label,
                condition: cond,
                apply_condition: cond,
                legal_basis: cond,
                mfn: dbRow ? (dbRow.mfn || '0%') : '',
                vat: dbRow ? (dbRow.vat || '8%') : ''
            });
        }
        return out;
    }

    /**
     * Tier 4 — Deterministic JS Post-Audit Gate (0 ms, 0 extra LLM calls):
     * 1. Syncs decision_level with clean_code length.
     * 2. Enforces scope against discoveredHeads (prevents jumping to unverified headings).
     * 3. Tightens Zero-Guessing against gri6_steps (downgrades 8 -> 6 or 4 when ambiguity remains).
     * 4. Enforces real VN Tariff 2026 existence & hydrates 100% official tax rates + unified candidates schema.
     */
    function postAuditResult(rawRes, input, env, discoveredHeads) {
        if (!rawRes || typeof rawRes !== 'object') {
            return buildInsufficientResult(
                'Không nhận được phản hồi phân loại hợp lệ',
                'Hệ thống AI không trả về cấu trúc phân loại 6 bước hợp lệ.'
            );
        }

        const idx = buildTariffIndex(env.HS_DATABASE || []);
        const res = Object.assign({}, rawRes);

        let clean = String(res.clean_code || res.hs_code || '').replace(/\D/g, '');
        let level = Number(res.decision_level);
        if (![0, 4, 6, 8].includes(level)) {
            level = (clean.length === 8 || clean.length === 6 || clean.length === 4) ? clean.length : 0;
        }

        // Sync level if clean_code is shorter than claimed decision_level
        if (clean.length > 0 && clean.length < level && [4, 6].includes(clean.length)) {
            level = clean.length;
        }

        if (res.is_insufficient_info || level === 0 || clean.length < 4) {
            return buildInsufficientResult(
                res.warning_title || 'Chưa đủ dữ kiện pháp lý để chốt mã HS',
                res.warning_message || 'Hồ sơ hiện tại chưa đủ thông tin bản chất/kỹ thuật để xác định Nhóm HS theo Quy tắc 1 (GRI 1).',
                res.missing_criteria || (res.step1_tech_review && res.step1_tech_review.missing_attributes) || [],
                normalizeCandidates(res.candidates, idx),
                res.gri1 || 'Quy tắc 1 & Quy tắc 6 (GRI 1–6)'
            );
        }

        if (clean.length > level) clean = clean.substring(0, level);

        // Scope check: ensure the proposed heading was actually among the WCO-grounded discoveredHeads
        if (Array.isArray(discoveredHeads) && discoveredHeads.length > 0) {
            const head4 = clean.substring(0, 4);
            if (!discoveredHeads.includes(head4)) {
                res._scope_warning = `Lưu ý: Nhóm ${formatHS(head4)} nằm ngoài các nhóm đã nạp Chú giải ở Bước 1 (${discoveredHeads.join(', ')}). Hệ thống tự động hạ về cấp 4 số để rà soát lại Chú giải.`;
                if (level === 8 || level === 6) {
                    clean = head4;
                    level = 4;
                    res._auto_downgraded_reason = res._scope_warning;
                }
            }
        }

        // Gate A: Strict Zero-Guessing check against gri6_steps (applies to BOTH level 8 AND level 6!)
        const gri6Steps = Array.isArray(res.gri6_steps) ? res.gri6_steps : [];
        const isMissingStatus = (st) => {
            const n = normalizeText(st).replace(/[\s_-]+/g, '_');
            return n === 'thieu_du_kien' || n.includes('thieu_du_kien') || n.includes('thieu');
        };
        const isPassedStatus = (st) => {
            const n = normalizeText(st).replace(/[\s_-]+/g, '_');
            return n === 'dat';
        };
        if (level === 8 || level === 6) {
            let downgraded = false;
            for (const step of gri6Steps) {
                const branches = Array.isArray(step.branches) ? step.branches : [];
                const missingBranches = branches.filter(b => isMissingStatus(b.status));
                const passedBranches = branches.filter(b => isPassedStatus(b.status));
                // Strict GRI 6 Zero-Guessing: ANY uneliminated sibling branch (missingBranches >= 1) OR >=2 DAT branches MUST downgrade!
                const ambiguous = (missingBranches.length >= 1) || (passedBranches.length >= 2);
                if (ambiguous) {
                    const pCode = String(step.parent_code || '').replace(/\D/g, '');
                    if ((pCode.length === 4 || pCode.length === 6) && pCode.length < level) {
                        clean = pCode;
                        level = pCode.length;
                    } else if (level === 8 && clean.length >= 6) {
                        clean = clean.substring(0, 6);
                        level = 6;
                    } else {
                        clean = clean.substring(0, 4);
                        level = 4;
                    }
                    res._auto_downgraded_reason = `Cổng Zero-Guessing tự động dừng ở mã ${level} số (${formatHS(clean)}) vì chưa đủ dữ kiện phân tách tiêu chí "${step.criterion || 'phân nhóm GRI 6'}".`;
                    if (!Array.isArray(res.missing_criteria)) res.missing_criteria = [];
                    if (step.criterion && !res.missing_criteria.includes(step.criterion)) {
                        res.missing_criteria.unshift(step.criterion);
                    }
                    if (!Array.isArray(res.candidates) || res.candidates.length === 0) {
                        res.candidates = (missingBranches.length ? missingBranches : passedBranches).map(b => ({
                            code: b.code || '',
                            label: b.desc || '',
                            condition: b.reason || step.criterion || ''
                        }));
                    }
                    downgraded = true;
                    break;
                }
            }
            // Guard: AI claimed 8-digit with empty gri6_steps when heading has >1 leaf 8-digit codes AND missing_criteria/missing_attributes exist
            const missingAttrs = (res.step1_tech_review && Array.isArray(res.step1_tech_review.missing_attributes))
                ? res.step1_tech_review.missing_attributes.filter(Boolean) : [];
            const hasExplicitMissing = (Array.isArray(res.missing_criteria) && res.missing_criteria.filter(Boolean).length > 0) || missingAttrs.length > 0;
            if (!downgraded && level === 8 && gri6Steps.length === 0 && hasExplicitMissing) {
                const h4 = clean.substring(0, 4);
                const leafCount = (idx.byHead4[h4] || []).filter(r => String(r.c || '').replace(/\D/g, '').length === 8).length;
                if (leafCount > 1) {
                    clean = clean.substring(0, 6);
                    level = 6;
                    res._auto_downgraded_reason = `Cổng Zero-Guessing tự động dừng ở mã 6 số (${formatHS(clean)}) vì chưa có đối chiếu phân nhánh GRI 6 đầy đủ trong khi hồ sơ còn thiếu tiêu chí.`;
                }
            }
        }

        // Gate B: Official VN Tariff 2026 Existence Check (zero hallucinated codes)
        const hasTariffDb = Object.keys(idx.byClean).length > 0;
        let dbItem = null;
        if (hasTariffDb) {
            if (level === 8) {
                dbItem = idx.byClean[clean] || null;
                if (!dbItem) {
                    const s6 = clean.substring(0, 6);
                    const h4 = clean.substring(0, 4);
                    if (idx.bySub6[s6] && idx.bySub6[s6].length > 0) {
                        clean = s6;
                        level = 6;
                        res._auto_downgraded_reason = `Mã 8 số AI đề xuất không tồn tại trong Biểu thuế XNK 2026 -> tự động hạ về phân nhóm 6 số hợp lệ ${formatHS(s6)}.`;
                    } else if (idx.byHead4[h4] && idx.byHead4[h4].length > 0) {
                        clean = h4;
                        level = 4;
                        res._auto_downgraded_reason = `Mã chi tiết không tồn tại trong Biểu thuế XNK 2026 -> tự động hạ về nhóm 4 số hợp lệ ${formatHS(h4)}.`;
                    } else {
                        return buildInsufficientResult(
                            'Mã HS không tồn tại trong Biểu thuế XNK 2026',
                            'Hệ thống đã chặn mã không hợp lệ theo nguyên tắc Zero-Guessing. Vui lòng bổ sung mô tả kỹ thuật rõ hơn.',
                            res.missing_criteria
                        );
                    }
                }
            } else if (level === 6) {
                const s6 = clean.substring(0, 6);
                const h4 = clean.substring(0, 4);
                if (!idx.bySub6[s6] || idx.bySub6[s6].length === 0) {
                    if (idx.byHead4[h4] && idx.byHead4[h4].length > 0) {
                        clean = h4;
                        level = 4;
                    } else {
                        return buildInsufficientResult(
                            'Phân nhóm 6 số không có trong Biểu thuế XNK 2026',
                            'Vui lòng bổ sung chi tiết bản chất vật liệu và công năng sản phẩm.',
                            res.missing_criteria
                        );
                    }
                }
            } else if (level === 4) {
                const h4 = clean.substring(0, 4);
                if (!idx.byHead4[h4] || idx.byHead4[h4].length === 0) {
                    return buildInsufficientResult(
                        'Nhóm 4 số không hợp lệ trong Biểu thuế XNK 2026',
                        'Vui lòng bổ sung chi tiết bản chất vật liệu và công năng sản phẩm.',
                        res.missing_criteria
                    );
                }
            }
        }

        // Hydrate official VN Tariff 2026 metadata & tax rates
        res.is_insufficient_info = false;
        res.decision_level = level;
        res.clean_code = clean;
        res.hs_code = formatHS(clean);
        res.is_six_digit_proposed = (level === 4 || level === 6);

        if (level === 8 && dbItem) {
            res.item_description = dbItem.vn || dbItem.en || res.item_description || '';
            res.item_description_en = dbItem.en || '';
            res.unit = dbItem.unit || '';
            res.mfn = (dbItem.mfn !== undefined && dbItem.mfn !== '') ? dbItem.mfn : '—';
            res.vat = (dbItem.vat !== undefined && dbItem.vat !== '') ? dbItem.vat : '—';
            res.atiga = (dbItem.atiga !== undefined && dbItem.atiga !== '') ? dbItem.atiga : '—';
            res.acfta = (dbItem.acfta !== undefined && dbItem.acfta !== '') ? dbItem.acfta : '—';
            res.evfta = (dbItem.evfta !== undefined && dbItem.evfta !== '') ? dbItem.evfta : '—';
            res.akfta = dbItem.akfta || '—';
            res.ajcep = dbItem.ajcep || '—';
            res.vjepa = dbItem.vjepa || '—';
            res.cptpp = dbItem.cptpp || '—';
            res.rcep = dbItem.rcep || '—';
        } else if (level === 4 || level === 6) {
            const h4 = clean.substring(0, 4);
            const children = (level === 6 ? (idx.bySub6[clean] || []) : (idx.byHead4[h4] || []))
                .filter(r => String(r.c || '').replace(/\D/g, '').length === 8);
            const refRow = idx.byClean[clean] || idx.byClean[h4] || (children[0] || null);
            if (refRow && (!res.item_description || res.item_description.length < 4)) {
                res.item_description = refRow.vn || idx.headTitles[h4] || '';
            }
            res.mfn = `Dừng ${level} số (cần bổ sung thông số để chốt thuế 8 số)`;
            res.vat = '8% / 10% (tùy mã 8 số)';
            // Populate competing 8-digit tariff branches if AI didn't list candidates
            if ((!Array.isArray(res.candidates) || res.candidates.length === 0) && children.length > 0) {
                res.candidates = children.slice(0, 8).map(r => ({
                    code: String(r.c || ''),
                    label: r.vn || r.en || '',
                    condition: `Thuế NK MFN: ${r.mfn || '0%'} | VAT: ${r.vat || '8%'}`
                }));
            }
            if (res._auto_downgraded_reason) {
                res.recommendations = `${res._auto_downgraded_reason}\n${res.recommendations || ''}`.trim();
            }
        }

        // Normalize candidates to unified schema
        res.candidates = normalizeCandidates(res.candidates, idx);

        // Clean common Vietnamese typo if any
        if (typeof res.gri2 === 'string') {
            res.gri2 = res.gri2.replace(/\bchứa\s+hoàn\s+chỉnh\b/gi, 'chưa hoàn chỉnh');
        }

        res._engine = 'HSClassifierV2';
        return res;
    }

    async function discoverAvailableModels(apiKey, doFetch) {
        const now = Date.now();
        if (_discoveredModelsCache.key === apiKey && _discoveredModelsCache.models && (now - _discoveredModelsCache.ts) < 600000) {
            return _discoveredModelsCache.models;
        }
        try {
            const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
            const timer = ctrl ? setTimeout(() => ctrl.abort(), 7000) : null;
            const resp = await doFetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`, {
                method: 'GET',
                signal: ctrl ? ctrl.signal : undefined
            });
            if (timer) clearTimeout(timer);
            if (!resp.ok) return [];
            const data = await resp.json();
            const list = (data && Array.isArray(data.models)) ? data.models : [];
            const usable = list
                .filter(m => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
                .map(m => String(m.name || '').replace(/^models\//, ''))
                .filter(name => /^gemini-/i.test(name) && !/embedding|tts|image|vision|audio|robotics|computer-use|deep-research/i.test(name));
            usable.sort((a, b) => {
                const score = (s) => (
                    /3(?:\.\d+)?-flash(?!-lite)/i.test(s) ? 1 :
                    /2\.5-flash(?!-lite)/i.test(s) ? 2 :
                    /^gemini-flash-latest$/i.test(s) ? 3 :
                    /3(?:\.\d+)?-flash-lite/i.test(s) ? 4 :
                    /2\.5-flash-lite/i.test(s) ? 5 :
                    /^gemini-flash-lite-latest$/i.test(s) ? 6 :
                    /flash/i.test(s) ? 7 :
                    /3(?:\.\d+)?-pro|2\.5-pro|pro-latest/i.test(s) ? 8 : 9
                );
                return score(a) - score(b);
            });
            _discoveredModelsCache = { key: apiKey, models: usable, ts: now };
            return usable;
        } catch (e) {
            return [];
        }
    }

    function orderModelsWithSticky(preferredList, tierKey) {
        const now = Date.now();
        const fresh = [];
        const cooling = [];
        const list = [];
        const sticky = tierKey ? (_stickyModelByTier[tierKey] || '') : '';

        if (sticky && !_dead404Models.has(sticky) && preferredList.includes(sticky)) {
            list.push(sticky);
        }
        for (const m of preferredList) {
            if (!_dead404Models.has(m) && !list.includes(m)) list.push(m);
        }
        for (const m of list) {
            if (_cooldownUntil[m] && _cooldownUntil[m] > now) {
                cooling.push(m);
            } else {
                fresh.push(m);
            }
        }
        // Try non-cooling models first; only touch cooling models as last resort
        return fresh.concat(cooling);
    }

    async function callGeminiJSON(parts, apiKey, models, timeoutMs, fetchImpl, tierKey) {
        const doFetch = fetchImpl || (typeof fetch === 'function' ? fetch : null);
        if (!doFetch) throw new Error('Fetch API không khả dụng');

        let lastErr = null;
        let sawTransientBusy = false;
        let sawRateLimit = false;
        const attempts = [];
        const retry503Models = [];
        const baseList = Array.isArray(models) && models.length > 0 ? models : DEFAULT_MODELS;
        const cachedDiscovered = (_discoveredModelsCache.key === apiKey && Array.isArray(_discoveredModelsCache.models)) ? _discoveredModelsCache.models : [];
        const combinedPreferred = cachedDiscovered.length > 0
            ? [...cachedDiscovered, ...baseList]
            : baseList;
        const orderedBase = orderModelsWithSticky(combinedPreferred, tierKey);
        const tried = new Set();

        const tryModelOnce = async (model) => {
            if (_dead404Models.has(model)) return null;
            const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
            const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
            const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs || 24000) : null;
            try {
                const resp = await doFetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    signal: ctrl ? ctrl.signal : undefined,
                    body: JSON.stringify({
                        contents: [{ parts }],
                        generationConfig: { temperature: 0.0, responseMimeType: 'application/json' }
                    })
                });
                if (timer) clearTimeout(timer);
                if (!resp.ok) {
                    const errTxt = await resp.text().catch(() => '');
                    attempts.push(`${model}: HTTP ${resp.status}`);
                    lastErr = new Error(`HTTP ${resp.status} (${model}): ${errTxt.slice(0, 120)}`);
                    if (resp.status === 400 || resp.status === 403) throw lastErr;
                    if (resp.status === 404) {
                        _dead404Models.add(model);
                        if (_stickyModelByTier.p1 === model) _stickyModelByTier.p1 = '';
                        if (_stickyModelByTier.p2 === model) _stickyModelByTier.p2 = '';
                    }
                    if (resp.status === 503 || resp.status === 429) {
                        sawTransientBusy = true;
                        if (resp.status === 429) sawRateLimit = true;
                        _cooldownUntil[model] = Date.now() + 60000; // 60s cooldown
                        if (resp.status === 503) retry503Models.push(model);
                    }
                    return null;
                }
                const data = await resp.json();
                const txt = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
                const m = txt.match(/\{[\s\S]*\}/);
                if (m) {
                    if (tierKey && _stickyModelByTier.hasOwnProperty(tierKey)) {
                        _stickyModelByTier[tierKey] = model;
                    }
                    delete _cooldownUntil[model];
                    return { parsed: JSON.parse(m[0]), model };
                }
                attempts.push(`${model}: invalid JSON`);
                lastErr = new Error(`Model ${model} không trả về JSON hợp lệ`);
                return null;
            } catch (e) {
                if (timer) clearTimeout(timer);
                lastErr = e;
                if (e && /HTTP 40[03]/.test(String(e.message))) throw e;
                attempts.push(`${model}: ${e && e.name === 'AbortError' ? 'timeout' : (e?.message || 'err')}`);
                return null;
            }
        };

        // Pass A: Try up to 4 priority models (sticky + non-cooling + non-404 first)
        for (const model of orderedBase.slice(0, 4)) {
            if (tried.has(model) || _dead404Models.has(model)) continue;
            tried.add(model);
            const ok = await tryModelOnce(model);
            if (ok) return ok;
        }

        // Pass B: Discover all live models available on this API Key (try up to 6 extra)
        const discovered = await discoverAvailableModels(apiKey, doFetch);
        const orderedDiscovered = orderModelsWithSticky(discovered, tierKey);
        let extraTried = 0;
        for (const model of orderedDiscovered) {
            if (tried.has(model) || _dead404Models.has(model)) continue;
            tried.add(model);
            extraTried++;
            const ok = await tryModelOnce(model);
            if (ok) return ok;
            if (extraTried >= 6) break;
        }

        // Pass C: Quick retry after 1.8s on up to 2 models that returned 503
        for (const retryModel of retry503Models.slice(0, 2)) {
            await new Promise(r => setTimeout(r, 1800));
            const ok = await tryModelOnce(retryModel);
            if (ok) return ok;
        }

        const detail = attempts.length ? ` [Chi tiết: ${attempts.slice(0, 8).join(' | ')}]` : '';
        if (sawTransientBusy) {
            const reason = sawRateLimit && retry503Models.length === 0
                ? 'Hạn mức miễn phí (429 Rate Limit/Quota) của API Key tạm thời đạt giới hạn — vui lòng đợi 30–60 giây rồi bấm "Thử phân tích lại ngay", hoặc đổi sang API Key dự phòng.'
                : 'Máy chủ Google Gemini đang quá tải tạm thời (503/429 High Demand). Khóa API của anh vẫn hợp lệ — vui lòng bấm "Thử phân tích lại ngay" sau vài giây.';
            throw new Error(`${reason}${detail}`);
        }
        throw new Error(`${(lastErr && lastErr.message) ? lastErr.message : 'Tất cả các model Gemini đều không phản hồi'}${detail}`);
    }

    function hashStringFast(str) {
        let h = 2166136261;
        const s = String(str || '');
        for (let i = 0; i < s.length; i++) {
            h ^= s.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return (h >>> 0).toString(36);
    }

    function makeCacheKey(input) {
        if (!input || input.image_b64 || input.doc_b64) return '';
        const docSig = input.doc_text ? `doc:${input.doc_text.length}:${hashStringFast(input.doc_text)}` : '';
        return normalizeText(`${input.name || ''}|${input.model_en || ''}|${input.desc || ''}|${input.specs || ''}|${input.use || ''}|${docSig}`);
    }

    function clearCache() {
        _resultCache.clear();
    }

    function resetApiState() {
        _stickyModelByTier.p1 = '';
        _stickyModelByTier.p2 = '';
        for (const k in _cooldownUntil) delete _cooldownUntil[k];
        _dead404Models.clear();
        _discoveredModelsCache = { key: '', models: null, ts: 0 };
        _resultCache.clear();
    }

    // =========================================================================
    // OFFLINE SAFE ENGINE (100% DATA-DRIVEN BM25 · HARD INVARIANT: LEVEL <= 4)
    // Zero product-specific regexes. Zero 8-digit guessing without AI.
    // =========================================================================
    const OFFLINE_STOPWORDS = new Set([
        'dung', 'de', 'cho', 'trong', 'cua', 'cac', 'va', 'hoac', 'voi', 'bang', 'loai', 'khac',
        'hinh', 'anh', 'san', 'pham', 'hang', 'hoa', 'may', 'thiet', 'bi', 'bo', 'phan', 'phu',
        'tung', 'chi', 'tiet', 'linh', 'kien', 'cong', 'nghiep', 'dan', 'tu', 'dong', 'chuyen',
        'nhap', 'khau', 'model', 'hieu', 'nhan', 'moi', 'cu', 'chieu', 'dai', 'rong', 'cao',
        'duong', 'kinh', 'ngoai', 'theo', 'tieu', 'chuan', 'chinh', 'xac', 'nhung', 'khong',
        'co', 'tuong', 'duoc', 'nhom', 'chuong', 'muc', 'hay', 'khi', 'neu', 'nhu', 'tren',
        'duoi', 'qua', 'den', 'thay', 'the', 'cai', 'chiec', 'cuc', 'mau', 'hang',
        'the', 'for', 'and', 'with', 'used', 'type', 'other', 'others', 'parts', 'part', 'machine',
        'equipment', 'device', 'product', 'item', 'made', 'from', 'of', 'in', 'to', 'by', 'on',
        'or', 'not', 'nor', 'than', 'more', 'less', 'whether', 'including', 'excluding', 'etc'
    ]);

    function tokenizeOffline(str) {
        const raw = normalizeText(str)
            .replace(/[^a-z0-9\s]/g, ' ')
            .split(/\s+/)
            .filter(w => w.length >= 2 && !/^\d+$/.test(w));
        const unigrams = [];
        const bigrams = [];
        for (let i = 0; i < raw.length; i++) {
            const w = raw[i];
            if (!OFFLINE_STOPWORDS.has(w)) unigrams.push(w);
            if (i + 1 < raw.length) {
                const w2 = raw[i + 1];
                if (!(OFFLINE_STOPWORDS.has(w) && OFFLINE_STOPWORDS.has(w2))) {
                    bigrams.push(`${w}_${w2}`);
                }
            }
        }
        return { unigrams, bigrams };
    }

    let _bm25Cache = null;

    function buildOfflineBM25Index(env) {
        const hsDb = Array.isArray(env.HS_DATABASE) ? env.HS_DATABASE : [];
        const wcoMap = env.WCO_NOTES_DATA || {};
        const rulings = Array.isArray(env.CUSTOMS_RULINGS_DATABASE) ? env.CUSTOMS_RULINGS_DATABASE : [];
        const sig = `${hsDb.length}|${Object.keys(wcoMap).length}|${rulings.length}`;
        if (_bm25Cache && _bm25Cache.sig === sig) return _bm25Cache;

        const idx = buildTariffIndex(hsDb);
        const heads = Object.keys(idx.byHead4).filter(h => h.length === 4 && !h.startsWith('98'));

        const rulingsByH4 = {};
        for (let i = 0; i < rulings.length; i++) {
            const r = rulings[i];
            const h4 = String(r.hs || r.hs_code || '').replace(/\D/g, '').slice(0, 4);
            if (h4.length === 4) {
                if (!rulingsByH4[h4]) rulingsByH4[h4] = [];
                rulingsByH4[h4].push(`${r.name || r.product_name || ''} ${r.desc || ''}`);
            }
        }

        const postings = Object.create(null);
        const docLen = Object.create(null);
        let totalLen = 0;

        const addWeightedTokens = (tfMap, str, weight) => {
            if (!str) return;
            const { unigrams, bigrams } = tokenizeOffline(str);
            for (let i = 0; i < unigrams.length; i++) {
                const t = unigrams[i];
                tfMap[t] = (tfMap[t] || 0) + weight;
            }
            for (let i = 0; i < bigrams.length; i++) {
                const bg = bigrams[i];
                tfMap[bg] = (tfMap[bg] || 0) + weight * 2.2;
            }
        };

        for (let i = 0; i < heads.length; i++) {
            const h4 = heads[i];
            const rows = idx.byHead4[h4] || [];
            const tfMap = Object.create(null);

            const headRow = rows.find(r => String(r.c || '').replace(/\D/g, '').length === 4) || rows[0];
            if (headRow) {
                addWeightedTokens(tfMap, `${headRow.vn || ''} ${headRow.en || ''}`, 3.0);
            }

            const childSeen = new Set();
            let childBuf = '';
            for (let j = 0; j < rows.length && childBuf.length < 2400; j++) {
                const r = rows[j];
                const key = `${r.vn || ''}|${r.en || ''}`;
                if (childSeen.has(key)) continue;
                childSeen.add(key);
                childBuf += ` ${r.vn || ''} ${r.en || ''}`;
            }
            addWeightedTokens(tfMap, childBuf, 1.3);

            const wcoNote = wcoMap[h4];
            if (wcoNote && wcoNote.official_note) {
                addWeightedTokens(tfMap, String(wcoNote.official_note).slice(0, 1800), 0.7);
            }

            if (rulingsByH4[h4]) {
                addWeightedTokens(tfMap, rulingsByH4[h4].slice(0, 8).join(' '), 1.1);
            }

            const terms = Object.keys(tfMap);
            let len = 0;
            for (let k = 0; k < terms.length; k++) {
                const t = terms[k];
                const tf = tfMap[t];
                len += tf;
                if (!postings[t]) postings[t] = [];
                postings[t].push({ h4, tf });
            }
            docLen[h4] = len || 1;
            totalLen += docLen[h4];
        }

        const N = heads.length || 1;
        const avgdl = totalLen / N;
        _bm25Cache = { sig, N, avgdl, postings, docLen };
        return _bm25Cache;
    }

    function classifyOfflineSafe(input, env) {
        const safeEnv = env || (typeof window !== 'undefined' ? window : globalThis);
        const idx = buildTariffIndex(safeEnv.HS_DATABASE || []);
        const bm25 = buildOfflineBM25Index(safeEnv);

        // Query terms with GRI-1 field priority: Ô 1 (name/model) >> Ô 2 (desc/specs) >> Ô 3 (use)
        const qWeights = Object.create(null);
        const qIsBigram = Object.create(null);
        const addQueryField = (str, w) => {
            if (!str) return;
            const { unigrams, bigrams } = tokenizeOffline(str);
            for (let i = 0; i < unigrams.length; i++) {
                const t = unigrams[i];
                qWeights[t] = Math.max(qWeights[t] || 0, w);
            }
            for (let i = 0; i < bigrams.length; i++) {
                const bg = bigrams[i];
                qWeights[bg] = Math.max(qWeights[bg] || 0, w * 2.4);
                qIsBigram[bg] = true;
            }
        };

        addQueryField(`${input.name || ''} ${input.model_en || ''}`, 3.0);
        const specsStr = (input.desc && input.specs && input.desc !== input.specs)
            ? `${input.desc} ${input.specs}` : (input.specs || input.desc || '');
        addQueryField(specsStr, 1.0);
        addQueryField(input.use || '', 0.3);
        if (input.doc_text) {
            addQueryField(String(input.doc_text).slice(0, 2000), 0.6);
        }

        const qTerms = Object.keys(qWeights);
        if (qTerms.length === 0) {
            return buildInsufficientResult(
                'Chế độ Cục bộ chưa đủ dữ kiện để khoanh vùng Nhóm 4 số',
                'Vui lòng nhập tên hàng hóa cụ thể hơn (tên thương mại, chất liệu, công dụng) hoặc kích hoạt Google Gemini API Key miễn phí để AI phân tích sâu 6 bước GRI.',
                ['Tên gọi kỹ thuật chính xác (tiếng Việt/tiếng Anh)', 'Vật liệu cấu tạo chính & công năng sử dụng', 'Hoặc nhập Google Gemini API Key để AI chốt mã 8 số']
            );
        }

        // BM25 scoring across all 4-digit headings
        const k1 = 1.2;
        const b = 0.65;
        const scores = Object.create(null);
        const matchStats = Object.create(null);

        for (let i = 0; i < qTerms.length; i++) {
            const term = qTerms[i];
            const plist = bm25.postings[term];
            if (!plist || plist.length === 0) continue;
            const df = plist.length;
            const idf = Math.log(1 + (bm25.N - df + 0.5) / (df + 0.5));
            if (df > bm25.N * 0.35 && !qIsBigram[term]) continue;
            const qw = qWeights[term];

            for (let j = 0; j < plist.length; j++) {
                const { h4, tf } = plist[j];
                const dl = bm25.docLen[h4] || bm25.avgdl;
                const s = qw * idf * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (dl / bm25.avgdl))));
                scores[h4] = (scores[h4] || 0) + s;
                if (!matchStats[h4]) matchStats[h4] = { bgHits: 0, rareUniHits: 0, nameHits: 0 };
                if (qIsBigram[term]) matchStats[h4].bgHits++;
                else if (idf >= 2.2) matchStats[h4].rareUniHits++;
                if (qw >= 2.5) matchStats[h4].nameHits++;
            }
        }

        const ranked = Object.keys(scores)
            .map(h4 => ({
                h4,
                score: scores[h4],
                bgHits: matchStats[h4].bgHits,
                rareUniHits: matchStats[h4].rareUniHits,
                nameHits: matchStats[h4].nameHits
            }))
            .sort((a, b) => b.score - a.score);

        const top = ranked[0];
        const confident = top
            && top.score >= 8.0
            && (top.bgHits >= 1 || top.rareUniHits >= 2)
            && top.nameHits >= 1;

        if (!confident) {
            return buildInsufficientResult(
                'Chế độ Cục bộ chưa đủ cơ sở khoanh vùng Nhóm 4 số an toàn',
                'Ở Chế độ Cục bộ (không dùng API Key), hệ thống tra cứu thuần dữ liệu Biểu thuế 2026 & Chú giải WCO 2022 và tuyệt đối không đoán mò. Anh vui lòng mô tả rõ tên kỹ thuật + vật liệu + công dụng hơn, hoặc nhập Google Gemini API Key miễn phí để AI phân tích toàn diện 6 bước GRI.',
                ['Tên gọi kỹ thuật chính xác (tiếng Việt/tiếng Anh)', 'Vật liệu cấu tạo chính & thông số định lượng', 'Hoặc nhập Google Gemini API Key (miễn phí) để AI phân tích 6 bước GRI và chốt mã 8 số']
            );
        }

        // Top 1–3 candidate 4-digit headings (HARD INVARIANT: offline NEVER outputs 6-digit or 8-digit!)
        const top3 = ranked.slice(0, 3).filter((c, i) => i === 0 || c.score >= top.score * 0.35);
        const matchedHead = top.h4;
        const competing = top3.slice(1).map(c => ({
            code: formatHS(c.h4),
            desc: idx.headTitles[c.h4] || `Nhóm ${formatHS(c.h4)}`,
            reason: `Nhóm ứng viên cận kề theo điểm tương đồng Biểu thuế 2026 & WCO 2022 (độ liên quan ${Math.round((c.score / top.score) * 100)}%).`
        }));

        const wcoMap = safeEnv.WCO_NOTES_DATA || {};
        const wcoNote = wcoMap[matchedHead];
        const wcoText = wcoNote && wcoNote.official_note
            ? String(wcoNote.official_note).slice(0, 1400)
            : `Đối chiếu Chú giải HS 2022 WCO (CV 1810/TCHQ-TXNK & HQKV8) cho Nhóm ${formatHS(matchedHead)}: ${idx.headTitles[matchedHead] || ''}.`;

        const rawRes = {
            is_insufficient_info: false,
            decision_level: 4,
            clean_code: matchedHead,
            hs_code: formatHS(matchedHead),
            decl_name: input.name || 'Hàng hóa nhập khẩu',
            step1_tech_review: {
                trade_name: input.name || '—',
                material: input.specs || input.desc || 'Theo mô tả hồ sơ',
                dimensions_specs: input.specs || 'Chưa nêu chi tiết',
                function_transmission: input.use || 'Theo mô tả hồ sơ'
            },
            gri1: `Chế độ Cục bộ (BM25 thuần dữ liệu Biểu thuế XNK 2026 & WCO 2022) khoanh vùng ứng viên hàng đầu tại Nhóm ${formatHS(matchedHead)}: ${idx.headTitles[matchedHead] || ''}.`,
            gri2: 'Vui lòng đối chiếu trạng thái hoàn chỉnh/tháo rời theo Chú giải WCO (hoặc bật Gemini API Key để AI thẩm định tự động).',
            gri3: competing.length > 0
                ? `Hệ thống ghi nhận thêm ${competing.length} nhóm cận kề (${competing.map(c => c.code).join(', ')}) để anh đối chiếu loại trừ theo GRI 1 & GRI 3.`
                : 'Không có nhóm cạnh tranh sát điểm khác trong tra cứu cục bộ.',
            gri4: 'Không áp dụng.',
            gri5: 'Bao bì thông thường đi kèm hàng hóa phân loại cùng hàng hóa theo Quy tắc 5(b).',
            gri6: `Chế độ Cục bộ dừng bắt buộc ở Nhóm 4 số (${formatHS(matchedHead)}) theo nguyên tắc Zero-Guessing (cấm tự đoán mã 8 số khi không có AI). Anh xem bảng toàn bộ các dòng 8 số thật của Biểu thuế 2026 bên dưới để tự chọn, hoặc nhập Gemini API Key miễn phí để AI phân tích GRI 6 và chốt mã 8 số.`,
            explanatory_notes: wcoText,
            exclusions: competing.length > 0
                ? `Cần đối chiếu ranh giới loại trừ giữa Nhóm ${formatHS(matchedHead)} với các nhóm cận kề: ${competing.map(c => `${c.code} (${c.desc})`).join('; ')}.`
                : `Đã nạp Chú giải WCO 2022 cho Nhóm ${formatHS(matchedHead)}. Khuyến nghị kích hoạt Gemini API Key để AI phân tích loại trừ đa nhóm chuyên sâu.`,
            competing_candidates: competing,
            missing_criteria: [
                'Chế độ Cục bộ chỉ khoanh vùng tối đa Nhóm 4 số (không tự đoán 8 số)',
                'Đối chiếu bảng phân nhánh 8 số Biểu thuế 2026 bên dưới theo thông số thực tế, hoặc nhập Gemini API Key (miễn phí) để AI chốt mã 8 số chuẩn GRI 1–6'
            ],
            recommendations: 'Sử dụng bảng cây Biểu thuế 2026 bên dưới để chọn đúng mã 8 số theo hồ sơ thực tế, hoặc nhập Google Gemini API Key miễn phí để AI phân tích chuyên sâu 6 bước GRI.'
        };

        const audited = postAuditResult(rawRes, input, safeEnv, top3.map(c => c.h4));
        if (audited.decision_level > 4) {
            audited.decision_level = 4;
            audited.clean_code = matchedHead;
            audited.hs_code = formatHS(matchedHead);
        }
        audited._mode = 'offline_safe';
        audited._model = 'Chế độ Cục bộ · BM25 Thuần dữ liệu (Tối đa 4 số)';
        audited._discovered_headings = top3.map(c => c.h4);
        audited._top_candidates = top3.map(c => ({ h4: c.h4, score: Math.round(c.score * 10) / 10, title: idx.headTitles[c.h4] || '' }));
        return audited;
    }

    /**
     * Main Entry Point: classify(input, options)
     * - input: { name, desc, use, specs, model_en, image_b64, doc_b64, doc_name, doc_text }
     * - options: { apiKey, models, env, fetchImpl, noCache, forceOffline, onProgress }
     */
    async function classify(input, options) {
        const opts = options || {};
        const env = opts.env || (typeof window !== 'undefined' ? window : globalThis);
        const apiKey = String(opts.apiKey || '').trim();
        const onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : () => {};

        // Tier 0: Deterministic Pre-Gate (0 API calls)
        const pre = checkDeterministicPreGate(input || {});
        if (pre.blocked) return pre.result;

        // Offline Safe Mode when no API Key is configured (or explicitly requested)
        if (opts.forceOffline || !apiKey || apiKey.length <= 15) {
            onProgress('Đang tra cứu Chế độ Cục bộ (Biểu thuế XNK 2026 & Chú giải WCO 2022)...');
            return classifyOfflineSafe(input || {}, env);
        }

        // Session LRU Cache check (0ms, 0 API calls)
        const cacheKey = !opts.noCache ? makeCacheKey(input) : '';
        if (cacheKey && _resultCache.has(cacheKey)) {
            const cached = Object.assign({}, _resultCache.get(cacheKey), { _from_cache: true });
            return cached;
        }

        // Tier 1 (Pass 1): Information Gate + Hybrid Heading Discovery (Pass 1 LLM + BM25 Data-Driven Top-2 -> up to 4 headings)
        onProgress('Tầng 1/4: Đang thẩm định dữ kiện & khoanh vùng Nhóm 4 số (LLM + BM25 Biểu thuế 2026)...');
        const p1Parts = buildMultimodalParts(buildPass1Prompt(input), input);
        const p1Models = opts.models || PASS1_MODELS;
        const p1 = await callGeminiJSON(p1Parts, apiKey, p1Models, 18000, opts.fetchImpl, 'p1');
        const p1Obj = p1.parsed || {};

        if (p1Obj.is_insufficient) {
            return buildInsufficientResult(
                'Chưa đủ dữ kiện kỹ thuật để xác định Nhóm HS (Tầng 1)',
                p1Obj.brief_reason || 'Thông tin mô tả hàng hóa chưa đủ để khoanh vùng Nhóm 4 số theo Quy tắc 1 (GRI 1).',
                p1Obj.missing_criteria
            );
        }

        const idx = buildTariffIndex(env.HS_DATABASE || []);
        const hasDb = Object.keys(idx.byHead4).length > 0;
        const llmHeads = (Array.isArray(p1Obj.headings) ? p1Obj.headings : [])
            .map(h => String(h).replace(/\D/g, '').substring(0, 4))
            .filter((h, i, arr) => h.length === 4 && !h.startsWith('98') && arr.indexOf(h) === i && (!hasDb || idx.byHead4[h]));

        // Fuse pure data-driven BM25 top-2 headings (0ms, zero product rules) when text is present so Pass 1 never misses an official tariff heading!
        const hasTextForBm25 = Boolean((input && (input.name || input.desc || input.specs || input.use || input.doc_text || '').trim()));
        const bm25Heads = [];
        if (hasDb && hasTextForBm25) {
            try {
                const offlineProbe = classifyOfflineSafe(input || {}, env);
                if (offlineProbe && !offlineProbe.is_insufficient_info && Array.isArray(offlineProbe._discovered_headings)) {
                    for (const bh of offlineProbe._discovered_headings.slice(0, 2)) {
                        if (bh && bh.length === 4 && !bh.startsWith('98') && idx.byHead4[bh] && !llmHeads.includes(bh) && !bm25Heads.includes(bh)) {
                            bm25Heads.push(bh);
                        }
                    }
                }
            } catch (_) {}
        }
        // Keep up to 5 unique headings (LLM top 3 + BM25 top 2)
        const discoveredHeads = llmHeads.slice(0, 3).concat(bm25Heads).slice(0, 5);

        if (discoveredHeads.length === 0) {
            return buildInsufficientResult(
                'Không khoanh vùng được Nhóm 4 số hợp lệ trong Biểu thuế 2026',
                p1Obj.brief_reason || 'Vui lòng mô tả rõ bản chất vật liệu, cấu tạo và công năng cụ thể của sản phẩm.',
                p1Obj.missing_criteria
            );
        }

        // Tier 2: Preload 100% full verbatim WCO 2022 chapter JSONs + inject full Section/Chapter/Heading Notes + Full VN Tariff Tree + Relevant Rulings
        onProgress(`Tầng 2/4: Đang nạp 100% Chú giải WCO 2022 nguyên văn & Biểu thuế cho Nhóm ${discoveredHeads.join(', ')}...`);
        await preloadFullWcoForHeadings(discoveredHeads, env, opts.fetchImpl);
        const legalCtx = buildLegalContext(discoveredHeads, env, input);

        // Tier 3 (Pass 2): 6-Step Legal Classification & GRI-6 Sibling Evaluation (full gemini-2.5-flash priority, isolated sticky tier)
        onProgress('Tầng 3/4: Đang lập luận 6 bước GRI 1–6 & đối chiếu cùng cấp gạch nối...');
        const p2Parts = buildMultimodalParts(buildPass2Prompt(input, legalCtx), input);
        const p2Models = opts.models || PASS2_MODELS;
        const p2 = await callGeminiJSON(p2Parts, apiKey, p2Models, 28000, opts.fetchImpl, 'p2');

        // Tier 4: Deterministic Post-Audit (Scope + Zero-Guessing Downgrade + Official Tax Hydration)
        onProgress('Tầng 4/4: Đang thẩm định ngược Biểu thuế 2026 & khóa Zero-Guessing...');
        const finalRes = postAuditResult(p2.parsed, input, env, discoveredHeads);
        finalRes._model = p2.model;
        finalRes._pass1_model = p1.model;
        finalRes._discovered_headings = discoveredHeads;

        if (cacheKey) {
            if (_resultCache.size >= MAX_CACHE_ENTRIES) {
                const firstKey = _resultCache.keys().next().value;
                _resultCache.delete(firstKey);
            }
            _resultCache.set(cacheKey, finalRes);
        }

        return finalRes;
    }

    return {
        DEFAULT_MODELS,
        PASS1_MODELS,
        PASS2_MODELS,
        buildTariffIndex,
        normalizeText,
        formatHS,
        checkDeterministicPreGate,
        buildLegalContext,
        buildPass1Prompt,
        buildPass2Prompt,
        postAuditResult,
        classifyOfflineSafe,
        preloadFullWcoForHeadings,
        clearCache,
        resetApiState,
        classify
    };
});
