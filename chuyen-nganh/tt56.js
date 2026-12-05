/* =====================================================================
 * TAB "⚙️ Nhập Khẩu Máy Cũ" — Tra cứu Thông tư 56/2026/TT-BKHCN
 * - Chuẩn Skill /web v1.2.1: Không viền khung, rõ chữ ISO 14-15px, Infographic, chống chói mắt
 * - Kiểm tra nhanh Mã HS + Năm SX (tự đối chiếu Phụ lục I & TT 63 Cấm NK)
 * - 3 sub-tab tinh gọn: Phụ lục I (16 nhóm HS) | Tiêu chí & Miễn áp dụng | Quy trình Hải quan
 * ===================================================================== */
(function () {
    'use strict';

    const APPENDIX_I = [
        { tt: '1.1',  field: 'Cơ khí',          hs: '84.20',              prefixes: ['8420'],             maxAge: 20, name: 'Các loại máy cán là hoặc máy cán ép phẳng kiểu trục lăn khác, trừ các loại máy dùng để cán, ép kim loại hoặc thủy tinh, và các loại trục cán của chúng.' },
        { tt: '1.2',  field: 'Cơ khí',          hs: '84.54',              prefixes: ['8454'],             maxAge: 20, name: 'Lò thổi, nồi rót, khuôn đúc thỏi và máy đúc, dùng trong luyện kim hoặc đúc kim loại.' },
        { tt: '1.3',  field: 'Cơ khí',          hs: '84.55',              prefixes: ['8455'],             maxAge: 20, name: 'Máy cán kim loại và trục cán của nó.' },
        { tt: '1.4',  field: 'Cơ khí',          hs: '84.56',              prefixes: ['8456'],             maxAge: 20, name: 'Máy công cụ gia công bóc tách vật liệu bằng tia laser, tia sáng, phô-tông, siêu âm, phóng điện, điện hóa, chùm điện tử, chùm i-on, plasma hồ quang; máy cắt tia nước.' },
        { tt: '1.5',  field: 'Cơ khí',          hs: '84.57',              prefixes: ['8457'],             maxAge: 20, name: 'Trung tâm gia công, máy kết cấu nguyên khối (một vị trí gia công) và máy gia công chuyển dịch đa vị trí để gia công kim loại.' },
        { tt: '1.6',  field: 'Cơ khí',          hs: '84.58',              prefixes: ['8458'],             maxAge: 20, name: 'Máy tiện (kể cả trung tâm gia công tiện) để bóc tách kim loại.' },
        { tt: '1.7',  field: 'Cơ khí',          hs: '84.59',              prefixes: ['8459'],             maxAge: 20, name: 'Máy công cụ dùng để khoan, doa, phay, ren hoặc ta rô bằng phương pháp bóc tách kim loại (trừ nhóm 84.58).' },
        { tt: '1.8',  field: 'Cơ khí',          hs: '84.60',              prefixes: ['8460'],             maxAge: 20, name: 'Máy công cụ dùng để mài bavia, mài sắc, mài nhẵn, mài khôn, mài rà, đánh bóng gia công hoàn thiện kim loại hoặc gốm kim loại (trừ nhóm 84.61).' },
        { tt: '1.9',  field: 'Cơ khí',          hs: '84.61',              prefixes: ['8461'],             maxAge: 20, name: 'Máy bào, máy bào ngang, máy xọc, máy chuốt, máy cắt/mài bánh răng, máy cưa, máy cắt đứt và máy công cụ bóc tách kim loại khác.' },
        { tt: '1.10', field: 'Cơ khí',          hs: '84.62',              prefixes: ['8462'],             maxAge: 20, name: 'Máy công cụ (kể cả máy ép) gia công kim loại bằng rèn, gò, dập khuôn, uốn, gấp, kéo thẳng, dát phẳng, cắt xén, đột dập, cắt rãnh.' },
        { tt: '1.11', field: 'Cơ khí',          hs: '84.63',              prefixes: ['8463'],             maxAge: 20, name: 'Máy công cụ khác để gia công kim loại hoặc gốm kim loại, không cần bóc tách vật liệu.' },
        { tt: '1.12', field: 'Cơ khí',          hs: '84.79',              prefixes: ['8479'],             maxAge: 20, name: 'Máy và thiết bị cơ khí có chức năng riêng biệt, chưa được chi tiết hoặc ghi ở nơi khác thuộc Chương 84.' },
        { tt: '2.1',  field: 'Chế biến gỗ',     hs: '8419.35',            prefixes: ['841935'],           maxAge: 15, name: 'Thiết bị sấy loại khác, dùng cho gỗ, bột giấy, giấy hoặc bìa.' },
        { tt: '2.2',  field: 'Chế biến gỗ',     hs: '84.65',              prefixes: ['8465'],             maxAge: 20, name: 'Máy công cụ (đóng đinh, đóng ghim, dán, lắp ráp...) dùng để gia công gỗ, lie, xương, cao su cứng, plastic cứng.' },
        { tt: '2.3',  field: 'Chế biến gỗ',     hs: '8479.30.00',         prefixes: ['84793000'],         maxAge: 20, name: 'Máy ép sản xuất tấm, ván ép từ xơ sợi hoặc dăm gỗ và các loại máy khác dùng để xử lý gỗ hoặc lie.' },
        { tt: '3.1',  field: 'Giấy & Bột giấy', hs: '84.39; 84.40; 84.41', prefixes: ['8439', '8440', '8441'], maxAge: 20, name: 'Máy và thiết bị cơ khí ngành sản xuất giấy và bột giấy (nhóm 84.39, 84.40, 84.41).' }
    ];

    const FIELD_PILL = {
        'Cơ khí':          'text-indigo-800 bg-indigo-50 border-indigo-200 dark:text-indigo-300 dark:bg-indigo-950/50 dark:border-indigo-800',
        'Chế biến gỗ':     'text-amber-800 bg-amber-50 border-amber-200 dark:text-amber-300 dark:bg-amber-950/50 dark:border-amber-800',
        'Giấy & Bột giấy': 'text-emerald-800 bg-emerald-50 border-emerald-200 dark:text-emerald-300 dark:bg-emerald-950/50 dark:border-emerald-800'
    };

    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const noTone = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
    const cleanHS = s => String(s || '').replace(/[^0-9]/g, '');

    let tt56Mode = false;
    let activeSubTab = 'appendix1'; // 'appendix1' | 'criteria' | 'customs'
    let fieldFilter = 'ALL';
    let query = '';

    const style = document.createElement('style');
    style.textContent = `
        body.tt56-mode #layout-dual-view, body.tt56-mode #layout-cards-view,
        body.tt56-mode #layout-table-view, body.tt56-mode #empty-state { display: none !important; }
        .tt56-subtab { position: relative; padding: 7px 2px; font-weight: 800; font-size: 14px; color: #475569; transition: color .15s; cursor: pointer; background: transparent; border: none; }
        html.dark .tt56-subtab { color: #94a3b8; }
        .tt56-subtab.active { color: #4c1d95; }
        html.dark .tt56-subtab.active { color: #c4b5fd; }
        .tt56-subtab::after { content: ''; position: absolute; left: 0; right: 0; bottom: -1px; height: 3px; border-radius: 999px; background: transparent; transform: scaleX(0); transition: transform .2s, background .2s; }
        .tt56-subtab.active::after { background: linear-gradient(90deg, #4c1d95, #7c3aed); transform: scaleX(1); }
        html.dark .tt56-subtab.active::after { background: linear-gradient(90deg, #a78bfa, #c4b5fd); }
    `;
    document.head.appendChild(style);

    function ensureContainer() {
        let el = document.getElementById('layout-tt56-view');
        if (!el) {
            el = document.createElement('div');
            el.id = 'layout-tt56-view';
            el.className = 'hidden';
            (document.querySelector('main') || document.body).appendChild(el);
        }
        return el;
    }

    function matchAppendixI(hsDigits) {
        if (!hsDigits || hsDigits.length < 4) return null;
        let best = null, bestLen = 0;
        for (const item of APPENDIX_I) {
            for (const pref of item.prefixes) {
                if (hsDigits.startsWith(pref) && pref.length > bestLen) {
                    best = item; bestLen = pref.length;
                }
            }
        }
        return best;
    }

    function checkProhibitedTT63(hsDigits) {
        if (!hsDigits || hsDigits.length < 4 || typeof KTCN_DATA === 'undefined') return null;
        return KTCN_DATA.find(x => (x.doc || '').includes('63/2026') && (x.hs_clean || '').startsWith(hsDigits.slice(0, Math.min(8, hsDigits.length))));
    }

    function evaluateAge() {
        const box = document.getElementById('tt56-verdict');
        if (!box) return;
        const rawHs = (document.getElementById('search-input')?.value || '').trim();
        const mfgYear = parseInt(document.getElementById('tt56-year')?.value, 10);
        const impYear = parseInt(document.getElementById('tt56-imp-year')?.value, 10) || 2026;

        query = rawHs;
        if (activeSubTab === 'appendix1') renderSubContent();

        const digits = cleanHS(rawHs);
        if (!digits && isNaN(mfgYear)) {
            box.className = 'hidden';
            box.innerHTML = '';
            return;
        }

        box.className = 'p-3 rounded-xl border text-sm space-y-1 transition';

        const proh = checkProhibitedTT63(digits);
        if (proh) {
            box.className += ' bg-slate-900 text-white border-rose-700';
            box.innerHTML = `
                <div class="font-extrabold text-rose-400 text-[15px]">⛔ CẢNH BÁO: MÃ HS ${esc(proh.hs)} THUỘC DANH MỤC CNTT CŨ CẤM NHẬP KHẨU (TT 63/2026/TT-BKHCN)</div>
                <div class="text-slate-200 font-medium">${esc(proh.name)} — Cấm nhập khẩu thương mại, không áp dụng TT 56/2026.</div>`;
            return;
        }

        const appMatch = matchAppendixI(digits);
        const isCh8485 = digits.length >= 2 && (digits.startsWith('84') || digits.startsWith('85'));
        const maxAge = appMatch ? appMatch.maxAge : 10;

        if (digits.length >= 2 && !isCh8485) {
            box.className += ' bg-sky-50/90 dark:bg-sky-950/50 border-sky-300 dark:border-sky-800 text-slate-950 dark:text-slate-100';
            box.innerHTML = `
                <div class="font-extrabold text-sky-900 dark:text-sky-300 text-[15px]">ℹ️ MÃ HS CHƯƠNG ${esc(digits.slice(0, 2))} — NGOÀI PHẠM VI CHƯƠNG 84 &amp; 85</div>
                <div class="font-semibold">TT 56/2026/TT-BKHCN chỉ áp dụng cho máy móc, thiết bị thuộc <b>Chương 84 &amp; Chương 85</b>.</div>`;
            return;
        }

        const scopeLine = appMatch
            ? `Phụ lục I — Mục ${appMatch.tt} (${appMatch.field}, HS ${appMatch.hs}) → Hạn mức tối đa: <b>≤ ${maxAge} năm</b>.`
            : `Mức chuẩn Khoản 1 Điều 6 (Chương 84/85 ngoài Phụ lục I) → Hạn mức tối đa: <b>≤ 10 năm</b>.`;

        if (isNaN(mfgYear) || mfgYear < 1950 || mfgYear > impYear + 1) {
            box.className += ' bg-indigo-50/90 dark:bg-indigo-950/50 border-indigo-300 dark:border-indigo-800 text-slate-950 dark:text-slate-100';
            box.innerHTML = `
                <div class="font-extrabold text-indigo-900 dark:text-indigo-300 text-[15px]">⚙️ Hạn mức tuổi thiết bị: ≤ ${maxAge} năm</div>
                <div class="font-semibold">${scopeLine} Nhập thêm <b>Năm SX</b> để tính ngay tuổi thiết bị <code>X = ${impYear} - Năm SX</code>.</div>`;
            return;
        }

        const age = impYear - mfgYear;
        if (age <= maxAge) {
            box.className += ' bg-emerald-50/90 dark:bg-emerald-950/50 border-emerald-400/80 dark:border-emerald-800 text-slate-950 dark:text-slate-100';
            box.innerHTML = `
                <div class="font-extrabold text-emerald-800 dark:text-emerald-300 text-[15px]">🟢 ĐẠT TUỔI THIẾT BỊ: ${age} năm ≤ ${maxAge} năm (X = ${impYear} - ${mfgYear})</div>
                <div class="font-semibold">${scopeLine} • <b>Thủ tục (Điều 9):</b> GCN ĐKDN + Xác nhận NSX (HPHLS) hoặc Chứng thư giám định (được đưa về bảo quản, nộp trong <b>30 ngày</b>).</div>`;
        } else {
            box.className += ' bg-rose-50/90 dark:bg-rose-950/50 border-rose-400/80 dark:border-rose-800 text-slate-950 dark:text-slate-100';
            box.innerHTML = `
                <div class="font-extrabold text-rose-700 dark:text-rose-300 text-[15px]">🔴 VƯỢT TUỔI THIẾT BỊ: ${age} năm &gt; ${maxAge} năm (X = ${impYear} - ${mfgYear})</div>
                <div class="font-semibold">${scopeLine} • <b>Hướng xử lý (Điều 10):</b> Xin văn bản chấp thuận của <b>Bộ KH&amp;CN</b> (yêu cầu công suất còn lại <b>≥ 85%</b>, kèm Mẫu số 05 + Chứng thư giám định).</div>`;
        }
    }

    function renderShell() {
        const el = ensureContainer();
        el.innerHTML = `
        <div class="flex flex-col gap-2.5">
            <!-- Thanh kiểm tra tuổi thiết bị gọn 1 hàng (dùng chung 1 ô tìm kiếm #search-input duy nhất phía trên) -->
            <div class="flex items-center justify-between gap-2 flex-wrap">
                <div class="flex items-center gap-2 flex-wrap">
                    <span class="text-xs font-extrabold text-indigo-900 dark:text-indigo-300 uppercase tracking-wider whitespace-nowrap">⚙️ Kiểm tra tuổi TT 56:</span>
                    <div class="flex items-center gap-1.5 shrink-0">
                        <span class="text-xs font-extrabold text-slate-700 dark:text-slate-300 whitespace-nowrap">Năm SX:</span>
                        <input id="tt56-year" type="number" min="1970" max="2026" placeholder="2012" class="float-input w-20 px-2 py-1 rounded-lg text-sm font-mono font-bold text-slate-950 dark:text-white placeholder-slate-500 transition text-center">
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                        <span class="text-xs font-extrabold text-slate-700 dark:text-slate-300 whitespace-nowrap">Năm NK:</span>
                        <input id="tt56-imp-year" type="number" min="2026" max="2035" value="2026" class="float-input w-20 px-2 py-1 rounded-lg text-sm font-mono font-bold text-slate-950 dark:text-white transition text-center">
                    </div>
                    <button id="tt56-clear" class="px-2.5 py-1 rounded-lg text-xs font-bold text-slate-800 dark:text-slate-200 bg-slate-200/80 hover:bg-slate-300/80 dark:bg-slate-800 dark:hover:bg-slate-700 transition shrink-0">Xóa</button>
                    <div class="hidden lg:flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
                        <span>Thử nhanh:</span>
                        <button data-demo="8458.11.00|2010" class="tt56-demo px-2 py-0.5 rounded-md bg-slate-200/70 hover:bg-indigo-100 dark:bg-slate-800 dark:hover:bg-indigo-950/60 font-mono font-bold text-indigo-800 dark:text-indigo-300 transition">8458 • 2010</button>
                        <button data-demo="8419.35|2010" class="tt56-demo px-2 py-0.5 rounded-md bg-slate-200/70 hover:bg-indigo-100 dark:bg-slate-800 dark:hover:bg-indigo-950/60 font-mono font-bold text-indigo-800 dark:text-indigo-300 transition">8419.35 • 2010</button>
                        <button data-demo="8501.52|2018" class="tt56-demo px-2 py-0.5 rounded-md bg-slate-200/70 hover:bg-indigo-100 dark:bg-slate-800 dark:hover:bg-indigo-950/60 font-mono font-bold text-indigo-800 dark:text-indigo-300 transition">8501 • 2018</button>
                    </div>
                </div>
            </div>

            <!-- Khung Phán Quyết Tự Động -->
            <div id="tt56-verdict" class="hidden"></div>

            <!-- 3 Sub-tab chữ nổi gạch chân tinh gọn chuẩn Skill /web -->
            <div class="flex items-center justify-between gap-3 border-b border-slate-400/35 dark:border-slate-700/60 flex-wrap">
                <div class="flex items-center gap-5 overflow-x-auto no-scrollbar">
                    <button data-sub="appendix1" class="tt56-subtab active shrink-0">📋 Phụ lục I: Tuổi 15–20 năm (16 nhóm HS)</button>
                    <button data-sub="criteria"  class="tt56-subtab shrink-0">⚖️ Tiêu chí &amp; Miễn áp dụng (Đ1, Đ5, Đ6)</button>
                    <button data-sub="customs"   class="tt56-subtab shrink-0">🛂 Hồ sơ &amp; Quy trình Hải quan (Đ7 – Đ10)</button>
                </div>
                <span class="hidden md:inline text-xs font-bold text-slate-700 dark:text-slate-300 pb-1">
                    TT 56/2026/TT-BKHCN • Hiệu lực 05/09/2026
                </span>
            </div>

            <!-- Nội dung Sub-tab -->
            <div id="tt56-content" class="overflow-y-auto docs-scroll pb-2" style="max-height: calc(100vh - 270px); min-height: 400px;"></div>
        </div>`;

        document.getElementById('tt56-year').addEventListener('input', evaluateAge);
        document.getElementById('tt56-imp-year').addEventListener('input', evaluateAge);
        document.getElementById('tt56-clear').addEventListener('click', () => {
            const mainInput = document.getElementById('search-input');
            if (mainInput) { mainInput.value = ''; document.getElementById('clear-btn')?.classList.add('hidden'); }
            document.getElementById('tt56-year').value = '';
            document.getElementById('tt56-imp-year').value = '2026';
            fieldFilter = 'ALL';
            evaluateAge();
            renderSubContent();
        });
        el.addEventListener('click', e => {
            const demo = e.target.closest('.tt56-demo');
            if (demo) {
                const [hs, yr] = demo.dataset.demo.split('|');
                const mainInput = document.getElementById('search-input');
                if (mainInput) { mainInput.value = hs; document.getElementById('clear-btn')?.classList.remove('hidden'); }
                document.getElementById('tt56-year').value = yr;
                evaluateAge();
                return;
            }
            const st = e.target.closest('.tt56-subtab');
            if (st) {
                activeSubTab = st.dataset.sub;
                el.querySelectorAll('.tt56-subtab').forEach(b => b.classList.toggle('active', b === st));
                renderSubContent();
                return;
            }
            const fp = e.target.closest('.tt56-field-pill');
            if (fp) {
                fieldFilter = fp.dataset.field;
                renderSubContent();
                return;
            }
            const rowPick = e.target.closest('tr[data-hs]');
            if (rowPick) {
                const mainInput = document.getElementById('search-input');
                if (mainInput) { mainInput.value = rowPick.dataset.hs; document.getElementById('clear-btn')?.classList.remove('hidden'); }
                document.getElementById('tt56-year').focus();
                evaluateAge();
            }
        });
    }

    function renderSubContent() {
        const box = document.getElementById('tt56-content');
        if (!box) return;

        if (activeSubTab === 'appendix1') {
            const q = noTone(query.trim());
            const qDigits = cleanHS(query);
            const fields = ['ALL', 'Cơ khí', 'Chế biến gỗ', 'Giấy & Bột giấy'];
            const pills = fields.map(f => {
                const n = f === 'ALL' ? APPENDIX_I.length : APPENDIX_I.filter(x => x.field === f).length;
                const active = fieldFilter === f;
                const cls = active
                    ? 'bg-white text-indigo-800 border-2 border-indigo-600 ring-2 ring-indigo-500/20 dark:bg-indigo-600 dark:text-white dark:border-indigo-300 font-bold'
                    : (FIELD_PILL[f] || 'text-slate-800 bg-slate-100/80 border-slate-300/70 dark:text-slate-200 dark:bg-slate-800/70 dark:border-slate-700') + ' font-semibold hover:brightness-95';
                return `<button data-field="${esc(f)}" class="tt56-field-pill px-3 py-1 rounded-full border text-[13px] transition ${cls}">${f === 'ALL' ? 'Tất cả' : esc(f)} (${n})</button>`;
            }).join('');

            const rows = APPENDIX_I.filter(x => {
                if (fieldFilter !== 'ALL' && x.field !== fieldFilter) return false;
                if (!q) return true;
                const hay = noTone(x.tt + ' ' + x.field + ' ' + x.hs + ' ' + x.name + ' ' + x.maxAge);
                if (hay.includes(q)) return true;
                if (qDigits.length >= 2 && x.prefixes.some(p => p.startsWith(qDigits) || qDigits.startsWith(p))) return true;
                return false;
            });

            box.innerHTML = `
                <div class="flex items-center justify-between gap-2 flex-wrap mb-2">
                    <div class="flex items-center gap-1.5 flex-wrap">${pills}</div>
                    <span class="text-xs font-semibold text-slate-700 dark:text-slate-300">💡 Bấm vào dòng bất kỳ để điền nhanh mã HS kiểm tra tuổi</span>
                </div>
                <table class="w-full text-left border-collapse text-sm">
                    <thead>
                        <tr class="bg-slate-200/75 dark:bg-slate-800/70 border-b-2 border-slate-400/45 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-extrabold uppercase tracking-wider text-xs">
                            <th class="py-2.5 px-3 w-14 text-center">TT</th>
                            <th class="py-2.5 px-3 w-36">Lĩnh vực</th>
                            <th class="py-2.5 px-3 w-40">Mã HS</th>
                            <th class="py-2.5 px-3">Tên máy móc, thiết bị</th>
                            <th class="py-2.5 px-3 w-32 text-center">Tuổi tối đa</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-300/60 dark:divide-slate-700/60">
                        ${rows.length ? rows.map(r => `
                        <tr data-hs="${esc(r.hs.split(';')[0].trim())}" class="hover:bg-slate-200/55 dark:hover:bg-slate-800/50 cursor-pointer transition" title="Bấm để kiểm tra tuổi thiết bị mã ${esc(r.hs)}">
                            <td class="py-3 px-3 text-center font-mono text-[13px] font-bold text-slate-700 dark:text-slate-300">${esc(r.tt)}</td>
                            <td class="py-3 px-3"><span class="inline-block px-2.5 py-0.5 rounded-full border text-xs font-bold whitespace-nowrap ${FIELD_PILL[r.field]}">${esc(r.field)}</span></td>
                            <td class="py-3 px-3 font-mono font-black text-slate-950 dark:text-white">${esc(r.hs)}</td>
                            <td class="py-3 px-3 font-semibold text-slate-950 dark:text-slate-100 leading-relaxed">${esc(r.name)}</td>
                            <td class="py-3 px-3 text-center"><span class="px-2.5 py-1 rounded-full text-xs font-extrabold ${r.maxAge === 15 ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300' : 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-300'}">≤ ${r.maxAge} năm</span></td>
                        </tr>`).join('') : '<tr><td colspan="5" class="py-8 text-center font-semibold text-slate-700 dark:text-slate-300">Không nằm trong Phụ lục I (mã HS Chương 84/85 khác áp dụng hạn mức chuẩn ≤ 10 năm).</td></tr>'}
                    </tbody>
                </table>`;
            return;
        }

        if (activeSubTab === 'criteria') {
            box.innerHTML = `
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-5 pt-1 text-sm leading-relaxed">
                <div class="p-4 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/35 border-t-4 border-indigo-600 space-y-2">
                    <div class="text-[15px] font-extrabold text-indigo-900 dark:text-indigo-300">⚙️ Điều 6 — Máy móc, thiết bị lẻ</div>
                    <ul class="list-disc pl-5 space-y-1.5 font-semibold text-slate-950 dark:text-slate-100">
                        <li>Tuổi thiết bị <b>≤ 10 năm</b> (Phụ lục I: <b>15–20 năm</b>).</li>
                        <li>Phù hợp <b>QCVN</b> (hoặc <b>TCVN</b> / tiêu chuẩn nhóm nước <b>G7, Hàn Quốc</b>) về an toàn, năng lượng, môi trường.</li>
                        <li>Phục vụ <b>trực tiếp hoạt động sản xuất</b> của doanh nghiệp tại Việt Nam.</li>
                    </ul>
                </div>
                <div class="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/35 border-t-4 border-amber-600 space-y-2">
                    <div class="text-[15px] font-extrabold text-amber-900 dark:text-amber-300">🏭 Điều 5 — Dây chuyền công nghệ</div>
                    <ul class="list-disc pl-5 space-y-1.5 font-semibold text-slate-950 dark:text-slate-100">
                        <li>Công suất / hiệu suất còn lại <b>≥ 85%</b> so với thiết kế.</li>
                        <li>Tiêu hao nguyên, nhiên, năng lượng không vượt quá <b>15%</b> thiết kế.</li>
                        <li>Công nghệ không lạc hậu/cấm chuyển giao; đáp ứng QCVN/TCVN/G7/Hàn Quốc.</li>
                    </ul>
                </div>
                <div class="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/35 border-t-4 border-emerald-600 space-y-2">
                    <div class="text-[15px] font-extrabold text-emerald-900 dark:text-emerald-300">✅ Điều 1 — Miễn áp dụng TT 56</div>
                    <ul class="list-disc pl-5 space-y-1.5 font-semibold text-slate-950 dark:text-slate-100">
                        <li>Quá cảnh, trung chuyển, chuyển khẩu, tạm nhập tái xuất (trừ gia công/SX).</li>
                        <li>Nghiên cứu khoa học, sửa chữa bảo dưỡng với đối tác nước ngoài.</li>
                        <li>Thuộc <b>Danh mục rủi ro cao</b> hoặc quản lý chuyên ngành riêng của các Bộ.</li>
                    </ul>
                </div>
            </div>`;
            return;
        }

        // Tab 3: Hồ sơ & Quy trình Hải quan (Infographic 3 luồng rõ ràng)
        box.innerHTML = `
        <div class="space-y-4 pt-1 text-sm leading-relaxed">
            <div class="pb-3.5 border-b border-slate-400/35 dark:border-slate-700/60 space-y-2">
                <div class="flex items-center justify-between flex-wrap gap-2">
                    <h3 class="text-[15px] font-extrabold text-slate-950 dark:text-white">1️⃣ Nhập khẩu Máy móc, thiết bị lẻ (Điều 9)</h3>
                    <span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300">Bảo quản tối đa 30 ngày</span>
                </div>
                <div class="flex items-center gap-2 flex-wrap text-[13px] font-bold">
                    <span class="px-2.5 py-1 rounded-lg bg-indigo-100/80 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-200">1. Nộp GCN ĐKDN + Xác nhận NSX (HPHLS) hoặc ĐK Giám định</span>
                    <span class="text-slate-500">→</span>
                    <span class="px-2.5 py-1 rounded-lg bg-amber-100/80 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200">2. Đưa về kho bảo quản &amp; nộp Chứng thư trong 30 ngày</span>
                    <span class="text-slate-500">→</span>
                    <span class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white">3. 🟢 Thông quan</span>
                </div>
            </div>

            <div class="pb-3.5 border-b border-slate-400/35 dark:border-slate-700/60 space-y-2">
                <div class="flex items-center justify-between flex-wrap gap-2">
                    <h3 class="text-[15px] font-extrabold text-slate-950 dark:text-white">2️⃣ Nhập khẩu Dây chuyền công nghệ (Điều 7 &amp; Điều 8)</h3>
                    <span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300">Hỗ trợ đơn giản hóa (Mẫu 01 &amp; 02)</span>
                </div>
                <p class="font-semibold text-slate-950 dark:text-slate-100">Nộp bản sao GCN ĐKDN + <b>Chứng thư giám định</b> dây chuyền đáp ứng Điều 5. Nếu nhập nhiều chuyến/cửa khẩu theo <b>Điều 8</b>: nộp Văn bản cam kết (Mẫu số 01) + Đăng ký giám định (Mẫu số 02) để đưa về lắp đặt và hoàn tất chứng thư sau lắp đặt.</p>
            </div>

            <div class="space-y-2">
                <div class="flex items-center justify-between flex-wrap gap-2">
                    <h3 class="text-[15px] font-extrabold text-rose-700 dark:text-rose-300">3️⃣ Trường hợp vượt tuổi thiết bị — Xin phép Bộ KH&amp;CN (Điều 10)</h3>
                    <span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-900 dark:bg-rose-950/60 dark:text-rose-300">Lộ trình: 2 + 2 + 5 + 3 ngày làm việc</span>
                </div>
                <div class="flex items-center gap-2 flex-wrap text-[13px] font-bold">
                    <span class="px-2.5 py-1 rounded-lg bg-rose-100/80 dark:bg-rose-950/60 text-rose-900 dark:text-rose-200">1. Nộp Mẫu 05 + GCN ĐKDN + Chứng thư (công suất ≥ 85%)</span>
                    <span class="text-slate-500">→</span>
                    <span class="px-2.5 py-1 rounded-lg bg-amber-100/80 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200">2. Bộ KH&amp;CN lấy ý kiến Bộ ngành &amp; cấp văn bản chấp thuận</span>
                    <span class="text-slate-500">→</span>
                    <span class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white">3. 🟢 Nộp Hải quan thông quan</span>
                </div>
            </div>
        </div>`;
    }

    let mainSearchBound = false;
    function bindMainSearch() {
        if (mainSearchBound) return;
        const inp = document.getElementById('search-input');
        if (!inp) return;
        mainSearchBound = true;
        inp.addEventListener('input', () => { if (tt56Mode) evaluateAge(); });
    }

    function setTT56Mode(on) {
        tt56Mode = !!on;
        document.body.classList.toggle('tt56-mode', tt56Mode);
        ensureContainer().classList.toggle('hidden', !tt56Mode);
        const inp = document.getElementById('search-input');
        if (tt56Mode) {
            if (window.closeDocsView) window.closeDocsView();
            if (!document.getElementById('tt56-year')) {
                renderShell();
                renderSubContent();
            }
            bindMainSearch();
            if (inp) inp.placeholder = 'Tra mã HS / tên máy TT 56...';
            evaluateAge();
            if (location.hash !== '#tt56') history.replaceState(null, '', '#tt56');
        } else {
            if (inp) inp.placeholder = 'Tìm mã HS, tên hàng...';
            if (location.hash === '#tt56') history.replaceState(null, '', location.pathname + location.search);
        }
    }

    window.openTT56View = () => setTT56Mode(true);
    window.closeTT56View = () => { if (tt56Mode) setTT56Mode(false); };
    window.toggleTT56View = () => {
        if (tt56Mode) {
            if (typeof window.setFilterMode === 'function') window.setFilterMode('ALL');
            else setTT56Mode(false);
        } else {
            if (typeof window.setFilterMode === 'function') window.setFilterMode('TT56');
            else setTT56Mode(true);
        }
    };

    const origSetLayout = window.setLayout;
    if (typeof origSetLayout === 'function') {
        window.setLayout = function (layout) {
            if (tt56Mode) {
                setTT56Mode(false);
                if (typeof window.setFilterMode === 'function') window.setFilterMode('ALL');
            }
            return origSetLayout.apply(this, arguments);
        };
    }

    const syncHash = () => {
        if (location.hash === '#tt56' && !tt56Mode) {
            if (typeof window.setFilterMode === 'function') window.setFilterMode('TT56');
            else setTT56Mode(true);
        }
    };
    window.addEventListener('hashchange', syncHash);
    window.addEventListener('load', () => { setTimeout(syncHash, 160); });
})();
