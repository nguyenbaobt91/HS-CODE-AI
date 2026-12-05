/* =====================================================================
 * TAB "VĂN BẢN" — Thư viện văn bản pháp quy KTCN 2026 & Đính kèm tài liệu
 * - Văn bản hệ thống: khai báo trong SYSTEM_DOCS (file nằm cùng thư mục web).
 * - Văn bản đính kèm của người dùng: lưu trong IndexedDB của trình duyệt
 *   (không mất khi tải lại trang, chỉ hiển thị trên máy/trình duyệt đã đính kèm).
 * ===================================================================== */
(function () {
    'use strict';

    // ---------- 1. DANH MỤC VĂN BẢN HỆ THỐNG (15 VĂN BẢN PHÁP QUY TRONG THƯ MỤC TT CAC BO) ----------
    const SYSTEM_DOCS = [
        { id: 'tt33',     so: '33/2026/TT-BCT',   loai: 'Thông tư',         date: '30/06/2026', bo: 'BCT',   title: 'Thông tư số 33/2026/TT-BCT',   desc: 'Danh mục sản phẩm, hàng hóa kiểm tra chuyên ngành (rủi ro cao & trung bình) thuộc Bộ Công Thương', file: 'TT CAC BO/33_2026_TT-BCT_710258.doc', size: 371896 },
        { id: 'vbhn49',   so: '49/VBHN-BCT',      loai: 'Văn bản hợp nhất', date: '2025',       bo: 'BCT',   title: 'Văn bản hợp nhất 49/VBHN-BCT', desc: 'Quy định dán nhãn năng lượng cho phương tiện, thiết bị sử dụng năng lượng thuộc Bộ Công Thương', file: 'TT CAC BO/49_VBHN-BCT_678911 (dan nhan nang luong).doc', size: 704000 },
        { id: 'qd1428',   so: '1428/QĐ-BCT',      loai: 'Quyết định',       date: '2025',       bo: 'BCT',   title: 'Quyết định số 1428/QĐ-BCT',    desc: 'Danh mục phương tiện, thiết bị phải dán nhãn năng lượng và áp dụng hiệu suất tối thiểu (MEPS)', file: 'TT CAC BO/Quyet_Dinh_1428_Qd_ DAN NHAN NANG LUONG.pdf', size: 189610 },
        { id: 'tt36',     so: '36/2026/TT-BKHCN', loai: 'Thông tư',         date: '30/06/2026', bo: 'BKHCN', title: 'Thông tư số 36/2026/TT-BKHCN', desc: 'Danh mục sản phẩm, hàng hóa kiểm tra chuyên ngành (xăng dầu, điện-điện tử, CNTT, viễn thông) thuộc Bộ KH&CN', file: 'TT CAC BO/36_2026_TT-BKHCN_710259.doc', size: 891225 },
        { id: 'tt56',     so: '56/2026/TT-BKHCN', loai: 'Thông tư',         date: '2026',       bo: 'BKHCN', title: 'Thông tư số 56/2026/TT-BKHCN', desc: 'Quy định nhập khẩu máy móc, thiết bị, dây chuyền công nghệ đã qua sử dụng (tuổi máy ≤ 10 năm)', file: 'TT CAC BO/56_2026_TT-BKHCN_724099.doc', size: 297472 },
        { id: 'tt63',     so: '63/2026/TT-BKHCN', loai: 'Thông tư',         date: '2026',       bo: 'BKHCN', title: 'Thông tư số 63/2026/TT-BKHCN', desc: 'Danh mục sản phẩm công nghệ thông tin đã qua sử dụng cấm nhập khẩu', file: 'TT CAC BO/63_2026_TT-BKHCN DANH MỤC  HÀNG CỦ CẤM NHẬP KHẨU.pdf', size: 642354 },
        { id: 'tt71',     so: '71/2026/TT-BKHCN', loai: 'Thông tư',         date: '15/11/2026', bo: 'BKHCN', title: 'Thông tư số 71/2026/TT-BKHCN', desc: 'Quy định việc nhập khẩu và gia công cho thương nhân nước ngoài đối với sản phẩm công nghệ số đã qua sử dụng cấm nhập khẩu', file: 'TT CAC BO/71_2026_TT-BKHCN_736160.doc', size: 42660 },
        { id: 'tt41',     so: '41/2026/TT-BXD',   loai: 'Thông tư',         date: '30/06/2026', bo: 'BXD',   title: 'Thông tư số 41/2026/TT-BXD',   desc: 'Danh mục sản phẩm, hàng hóa vật liệu xây dựng kiểm tra chuyên ngành thuộc Bộ Xây dựng', file: 'TT CAC BO/41_2026_TT-BXD_697288.doc', size: 228123 },
        { id: 'tt49bxd',  so: '49/2026/TT-BXD',   loai: 'Thông tư',         date: '2026',       bo: 'BXD',   title: 'Thông tư số 49/2026/TT-BXD',   desc: 'Danh mục sản phẩm, hàng hóa có khả năng gây mất an toàn thuộc Bộ Xây dựng (GTVT & Xây dựng)', file: 'TT CAC BO/49-2026_TT - BXD.pdf', size: 1919044 },
        { id: 'tt16',     so: '16/2026/TT-BNV',   loai: 'Thông tư',         date: '30/06/2026', bo: 'BNV',   title: 'Thông tư số 16/2026/TT-BNV',   desc: 'Danh mục máy, thiết bị, vật tư có yêu cầu nghiêm ngặt về an toàn, vệ sinh lao động (ATVSLĐ)', file: 'TT CAC BO/16_2026_TT-BNV_716907.doc', size: 70502 },
        { id: 'tt27byt',  so: '27/2026/TT-BYT',   loai: 'Thông tư',         date: '01/07/2026', bo: 'BYT',   title: 'Thông tư số 27/2026/TT-BYT',   desc: 'Danh mục thực phẩm; dụng cụ chứa đựng, vật liệu bao gói tiếp xúc trực tiếp với thực phẩm rủi ro trung bình', file: 'TT CAC BO/27_2026_TT-BYT_713076.doc', size: 29236 },
        { id: 'tt28byt',  so: '28/2026/TT-BYT',   loai: 'Thông tư',         date: '01/07/2026', bo: 'BYT',   title: 'Thông tư số 28/2026/TT-BYT',   desc: 'Danh mục thuốc hóa dược, dược liệu, vắc xin, sinh phẩm, nguyên liệu làm thuốc rủi ro cao & trung bình', file: 'TT CAC BO/28_2026_TT-BYT_713077.doc', size: 52193 },
        { id: 'tt27bnn',  so: '27/2026/TT-BNNMT', loai: 'Thông tư',         date: '30/06/2026', bo: 'BNNMT', title: 'Thông tư số 27/2026/TT-BNNMT', desc: 'Danh mục sản phẩm, hàng hóa rủi ro trung bình & cao (giống, phân bón, TĂCN, thú y, thủy sản, BVTV, keo, máy NN)', file: 'TT CAC BO/27_2026_TT-BNNMT_713419.doc', size: 889456 },
        { id: 'tt44bnn',  so: '44/2026/TT-BNNMT', loai: 'Thông tư',         date: '09/10/2026', bo: 'BNNMT', title: 'Thông tư số 44/2026/TT-BNNMT', desc: 'Sửa đổi, bổ sung Thông tư 27/2026/TT-BNNMT (thuốc thú y chứa chất ma túy, vắc xin nhược độc, miễn KTCL)', file: 'TT CAC BO/44_2026_TT-BNNMT_728749.doc', size: 27411 },
        { id: 'tt125bca', so: '125/2026/TT-BCA',  loai: 'Thông tư',         date: '30/06/2026', bo: 'BCA',   title: 'Thông tư số 125/2026/TT-BCA',  desc: 'Danh mục sản phẩm, hàng hóa rủi ro cao & trung bình (pháo hoa, phương tiện PCCC, thiết bị/camera giám sát GT)', file: 'TT CAC BO/125_2026_TT-BCA_713293.doc', size: 58288 }
    ];

    const BO = {
        ALL:   { label: 'Tất cả' },
        BCT:   { label: 'Bộ Công Thương', pill: 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-300 dark:bg-emerald-950/40 dark:border-emerald-900/60' },
        BKHCN: { label: 'Bộ KH&CN',       pill: 'text-blue-700 bg-blue-50 border-blue-200 dark:text-blue-300 dark:bg-blue-950/40 dark:border-blue-900/60' },
        BXD:   { label: 'Bộ Xây dựng',    pill: 'text-orange-700 bg-orange-50 border-orange-200 dark:text-orange-300 dark:bg-orange-950/40 dark:border-orange-900/60' },
        BNV:   { label: 'Bộ Nội vụ',      pill: 'text-purple-700 bg-purple-50 border-purple-200 dark:text-purple-300 dark:bg-purple-950/40 dark:border-purple-900/60' },
        BYT:   { label: 'Bộ Y tế',        pill: 'text-rose-700 bg-rose-50 border-rose-200 dark:text-rose-300 dark:bg-rose-950/40 dark:border-rose-900/60' },
        BNNMT: { label: 'Bộ NN&MT',       pill: 'text-lime-700 bg-lime-50 border-lime-200 dark:text-lime-300 dark:bg-lime-950/40 dark:border-lime-900/60' },
        BCA:   { label: 'Bộ Công an',     pill: 'text-amber-700 bg-amber-50 border-amber-200 dark:text-amber-300 dark:bg-amber-950/40 dark:border-amber-900/60' },
        CP:    { label: 'Chính phủ',      pill: 'text-indigo-700 bg-indigo-50 border-indigo-200 dark:text-indigo-300 dark:bg-indigo-950/40 dark:border-indigo-900/60' },
        KHAC:  { label: 'Khác',           pill: 'text-slate-700 bg-slate-50 border-slate-200 dark:text-slate-300 dark:bg-slate-800/60 dark:border-slate-700' }
    };

    // ---------- 2. TIỆN ÍCH ----------
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const noTone = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
    const fmtSize = b => !b ? '' : b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
    const extOf = name => (String(name).split('.').pop() || '').toLowerCase();
    const fmtDate = t => { try { return new Date(t).toLocaleDateString('vi-VN'); } catch (e) { return ''; } };

    function fileIcon(ext) {
        if (ext === 'pdf') return { i: 'fa-file-pdf', c: 'text-rose-600 bg-rose-50 dark:bg-rose-950/40' };
        if (ext === 'doc' || ext === 'docx') return { i: 'fa-file-word', c: 'text-blue-600 bg-blue-50 dark:bg-blue-950/40' };
        if (ext === 'xls' || ext === 'xlsx' || ext === 'csv') return { i: 'fa-file-excel', c: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40' };
        if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp'].includes(ext)) return { i: 'fa-file-image', c: 'text-amber-600 bg-amber-50 dark:bg-amber-950/40' };
        if (ext === 'zip' || ext === 'rar' || ext === '7z') return { i: 'fa-file-zipper', c: 'text-slate-600 bg-slate-100 dark:bg-slate-800' };
        return { i: 'fa-file-lines', c: 'text-slate-600 bg-slate-100 dark:bg-slate-800' };
    }
    const canPreview = ext => ['pdf', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'txt'].includes(ext);

    function guessBo(name) {
        const n = noTone(name).toUpperCase();
        if (/BKHCN/.test(n)) return 'BKHCN';
        if (/BNNMT|BNNPTNT/.test(n)) return 'BNNMT';
        if (/BCT/.test(n)) return 'BCT';
        if (/BXD/.test(n)) return 'BXD';
        if (/BNV/.test(n)) return 'BNV';
        if (/BYT/.test(n)) return 'BYT';
        if (/BCA/.test(n)) return 'BCA';
        if (/ND-CP|ND CP|NGHI DINH|\bND\b/.test(n)) return 'CP';
        return 'KHAC';
    }
    function guessSo(name) {
        const m = String(name).match(/(\d{1,4})\s*[\/_.\- ]\s*(20\d{2})(?:\s*[\/_\- ]\s*((?:TT|NĐ|ND|QĐ|QD|VBHN)[\-_ ]?[A-ZĐ]*))?/i);
        if (!m) return '';
        return m[1] + '/' + m[2] + (m[3] ? '/' + m[3].replace(/[_ ]/g, '-').toUpperCase() : '');
    }

    // ---------- 3. INDEXEDDB (lưu file đính kèm) ----------
    const DB_NAME = 'ktcn_docs_db', STORE = 'files';
    let dbPromise = null;
    function openDB() {
        if (!dbPromise) dbPromise = new Promise((res, rej) => {
            const r = indexedDB.open(DB_NAME, 1);
            r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
            r.onsuccess = () => res(r.result);
            r.onerror = () => rej(r.error);
        });
        return dbPromise;
    }
    async function dbRun(mode, fn) {
        const db = await openDB();
        return new Promise((res, rej) => {
            const t = db.transaction(STORE, mode);
            const req = fn(t.objectStore(STORE));
            let out;
            if (req) req.onsuccess = () => { out = req.result; };
            t.oncomplete = () => res(out);
            t.onerror = () => rej(t.error);
            t.onabort = () => rej(t.error);
        });
    }
    const dbAll = () => dbRun('readonly', s => s.getAll());
    const dbPut = rec => dbRun('readwrite', s => s.put(rec));
    const dbDel = id => dbRun('readwrite', s => s.delete(id));
    const dbGet = id => dbRun('readonly', s => s.get(id));

    // ---------- 4. TRẠNG THÁI ----------
    let docsMode = false;
    let userDocs = [];
    let query = '';
    let boFilter = 'ALL';
    const availability = {}; // id -> true/false (văn bản hệ thống có trên server hay không)
    const sysUrl = d => './' + d.file.split('/').map(encodeURIComponent).join('/');

    // ---------- 5. CSS & KHUNG GIAO DIỆN ----------
    const style = document.createElement('style');
    style.textContent = `
        body.docs-mode #filter-bar, body.docs-mode #layout-dual-view, body.docs-mode #layout-cards-view,
        body.docs-mode #layout-table-view, body.docs-mode #empty-state { display: none !important; }
        #layout-docs-view .doc-card { transition: transform .15s ease, box-shadow .15s ease; }
        #layout-docs-view .doc-card:hover { transform: translateY(-2px); box-shadow: 0 10px 24px -12px rgba(76, 29, 149, .35); }
        #docs-dropzone.drag-over { border-color: #7c3aed; background: rgba(124, 58, 237, .08); }
        .docs-scroll::-webkit-scrollbar { width: 5px; }
    `;
    document.head.appendChild(style);

    function ensureContainer() {
        let el = document.getElementById('layout-docs-view');
        if (!el) {
            el = document.createElement('div');
            el.id = 'layout-docs-view';
            el.className = 'hidden';
            const main = document.querySelector('main');
            (main || document.body).appendChild(el);
        }
        return el;
    }

    function renderShell() {
        const el = ensureContainer();
        el.innerHTML = `
        <div id="docs-dropzone" class="flex flex-col gap-3 transition rounded-xl">
            <!-- Đầu mục giống Thư viện Văn bản web Hóa chất (Chuẩn cỡ chữ ISO) -->
            <div class="flex items-center justify-between gap-2 flex-wrap pb-2.5 border-b border-slate-400/35 dark:border-slate-700/60">
                <div class="flex items-baseline gap-2.5 flex-wrap min-w-0">
                    <h2 class="text-base font-extrabold text-slate-950 dark:text-white tracking-tight">
                        🏛️ Thư viện Văn bản Pháp quy Gốc 2026 &amp; Kho Tài liệu KTCN
                    </h2>
                    <span class="text-[13px] font-medium text-slate-700 dark:text-slate-300">
                        Đồng bộ từ thư mục TT CAC BO (7 Bộ) • Kéo thả file vào trang để đính kèm thêm
                    </span>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                    <span id="docs-visible-pill" class="px-3 py-1 rounded-full text-[13px] font-bold bg-emerald-100/90 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300/70 dark:border-emerald-800">
                        0 Văn bản hiển thị
                    </span>
                    <button id="docs-btn-attach" class="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[13px] font-bold text-white shadow-xs transition hover:brightness-110" style="background: linear-gradient(135deg, #2b1565 0%, #5f3fc0 100%);" title="Đính kèm văn bản cá nhân (lưu trong trình duyệt)">
                        <i class="fa-solid fa-paperclip"></i><span>Đính kèm thêm</span>
                    </button>
                    <input id="docs-file-input" type="file" multiple class="hidden" accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.png,.jpg,.jpeg,.webp,.zip,.rar,.7z">
                </div>
            </div>

            <!-- Thanh công cụ gọn 1 hàng giống Hóa chất (ô tìm bo tròn + chip lọc theo Bộ) -->
            <div class="flex items-center gap-2.5 flex-wrap">
                <div class="relative flex items-center w-64 max-w-full shrink-0">
                    <span class="absolute left-3 text-xs pointer-events-none">🔎</span>
                    <input id="docs-search" type="text" placeholder="Tìm văn bản (số hiệu, tên, từ khóa...)" class="float-input w-full pl-8 pr-3 py-1.5 rounded-full text-slate-950 dark:text-white placeholder-slate-500 text-[13px] font-medium transition">
                </div>
                <div id="docs-bo-pills" class="flex items-center gap-1.5 flex-wrap flex-1 min-w-0"></div>
            </div>

            <!-- Bảng danh mục văn bản 6 cột chuẩn web Hóa chất & ISO 14px -->
            <div class="overflow-x-auto docs-scroll" style="max-height: calc(100vh - 265px); min-height: 420px;">
                <table class="w-full text-left border-collapse text-sm">
                    <thead>
                        <tr class="bg-slate-200/75 dark:bg-slate-800/70 border-b-2 border-slate-400/45 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-extrabold uppercase tracking-wider text-xs">
                            <th class="py-3 px-3 w-[145px]">Phân loại</th>
                            <th class="py-3 px-3 w-[250px]">Tên Văn Bản / Pháp Quy</th>
                            <th class="py-3 px-3">Nội dung Tóm tắt &amp; Căn cứ Pháp lý</th>
                            <th class="py-3 px-3 w-[115px]">Ban hành</th>
                            <th class="py-3 px-3 w-[95px]">Dung lượng</th>
                            <th class="py-3 px-3 w-[155px] text-center">Tải tệp</th>
                        </tr>
                    </thead>
                    <tbody id="docs-table-body" class="divide-y divide-slate-300/60 dark:divide-slate-700/60"></tbody>
                </table>
            </div>
        </div>

        <!-- Modal xem trước -->
        <div id="docs-preview" class="fixed inset-0 z-[60] hidden items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3 sm:p-6">
            <div class="w-full max-w-6xl h-full bg-white dark:bg-slate-900 rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-white/20">
                <div class="flex items-center justify-between gap-3 px-4 py-2.5 text-white shrink-0" style="background: linear-gradient(135deg, #2b1565 0%, #5f3fc0 100%);">
                    <div class="min-w-0"><div id="docs-preview-title" class="text-sm font-bold truncate"></div><div id="docs-preview-sub" class="text-[11px] text-purple-200 truncate"></div></div>
                    <div class="flex items-center gap-1.5 shrink-0">
                        <a id="docs-preview-open" target="_blank" rel="noopener" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-white/15 hover:bg-white/25 border border-white/25"><i class="fa-solid fa-up-right-from-square"></i><span class="hidden sm:inline">Tab mới</span></a>
                        <a id="docs-preview-dl" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-white/15 hover:bg-white/25 border border-white/25"><i class="fa-solid fa-download"></i><span class="hidden sm:inline">Tải về</span></a>
                        <button id="docs-preview-close" class="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 flex items-center justify-center" title="Đóng (Esc)"><i class="fa-solid fa-xmark"></i></button>
                    </div>
                </div>
                <div id="docs-preview-body" class="flex-1 bg-slate-100 dark:bg-slate-950 overflow-auto"></div>
            </div>
        </div>

        <!-- Modal sửa thông tin -->
        <div id="docs-edit" class="fixed inset-0 z-[60] hidden items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
            <form id="docs-edit-form" class="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3">
                <h4 class="text-sm font-black text-slate-800 dark:text-white"><i class="fa-solid fa-pen-to-square text-purple-500 mr-1.5"></i>Thông tin văn bản đính kèm</h4>
                <input type="hidden" name="docid">
                <label class="block text-[11px] font-bold text-slate-500 uppercase">Số hiệu<input name="so" class="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-white font-medium normal-case" placeholder="VD: 36/2026/TT-BKHCN"></label>
                <label class="block text-[11px] font-bold text-slate-500 uppercase">Tên / trích yếu<input name="title" required class="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-white font-medium normal-case"></label>
                <label class="block text-[11px] font-bold text-slate-500 uppercase">Cơ quan ban hành<select name="bo" class="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-white font-medium normal-case">
                    ${Object.keys(BO).filter(k => k !== 'ALL').map(k => `<option value="${k}">${esc(BO[k].label)}</option>`).join('')}
                </select></label>
                <label class="block text-[11px] font-bold text-slate-500 uppercase">Ghi chú<textarea name="note" rows="2" class="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-white font-medium normal-case" placeholder="VD: Hiệu lực từ 01/01/2027..."></textarea></label>
                <div class="flex justify-end gap-2 pt-1">
                    <button type="button" id="docs-edit-cancel" class="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200">Hủy</button>
                    <button type="submit" class="px-3 py-1.5 rounded-lg text-xs font-bold text-white" style="background: linear-gradient(135deg, #2b1565 0%, #5f3fc0 100%);">Lưu</button>
                </div>
            </form>
        </div>`;

        // Sự kiện
        document.getElementById('docs-search').addEventListener('input', e => { query = e.target.value; renderLists(); });
        document.getElementById('docs-btn-attach').addEventListener('click', () => document.getElementById('docs-file-input').click());
        document.getElementById('docs-file-input').addEventListener('change', e => { addFiles(e.target.files); e.target.value = ''; });
        const dz = document.getElementById('docs-dropzone');
        ['dragenter', 'dragover'].forEach(ev => el.addEventListener(ev, e => { if (hasFiles(e)) { e.preventDefault(); dz.classList.add('drag-over'); } }));
        ['dragleave', 'drop'].forEach(ev => el.addEventListener(ev, e => { if (ev === 'dragleave' && el.contains(e.relatedTarget)) return; dz.classList.remove('drag-over'); }));
        el.addEventListener('drop', e => { if (hasFiles(e)) { e.preventDefault(); addFiles(e.dataTransfer.files); } });
        document.getElementById('docs-preview-close').addEventListener('click', closePreview);
        document.getElementById('docs-preview').addEventListener('click', e => { if (e.target.id === 'docs-preview') closePreview(); });
        document.getElementById('docs-edit-cancel').addEventListener('click', closeEdit);
        document.getElementById('docs-edit-form').addEventListener('submit', saveEdit);
        el.addEventListener('click', onGridClick);
        document.addEventListener('keydown', e => { if (e.key === 'Escape') { closePreview(); closeEdit(); } });
    }
    const hasFiles = e => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');

    // ---------- 6. RENDER ----------
    function matches(d) {
        if (boFilter !== 'ALL' && d.bo !== boFilter) return false;
        if (!query.trim()) return true;
        const q = noTone(query.trim());
        return noTone([d.so, d.title, d.desc, d.file || d.name, d.note, d.loai, (BO[d.bo] || {}).label].join(' ')).includes(q);
    }

    function renderPills() {
        const box = document.getElementById('docs-bo-pills');
        if (!box) return;
        const all = SYSTEM_DOCS.concat(userDocs);
        box.innerHTML = Object.keys(BO).map(k => {
            const n = k === 'ALL' ? all.length : all.filter(d => d.bo === k).length;
            if (k !== 'ALL' && !n) return '';
            const active = boFilter === k;
            const cls = active
                ? 'bg-white text-indigo-800 border-2 border-indigo-600 ring-2 ring-indigo-500/20 dark:bg-indigo-600 dark:text-white dark:border-indigo-300 font-bold'
                : (BO[k].pill || 'text-slate-800 bg-slate-100/80 border-slate-300/70 dark:text-slate-200 dark:bg-slate-800/70 dark:border-slate-700') + ' font-semibold hover:brightness-95';
            return `<button data-bo="${k}" class="docs-bo shrink-0 px-3 py-1 rounded-full border text-[13px] transition ${cls}">${esc(BO[k].label)} (${n})</button>`;
        }).join('');
    }

    function rowHtml(d, isUser) {
        const name = isUser ? d.name : d.file;
        const ext = extOf(name);
        const bo = BO[d.bo] || BO.KHAC;
        const missing = !isUser && availability[d.id] === false;
        const descText = isUser ? (d.note || `Tệp đính kèm cá nhân (${esc(d.name)})`) : (d.desc || d.title);
        const dateText = isUser ? (d.added ? fmtDate(d.added) : 'Đính kèm') : (d.date || '2026');
        const dlLabel = ext === 'pdf' ? 'Tải PDF 📥' : (ext === 'doc' || ext === 'docx') ? 'Tải Word 📥' : (ext === 'xls' || ext === 'xlsx') ? 'Tải Excel 📊' : 'Tải tệp 📥';
        const dlCls = ext === 'pdf'
            ? 'bg-rose-600 hover:bg-rose-700 text-white'
            : (ext === 'xls' || ext === 'xlsx')
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-indigo-600 hover:bg-indigo-700 text-white';

        const actions = missing
            ? `<span class="text-xs font-semibold text-amber-700 dark:text-amber-400">Chưa có tệp</span>`
            : `<div class="inline-flex items-center justify-center gap-1.5 flex-wrap">
                ${canPreview(ext) ? `<button data-act="view" data-id="${esc(d.id)}" data-user="${isUser ? 1 : 0}" class="px-2.5 py-1 rounded-md text-xs font-bold text-indigo-800 dark:text-indigo-200 bg-indigo-100/85 hover:bg-indigo-200/80 dark:bg-indigo-950/60 border border-indigo-300/70 dark:border-indigo-800 transition whitespace-nowrap" title="Xem nhanh">👁️ Xem</button>` : ''}
                <button data-act="dl" data-id="${esc(d.id)}" data-user="${isUser ? 1 : 0}" class="px-3 py-1 rounded-md text-xs font-bold shadow-xs transition whitespace-nowrap ${dlCls}">${dlLabel}</button>
                ${isUser ? `<button data-act="edit" data-id="${esc(d.id)}" class="p-1.5 rounded-md text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800" title="Sửa"><i class="fa-solid fa-pen text-xs"></i></button>
                <button data-act="del" data-id="${esc(d.id)}" class="p-1.5 rounded-md text-rose-600 dark:text-rose-400 hover:bg-rose-100/70 dark:hover:bg-rose-950/50" title="Xóa"><i class="fa-solid fa-trash-can text-xs"></i></button>` : ''}
               </div>`;

        return `
        <tr class="hover:bg-slate-200/50 dark:hover:bg-slate-800/45 transition ${missing ? 'opacity-65' : ''}">
            <td class="py-3 px-3 align-top">
                <div class="flex flex-col gap-1 items-start">
                    <span class="inline-block px-2.5 py-0.5 rounded-full border text-xs font-bold whitespace-nowrap ${bo.pill}">${esc(bo.label)}</span>
                    ${isUser ? '<span class="px-2 py-0.5 rounded text-xs font-bold text-purple-800 dark:text-purple-300 bg-purple-100/80 dark:bg-purple-950/60"><i class="fa-solid fa-paperclip mr-0.5"></i>Đính kèm</span>' : ''}
                </div>
            </td>
            <td class="py-3 px-3 align-top">
                <div class="font-extrabold text-[15px] text-slate-950 dark:text-white leading-snug">${esc(d.title)}</div>
                ${d.so && d.so !== d.title ? `<div class="mt-0.5 font-mono text-xs font-semibold text-indigo-800 dark:text-indigo-300">${esc(d.so)}</div>` : ''}
            </td>
            <td class="py-3 px-3 align-top text-sm font-semibold text-slate-900 dark:text-slate-100 leading-relaxed">${esc(descText)}</td>
            <td class="py-3 px-3 align-top font-mono text-[13px] font-semibold text-slate-800 dark:text-slate-300 whitespace-nowrap">${esc(dateText)}</td>
            <td class="py-3 px-3 align-top font-mono text-[13px] font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">${esc(fmtSize(d.size) || '—')}</td>
            <td class="py-3 px-3 align-top text-center">${actions}</td>
        </tr>`;
    }

    function renderLists() {
        const tbody = document.getElementById('docs-table-body');
        if (!tbody) return;
        renderPills();
        const u = userDocs.filter(matches).sort((a, b) => b.added - a.added);
        const s = SYSTEM_DOCS.filter(matches);
        const totalVisible = u.length + s.length;
        const pill = document.getElementById('docs-visible-pill');
        if (pill) pill.textContent = `${totalVisible} Văn bản hiển thị`;
        if (!totalVisible) {
            tbody.innerHTML = '<tr><td colspan="6" class="py-10 text-center text-xs font-semibold text-slate-700 dark:text-slate-300">Không có tài liệu nào phù hợp bộ lọc.</td></tr>';
        } else {
            tbody.innerHTML = u.map(d => rowHtml(d, true)).join('') + s.map(d => rowHtml(d, false)).join('');
        }
        updateBadge();
    }

    function updateBadge() {
        const b = document.getElementById('docs-tab-count');
        if (b) b.textContent = SYSTEM_DOCS.length + userDocs.length;
    }

    async function updateStorage() {
        const el = document.getElementById('docs-storage');
        if (!el || !navigator.storage || !navigator.storage.estimate) return;
        try {
            const { usage, quota } = await navigator.storage.estimate();
            el.textContent = `Dung lượng đã dùng: ${fmtSize(usage) || '0 KB'} / ${fmtSize(quota)}`;
        } catch (e) { /* bỏ qua */ }
    }

    // ---------- 7. THAO TÁC ----------
    async function loadUserDocs() {
        try { userDocs = (await dbAll()) || []; } catch (e) { userDocs = []; console.warn('IndexedDB lỗi:', e); }
        renderLists(); updateStorage();
    }

    async function addFiles(fileList) {
        const files = Array.from(fileList || []);
        if (!files.length) return;
        const big = files.filter(f => f.size > 200 * 1048576);
        if (big.length && !confirm(`Có ${big.length} file lớn hơn 200 MB. Vẫn tiếp tục đính kèm?`)) return;
        if (navigator.storage && navigator.storage.persist) { try { await navigator.storage.persist(); } catch (e) { } }
        let ok = 0;
        for (const f of files) {
            const base = f.name.replace(/\.[^.]+$/, '');
            const rec = {
                id: 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
                name: f.name, title: base.replace(/[_]+/g, ' ').trim(), so: guessSo(base), bo: guessBo(base),
                note: '', type: f.type, size: f.size, added: Date.now(), blob: f
            };
            try { await dbPut(rec); ok++; } catch (e) { alert('Không lưu được file "' + f.name + '": ' + (e && e.message || e)); }
        }
        await loadUserDocs();
        if (ok) toast(`Đã đính kèm ${ok} văn bản.`);
    }

    function findDoc(id, isUser) { return isUser ? userDocs.find(d => d.id === id) : SYSTEM_DOCS.find(d => d.id === id); }

    let currentBlobUrl = null;
    function urlFor(d, isUser) {
        if (!isUser) return sysUrl(d);
        if (currentBlobUrl) URL.revokeObjectURL(currentBlobUrl);
        const blob = d.blob instanceof Blob && !d.blob.type && extOf(d.name) === 'pdf' ? new Blob([d.blob], { type: 'application/pdf' }) : d.blob;
        currentBlobUrl = URL.createObjectURL(blob);
        return currentBlobUrl;
    }

    function download(d, isUser) {
        const a = document.createElement('a');
        a.href = urlFor(d, isUser);
        a.download = isUser ? d.name : d.file;
        document.body.appendChild(a); a.click(); a.remove();
    }

    function openPreview(d, isUser) {
        const name = isUser ? d.name : d.file;
        const ext = extOf(name);
        const url = urlFor(d, isUser);
        document.getElementById('docs-preview-title').textContent = (d.so ? d.so + ' — ' : '') + d.title;
        document.getElementById('docs-preview-sub').textContent = name + (d.size ? ' • ' + fmtSize(d.size) : '');
        const open = document.getElementById('docs-preview-open'); open.href = url;
        const dl = document.getElementById('docs-preview-dl'); dl.href = url; dl.download = name;
        const body = document.getElementById('docs-preview-body');
        body.innerHTML = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp'].includes(ext)
            ? `<div class="min-h-full flex items-center justify-center p-4"><img src="${url}" alt="" class="max-w-full shadow-lg rounded"></div>`
            : `<iframe src="${url}" class="w-full h-full border-0 bg-white" title="Xem trước văn bản"></iframe>`;
        const m = document.getElementById('docs-preview'); m.classList.remove('hidden'); m.classList.add('flex');
    }
    function closePreview() {
        const m = document.getElementById('docs-preview');
        if (!m || m.classList.contains('hidden')) return;
        m.classList.add('hidden'); m.classList.remove('flex');
        document.getElementById('docs-preview-body').innerHTML = '';
    }

    function openEdit(d) {
        const f = document.getElementById('docs-edit-form').elements;
        f.docid.value = d.id; f.so.value = d.so || ''; f.title.value = d.title || ''; f.bo.value = d.bo || 'KHAC'; f.note.value = d.note || '';
        const m = document.getElementById('docs-edit'); m.classList.remove('hidden'); m.classList.add('flex');
        setTimeout(() => f.title.focus(), 30);
    }
    function closeEdit() { const m = document.getElementById('docs-edit'); if (m) { m.classList.add('hidden'); m.classList.remove('flex'); } }
    async function saveEdit(e) {
        e.preventDefault();
        const f = e.target.elements;
        const rec = await dbGet(f.docid.value);
        if (!rec) return closeEdit();
        Object.assign(rec, { so: f.so.value.trim(), title: f.title.value.trim() || rec.name, bo: f.bo.value, note: f.note.value.trim() });
        await dbPut(rec);
        closeEdit(); await loadUserDocs(); toast('Đã lưu thông tin văn bản.');
    }

    async function onGridClick(e) {
        const pill = e.target.closest('.docs-bo');
        if (pill) { boFilter = pill.dataset.bo; renderLists(); return; }
        const b = e.target.closest('[data-act]');
        if (!b) return;
        const isUser = b.dataset.user === '1' || ['edit', 'del'].includes(b.dataset.act);
        const d = findDoc(b.dataset.id, isUser);
        if (!d) return;
        if (b.dataset.act === 'view') openPreview(d, isUser);
        else if (b.dataset.act === 'dl') download(d, isUser);
        else if (b.dataset.act === 'edit') openEdit(d);
        else if (b.dataset.act === 'del') {
            if (!confirm(`Xóa văn bản đính kèm "${d.title}"?`)) return;
            await dbDel(d.id); await loadUserDocs(); toast('Đã xóa văn bản.');
        }
    }

    function toast(msg) {
        const t = document.createElement('div');
        t.className = 'fixed left-1/2 -translate-x-1/2 bottom-6 z-[70] px-4 py-2 rounded-full text-xs font-semibold text-white shadow-lg';
        t.style.background = 'linear-gradient(135deg, #2b1565 0%, #5f3fc0 100%)';
        t.textContent = msg;
        document.body.appendChild(t);
        setTimeout(() => { t.style.transition = 'opacity .3s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, 1800);
    }

    // Kiểm tra văn bản hệ thống có trên máy chủ không (GitHub Pages có thể chưa đăng tải file nặng)
    async function checkAvailability() {
        if (location.protocol === 'file:') return;
        await Promise.all(SYSTEM_DOCS.map(async d => {
            try { const r = await fetch(sysUrl(d), { method: 'HEAD', cache: 'no-store' }); availability[d.id] = r.ok; }
            catch (e) { availability[d.id] = false; }
        }));
        renderLists();
    }

    // ---------- 8. CHUYỂN TAB ----------
    const BTN_IDLE = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/15 hover:bg-white/25 border border-white/25 text-white shadow-xs transition';
    const BTN_ACTIVE = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-indigo-700 border border-white shadow-xs transition';
    const LAYOUT_IDLE = 'w-8 h-8 rounded-lg text-white/80 hover:text-white hover:bg-white/10 flex items-center justify-center transition';
    let savedLayoutClasses = null;

    function setDocsMode(on) {
        docsMode = !!on;
        document.body.classList.toggle('docs-mode', docsMode);
        ensureContainer().classList.toggle('hidden', !docsMode);
        const btn = document.getElementById('btn-docs-tab');
        if (btn) btn.className = docsMode ? BTN_ACTIVE : BTN_IDLE;
        const ids = ['btn-layout-dual', 'btn-layout-cards', 'btn-layout-table'];
        if (docsMode) {
            if (window.closeTT56View) window.closeTT56View();
            savedLayoutClasses = ids.map(id => { const b = document.getElementById(id); return b ? b.className : ''; });
            ids.forEach(id => { const b = document.getElementById(id); if (b) b.className = LAYOUT_IDLE; });
            if (!document.getElementById('docs-table-body')) { renderShell(); loadUserDocs(); checkAvailability(); }
            else renderLists();
            try { history.replaceState(null, '', '#van-ban'); } catch (e) { }
        } else {
            if (savedLayoutClasses) ids.forEach((id, i) => { const b = document.getElementById(id); if (b && savedLayoutClasses[i]) b.className = savedLayoutClasses[i]; });
            if (location.hash === '#van-ban') { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { } }
        }
        window.scrollTo({ top: 0 });
    }

    window.toggleDocsView = () => setDocsMode(!docsMode);
    window.closeDocsView = () => { if (docsMode) setDocsMode(false); };
    window.showDocsView = () => setDocsMode(true);

    // Khi bấm chuyển layout (2 cột / thẻ / bảng) thì tự thoát tab Văn bản
    if (typeof window.setLayout === 'function') {
        const origSetLayout = window.setLayout;
        window.setLayout = function (layout) {
            if (docsMode) { savedLayoutClasses = null; setDocsMode(false); }
            return origSetLayout.apply(this, arguments);
        };
    }

    // Khởi tạo
    ensureContainer();
    const initBtn = document.getElementById('btn-docs-tab');
    if (initBtn) initBtn.className = BTN_IDLE;
    updateBadge();
    openDB().then(() => dbAll()).then(list => { userDocs = list || []; updateBadge(); }).catch(() => { });
    // Mở sẵn tab Văn bản khi URL có #van-ban (chờ trang khởi tạo xong layout mặc định)
    const openFromHash = () => { if (location.hash === '#van-ban' && !docsMode) setTimeout(() => setDocsMode(true), 150); };
    if (document.readyState === 'complete') openFromHash(); else window.addEventListener('load', openFromHash);
    window.addEventListener('hashchange', () => { if (location.hash === '#van-ban') setDocsMode(true); });
})();
