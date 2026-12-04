/* ============================================================================
 * HOA CHAT 2026 — MODULE NÂNG CẤP V2 (hoa_chat_v2.js)
 * Tích hợp cho index_v2.html (giữ nguyên index.html làm bản gốc dự phòng)
 * Tính năng:
 *  1. CAS_INDEX O(1) gộp 97 mã CAS đa phụ lục + cảnh báo đa phụ lục trong Modal
 *  2. Bộ chuyển đổi 4 hoạt động thương mại động (NK tự dùng / NK để bán / XK / Nội địa)
 *  3. Thanh ngữ cảnh MSDS (Mã HS Chương 28/29 + Miễn trừ K6 Đ.21 NĐ 26 + 4 hoạt động)
 *  4. Chỉnh sửa trực tiếp dòng kết quả OCR/MSDS + Thêm dòng CAS thủ công
 *  5. Nút đẩy nhanh hóa chất PL IV từ kết quả MSDS sang bảng tính ngưỡng sự cố Σ(mi/Mi)
 *  6. Kho 22 Tình huống thực chiến (Q&A Hải quan Hóa chất 2026) + TT 26/2026 & Mã mục đích
 * ============================================================================ */

(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. XÂY DỰNG CAS_INDEX O(1) — GỘP ĐA PHỤ LỤC
  // --------------------------------------------------------------------------
  const CAS_INDEX = new Map();

  function getAppendixRank(rec) {
    const a = ((rec && rec.appendix) || '').toLowerCase();
    if (a.includes('cấm')) return 1;
    if (a.includes('nhóm 1') || a.includes('kiểm soát đặc biệt')) return 2;
    if (a.includes('nhóm 2') || a.includes('tiền chất')) return 3;
    if (a.includes('phụ lục ii') || a.includes('có điều kiện')) return 4;
    if (a.includes('phụ lục xix') || a.includes('độc chất')) return 5;
    if (a.includes('phụ lục iv') || a.includes('sự cố')) return 6;
    if (a === 'phụ lục i' || a.includes('trọng điểm')) return 7;
    return 8;
  }

  function getAppendixPillClass(appendix) {
    const a = (appendix || '').toLowerCase();
    if (a.includes('cấm')) return 'pill-purple';
    if (a.includes('nhóm 1')) return 'pill-danger';
    if (a.includes('nhóm 2')) return 'pill-warning';
    if (a.includes('phụ lục iv')) return 'pill-success';
    if (a.includes('phụ lục xix')) return 'pill-warning';
    return 'pill-primary';
  }

  function buildCasIndex() {
    if (typeof CHEMICALS === 'undefined' || !Array.isArray(CHEMICALS)) return;
    CAS_INDEX.clear();
    for (let i = 0; i < CHEMICALS.length; i++) {
      const rec = CHEMICALS[i];
      if (!rec.cas) continue;
      const key = rec.cas.trim();
      if (!CAS_INDEX.has(key)) CAS_INDEX.set(key, []);
      CAS_INDEX.get(key).push(rec);
    }
    CAS_INDEX.forEach((list) => list.sort((a, b) => getAppendixRank(a) - getAppendixRank(b)));
  }

  function getAllRecordsByCas(cas) {
    if (!cas) return [];
    return CAS_INDEX.get(cas.trim()) || [];
  }

  // --------------------------------------------------------------------------
  // 2. BỘ PHÂN LUỒNG 4 HOẠT ĐỘNG THƯƠNG MẠI ĐỘNG
  // --------------------------------------------------------------------------
  const ACTIVITIES = [
    { id: 'import_use', label: '📥 Nhập khẩu tự dùng' },
    { id: 'import_sell', label: '🏪 Nhập khẩu để bán' },
    { id: 'export', label: '📤 Xuất khẩu' },
    { id: 'domestic', label: '🚚 Mua bán nội địa' }
  ];

  function analyzeFlags(records) {
    const flags = {
      isBanned: false,
      isPL3_1: false,
      isPL3_2: false,
      isPL2: false,
      isPL1: false,
      isPL4: false,
      isPL19: false,
      pl4Threshold: null
    };
    (records || []).forEach((r) => {
      const a = (r.appendix || '').toLowerCase();
      if (a.includes('cấm')) flags.isBanned = true;
      if (a.includes('nhóm 1')) flags.isPL3_1 = true;
      if (a.includes('nhóm 2') || a.includes('tiền chất')) flags.isPL3_2 = true;
      if (a.includes('phụ lục ii') || a.includes('có điều kiện')) flags.isPL2 = true;
      if (a === 'phụ lục i' || a.includes('trọng điểm')) flags.isPL1 = true;
      if (a.includes('phụ lục iv') || a.includes('sự cố')) {
        flags.isPL4 = true;
        if (r.threshold_kg) flags.pl4Threshold = r.threshold_kg;
      }
      if (a.includes('phụ lục xix') || a.includes('độc chất')) flags.isPL19 = true;
    });
    return flags;
  }

  function buildActivityChecklist(flags, activityId, hsChapterInfo) {
    const steps = [];
    const portals = [];
    const addPortal = (name, url) => {
      if (!portals.some((p) => p.url === url)) portals.push({ name, url });
    };

    const hsExemptVnsw = hsChapterInfo && hsChapterInfo.checked && !hsChapterInfo.isCh2829;

    if (flags.isBanned) {
      if (activityId === 'domestic') {
        steps.push({
          lvl: 'danger',
          title: '🚫 Cấm kinh doanh & lưu thông thương mại',
          detail: 'Tuyệt đối cấm mua bán thương mại thông thường. Chỉ được sử dụng cho ANQP, nghiên cứu đặc biệt khi có phê duyệt của cơ quan có thẩm quyền.'
        });
      } else if (activityId === 'export') {
        steps.push({
          lvl: 'danger',
          title: '🚫 Kiểm soát đặc biệt khi xuất khẩu hóa chất cấm',
          detail: 'Chỉ được thực hiện theo quyết định/giấy phép đặc biệt của cơ quan nhà nước có thẩm quyền.'
        });
      } else {
        steps.push({
          lvl: 'danger',
          title: '🚫 Bắt buộc Giấy phép nhập khẩu Hóa chất cấm (Mẫu 02a)',
          detail: 'Chỉ cấp cho mục đích ANQP, nghiên cứu, phòng chống dịch bệnh. Nộp trực tuyến tại UBND cấp tỉnh / Sở Công Thương (Mã TTHC: 1.014707).'
        });
        addPortal('DVC Bộ Công Thương', 'https://dichvucong.moit.gov.vn/');
      }
      return { steps, portals };
    }

    // Nhập khẩu tự dùng / Nhập khẩu để bán
    if (activityId === 'import_use' || activityId === 'import_sell') {
      if (flags.isPL3_1 || flags.isPL3_2) {
        const grp = flags.isPL3_1 ? 'PL III Nhóm 1 (Kiểm soát đặc biệt)' : 'PL III Nhóm 2 (Tiền chất công nghiệp)';
        const tthcNote = flags.isPL3_1 ? ' (Mã TTHC 1.014700)' : ' (theo QĐ 1040/QĐ-BCT)';
        const thresholdNote = flags.isPL3_1 ? '≤ 1,0%' : '≤ 5,0%';
        steps.push({
          lvl: 'danger',
          title: `🚨 Xin Giấy phép nhập khẩu (${grp}) — Mẫu 07a`,
          detail: `Nộp tại <strong>UBND cấp tỉnh / Sở Công Thương</strong>${tthcNote}. Thời hạn GP XNK theo Điểm đ K6 Đ.14 NĐ 26/2026 &amp; QĐ 1040/QĐ-BCT: <strong>06 tháng</strong> kể từ ngày cấp (gia hạn tối đa 01 lần không quá 06 tháng). Được miễn GP nếu hàm lượng trong hỗn hợp <strong>${thresholdNote}</strong> (NQ 19/2026).`
        });
        steps.push({
          lvl: 'success',
          title: '✅ Miễn Khai báo VNSW (Mẫu 13a) khi đã có Giấy phép NK (Điểm a K7 Đ.6 NĐ 26/2026)',
          detail: 'Khi đã được cấp Giấy phép NK (Mẫu 07c), doanh nghiệp chỉ xuất trình Giấy phép khi thông quan, <strong>không phải khai báo lại VNSW</strong>. <em>(Chỉ khai báo VNSW nếu thuộc Chương 28/29 và được miễn Giấy phép theo ngưỡng nồng độ NQ 19/2026.)</em>'
        });
        addPortal('DVC Bộ Công Thương', 'https://dichvucong.moit.gov.vn/');
      }

      if (activityId === 'import_sell' && (flags.isPL3_1 || flags.isPL3_2)) {
        const authTxt = flags.isPL3_1
          ? '<strong>Bộ Công Thương (Cục Hóa chất)</strong> cấp đối với Nhóm 1 hoặc hỗn hợp chứa đồng thời Nhóm 1 &amp; 2'
          : '<strong>UBND cấp tỉnh / Sở Công Thương</strong> cấp đối với Nhóm 2';
        steps.push({
          lvl: 'warning',
          title: '📜 Giấy phép kinh doanh hóa chất kiểm soát đặc biệt (Mẫu 06a / Mẫu 04–06 TT 26)',
          detail: `Nhập khẩu để bán thương mại bắt buộc phải có Giấy phép kinh doanh hóa chất PL III (${authTxt} theo K7 Đ.24 TT 26/2026 &amp; QĐ 1040/QĐ-BCT; lưu ý chuyển tiếp K4 Đ.30 NĐ 26 đến 31/12/2026 đối với chất mới bổ sung).`
        });
      } else if (activityId === 'import_sell' && flags.isPL2) {
        steps.push({
          lvl: 'warning',
          title: '📜 Giấy chứng nhận đủ điều kiện kinh doanh hóa chất PL II (Mẫu 10a / Mẫu 07–09 TT 26)',
          detail: 'Doanh nghiệp nhập khẩu để bán thương mại hóa chất PL II phải có GCN đủ điều kiện kinh doanh (Sở Công Thương cấp; miễn nếu nồng độ hỗn hợp ≤ 1,0% theo NQ 19/2026). Nếu nhập tự dùng sản xuất thì được miễn GCN (K3 Đ.10 NĐ 26/2026).'
        });
      }

      // Trường hợp CHỈ thuộc Phụ lục I hoặc chỉ thuộc PL IV / PL XIX (không thuộc PL II / PL III / Cấm)
      const isOnlyPL1 = flags.isPL1 && !flags.isPL2 && !flags.isPL3_1 && !flags.isPL3_2;
      const isOnlyPL4Or19 = !flags.isPL1 && !flags.isPL2 && !flags.isPL3_1 && !flags.isPL3_2 && (flags.isPL4 || flags.isPL19);

      if (isOnlyPL1) {
        steps.push({
          lvl: 'success',
          title: '✅ Miễn Giấy phép XNK & Miễn GCN kinh doanh (Chỉ thuộc Phụ lục I)',
          detail: '<strong>Phụ lục I NĐ 24/2026</strong> là Danh mục hóa chất cơ bản thuộc lĩnh vực công nghiệp hóa chất trọng điểm (hưởng chính sách ưu đãi phát triển ngành theo NĐ 25/2026), <strong>không phải</strong> danh mục cấp phép XNK hay kinh doanh có điều kiện. Doanh nghiệp <strong>không phải</strong> xin Giấy phép XNK và <strong>không phải</strong> công bố mục đích sử dụng (Mẫu 18).'
        });
      } else if (isOnlyPL4Or19) {
        steps.push({
          lvl: 'success',
          title: '✅ Miễn Giấy phép XNK & Miễn GCN kinh doanh (Không thuộc PL II / PL III)',
          detail: 'Hóa chất không thuộc diện cấp Giấy phép XNK (PL III) hay GCN kinh doanh có điều kiện (PL II). Chỉ cần kiểm tra nghĩa vụ <strong>Khai báo VNSW (nếu mã HS thuộc Chương 28/29)</strong> và các nghĩa vụ quản lý sự cố PL IV / công bố độc chất PL XIX liệt kê bên dưới.'
        });
      }

      // Khai báo VNSW cho mọi trường hợp KHÔNG có GP NK PL III (PL I, PL II, PL IV, PL XIX)
      if ((flags.isPL1 || flags.isPL2 || isOnlyPL4Or19) && !(flags.isPL3_1 || flags.isPL3_2)) {
        if (hsExemptVnsw) {
          steps.push({
            lvl: 'success',
            title: `✅ Miễn Khai báo VNSW theo Chương HS (Chương ${hsChapterInfo.chapter})`,
            detail: 'Mã HS hàng hóa không thuộc Chương 28 hoặc Chương 29 nên không phải khai báo hóa chất nhập khẩu (Mẫu 13a) qua Cổng Một cửa Quốc gia — <strong>thông quan bình thường</strong>.'
          });
        } else {
          steps.push({
            lvl: 'warning',
            title: (isOnlyPL1 || isOnlyPL4Or19)
              ? '🌐 Thủ tục hải quan cần kiểm tra: Khai báo hóa chất VNSW (Mẫu 13a) — nếu thuộc Chương 28/29'
              : '🌐 Khai báo hóa chất nhập khẩu qua Cổng VNSW (Mẫu 13a)',
            detail: 'Áp dụng chung theo <strong>Khoản 1 Điều 6 NĐ 26/2026</strong> cho hàng hóa thuộc <strong>Chương 28 &amp; Chương 29</strong> trước khi thông quan (nếu mã HS ngoài Chương 28/29 thì miễn). Miễn khai báo nếu lô hàng &lt; 10 kg/lần hoặc &lt; 01 kg hóa chất mới thử nghiệm (Khoản 7 Điều 6 NĐ 26/2026).'
          });
          addPortal('Cổng Một cửa VNSW', 'https://vnsw.gov.vn/');
        }
      }

      // Công bố mục đích sử dụng ChemicalData (Mẫu 18): CHỈ bắt buộc khi NHẬP TỰ DÙNG (import_use) đối với PL II (K3 Đ.10) & PL III (Đ.15)
      if (activityId === 'import_use' && (flags.isPL3_1 || flags.isPL3_2)) {
        steps.push({
          lvl: 'primary',
          title: '💻 Công bố loại hóa chất & mục đích sử dụng trên ChemicalData (Mẫu 18 — PL III)',
          detail: 'Theo <strong>Khoản 3 Điều 14 &amp; Khoản 1 Điều 15 NĐ 26/2026</strong>: Tổ chức nhập khẩu/sử dụng hóa chất PL III để sản xuất phải công bố trên <strong>chemicaldata.gov.vn</strong> <strong>trước 30 ngày</strong> khi đưa hóa chất vào sử dụng lần đầu (hoặc khi thay đổi mục đích sử dụng); báo cáo định kỳ hàng năm.'
        });
        addPortal('CSDL ChemicalData', 'https://chemicaldata.gov.vn/');
      } else if (activityId === 'import_use' && flags.isPL2) {
        steps.push({
          lvl: 'primary',
          title: '💻 Công bố mục đích sử dụng trên ChemicalData (Mẫu 18 — PL II nhập tự dùng)',
          detail: 'Theo <strong>Khoản 3 Điều 10 NĐ 26/2026</strong> &amp; <strong>Mục 1 CV 813/HC-CNHC (22/04/2026)</strong>: Nhập khẩu hóa chất PL II để tự dùng được miễn GCN kinh doanh nhưng phải công bố mục đích sử dụng trên <strong>chemicaldata.gov.vn</strong> (doanh nghiệp được thông quan trước và <strong>chủ động lựa chọn thời điểm công bố</strong> trước khi đưa vào sử dụng).'
        });
        addPortal('CSDL ChemicalData', 'https://chemicaldata.gov.vn/');
      } else if (isOnlyPL1 || isOnlyPL4Or19) {
        steps.push({
          lvl: 'primary',
          title: '📋 Lưu giữ SDS tiếng Việt, ghi nhãn GHS & Báo cáo định kỳ (nếu thuộc diện)',
          detail: 'Chuẩn bị Phiếu an toàn hóa chất (SDS) tiếng Việt, nhãn hóa chất theo GHS và thực hiện báo cáo hoạt động hóa chất định kỳ hàng năm trên CSDL ChemicalData (nếu cơ sở thuộc diện báo cáo).'
        });
        addPortal('CSDL ChemicalData', 'https://chemicaldata.gov.vn/');
      }

      if ((flags.isPL3_1 || flags.isPL3_2) && activityId === 'import_sell') {
        steps.push({
          lvl: 'primary',
          title: '🧾 Lập Phiếu kiểm soát mua bán (Mẫu số 13 — VNIDCheck)',
          detail: 'Theo <strong>TT 26/2026/TT-BCT</strong> (hiệu lực 29/05/2026): Khi xuất bán hóa chất PL III nội địa phải lập Phiếu kiểm soát điện tử Mẫu số 13 trên <strong>vnidcheck.vn</strong> (thay thế Phụ lục IX TT 01/2026).'
        });
        addPortal('VNIDCheck', 'https://vnidcheck.vn/');
      }
    }

    // Xuất khẩu
    if (activityId === 'export') {
      if (flags.isPL3_1 || flags.isPL3_2) {
        const grp = flags.isPL3_1 ? 'PL III Nhóm 1' : 'PL III Nhóm 2 (Tiền chất công nghiệp)';
        steps.push({
          lvl: 'danger',
          title: `🚨 Xin Giấy phép xuất khẩu (${grp}) — Mẫu 07a`,
          detail: 'Bắt buộc có Giấy phép xuất khẩu (thời hạn 06 tháng) do <strong>UBND cấp tỉnh / Sở Công Thương</strong> cấp trước khi mở tờ khai xuất khẩu (hồ sơ kèm GP sản xuất hoặc GP kinh doanh PL III theo Điểm đ, e K5 Đ.14 NĐ 26; trừ trường hợp hỗn hợp dưới ngưỡng miễn trừ NQ 19/2026).'
        });
        if (flags.isPL3_2) {
          steps.push({
            lvl: 'warning',
            title: '🛡️ Chấp thuận của Bộ Công an (Thông báo tiền xuất khẩu — PEN)',
            detail: 'Theo <strong>Điểm d Khoản 6 Điều 14 NĐ 26/2026</strong> &amp; <strong>QĐ 1040/QĐ-BCT</strong>: Trường hợp xuất khẩu tiền chất công nghiệp (PL III Nhóm 2) từ Việt Nam ra nước ngoài bắt buộc phải có <strong>văn bản chấp thuận của Bộ Công an</strong>.'
          });
        }
        addPortal('DVC Bộ Công Thương', 'https://dichvucong.moit.gov.vn/');
      } else if (flags.isPL2) {
        steps.push({
          lvl: 'warning',
          title: '📜 Xuất khẩu hóa chất có điều kiện (PL II): Cần GCN đủ điều kiện SX/KD (Điều 10 NĐ 26/2026)',
          detail: 'Theo <strong>Khoản 1 &amp; Khoản 4 Điều 10 NĐ 26/2026/NĐ-CP</strong> và <strong>Mục 3a CV 18114/CHQ-GSQL (26/06/2026)</strong>: Doanh nghiệp <strong>không cần</strong> xin Giấy phép xuất khẩu từng chuyến (như PL III) và không phải khai báo VNSW, nhưng <strong>bắt buộc phải có GCN đủ điều kiện SX hoặc KD hóa chất có điều kiện (Mẫu 10a) trước thời điểm đăng ký tờ khai</strong> <em>(miễn trừ nếu nồng độ ≤ 1,0% theo NQ 19/2026 hoặc thuộc 6 nhóm sản phẩm tại Khoản 6 Điều 21 NĐ 26/2026)</em>.'
        });
        addPortal('DVC Bộ Công Thương', 'https://dichvucong.moit.gov.vn/');
      } else {
        steps.push({
          lvl: 'success',
          title: '✅ Miễn Giấy phép xuất khẩu & Không phải khai báo VNSW',
          detail: 'Hóa chất không thuộc PL II / PL III / Hóa chất cấm nên không phải xin giấy phép xuất khẩu và không phải khai báo hóa chất VNSW. Đảm bảo ghi nhãn GHS, SDS và điều kiện vận chuyển hàng nguy hiểm (NĐ 34/2024) nếu có.'
        });
      }
      if (flags.isPL1 || flags.isPL2 || flags.isPL3_1 || flags.isPL3_2) {
        steps.push({
          lvl: 'primary',
          title: '📊 Báo cáo hoạt động hóa chất định kỳ hàng năm',
          detail: 'Cập nhật sản lượng xuất khẩu trên Hệ thống CSDL Hóa chất Quốc gia trước ngày 15/02 năm sau.'
        });
        addPortal('CSDL ChemicalData', 'https://chemicaldata.gov.vn/');
      }
    }

    // Mua bán nội địa
    if (activityId === 'domestic') {
      if (flags.isPL3_1 || flags.isPL3_2) {
        const authTxt = flags.isPL3_1
          ? '<strong>Bộ Công Thương (Cục Hóa chất)</strong> cấp đối với Nhóm 1 hoặc hỗn hợp Nhóm 1+2'
          : '<strong>UBND cấp tỉnh / Sở Công Thương</strong> cấp đối với Nhóm 2';
        steps.push({
          lvl: 'danger',
          title: '📜 Giấy phép kinh doanh hóa chất PL III (Mẫu 06a / Mẫu 04–06 TT 26)',
          detail: `Đơn vị bán phải có Giấy phép kinh doanh hóa chất cần kiểm soát đặc biệt (${authTxt}). Đơn vị mua tự dùng sản xuất phải công bố mục đích sử dụng trên ChemicalData trước 30 ngày khi đưa vào sử dụng (K1 Đ.15 NĐ 26/2026).`
        });
        steps.push({
          lvl: 'warning',
          title: '🧾 Phiếu kiểm soát mua bán hóa chất (Mẫu số 13 trên VNIDCheck)',
          detail: 'Bắt buộc lập và xác nhận điện tử giữa Bên bán &amp; Bên mua theo <strong>TT 26/2026/TT-BCT</strong> (hiệu lực từ 29/05/2026, thay thế PL IX TT 01/2026).'
        });
        addPortal('VNIDCheck', 'https://vnidcheck.vn/');
        addPortal('CSDL ChemicalData', 'https://chemicaldata.gov.vn/');
      } else if (flags.isPL2) {
        steps.push({
          lvl: 'warning',
          title: '📜 GCN đủ điều kiện kinh doanh hóa chất PL II (Mẫu 10a / Mẫu 07–09 TT 26)',
          detail: 'Áp dụng cho bên bán thương mại (miễn nếu nồng độ ≤ 1,0% theo NQ 19/2026). Bên mua về tự dùng sản xuất được miễn GCN (K2 Đ.25 Luật HC 2025), nhưng vẫn cần SDS &amp; huấn luyện an toàn (TT 02/2026).'
        });
      } else {
        steps.push({
          lvl: 'success',
          title: '✅ Mua bán nội địa thông thường (Kèm SDS & Nhãn GHS)',
          detail: 'Không cần Giấy phép kinh doanh chuyên ngành hóa chất. Đảm bảo bàn giao Phiếu an toàn hóa chất (SDS) tiếng Việt và ghi nhãn GHS đầy đủ.'
        });
      }
    }

    // Giải thích rõ ý nghĩa Phụ lục I khi đi kèm các Phụ lục kiểm soát khác (VD: H2SO4 = PL III N2 + PL XIX + PL I)
    if (flags.isPL1 && (flags.isPL2 || flags.isPL3_1 || flags.isPL3_2 || flags.isPL4 || flags.isPL19)) {
      steps.push({
        lvl: 'success',
        title: 'ℹ️ Lưu ý về Phụ lục I (Hóa chất cơ bản công nghiệp trọng điểm)',
        detail: 'Phụ lục I NĐ 24/2026 là danh mục hưởng chính sách ưu đãi phát triển ngành công nghiệp hóa chất trọng điểm (NĐ 25/2026), <strong>không phát sinh thêm giấy phép hay thủ tục hải quan riêng</strong> ngoài các nghĩa vụ đã liệt kê ở trên.'
      });
    }

    // Nghĩa vụ bổ sung xuyên suốt (PL XIX & PL IV)
    if (flags.isPL19) {
      steps.push({
        lvl: 'warning',
        title: '📢 Công bố hàm lượng độc chất trong sản phẩm (PL XIX TT 01/2026)',
        detail: 'Thuộc Điều 32 Luật Hóa chất 2025: Bắt buộc công bố thông tin hàm lượng hóa chất nguy hiểm trong sản phẩm, hàng hóa trước khi đưa ra thị trường.'
      });
    }
    if (flags.isPL4) {
      const thNum = Number(flags.pl4Threshold);
      const thText = thNum > 0
        ? `${thNum.toLocaleString('vi-VN')} kg (${(thNum / 1000).toLocaleString('vi-VN')} tấn)`
        : 'Xem ngưỡng phân hạng riêng tại PL IV NĐ 24/2026';
      steps.push({
        lvl: 'primary',
        title: `🔔 Theo dõi ngưỡng tồn trữ sự cố PL IV (Ngưỡng M: ${thText})`,
        detail: 'Tính tổng cộng dồn ∑(mi/Mi) tại kho/nhà máy theo Phụ lục IV NĐ 24/2026/NĐ-CP: &lt; 1,0 lập Biện pháp phòng ngừa, ứng phó sự cố nội bộ; ≥ 1,0 lập Kế hoạch phòng ngừa, ứng phó sự cố trình UBND cấp tỉnh/Bộ Công Thương phê duyệt.'
      });
    }

    return { steps, portals };
  }

  function renderStepsHtml(result) {
    const borderColors = {
      danger: '#dc2626',
      warning: '#d97706',
      primary: '#0284c7',
      success: '#16a34a'
    };
    const bgColors = {
      danger: 'rgba(220, 38, 38, 0.06)',
      warning: 'rgba(217, 119, 6, 0.07)',
      primary: 'rgba(2, 132, 199, 0.06)',
      success: 'rgba(22, 163, 74, 0.07)'
    };

    let html = '<div style="display:flex;flex-direction:column;gap:8px;">';
    result.steps.forEach((s) => {
      html += `
        <div class="v2-step-card" style="padding:10px 13px;border-radius:8px;border-left:3.5px solid ${borderColors[s.lvl] || '#0284c7'};background:${bgColors[s.lvl] || 'rgba(241,245,249,0.9)'};">
          <div style="font-size:14px;font-weight:700;color:var(--navy);margin-bottom:3px;line-height:1.4;">${s.title}</div>
          <div style="font-size:13.5px;color:var(--gray-700);line-height:1.55;">${s.detail}</div>
        </div>`;
    });
    html += '</div>';

    if (result.portals.length > 0) {
      html += '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;align-items:center;">';
      html += '<span style="font-size:12.5px;font-weight:700;color:var(--gray-500);">🔗 Cổng nộp hồ sơ:</span>';
      result.portals.forEach((p) => {
        html += `<a href="${p.url}" target="_blank" rel="noopener" class="btn btn-outline" style="padding:4px 10px;font-size:12.5px;text-decoration:none;">${p.name} ↗</a>`;
      });
      html += '</div>';
    }
    return html;
  }

  // --------------------------------------------------------------------------
  // 3. NÂNG CẤP MODAL CHI TIẾT HÓA CHẤT (ĐA PHỤ LỤC + 4 HOẠT ĐỘNG)
  // --------------------------------------------------------------------------
  let modalActivity = 'import_use';
  let currentModalRecords = [];

  function ensureModalV2Containers() {
    const modalPermit = document.getElementById('modal-permit');
    if (!modalPermit) return;
    const permitBlock = modalPermit.parentElement;

    if (!document.getElementById('modal-multi-appendix-banner')) {
      const banner = document.createElement('div');
      banner.id = 'modal-multi-appendix-banner';
      banner.style.cssText = 'display:none;margin-bottom:12px;padding:10px 12px;border-radius:8px;border:1.5px solid #f59e0b;background:rgba(245,158,11,0.1);';
      permitBlock.parentElement.insertBefore(banner, permitBlock);
    }

    if (!document.getElementById('modal-activity-box')) {
      const box = document.createElement('div');
      box.id = 'modal-activity-box';
      box.style.cssText = 'margin:12px 0 14px;padding:12px;border-radius:10px;border:1px solid var(--gray-200);background:var(--gray-50);';
      permitBlock.parentElement.insertBefore(box, permitBlock);
    }
  }

  function renderModalActivitySection() {
    const box = document.getElementById('modal-activity-box');
    if (!box) return;
    const flags = analyzeFlags(currentModalRecords);
    const res = buildActivityChecklist(flags, modalActivity, null);

    let tabsHtml = '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;">';
    ACTIVITIES.forEach((act) => {
      const active = act.id === modalActivity;
      tabsHtml += `<button type="button" class="v2-act-btn${active ? ' active' : ''}" onclick="window._v2SetModalActivity('${act.id}')">${act.label}</button>`;
    });
    tabsHtml += '</div>';

    box.innerHTML = `
      <div style="font-size:12px;font-weight:800;color:var(--navy);text-transform:uppercase;margin-bottom:8px;">
        🧭 Phân Luồng Nghĩa Vụ Theo Hoạt Động Thương Mại (Tự Động Gộp Đa Phụ Lục)
      </div>
      ${tabsHtml}
      ${renderStepsHtml(res)}
    `;
  }

  window._v2SetModalActivity = function (actId) {
    modalActivity = actId;
    renderModalActivitySection();
  };

  function installModalOverride() {
    const origOpen = window.openDetailModalByIndex;
    if (typeof origOpen !== 'function') return;

    window.openDetailModalByIndex = function (idx) {
      origOpen(idx);
      ensureModalV2Containers();

      const item = (typeof filteredList !== 'undefined') ? filteredList[idx] : null;
      if (!item) return;

      const allRecs = item.cas ? getAllRecordsByCas(item.cas) : [item];
      currentModalRecords = allRecs.length > 0 ? allRecs : [item];
      const highest = currentModalRecords[0];

      // Đồng bộ toàn bộ trường Modal theo phụ lục có mức kiểm soát cao nhất + sửa lỗi tên trường (note / form)
      const uniqueApps = [...new Set(currentModalRecords.map((r) => r.appendix).filter(Boolean))];
      const setEl = (id, val) => { const el = document.getElementById(id); if (el && val) el.textContent = val; };
      setEl('modal-appendix', uniqueApps.join(' + ') || highest.appendix || 'Danh mục Hóa chất');
      setEl('modal-authority', highest.authority || 'UBND cấp tỉnh');
      setEl('modal-permit', highest.permit_req || '-');
      setEl('modal-exemption', highest.exemption || 'Áp dụng theo quy định hiện hành');
      setEl('modal-note', highest.note || highest.notes || 'Thực hiện đầy đủ các biện pháp an toàn và lưu trữ hồ sơ tuân thủ.');
      setEl('modal-form-tag', highest.form || highest.form_req || 'Biểu mẫu chuẩn 2026');

      const banner = document.getElementById('modal-multi-appendix-banner');
      if (banner) {
        if (uniqueApps.length > 1) {
          const pills = uniqueApps.map((a) => `<span class="pill ${getAppendixPillClass(a)}" style="font-size:11.5px;">${a}</span>`).join(' ');
          const pl4 = currentModalRecords.find((r) => (r.appendix || '').toLowerCase().includes('phụ lục iv'));
          banner.style.display = 'block';
          banner.innerHTML = `
            <div style="font-size:12.5px;font-weight:800;color:#b45309;margin-bottom:5px;">
              ⚠️ CẢNH BÁO ĐA PHỤ LỤC: Mã CAS ${item.cas} xuất hiện đồng thời trong ${uniqueApps.length} Phụ lục NĐ 24/2026!
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:5px;">${pills}</div>
            <div style="font-size:12px;color:var(--gray-700);">
              Modal đã tự động đồng bộ theo mức kiểm soát cao nhất: <strong>${highest.appendix}</strong>${pl4 ? ` • Có mặt trong <strong>Phụ lục IV (Sự cố)</strong>` : ''}.
            </div>`;
        } else {
          banner.style.display = 'none';
        }
      }

      // Gộp biểu mẫu áp dụng từ tất cả các phụ lục của mã CAS này
      const formsBox = document.getElementById('modal-forms-box');
      if (formsBox && currentModalRecords.length > 1 && typeof getApplicableForms === 'function') {
        const seen = new Set();
        const mergedForms = [];
        currentModalRecords.forEach((rec) => {
          getApplicableForms(rec).forEach((f) => {
            if (!seen.has(f.rel_path)) {
              seen.add(f.rel_path);
              mergedForms.push(f);
            }
          });
        });
        if (mergedForms.length > 0) {
          formsBox.innerHTML = mergedForms.map((f) => `
            <div class="v2-form-item">
              <div style="min-width:0;">
                <div style="font-size:13.5px;font-weight:700;color:var(--navy);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${f.title}</div>
                <div style="font-size:12px;color:var(--gray-500);">${f.type}</div>
              </div>
              <a href="${f.rel_path}" download class="btn ${f.btnCls}" style="padding:4px 10px;font-size:12px;white-space:nowrap;text-decoration:none;">📥 Tải DOCX</a>
            </div>`).join('');
        }
      }

      renderModalActivitySection();
    };
  }

  // --------------------------------------------------------------------------
  // 4. NÂNG CẤP QUÉT & THẨM ĐỊNH MSDS (NGỮ CẢNH HS + MIỄN TRỪ K6 Đ.21 + SỬA INLINE + ĐẨY PL IV)
  // --------------------------------------------------------------------------
  const msdsContext = {
    hsCode: '',
    activity: 'import_use',
    exemptionK6: 'none'
  };

  const K6_OPTIONS = [
    { id: 'none', label: 'Không thuộc diện miễn trừ K6 Đ.21 (Xét thông thường)' },
    { id: 'a_med_food', label: 'Điểm a) Dược phẩm; chế phẩm diệt khuẩn/côn trùng; thực phẩm; mỹ phẩm' },
    { id: 'b_agri', label: 'Điểm b) Thức ăn chăn nuôi/thủy sản; thuốc thú y, BVTV; phân bón hữu cơ/sinh học/hỗn hợp (không gồm phân hóa học đơn)' },
    { id: 'c_paint_ink', label: 'Điểm c) Chất phóng xạ; vật liệu xây dựng; sơn, mực in' },
    { id: 'd_household', label: 'Điểm d) Sản phẩm gia dụng (keo dán, chất tẩy rửa gia dụng — không gồm keo/tẩy rửa công nghiệp theo CV 813)' },
    { id: 'dd_fuel', label: 'Điểm đ) Xăng, dầu; condensate, naphta dùng trong chế biến xăng dầu' },
    { id: 'e_battery', label: 'Điểm e) Pin, ắc quy, thiết bị y tế, thiết bị thí nghiệm' }
  ];

  function parseHsChapter(raw) {
    const digits = (raw || '').replace(/\D/g, '');
    if (digits.length < 2) return { checked: false, chapter: '', isCh2829: true };
    const ch = digits.slice(0, 2);
    return { checked: true, chapter: ch, isCh2829: ch === '28' || ch === '29' };
  }

  function installMsdsOverride() {
    const origRender = window.renderMsdsAnalysisResults;
    if (typeof origRender !== 'function') return;

    window.renderMsdsAnalysisResults = function (evaluatedList, sourceTitle) {
      origRender(evaluatedList, sourceTitle);
      enhanceMsdsResultDom(evaluatedList, sourceTitle);
    };
  }

  function enhanceMsdsResultDom(evaluatedList, sourceTitle) {
    const container = document.getElementById('msds-results-container');
    if (!container || !Array.isArray(evaluatedList)) return;

    const card = container.querySelector('.msds-result-card');
    if (!card) return;

    const hsInfo = parseHsChapter(msdsContext.hsCode);
    const isK6Exempt = msdsContext.exemptionK6 !== 'none';
    const selectedK6 = K6_OPTIONS.find((o) => o.id === msdsContext.exemptionK6);

    // Kiểm tra có thành phần nào thuộc PL IV không
    const pl4Matches = [];
    evaluatedList.forEach((ing) => {
      const recs = getAllRecordsByCas(ing.cas);
      const pl4 = recs.find((r) => (r.appendix || '').toLowerCase().includes('phụ lục iv'));
      if (pl4) {
        pl4Matches.push({
          cas: ing.cas,
          name: pl4.name_vn || ing.name_vn,
          threshold_kg: parseFloat(pl4.threshold_kg) || 0,
          conc: ing.maxConc
        });
      }
    });

    // 1) Chèn thanh Ngữ cảnh Thẩm định (HS + Hoạt động + Miễn trừ K6 Đ.21) ngay trên Master Verdict
    const verdictBox = card.querySelector('.res-box');
    const oldBar = card.querySelector('#v2-msds-context-bar');
    if (oldBar) oldBar.remove();

    const bar = document.createElement('div');
    bar.id = 'v2-msds-context-bar';
    bar.style.cssText = 'background:rgba(241,245,249,0.94);border:1px solid var(--gray-200);border-radius:10px;padding:12px 14px;margin-bottom:14px;';
    bar.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
        <div style="font-size:13px;font-weight:800;color:var(--navy);">🎛️ Ngữ Cảnh Lô Hàng (Tự Động Tính Lại Phán Quyết)</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn btn-outline" style="padding:4px 10px;font-size:12px;" onclick="window._v2AddManualMsdsRow()">➕ Thêm dòng CAS</button>
          ${pl4Matches.length > 0 ? `<button type="button" class="btn btn-primary" style="padding:4px 10px;font-size:12px;background:#0f766e;border-color:#0f766e;" onclick="window._v2PushToPl4()">🔔 Đẩy ${pl4Matches.length} chất PL IV sang tính ∑(mi/Mi) →</button>` : ''}
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;">
        <div>
          <label style="display:block;font-size:12px;font-weight:700;color:var(--gray-600);margin-bottom:4px;">Mã HS sản phẩm (xét Chương 28/29):</label>
          <input type="text" id="v2-msds-hs" value="${msdsContext.hsCode}" placeholder="VD: 3814.00.00 hoặc 2914.11.00" oninput="window._v2UpdateMsdsContext('hsCode', this.value)" style="width:100%;padding:6px 10px;border:1px solid var(--gray-300);border-radius:7px;font-size:13px;font-family:'JetBrains Mono',monospace;">
          ${hsInfo.checked ? `<div class="${hsInfo.isCh2829 ? 'v2-hs-warn' : 'v2-hs-ok'}" style="font-size:12px;margin-top:4px;font-weight:700;">${hsInfo.isCh2829 ? `⚠️ Chương ${hsInfo.chapter} — Thuộc diện xét khai báo VNSW` : `✅ Chương ${hsInfo.chapter} — Miễn khai báo VNSW Chương 28/29`}</div>` : ''}
        </div>
        <div>
          <label style="display:block;font-size:12px;font-weight:700;color:var(--gray-600);margin-bottom:4px;">Loại hình hoạt động:</label>
          <select onchange="window._v2UpdateMsdsContext('activity', this.value)" style="width:100%;padding:6px 10px;border:1px solid var(--gray-300);border-radius:7px;font-size:13px;background:#fff;color:var(--navy);">
            ${ACTIVITIES.map((a) => `<option value="${a.id}" ${a.id === msdsContext.activity ? 'selected' : ''}>${a.label}</option>`).join('')}
          </select>
        </div>
        <div>
          <label style="display:block;font-size:12px;font-weight:700;color:var(--gray-600);margin-bottom:4px;">Miễn trừ Khoản 6 Điều 21 NĐ 26/2026:</label>
          <select onchange="window._v2UpdateMsdsContext('exemptionK6', this.value)" style="width:100%;padding:6px 10px;border:1px solid var(--gray-300);border-radius:7px;font-size:13px;background:#fff;color:var(--navy);">
            ${K6_OPTIONS.map((o) => `<option value="${o.id}" ${o.id === msdsContext.exemptionK6 ? 'selected' : ''}>${o.label}</option>`).join('')}
          </select>
        </div>
      </div>
    `;

    if (verdictBox) {
      verdictBox.parentElement.insertBefore(bar, verdictBox);

      // Thu thập toàn bộ bản ghi khớp (kể cả khi nồng độ miễn trừ để vẫn xét VNSW / PL IV / PL XIX)
      const activeMatchedRecs = [];
      const allMatchedRecs = [];
      evaluatedList.forEach((ing) => {
        if (ing.matched) {
          const recs = getAllRecordsByCas(ing.cas);
          allMatchedRecs.push(...recs);
          if (ing.level !== 'EXEMPT') activeMatchedRecs.push(...recs);
        }
      });

      const activeFlags = analyzeFlags(activeMatchedRecs);
      const allFlags = analyzeFlags(allMatchedRecs);
      const permitList = evaluatedList.filter((i) => i.level === 'PERMIT_REQUIRED');
      const hasBanned = evaluatedList.some((i) => (i.appendix || '').toLowerCase().includes('cấm') && i.level === 'PERMIT_REQUIRED');
      const hasActivePL2 = activeFlags.isPL2;
      const hasActivePL3 = activeFlags.isPL3_1 || activeFlags.isPL3_2;

      // 2) Tính Master Verdict đồng bộ 100% với pháp lý & Checklist V2
      if (evaluatedList.length === 0) {
        verdictBox.className = 'res-box res-box-info';
        verdictBox.innerHTML = `
          <div style="font-size:15px;font-weight:800;margin-bottom:4px;">ℹ️ CHƯA CÓ THÀNH PHẦN CAS NÀO TRONG BẢNG</div>
          <div style="font-size:14px;">Bấm nút <strong>➕ Thêm dòng CAS</strong> ở thanh ngữ cảnh phía trên để bổ sung thành phần cần thẩm định.</div>`;
      } else if (hasBanned) {
        // Giữ nguyên cảnh báo đỏ Hóa chất cấm
      } else if (isK6Exempt) {
        const vnswNote = (msdsContext.activity === 'import_use' || msdsContext.activity === 'import_sell')
          ? (hsInfo.checked && !hsInfo.isCh2829
            ? ` Mã HS thuộc <strong>Chương ${hsInfo.chapter}</strong> nên đồng thời <strong>miễn Khai báo VNSW</strong> (Điểm đ K7 Đ.6).`
            : ` <strong>Lưu ý quan trọng:</strong> Khoản 6 Điều 21 <strong>chỉ miễn GCN PL II &amp; GP PL III</strong>, KHÔNG mặc nhiên miễn Khai báo VNSW — nếu mã HS sản phẩm thuộc Chương 28/29 và ≥ 10 kg/lần vẫn phải khai báo VNSW (Điều 6 NĐ 26/2026).`)
          : '';
        verdictBox.className = 'res-box res-box-success';
        verdictBox.innerHTML = `
          <div style="font-size:15px;font-weight:800;margin-bottom:4px;">🛡️ PHÁN QUYẾT: MIỄN GCN PL II &amp; GP PL III THEO KHOẢN 6 ĐIỀU 21 NĐ 26/2026</div>
          <div style="font-size:14px;">Sản phẩm thuộc nhóm <strong>${selectedK6.label}</strong> (được miễn GCN SX-KD PL II và GP SX, KD, XNK PL III theo K6 Đ.21 &amp; Mục 3 CV 813/HC-CNHC).${vnswNote}</div>`;
      } else if (msdsContext.activity === 'domestic') {
        if (hasActivePL3) {
          verdictBox.className = 'res-box res-box-danger';
          verdictBox.innerHTML = `
            <div style="font-size:15px;font-weight:800;margin-bottom:4px;">🚚 PHÁN QUYẾT MUA BÁN NỘI ĐỊA: BẮT BUỘC GP KINH DOANH PL III &amp; PHIẾU MẪU 13 (VNIDCHECK)</div>
            <div style="font-size:14px;">Chứa hóa chất PL III vượt ngưỡng miễn trừ: Bên bán phải có Giấy phép kinh doanh PL III và lập <strong>Phiếu kiểm soát Mẫu số 13 trên vnidcheck.vn</strong> (TT 26/2026/TT-BCT); bên mua tự dùng phải công bố ChemicalData trước 30 ngày (K1 Đ.15 NĐ 26).</div>`;
        } else if (hasActivePL2) {
          verdictBox.className = 'res-box res-box-warning';
          verdictBox.innerHTML = `
            <div style="font-size:15px;font-weight:800;margin-bottom:4px;">🚚 PHÁN QUYẾT MUA BÁN NỘI ĐỊA: BÊN BÁN CẦN GCN ĐỦ ĐIỀU KIỆN KINH DOANH PL II</div>
            <div style="font-size:14px;">Chứa hóa chất PL II vượt ngưỡng miễn trừ (&gt; 1,0% theo NQ 19/2026): Bên bán phải có GCN đủ điều kiện kinh doanh (Mẫu 10a); bên mua về tự dùng sản xuất được miễn GCN (K2 Đ.25 Luật HC 2025).</div>`;
        } else {
          verdictBox.className = 'res-box res-box-success';
          verdictBox.innerHTML = `
            <div style="font-size:15px;font-weight:800;margin-bottom:4px;">✅ PHÁN QUYẾT MUA BÁN NỘI ĐỊA: LƯU THÔNG BÌNH THƯỜNG (KÈM SDS &amp; NHÃN GHS)</div>
            <div style="font-size:14px;">Không có thành phần PL II/PL III vượt ngưỡng cấp phép kinh doanh. Đảm bảo bàn giao SDS tiếng Việt và ghi nhãn GHS đầy đủ.</div>`;
        }
      } else if (msdsContext.activity === 'export') {
        if (permitList.length > 0) {
          verdictBox.className = 'res-box res-box-danger';
          verdictBox.innerHTML = `
            <div style="font-size:15px;font-weight:800;margin-bottom:4px;">🚨 PHÁN QUYẾT XUẤT KHẨU: BẮT BUỘC XIN GIẤY PHÉP XUẤT KHẨU PL III (MẪU 07a)</div>
            <div style="font-size:14px;">Nộp tại UBND cấp tỉnh / Sở Công Thương trước khi mở tờ khai xuất khẩu (thời hạn 06 tháng; nếu chứa Tiền chất công nghiệp PL III Nhóm 2 bắt buộc thêm văn bản chấp thuận của Bộ Công an — PEN).</div>`;
        } else if (hasActivePL2) {
          verdictBox.className = 'res-box res-box-warning';
          verdictBox.innerHTML = `
            <div style="font-size:15px;font-weight:800;margin-bottom:4px;">⚠️ PHÁN QUYẾT XUẤT KHẨU PL II: MIỄN GP TỪNG CHUYẾN — BẮT BUỘC CÓ GCN ĐỦ ĐIỀU KIỆN SX/KD</div>
            <div style="font-size:14px;">Theo <strong>Khoản 1 &amp; 4 Điều 10 NĐ 26/2026</strong> &amp; <strong>Mục 3a CV 18114/CHQ-GSQL</strong>: Không cần GP xuất khẩu từng chuyến và không khai báo VNSW, nhưng phải có <strong>GCN đủ điều kiện SX hoặc KD hóa chất có điều kiện (Mẫu 10a)</strong> trước thời điểm đăng ký tờ khai.</div>`;
        } else {
          verdictBox.className = 'res-box res-box-success';
          verdictBox.innerHTML = `
            <div style="font-size:15px;font-weight:800;margin-bottom:4px;">📤 PHÁN QUYẾT XUẤT KHẨU: THÔNG QUAN BÌNH THƯỜNG (KHÔNG CẦN GIẤY PHÉP XK)</div>
            <div style="font-size:14px;">Lô hàng xuất khẩu không chứa hóa chất cấm, PL II hoặc PL III vượt ngưỡng miễn trừ. Không phải khai báo VNSW.</div>`;
        }
      } else if (permitList.length === 0 && hsInfo.checked && !hsInfo.isCh2829) {
        verdictBox.className = 'res-box res-box-success';
        verdictBox.innerHTML = `
          <div style="font-size:15px;font-weight:800;margin-bottom:4px;">✅ PHÁN QUYẾT: MIỄN GIẤY PHÉP XNK &amp; MIỄN KHAI BÁO VNSW (CHƯƠNG ${hsInfo.chapter})</div>
          <div style="font-size:14px;">Không có thành phần PL III vượt ngưỡng NQ 19/2026 và mã HS <strong>${msdsContext.hsCode}</strong> thuộc <strong>Chương ${hsInfo.chapter}</strong> (ngoài Chương 28 &amp; 29) nên miễn khai báo VNSW (Điểm đ K7 Đ.6 NĐ 26). Vẫn theo dõi nghĩa vụ GCN/ChemicalData PL II (nếu có), PL IV và lưu SDS tiếng Việt.</div>`;
      } else if (permitList.length === 0 && !hasActivePL2 && allMatchedRecs.length > 0) {
        verdictBox.className = 'res-box res-box-warning';
        verdictBox.innerHTML = `
          <div style="font-size:15px;font-weight:800;margin-bottom:4px;">⚠️ PHÁN QUYẾT: MIỄN GIẤY PHÉP XNK — XÉT KHAI BÁO VNSW NẾU THUỘC CHƯƠNG 28/29</div>
          <div style="font-size:14px;">Không phát sinh Giấy phép XNK PL III hay GCN PL II (dưới ngưỡng miễn trừ hoặc chỉ thuộc PL I / PL IV / PL XIX). Chỉ cần khai báo VNSW (Mẫu 13a) nếu mã HS hàng hóa thuộc Chương 28/29 và ≥ 10 kg/lần (Điều 6 NĐ 26/2026).</div>`;
      }

      // 3) Thêm Checklist hành động chi tiết theo 4 hoạt động ngay dưới Master Verdict
      const oldPlan = card.querySelector('#v2-msds-action-plan');
      if (oldPlan) oldPlan.remove();
      if (allMatchedRecs.length > 0) {
        // Khi bật miễn trừ K6 Đ.21 (không có hóa chất cấm), chỉ tắt cờ PL II / PL III, vẫn giữ VNSW (nếu Ch.28/29), PL IV, PL XIX
        const planFlags = (isK6Exempt && !hasBanned)
          ? {
              isBanned: false,
              isPL3_1: false,
              isPL3_2: false,
              isPL2: false,
              isPL1: allFlags.isPL1,
              isPL4: allFlags.isPL4,
              isPL19: allFlags.isPL19,
              pl4Threshold: allFlags.pl4Threshold
            }
          : {
              isBanned: activeFlags.isBanned,
              isPL3_1: activeFlags.isPL3_1,
              isPL3_2: activeFlags.isPL3_2,
              isPL2: activeFlags.isPL2,
              isPL1: allFlags.isPL1 || (!activeFlags.isPL2 && !activeFlags.isPL3_1 && !activeFlags.isPL3_2 && allMatchedRecs.length > 0),
              isPL4: allFlags.isPL4,
              isPL19: allFlags.isPL19,
              pl4Threshold: allFlags.pl4Threshold
            };
        const planRes = buildActivityChecklist(planFlags, msdsContext.activity, hsInfo);
        if (planRes.steps.length > 0) {
          const planDiv = document.createElement('div');
          planDiv.id = 'v2-msds-action-plan';
          planDiv.style.cssText = 'margin:-8px 0 16px;padding:12px 14px;border-radius:10px;border:1px solid var(--gray-200);background:rgba(241,245,249,0.94);';
          const actObj = ACTIVITIES.find((a) => a.id === msdsContext.activity);
          planDiv.innerHTML = `
            <div style="font-size:13px;font-weight:800;color:var(--navy);margin-bottom:8px;">📋 Kế Hoạch Hành Động Cụ Thể — ${actObj ? actObj.label : ''}</div>
            ${renderStepsHtml(planRes)}
          `;
          verdictBox.insertAdjacentElement('afterend', planDiv);
        }
      }
    }

    // 4) Thêm nút ✏️ Sửa inline cho từng dòng trong bảng kết quả MSDS
    const rows = card.querySelectorAll('tbody tr.msds-ingredient-row');
    rows.forEach((tr, idx) => {
      const actionTd = tr.lastElementChild;
      if (!actionTd) return;
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-outline';
      editBtn.style.cssText = 'padding:3px 8px;font-size:12px;margin-top:4px;';
      editBtn.textContent = '✏️ Sửa';
      editBtn.onclick = () => window._v2EditMsdsRow(idx);
      actionTd.appendChild(document.createElement('br'));
      actionTd.appendChild(editBtn);
    });
  }

  window._v2UpdateMsdsContext = function (key, value) {
    let caretStart = null;
    let caretEnd = null;
    if (key === 'hsCode') {
      const oldInput = document.getElementById('v2-msds-hs');
      if (oldInput && document.activeElement === oldInput) {
        caretStart = oldInput.selectionStart;
        caretEnd = oldInput.selectionEnd;
      }
    }
    msdsContext[key] = value;
    if (typeof lastMsdsAnalysis !== 'undefined' && lastMsdsAnalysis) {
      window.renderMsdsAnalysisResults(lastMsdsAnalysis.evaluatedList, lastMsdsAnalysis.sourceTitle);
      if (key === 'hsCode' && caretStart !== null) {
        const newInput = document.getElementById('v2-msds-hs');
        if (newInput) {
          newInput.focus();
          try { newInput.setSelectionRange(caretStart, caretEnd); } catch (_) {}
        }
      }
    }
  };

  window._v2EditMsdsRow = function (idx) {
    if (typeof lastMsdsAnalysis === 'undefined' || !lastMsdsAnalysis) return;
    const list = lastMsdsAnalysis.evaluatedList;
    const ing = list[idx];
    if (!ing) return;

    const newCas = prompt('Sửa mã số CAS (để trống để xóa dòng này):', ing.cas);
    if (newCas === null) return;
    const trimmedCas = newCas.trim();
    if (!trimmedCas) {
      list.splice(idx, 1);
      window.renderMsdsAnalysisResults(list, lastMsdsAnalysis.sourceTitle);
      return;
    }
    const newConcStr = prompt('Sửa hàm lượng % (nhập số hoặc khoảng, VD: 15 hoặc 10-20; để trống nếu không rõ):', ing.maxConc !== null && ing.maxConc !== undefined ? String(ing.maxConc) : '');
    if (newConcStr === null) return;

    let maxConc = null;
    let concDisplay = 'Không rõ %';
    const cleaned = newConcStr.trim().replace(/,/g, '.');
    if (cleaned) {
      const nums = cleaned.match(/\d+(?:\.\d+)?/g);
      if (nums && nums.length > 0) {
        maxConc = Math.max(...nums.map(parseFloat));
        concDisplay = cleaned.includes('%') ? cleaned : `${cleaned}%`;
      }
    }

    const updated = window.evaluateIngredient({
      cas: trimmedCas,
      rawName: ing.rawName || '',
      maxConc,
      concDisplay
    });
    list[idx] = updated;
    window.renderMsdsAnalysisResults(list, lastMsdsAnalysis.sourceTitle);
  };

  window._v2AddManualMsdsRow = function () {
    if (typeof lastMsdsAnalysis === 'undefined' || !lastMsdsAnalysis) return;
    const cas = prompt('Nhập mã số CAS cần bổ sung (VD: 67-64-1):', '');
    if (!cas || !cas.trim()) return;
    const concStr = prompt('Nhập hàm lượng % (VD: 25 hoặc 10-30; để trống nếu không rõ):', '10');
    if (concStr === null) return;
    let maxConc = null;
    let concDisplay = 'Không rõ %';
    if (concStr.trim()) {
      const cleaned = concStr.trim().replace(/,/g, '.');
      const nums = cleaned.match(/\d+(?:\.\d+)?/g);
      if (nums && nums.length > 0) {
        maxConc = Math.max(...nums.map(parseFloat));
        concDisplay = cleaned.includes('%') ? cleaned : `${cleaned}%`;
      }
    }
    const evaluated = window.evaluateIngredient({
      cas: cas.trim(),
      rawName: 'Bổ sung thủ công',
      maxConc,
      concDisplay
    });
    lastMsdsAnalysis.evaluatedList.push(evaluated);
    window.renderMsdsAnalysisResults(lastMsdsAnalysis.evaluatedList, lastMsdsAnalysis.sourceTitle);
  };

  window._v2PushToPl4 = function () {
    if (typeof lastMsdsAnalysis === 'undefined' || !lastMsdsAnalysis || typeof accidentItems === 'undefined') return;
    const qtyInput = prompt('Nhập tổng khối lượng lô hàng / tồn kho ước tính (kg) để tính khối lượng từng chất PL IV:', '1000');
    if (qtyInput === null) return;
    const totalKg = parseFloat(qtyInput.replace(/,/g, '.'));
    if (!Number.isFinite(totalKg) || totalKg <= 0) {
      if (typeof showToast === 'function') showToast('⚠️ Vui lòng nhập tổng khối lượng hợp lệ (> 0 kg).');
      return;
    }

    let added = 0;
    const skippedSpecial = [];
    lastMsdsAnalysis.evaluatedList.forEach((ing) => {
      const recs = getAllRecordsByCas(ing.cas);
      const pl4 = recs.find((r) => (r.appendix || '').toLowerCase().includes('phụ lục iv'));
      if (!pl4) return;
      const M = parseFloat(pl4.threshold_kg) || 0;
      if (M <= 0) {
        skippedSpecial.push(`${pl4.name_vn || ing.name_vn} (${ing.cas})`);
        return;
      }
      const pct = ing.maxConc !== null && ing.maxConc !== undefined ? ing.maxConc : 100;
      if (pct <= 0) return;
      const m = Math.round(((totalKg * pct) / 100) * 100) / 100;
      accidentItems.push({
        name: `${pl4.name_vn || ing.name_vn} (CAS ${ing.cas} · ${pct}%)`,
        m: m,
        M: M,
        ratio: m / M
      });
      added++;
    });

    if (added > 0) {
      if (typeof renderAccidentTable === 'function') renderAccidentTable();
      if (typeof switchTab === 'function') switchTab('tab-tools');
      const extraNote = skippedSpecial.length > 0 ? ` (Lưu ý: ${skippedSpecial.join(', ')} có ngưỡng phân hạng riêng theo độ tinh khiết, vui lòng nhập tay theo PL IV NĐ 24)` : '';
      if (typeof showToast === 'function') showToast(`✅ Đã chuyển ${added} hóa chất PL IV sang bảng tính ngưỡng sự cố!${extraNote}`);
    } else if (skippedSpecial.length > 0) {
      if (typeof showToast === 'function') showToast(`⚠️ ${skippedSpecial.join(', ')} có ngưỡng phân hạng riêng theo PL IV NĐ 24/2026 — vui lòng đối chiếu và nhập thủ công ở Tab 5.`);
    }
  };

  function installCopySummaryOverride() {
    window.copyMsdsAnalysisSummary = function () {
      if (typeof lastMsdsAnalysis === 'undefined' || !lastMsdsAnalysis) return;
      const { evaluatedList, sourceTitle } = lastMsdsAnalysis;
      const hsInfo = parseHsChapter(msdsContext.hsCode);
      const isK6Exempt = msdsContext.exemptionK6 !== 'none';
      const selectedK6 = K6_OPTIONS.find((o) => o.id === msdsContext.exemptionK6);
      const actObj = ACTIVITIES.find((a) => a.id === msdsContext.activity);

      const permitReq = evaluatedList.filter((i) => i.level === 'PERMIT_REQUIRED');
      const activeRecs = [];
      evaluatedList.forEach((ing) => {
        if (ing.matched && ing.level !== 'EXEMPT') activeRecs.push(...getAllRecordsByCas(ing.cas));
      });
      const activeFlags = analyzeFlags(activeRecs);
      const hasBanned = evaluatedList.some((i) => (i.appendix || '').toLowerCase().includes('cấm') && i.level === 'PERMIT_REQUIRED');

      let text = `=== BÁO CÁO THẨM ĐỊNH HẢI QUAN & QUẢN LÝ HÓA CHẤT (V2) ===\n`;
      text += `Tài liệu: ${sourceTitle}\n`;
      text += `Ngày thẩm định: ${new Date().toLocaleDateString('vi-VN')}\n`;
      text += `Loại hình: ${actObj ? actObj.label : msdsContext.activity}\n`;
      text += `Mã HS khai báo: ${hsInfo.checked ? `${msdsContext.hsCode} (${hsInfo.isCh2829 ? `Chương ${hsInfo.chapter} — thuộc diện xét VNSW` : `Chương ${hsInfo.chapter} — ngoài Chương 28/29`})` : (msdsContext.hsCode || 'Chưa nhập')}\n`;
      text += `Miễn trừ K6 Đ.21 NĐ 26/2026: ${selectedK6 ? selectedK6.label : 'Không'}\n\n`;

      if (hasBanned) {
        text += `⛔ KẾT LUẬN: CHỨA HÓA CHẤT CẤM — CẤM XUẤT NHẬP KHẨU / KINH DOANH\n`;
      } else if (isK6Exempt) {
        const vnswSuffix = (msdsContext.activity === 'import_use' || msdsContext.activity === 'import_sell')
          ? (hsInfo.checked && !hsInfo.isCh2829 ? ` | Miễn VNSW (Chương ${hsInfo.chapter})` : ' | Lưu ý: K6 Đ.21 chỉ miễn GCN/GP, vẫn xét khai báo VNSW nếu Chương 28/29')
          : '';
        text += `🛡️ KẾT LUẬN: MIỄN GCN PL II & GP PL III THEO KHOẢN 6 ĐIỀU 21 NĐ 26/2026 (${selectedK6.label})${vnswSuffix}\n`;
      } else if (msdsContext.activity === 'domestic') {
        if (activeFlags.isPL3_1 || activeFlags.isPL3_2) {
          text += `🚚 KẾT LUẬN MUA BÁN NỘI ĐỊA: BẮT BUỘC GP KINH DOANH PL III & PHIẾU KIỂM SOÁT MẪU SỐ 13 TRÊN VNIDCHECK (TT 26/2026/TT-BCT)\n`;
        } else if (activeFlags.isPL2) {
          text += `🚚 KẾT LUẬN MUA BÁN NỘI ĐỊA: BÊN BÁN CẦN GCN ĐỦ ĐIỀU KIỆN KINH DOANH PL II (MẪU 10a)\n`;
        } else {
          text += `✅ KẾT LUẬN MUA BÁN NỘI ĐỊA: LƯU THÔNG BÌNH THƯỜNG (KÈM SDS TIẾNG VIỆT & NHÃN GHS)\n`;
        }
      } else if (msdsContext.activity === 'export') {
        if (permitReq.length > 0) {
          text += `🚨 KẾT LUẬN XUẤT KHẨU: BẮT BUỘC XIN GIẤY PHÉP XUẤT KHẨU PL III (MẪU 07a — THỜI HẠN 06 THÁNG${activeFlags.isPL3_2 ? '; KÈM CHẤP THUẬN PEN BỘ CÔNG AN' : ''})\n`;
        } else if (activeFlags.isPL2) {
          text += `⚠️ KẾT LUẬN XUẤT KHẨU PL II: MIỄN GP TỪNG CHUYẾN — BẮT BUỘC CÓ GCN ĐỦ ĐIỀU KIỆN SX/KD TRƯỚC KHI ĐĂNG KÝ TỜ KHAI (Đ.10 NĐ 26 & CV 18114/CHQ-GSQL)\n`;
        } else {
          text += `📤 KẾT LUẬN XUẤT KHẨU: THÔNG QUAN BÌNH THƯỜNG (KHÔNG CẦN GIẤY PHÉP XK & KHÔNG KHAI BÁO VNSW)\n`;
        }
      } else if (permitReq.length > 0) {
        text += `🚨 KẾT LUẬN NHẬP KHẨU: BẮT BUỘC XIN GIẤY PHÉP NK PL III TẠI UBND TỈNH / SỞ CÔNG THƯƠNG (THỜI HẠN 06 THÁNG; CÓ GP NK → MIỄN KHAI BÁO VNSW MẪU 13a THEO ĐIỂM a K7 Đ.6 NĐ 26)\n`;
      } else if (hsInfo.checked && !hsInfo.isCh2829) {
        text += `✅ KẾT LUẬN NHẬP KHẨU: MIỄN GIẤY PHÉP XNK & MIỄN KHAI BÁO VNSW (MÃ HS THUỘC CHƯƠNG ${hsInfo.chapter})\n`;
      } else if (activeFlags.isPL2) {
        text += `⚠️ KẾT LUẬN NHẬP KHẨU PL II: MIỄN GP XNK — KHAI BÁO VNSW (NẾU CHƯƠNG 28/29) & ${msdsContext.activity === 'import_use' ? 'CÔNG BỐ MỤC ĐÍCH SỬ DỤNG CHEMICALDATA (K3 Đ.10 NĐ 26)' : 'CẦN GCN KINH DOANH MẪU 10a'}\n`;
      } else if (evaluatedList.some((i) => i.matched)) {
        text += `⚠️ KẾT LUẬN NHẬP KHẨU: MIỄN GP XNK & MIỄN GCN — CHỈ KHAI BÁO VNSW (MẪU 13a) NẾU MÃ HS THUỘC CHƯƠNG 28/29 VÀ ≥ 10 KG/LẦN\n`;
      } else {
        text += `🎉 KẾT LUẬN: KHÔNG THUỘC DANH MỤC HÓA CHẤT QUẢN LÝ — THÔNG QUAN BÌNH THƯỜNG\n`;
      }

      text += `\nCHI TIẾT THÀNH PHẦN HOẠT CHẤT (${evaluatedList.length} chất):\n`;
      evaluatedList.forEach((ing, idx) => {
        text += `${idx + 1}. CAS: ${ing.cas} | ${ing.name_vn} (${ing.name_en})\n`;
        text += `   - Nồng độ: ${ing.concDisplay}\n`;
        text += `   - Phân loại: ${ing.appendix}\n`;
        text += `   - Kết luận: ${ing.statusText}\n`;
      });

      text += `\nCăn cứ: Luật Hóa chất 69/2025/QH15 • NĐ 24, 25, 26, 28/2026/NĐ-CP • NQ 19/2026/NQ-CP • QĐ 1040/QĐ-BCT • TT 01, 02, 26/2026/TT-BCT • CV 813, 18114`;

      navigator.clipboard.writeText(text).then(() => {
        if (typeof showToast === 'function') showToast('✅ Đã sao chép báo cáo thẩm định V2 (kèm ngữ cảnh HS & miễn trừ) vào clipboard!');
      }).catch(() => {
        if (typeof showToast === 'function') showToast('Không thể truy cập bộ nhớ tạm (clipboard).');
      });
    };
  }

  // --------------------------------------------------------------------------
  // 5. KHO 22 TÌNH HUỐNG THỰC CHIẾN (Q&A 2026) + TT 26/2026 & MÃ MỤC ĐÍCH
  // --------------------------------------------------------------------------
  const QA_CASES = [
    {
      id: 'QA01', tag: 'Miễn trừ NĐ 26', basis: 'Văn bản',
      q: 'Sơn, mực in, keo dán gia dụng chứa dung môi thuộc Phụ lục II/III có phải xin Giấy phép XNK và khai báo VNSW không?',
      a: 'Theo <strong>Khoản 6 Điều 21 Nghị định 26/2026/NĐ-CP</strong> (Điểm c: sơn, mực in; Điểm d: keo dán, sản phẩm tẩy rửa gia dụng): Các nhóm sản phẩm này được <strong>miễn cả GCN SX-KD (PL II) và Giấy phép SX, KD, XNK (PL III)</strong>. Đồng thời, do mã HS nằm ngoài Chương 28/29 nên <strong>miễn luôn Khai báo hóa chất VNSW (Mẫu 13a)</strong>.'
    },
    {
      id: 'QA02', tag: 'Ngưỡng NQ 19', basis: 'Văn bản',
      q: 'Ngưỡng miễn Giấy phép XNK đối với hóa chất Phụ lục III theo Nghị quyết 19/2026/NQ-CP tính như thế nào?',
      a: 'Nghị quyết 19/2026/NQ-CP quy định miễn Giấy phép XNK đối với hỗn hợp chứa: <strong>Hóa chất kiểm soát đặc biệt Nhóm 1 có hàm lượng ≤ 1,0%</strong> và <strong>Tiền chất công nghiệp Nhóm 2 có hàm lượng ≤ 5,0%</strong>. Nếu MSDS ghi theo khoảng (ví dụ <code>3-6%</code>), cơ quan hải quan sẽ căn cứ <strong>giá trị cận trên (6%)</strong> để đối chiếu ngưỡng.'
    },
    {
      id: 'QA03', tag: 'Hóa chất đa phụ lục', basis: 'Văn bản',
      q: 'Một mã CAS xuất hiện ở cả Phụ lục I, Phụ lục III (Nhóm 1) và Phụ lục IV (như Methanol 67-56-1) thì áp dụng thủ tục nào?',
      a: 'Áp dụng mức kiểm soát cao nhất và tránh trùng lặp theo <strong>Điểm a Khoản 7 Điều 6 NĐ 26/2026</strong>: (1) Nếu nồng độ > 1% → Xin <strong>Giấy phép XNK PL III Nhóm 1 (Mẫu 07a)</strong> và được <strong>miễn khai báo VNSW</strong> (chỉ xuất trình Giấy phép khi thông quan); (2) Nếu hỗn hợp ≤ 1% (miễn GP) và thuộc Chương 28/29 → Khai báo VNSW (Mẫu 13a); (3) Công bố ChemicalData (Mẫu 18); (4) Tính cộng dồn ngưỡng tồn trữ PL IV tại kho.'
    },
    {
      id: 'QA04', tag: 'Khai báo VNSW', basis: 'Văn bản',
      q: 'Nhập khẩu hóa chất thuộc Chương 38 (ví dụ 3814.00.00, 3824.99.99) có phải khai báo VNSW không?',
      a: '<strong>Không.</strong> Thủ tục khai báo hóa chất nhập khẩu qua Cổng Một cửa Quốc gia (Mẫu 13a) chỉ áp dụng cho hàng hóa có mã HS thuộc <strong>Chương 28 và Chương 29</strong> (trừ trường hợp có quy định riêng đối với hàng đặc thù). Doanh nghiệp chỉ cần kiểm tra nghĩa vụ Giấy phép nếu hỗn hợp chứa chất PL III vượt ngưỡng và không thuộc 6 nhóm miễn trừ K6 Đ.21.'
    },
    {
      id: 'QA05', tag: 'Miễn trừ NĐ 26', basis: 'Văn bản',
      q: 'Lô hàng nhập khẩu số lượng nhỏ (< 10 kg) hoặc hóa chất mới thử nghiệm (< 1 kg) được miễn thủ tục gì?',
      a: 'Căn cứ <strong>Khoản 7 Điều 6 NĐ 26/2026/NĐ-CP</strong>: (1) Nhập khẩu <strong>&lt; 10 kg</strong> hóa chất thuộc Chương 28/29 (Điểm c) được <strong>miễn Khai báo hóa chất VNSW</strong>; (2) Nhập khẩu <strong>&lt; 01 kg hóa chất mới</strong> để thử nghiệm, đánh giá đặc tính hóa lý (Điểm d) được <strong>miễn Khai báo hóa chất VNSW</strong> (không đồng nghĩa miễn đăng ký hóa chất mới tại Điều 23 nếu lưu hành thương mại).'
    },
    {
      id: 'QA06', tag: 'ChemicalData', basis: 'Văn bản',
      q: 'Có bắt buộc phải Công bố mục đích sử dụng (Mẫu 18) trên ChemicalData trước khi mở tờ khai hải quan không?',
      a: 'Phân biệt rõ 2 nhóm nhập tự dùng: (1) Đối với <strong>PL II (nhập tự dùng)</strong> theo <strong>Khoản 3 Điều 10 NĐ 26/2026</strong> &amp; <strong>Mục 1 CV 813/HC-CNHC (22/04/2026)</strong>: được thông quan trước và <strong>chủ động lựa chọn thời điểm công bố</strong> trên <code>chemicaldata.gov.vn</code> trước khi đưa vào sử dụng; (2) Đối với <strong>PL III (sử dụng sản xuất)</strong> theo <strong>Khoản 1 Điều 15 NĐ 26/2026</strong>: công bố <strong>trước 30 ngày</strong> khi đưa hóa chất vào sử dụng lần đầu.'
    },
    {
      id: 'QA07', tag: 'TT 26/2026 & VNIDCheck', basis: 'Văn bản',
      q: 'Phiếu kiểm soát mua bán hóa chất Mẫu số 13 trên VNIDCheck áp dụng từ khi nào và thay thế biểu mẫu nào?',
      a: 'Theo <strong>Thông tư 26/2026/TT-BCT</strong> (hiệu lực từ <strong>29/05/2026</strong>): Phiếu kiểm soát mua bán hóa chất cần kiểm soát đặc biệt <strong>Mẫu số 13</strong> thực hiện điện tử trên hệ thống <code>vnidcheck.vn</code>, chính thức <strong>thay thế Phụ lục IX của Thông tư 01/2026/TT-BCT</strong>.'
    },
    {
      id: 'QA08', tag: 'SDS & CAS', basis: 'Văn bản',
      q: 'Nhà cung cấp nước ngoài từ chối ghi mã CAS trên MSDS với lý do "bí mật thương mại" (Trade Secret) thì xử lý sao?',
      a: 'Theo <strong>Khoản 2 Điều 26 Luật Hóa chất 69/2025/QH15</strong> và <strong>CV 16292/CHQ-GSQL (15/05/2026)</strong>: Thông tin định danh thành phần hóa chất nguy hiểm (tên hóa học, mã CAS, hàm lượng) <strong>không thuộc bí mật thương mại</strong> và phải cung cấp khi kiểm tra. Đồng thời theo <strong>Mục 1a CV 18114/CHQ-GSQL (26/06/2026)</strong>: Hải quan không tự ý yêu cầu khai 100% thành phần ngoài quy định nếu không có dấu hiệu nghi vấn/vi phạm.'
    },
    {
      id: 'QA09', tag: 'Nhóm chất không có CAS', basis: 'Thực tế',
      q: 'Tra mã CAS trên web ra "Ngoài danh mục" nhưng tên chất có chứa Thủy ngân, Chì, Asen, Xyanua, Crom VI… có an toàn tuyệt đối không?',
      a: '<strong>Cẩn trọng!</strong> Một số dòng trong Phụ lục NĐ 24/2026 quản lý theo <strong>nhóm hợp chất</strong> (ví dụ: hợp chất của thủy ngân, chì, asen, xyanua, Cr6+, muối của chất gây nghiện…) mà không liệt kê từng mã CAS riêng lẻ. Khi thấy tên gốc hóa học chứa các nguyên tố/nhóm độc chất này, luôn phải đối chiếu thủ công với Phụ lục gốc NĐ 24/2026 và NĐ 28/2026.'
    },
    {
      id: 'QA10', tag: 'Ngưỡng NQ 19', basis: 'Văn bản',
      q: 'Thời hạn Giấy phép xuất khẩu, nhập khẩu hóa chất Phụ lục III (Mẫu 07c) là bao lâu và có được gia hạn không?',
      a: 'Theo <strong>Điểm đ Khoản 6 Điều 14 NĐ 26/2026/NĐ-CP</strong> và <strong>QĐ 1040/QĐ-BCT (02/05/2026)</strong>: Giấy phép xuất khẩu, nhập khẩu hóa chất cần kiểm soát đặc biệt (PL III) có thời hạn <strong>06 tháng kể từ ngày cấp</strong> và được <strong>gia hạn 01 lần không quá 06 tháng</strong> (khác với Giấy phép sản xuất/kinh doanh có thời hạn 05 năm).'
    },
    {
      id: 'QA11', tag: 'Phân cấp thẩm quyền', basis: 'Văn bản',
      q: 'Nộp hồ sơ xin Giấy phép XNK và Giấy phép SX-KD hóa chất PL III tại Bộ Công Thương hay Sở Công Thương?',
      a: 'Theo <strong>QĐ 1040/QĐ-BCT (02/05/2026)</strong> &amp; <strong>Khoản 7 Điều 24 TT 26/2026/TT-BCT</strong>: (1) <strong>GP XNK hóa chất PL III (cả Nhóm 1 — Mã 1.014700 &amp; Nhóm 2)</strong> và <strong>GP NK Hóa chất cấm (Mã 1.014707)</strong> do <strong>UBND cấp tỉnh / Sở Công Thương</strong> cấp; (2) <strong>GP SX/KD PL III Nhóm 1</strong> (hoặc hỗn hợp Nhóm 1+2) vẫn do <strong>Bộ Công Thương (Cục Hóa chất)</strong> cấp; chỉ <strong>GP SX/KD Nhóm 2</strong> phân cấp về UBND cấp tỉnh.'
    },
    {
      id: 'QA12', tag: 'Miễn trừ NĐ 26', basis: 'Văn bản',
      q: 'Doanh nghiệp sản xuất nhập khẩu hóa chất Phụ lục II về tự dùng có cần Giấy chứng nhận đủ điều kiện kinh doanh không?',
      a: '<strong>Không cần.</strong> Căn cứ <strong>Khoản 3 Điều 10 NĐ 26/2026/NĐ-CP</strong> và Khoản 2 Điều 25 Luật Hóa chất 69/2025/QH15: doanh nghiệp nhập khẩu hóa chất PL II về tự dùng sản xuất được <strong>miễn GCN đủ điều kiện kinh doanh</strong>, nhưng phải công bố mục đích sử dụng trên ChemicalData (chủ động thời điểm theo Mục 1 CV 813/HC-CNHC).'
    },
    {
      id: 'QA13', tag: 'Tạp chất & Hóa chất cấm', basis: 'Văn bản',
      q: 'Ngưỡng nồng độ miễn trừ đối với Hóa chất cấm và Hóa chất có điều kiện (Phụ lục II) khác nhau thế nào?',
      a: 'Phân biệt rõ theo <strong>Điều 21 NĐ 26/2026/NĐ-CP</strong> &amp; <strong>NQ 19/2026/NQ-CP</strong>: (1) Đối với <strong>Hóa chất cấm</strong>: chỉ miễn trừ khi nồng độ <strong>&lt; 0,1%</strong> khối lượng hỗn hợp (Khoản 3 Điều 21); (2) Đối với <strong>Hóa chất PL II (và GCN/GP SX-KD PL III)</strong>: ngưỡng miễn trừ theo NQ 19/2026 nâng lên <strong>≤ 1,0%</strong> khối lượng hỗn hợp.'
    },
    {
      id: 'QA14', tag: 'Ngưỡng tồn trữ PL IV', basis: 'Văn bản',
      q: 'Kho chứa nhiều loại hóa chất Phụ lục IV, mỗi chất đều nhỏ hơn ngưỡng Q nhưng cộng lại vượt thì có phải lập Kế hoạch sự cố?',
      a: '<strong>Có.</strong> Phải tính theo công thức cộng dồn <strong>∑ (m<sub>i</sub> / M<sub>i</sub>)</strong> tại cùng một địa điểm tồn trữ. Nếu tổng tỷ số <strong>≥ 1,0</strong> thì bắt buộc lập <em>Kế hoạch phòng ngừa, ứng phó sự cố hóa chất</em> trình UBND Tỉnh hoặc Bộ Công Thương phê duyệt; nếu <strong>< 1,0</strong> chỉ cần lập <em>Biện pháp phòng ngừa sự cố</em> nội bộ.'
    },
    {
      id: 'QA15', tag: 'DNCX & Gia công', basis: 'Văn bản',
      q: 'Doanh nghiệp chế xuất (DNCX / EPE) mua bán, chuyển giao hóa chất PL III với nội địa có cần Giấy phép XNK không?',
      a: 'Theo <strong>Nghị quyết 19/2026/NQ-CP</strong> (và hướng dẫn tại <strong>Mục 3c CV 18114/CHQ-GSQL ngày 26/06/2026</strong>): Giao dịch xuất nhập khẩu tại chỗ, mua bán chuyển giao hóa chất PL III giữa nội địa với DNCX (khu hải quan riêng) hoặc giữa các DNCX với nhau được <strong>miễn Giấy phép XNK hóa chất PL III</strong>. Trường hợp DNCX nhập khẩu trực tiếp từ nước ngoài vẫn thực hiện theo quy định XNK.'
    },
    {
      id: 'QA16', tag: 'Xuất khẩu hóa chất', basis: 'Văn bản',
      q: 'Khi xuất khẩu hóa chất Phụ lục II hoặc Tiền chất công nghiệp (PL III Nhóm 2) cần lưu ý thủ tục gì bắt buộc?',
      a: '(1) <strong>PL III vượt ngưỡng (&gt; 1% Nhóm 1, &gt; 5% Nhóm 2):</strong> Bắt buộc xin <strong>Giấy phép xuất khẩu (Mẫu 07a)</strong> tại Sở Công Thương (riêng Tiền chất công nghiệp Nhóm 2 bắt buộc thêm <strong>văn bản chấp thuận của Bộ Công an — PEN</strong> theo Điểm d K6 Đ.14 NĐ 26); (2) <strong>PL II (&gt; 1,0%):</strong> Miễn GP từng chuyến nhưng bắt buộc có <strong>GCN đủ điều kiện SX hoặc KD</strong> trước khi mở tờ khai (Điều 10 NĐ 26 &amp; Mục 3a CV 18114/CHQ-GSQL).'
    },
    {
      id: 'QA17', tag: 'Độc chất PL XIX', basis: 'Văn bản',
      q: 'Hóa chất thuộc Phụ lục XIX Thông tư 01/2026/TT-BCT phải làm thêm thủ tục gì khác so với hóa chất thông thường?',
      a: 'Theo Điều 32 Luật Hóa chất 2025, Điều 29 NĐ 26/2026 và Phụ lục XIX TT 01/2026/TT-BCT: Doanh nghiệp sản xuất, nhập khẩu sản phẩm/hàng hóa có chứa hóa chất nguy hiểm thuộc PL XIX phải thực hiện <strong>công bố thông tin hàm lượng độc chất trong sản phẩm</strong> trên CSDL Hóa chất Quốc gia trước khi lưu thông.'
    },
    {
      id: 'QA18', tag: 'Kho bãi & Tồn trữ', basis: 'Văn bản',
      q: 'Thuê kho bên ngoài (3PL) lưu trữ hóa chất nguy hiểm cần kiểm tra giấy phép gì của đơn vị cho thuê kho?',
      a: 'Theo <strong>Điều 19 &amp; Điều 20 NĐ 26/2026/NĐ-CP</strong> (hiệu lực bắt buộc từ <strong>01/07/2026</strong> theo K2 Đ.31 NĐ 26) và hướng dẫn tại <strong>VB 767/HC-CNIC (16/04/2026)</strong>: Đơn vị kinh doanh dịch vụ cho thuê kho lưu trữ hóa chất bắt buộc phải có <strong>Giấy chứng nhận đủ điều kiện hoạt động dịch vụ tồn trữ hóa chất (Mẫu 11c / Mẫu 10–12 TT 26)</strong>.'
    },
    {
      id: 'QA19', tag: 'Khai báo VNSW', basis: 'Thực tế',
      q: 'Khai báo hóa chất trên VNSW mất bao lâu có phản hồi và có cần nộp bản giấy cho Hải quan không?',
      a: 'Hệ thống VNSW phản hồi tự động ngay khi thông tin khai báo hợp lệ (mã xác nhận điện tử). Khi làm thủ tục hải quan, doanh nghiệp chỉ cần truyền <strong>số giấy xác nhận khai báo hóa chất</strong> lên tờ khai điện tử VNACCS mà không cần nộp bản giấy, trừ trường hợp luồng Đỏ/Vàng cần đối chiếu SDS.'
    },
    {
      id: 'QA20', tag: 'SDS & CAS', basis: 'Thực tế',
      q: 'MSDS bản tiếng Anh có dùng để thông quan được không hay bắt buộc phải dịch sang tiếng Việt?',
      a: 'Theo Luật Hóa chất 69/2025/QH15: Phiếu an toàn hóa chất (SDS) lưu hành tại Việt Nam phải có <strong>bản tiếng Việt</strong> (đầy đủ 16 mục theo chuẩn GHS). Khi khai báo VNSW và kiểm tra hải quan, nên đính kèm <strong>cả bản gốc tiếng Anh của nhà sản xuất và bản dịch tiếng Việt có đóng dấu doanh nghiệp</strong>.'
    },
    {
      id: 'QA21', tag: 'Pin & Linh kiện', basis: 'Văn bản',
      q: 'Pin Lithium, ắc quy, mực máy in đóng hộp kín có chứa dung môi/axit bên trong có bị quản lý như hóa chất không?',
      a: '<strong>Không.</strong> Các sản phẩm, thiết bị đóng kín (pin, ắc quy, hộp mực, linh kiện điện tử) không giải phóng hóa chất trong điều kiện sử dụng bình thường được <strong>miễn trừ theo Khoản 6 Điều 21 NĐ 26/2026/NĐ-CP</strong> (chỉ tuân thủ quy định vận chuyển hàng nguy hiểm UN/ICAO/IMDG nếu là hàng nguy hiểm khi vận chuyển).'
    },
    {
      id: 'QA22', tag: 'TT 26/2026 & VNIDCheck', basis: 'Thực tế',
      q: 'Doanh nghiệp mua hóa chất PL III từ nhà phân phối trong nước để tự sản xuất có cần thao tác trên VNIDCheck không?',
      a: '<strong>Có.</strong> Khi mua hóa chất kiểm soát đặc biệt (PL III) trong nước từ 29/05/2026, bên bán khởi tạo <strong>Phiếu kiểm soát Mẫu số 13</strong> trên <code>vnidcheck.vn</code> và bên mua cần đăng nhập xác nhận giao dịch điện tử, đồng thời lưu trữ hồ sơ phục vụ kiểm tra hậu kiểm.'
    }
  ];

  // 48 Mã danh mục sử dụng chính thức theo Mẫu số 13 — TT 26/2026/TT-BCT (thay thế Phụ lục IX TT 01/2026/TT-BCT)
  const PURPOSE_CODES = [
    { code: '01', group: 'Hóa chất trung gian', desc: 'Các chất trung gian' },
    { code: '02', group: 'Dung môi', desc: 'Dung môi cho sơn, véc ni, chất phủ, mực in và sản phẩm diệt khuẩn' },
    { code: '03', group: 'Dung môi', desc: 'Dung môi cho chất kết dính, chất kết dính nhạy áp suất' },
    { code: '04', group: 'Dung môi', desc: 'Dung môi làm sạch và tẩy nhờn kim loại' },
    { code: '05', group: 'Dung môi', desc: 'Dung môi để làm sạch vải (công nghiệp giặt là, sấy khô)' },
    { code: '06', group: 'Dung môi', desc: 'Dung môi làm sạch khác' },
    { code: '07', group: 'Dung môi', desc: 'Dung môi để sản xuất và chế biến hóa chất' },
    { code: '08', group: 'Dung môi', desc: 'Dung môi cho sol khí' },
    { code: '09', group: 'Dung môi', desc: 'Dung môi khác' },
    { code: '10', group: 'Quy trình & Màu', desc: 'Bộ điều chỉnh quy trình hóa học' },
    { code: '11', group: 'Quy trình & Màu', desc: 'Chất tạo màu' },
    { code: '12', group: 'Làm sạch & Đánh bóng', desc: 'Sản phẩm giặt và làm sạch sử dụng trong công nghiệp' },
    { code: '13', group: 'Làm sạch & Đánh bóng', desc: 'Sản phẩm giặt và làm sạch sử dụng trong hộ gia đình, cơ quan' },
    { code: '14', group: 'Làm sạch & Đánh bóng', desc: 'Đánh bóng và pha trộn sáp (ví dụ như sàn, xe hơi, da)' },
    { code: '15', group: 'Sơn, Mực & Chống ăn mòn', desc: 'Sơn và lớp phủ (bao gồm sơn lót)' },
    { code: '16', group: 'Sơn, Mực & Chống ăn mòn', desc: 'Mực in và toners (gồm mực in cho văn phòng phẩm và resist inks - in cán)' },
    { code: '17', group: 'Sơn, Mực & Chống ăn mòn', desc: 'Chất chống ăn mòn cho sơn đáy tàu, chất chống ăn mòn cho lưới cá' },
    { code: '18', group: 'Diệt khuẩn', desc: 'Các sản phẩm diệt khuẩn (I) (Trên/ trong sản phẩm)' },
    { code: '19', group: 'Diệt khuẩn', desc: 'Các sản phẩm diệt khuẩn (II) [Không trên/ trong sản phẩm] sử dụng trong công nghiệp' },
    { code: '20', group: 'Diệt khuẩn', desc: 'Các sản phẩm diệt khuẩn (III) sử dụng trong hộ gia đình, cơ quan' },
    { code: '21', group: 'Đặc thù & Kết dính', desc: 'Các sản phẩm nổ (bao gồm pháo hoa)' },
    { code: '22', group: 'Đặc thù & Kết dính', desc: 'Làm mát không khí, khử mùi' },
    { code: '23', group: 'Đặc thù & Kết dính', desc: 'Chất kết dính và chất bịt kín' },
    { code: '24', group: 'Vật liệu sản xuất', desc: 'Vật liệu cảm quang, vật liệu chụp ảnh và vật liệu tấm in' },
    { code: '25', group: 'Vật liệu sản xuất', desc: 'Sản phẩm dệt may (bao gồm chế biến vải không dệt)' },
    { code: '26', group: 'Vật liệu sản xuất', desc: 'Sản phẩm giấy và bảng' },
    { code: '27', group: 'Vật liệu sản xuất', desc: 'Sản phẩm nhựa' },
    { code: '28', group: 'Vật liệu sản xuất', desc: 'Sản phẩm cao su' },
    { code: '29', group: 'Vật liệu sản xuất', desc: 'Sản phẩm da' },
    { code: '30', group: 'Khoáng sản & Gốm sứ', desc: 'Sản phẩm thủy tinh, tráng men và xi măng' },
    { code: '31', group: 'Khoáng sản & Gốm sứ', desc: 'Sản phẩm gốm sứ, gốm mỏng và chịu lửa' },
    { code: '32', group: 'Cơ khí & Kim loại', desc: 'Sản phẩm bánh mài, hợp chất mài, vật liệu ma sát và chất bôi trơn thể rắn' },
    { code: '33', group: 'Cơ khí & Kim loại', desc: 'Sản phẩm kim loại' },
    { code: '34', group: 'Cơ khí & Kim loại', desc: 'Hóa chất xử lý bề mặt' },
    { code: '35', group: 'Cơ khí & Kim loại', desc: 'Sản phẩm hàn' },
    { code: '36', group: 'Dầu mỡ & Gia công', desc: 'Dung dịch thủy lực, dầu cách điện, dầu chế biến, dầu bôi trơn (dầu động cơ, ổ trục, máy nén, dầu mỡ)' },
    { code: '37', group: 'Dầu mỡ & Gia công', desc: 'Chất lỏng sử dụng trong xử lý kim loại (dầu cắt, dầu cán, dầu ép, dầu làm nguội), dầu chống rỉ' },
    { code: '38', group: 'Điện - Điện tử & Pin', desc: 'Sản phẩm điện và điện tử' },
    { code: '39', group: 'Điện - Điện tử & Pin', desc: 'Pin điện, ắc quy' },
    { code: '40', group: 'Xử lý nước & Truyền nhiệt', desc: 'Hóa chất xử lý nước' },
    { code: '41', group: 'Xử lý nước & Truyền nhiệt', desc: 'Chất làm khô và chất hấp thụ' },
    { code: '42', group: 'Xử lý nước & Truyền nhiệt', desc: 'Chất lỏng truyền nhiệt' },
    { code: '43', group: 'Xử lý nước & Truyền nhiệt', desc: 'Sản phẩm chống đóng băng và xả băng' },
    { code: '44', group: 'Xây dựng & Tuyển nổi', desc: 'Phụ gia cho vật liệu xây dựng và các sản phẩm xây dựng (phụ gia bê tông, chất ngâm tẩm gỗ)' },
    { code: '45', group: 'Xây dựng & Tuyển nổi', desc: 'Chất phụ gia cho vật liệu xây dựng và sản phẩm xây dựng (chất tan chảy tuyết, điều hòa đất, bình cứu hỏa)' },
    { code: '46', group: 'Xây dựng & Tuyển nổi', desc: 'Hóa chất tuyển nổi' },
    { code: '47', group: 'Nhiên liệu', desc: 'Nhiên liệu và phụ gia nhiên liệu' },
    { code: '48', group: 'Khác', desc: 'Mục đích sử dụng khác' }
  ];

  const MILESTONES_2026 = [
    { date: '01/01/2026', title: 'Luật Hóa chất 69/2025/QH15 có hiệu lực', desc: 'Thay thế Luật Hóa chất 2007; áp dụng quản lý vòng đời hóa chất & công khai SDS/CAS.' },
    { date: '17/01/2026', title: 'NĐ 24, 25, 26/2026 & TT 01, 02/2026 có hiệu lực', desc: 'Áp dụng đồng bộ các Danh mục NĐ 24 (1.431 bản ghi), khai báo VNSW Chương 28/29 và quản lý hoạt động hóa chất mới.' },
    { date: '01/03/2026', title: 'Hạn chuyển tiếp công bố mục đích & hàm lượng (K8 Đ.30 NĐ 26)', desc: 'Áp dụng bắt buộc công bố mục đích sử dụng (NK PL III tự dùng) và công bố hàm lượng hóa chất nguy hiểm trong sản phẩm.' },
    { date: '29/04/2026', title: 'Nghị quyết 19/2026/NQ-CP & QĐ 1040 (02/05/2026)', desc: 'Cắt giảm TTHC: miễn GP XNK Nhóm 1 ≤ 1,0%, Nhóm 2 ≤ 5,0%; nâng ngưỡng miễn GCN PL II lên ≤ 1,0%; miễn GP XNK tại chỗ/DNCX.' },
    { date: '29/05/2026', title: 'TT 26/2026/TT-BCT & phân cấp QĐ 1040 có hiệu lực', desc: 'Áp dụng Phiếu kiểm soát mua bán hóa chất Mẫu số 13 trên VNIDCheck (thay PL IX TT 01) và phân cấp cấp phép về UBND cấp tỉnh.' },
    { date: '01/07/2026', title: 'Bắt buộc GCN dịch vụ tồn trữ hóa chất (K2 Đ.31 NĐ 26)', desc: 'Điều 19 & Điều 20 NĐ 26/2026 chính thức có hiệu lực: đơn vị cho thuê kho hóa chất (3PL) phải có GCN đủ điều kiện (CV 767/HC-CNIC).' },
    { date: '31/12/2026', title: 'Mốc chuyển tiếp giấy phép cũ & kho bãi (Đ.30 NĐ 26)', desc: 'Hoàn tất chuyển tiếp giấy phép đối với hóa chất mới bổ sung vào danh mục và rà soát điều kiện kho chứa theo NĐ 25/2026.' }
  ];

  let qaActiveTag = 'ALL';
  let qaSearchText = '';

  function renderQaList() {
    const box = document.getElementById('v2-qa-list');
    const countEl = document.getElementById('v2-qa-count');
    if (!box) return;

    const q = qaSearchText.toLowerCase();
    const filtered = QA_CASES.filter((c) => {
      const matchTag = qaActiveTag === 'ALL' || c.tag === qaActiveTag;
      const matchText = !q || c.id.toLowerCase().includes(q) || c.q.toLowerCase().includes(q) || c.a.toLowerCase().includes(q) || c.tag.toLowerCase().includes(q);
      return matchTag && matchText;
    });

    if (countEl) countEl.textContent = `${filtered.length} / ${QA_CASES.length} tình huống`;

    if (filtered.length === 0) {
      box.innerHTML = '<div style="text-align:center;padding:24px;color:var(--gray-500);">Không tìm thấy tình huống phù hợp.</div>';
      return;
    }

    box.innerHTML = filtered.map((c) => `
      <div class="v2-qa-card">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
          <span class="font-mono v2-qa-id">${c.id}</span>
          <span class="pill pill-primary">${c.tag}</span>
          <span class="pill ${c.basis === 'Văn bản' ? 'pill-success' : 'pill-warning'}">${c.basis === 'Văn bản' ? '⚖️ Văn bản' : '🧭 Thực tế'}</span>
        </div>
        <div class="v2-qa-q">${c.q}</div>
        <div class="v2-qa-a">${c.a}</div>
      </div>`).join('');
  }

  window._v2SetQaTag = function (tag, btn) {
    qaActiveTag = tag;
    document.querySelectorAll('#v2-qa-tags .filter-btn').forEach((b) => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    renderQaList();
  };

  window._v2FilterQa = function (val) {
    qaSearchText = (val || '').trim();
    renderQaList();
  };

  window._v2FilterPurpose = function (val) {
    const tbody = document.getElementById('v2-purpose-tbody');
    if (!tbody) return;
    const q = (val || '').trim().toLowerCase();
    const list = PURPOSE_CODES.filter((p) => !q || p.code.toLowerCase().includes(q) || p.group.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q));
    tbody.innerHTML = list.map((p) => `
      <tr>
        <td class="font-mono" style="font-weight:800;color:#c2610f;">${p.code}</td>
        <td><span class="pill pill-primary">${p.group}</span></td>
        <td>${p.desc}</td>
      </tr>`).join('');
  };

  function injectTab8CasesAndUpdates() {
    // Thêm nút Tab 8 trên header
    const navTabs = document.querySelector('.nav-tabs');
    if (navTabs && !document.querySelector('[data-tab="tab-cases"]')) {
      const btn = document.createElement('button');
      btn.className = 'nav-tab-btn';
      btn.setAttribute('data-tab', 'tab-cases');
      btn.setAttribute('onclick', "switchTab('tab-cases')");
      btn.innerHTML = `
        <div class="tab-icon-box">💡</div>
        <div class="tab-info-block">
          <div class="tab-info-main">8. Case &amp; TT 26</div>
          <div class="tab-info-sub">22 Q&amp;A • VNIDCheck</div>
        </div>`;
      navTabs.appendChild(btn);
    }

    // Tạo nội dung Tab 8 trong <main>
    const mainEl = document.querySelector('main');
    if (mainEl && !document.getElementById('tab-cases')) {
      const uniqueTags = [...new Set(QA_CASES.map((c) => c.tag))];
      const pane = document.createElement('div');
      pane.id = 'tab-cases';
      pane.className = 'tab-pane';
      pane.innerHTML = `
        <!-- Banner cập nhật TT 26/2026/TT-BCT & Mốc hiệu lực -->
        <div class="card">
          <div class="card-header-clean">
            <div class="card-title">📌 Cập Nhật Mới: TT 26/2026/TT-BCT (VNIDCheck) &amp; Mốc Hiệu Lực 2026–2027</div>
            <span class="pill pill-danger">Hiệu lực từ 29/05/2026</span>
          </div>
          <div class="v2-tt26-banner">
            <div style="flex:1;min-width:260px;">
              <strong>Điểm mới trọng tâm của Thông tư 26/2026/TT-BCT (ngày 20/05/2026):</strong> Điều 23–24 sửa đổi TT 01/2026 &amp; TT 02/2026/TT-BCT; chính thức áp dụng <strong>Phiếu kiểm soát mua bán hóa chất cần kiểm soát đặc biệt (Mẫu số 13)</strong> trên cổng <a href="https://vnidcheck.vn/" target="_blank" rel="noopener" style="color:#c2610f;font-weight:700;text-decoration:underline;">vnidcheck.vn ↗</a> thay thế Phụ lục IX TT 01/2026 kể từ ngày <strong>29/05/2026</strong>.
            </div>
            <a href="./T%C3%80I%20LI%E1%BB%86U/26_2026_TT-BCT_706724.doc" download class="btn btn-primary" style="padding:7px 14px;white-space:nowrap;text-decoration:none;">📥 Tải TT 26/2026/TT-BCT (.doc)</a>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:10px;">
            ${MILESTONES_2026.map((m) => `
              <div class="v2-milestone-card">
                <div class="font-mono v2-milestone-date">📅 ${m.date}</div>
                <div class="v2-milestone-title">${m.title}</div>
                <div class="v2-milestone-desc">${m.desc}</div>
              </div>`).join('')}
          </div>
        </div>

        <!-- Kho 22 Tình huống thực chiến (Q&A Hải quan Hóa chất 2026) -->
        <div class="card">
          <div class="card-header-clean">
            <div class="card-title">💡 22 Tình Huống Thực Chiến &amp; Hỏi-Đáp Thủ Tục Hải Quan Hóa Chất 2026</div>
            <span id="v2-qa-count" class="pill pill-primary">${QA_CASES.length} / ${QA_CASES.length} tình huống</span>
          </div>
          <div class="v2-toolbar">
            <input type="text" class="search-input" placeholder="🔎 Tìm tình huống (VD: sơn, 1%, VNIDCheck...)" oninput="window._v2FilterQa(this.value)">
            <div id="v2-qa-tags" style="display:flex;flex-wrap:wrap;gap:6px;">
              <button type="button" class="filter-btn active" onclick="window._v2SetQaTag('ALL', this)">Tất cả (${QA_CASES.length})</button>
              ${uniqueTags.map((t) => `<button type="button" class="filter-btn" onclick="window._v2SetQaTag('${t}', this)">${t}</button>`).join('')}
            </div>
          </div>
          <div id="v2-qa-list" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:12px;"></div>
        </div>

        <!-- Bảng tra nhanh 48 Mã danh mục sử dụng chính thức (Mẫu số 13 - TT 26/2026/TT-BCT) -->
        <div class="card">
          <div class="card-header-clean">
            <div class="card-title">🏷️ Bảng Tra Nhanh 48 Mã Danh Mục Sử Dụng Hóa Chất (Mẫu số 13 — TT 26/2026/TT-BCT)</div>
            <input type="text" class="search-input" placeholder="🔎 Lọc mã 01–48 hoặc từ khóa..." oninput="window._v2FilterPurpose(this.value)">
          </div>
          <div class="table-responsive">
            <table>
              <thead>
                <tr>
                  <th style="width:95px;">Mã (01–48)</th>
                  <th style="width:210px;">Nhóm lĩnh vực</th>
                  <th>Danh mục sử dụng chính thức theo Mẫu số 13 (TT 26/2026/TT-BCT)</th>
                </tr>
              </thead>
              <tbody id="v2-purpose-tbody"></tbody>
            </table>
          </div>
        </div>
      `;
      mainEl.appendChild(pane);
      renderQaList();
      window._v2FilterPurpose('');
    }
  }

  // Gắn badge "+X PL khác" ngay trên bảng tra cứu danh mục cho 97 mã CAS đa phụ lục
  function installTableMultiAppendixBadge() {
    const origRender = window.renderChemicalTable;
    if (typeof origRender !== 'function') return;

    window.renderChemicalTable = function () {
      origRender();
      const tbody = document.getElementById('chemical-table-body');
      if (!tbody || typeof filteredList === 'undefined') return;
      const start = ((typeof currentPage !== 'undefined' ? currentPage : 1) - 1) * (typeof pageSize !== 'undefined' ? pageSize : 25);
      const rows = tbody.querySelectorAll('tr');
      rows.forEach((tr, idx) => {
        const item = filteredList[start + idx];
        if (!item || !item.cas) return;
        const all = getAllRecordsByCas(item.cas);
        const uniqueApps = [...new Set(all.map((r) => r.appendix).filter(Boolean))];
        if (uniqueApps.length > 1) {
          const appTd = tr.children[4];
          if (appTd && !appTd.querySelector('.v2-multi-badge')) {
            const others = uniqueApps.filter((a) => a !== item.appendix);
            const badge = document.createElement('div');
            badge.className = 'v2-multi-badge';
            badge.title = 'Đồng thời thuộc: ' + others.join(', ');
            badge.textContent = `⚠️ +${others.length} PL khác (${others.join(', ')})`;
            appTd.appendChild(badge);
          }
        }
      });
    };
    window.renderChemicalTable();
  }

  // --------------------------------------------------------------------------
  // 6. KHỞI TẠO
  // --------------------------------------------------------------------------
  function initV2() {
    buildCasIndex();
    installModalOverride();
    installMsdsOverride();
    installCopySummaryOverride();
    installTableMultiAppendixBadge();
    injectTab8CasesAndUpdates();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initV2);
  } else {
    initV2();
  }
})();
