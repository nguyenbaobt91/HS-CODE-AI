/**
 * TabsV2 — Full-featured 4 Tabs ported from index.html into index2.html:
 *   1. Excel Hàng Loạt (upgraded to HSClassifierV2 — ZERO offline guessing, lazy-loaded SheetJS & ExcelJS)
 *   2. Biểu Thuế 98 Chương (98-chapter collapsible tree + O(1) lookup + Copy + Send to V2 AI)
 *   3. 6 Quy Tắc GRI (Case studies wired to index2.html form + V2 AI)
 *   4. Chú Giải WCO 2022 (1,228 headings + direct Chapter PDF viewer + Copy legal citation)
 */
(function (root) {
    'use strict';

    // --- 1. Reference Data ported directly from index.html ---
const CASE_STUDY_SAMPLES = {
                'op_nhua_o_to': {
                    name: 'ốp nhựa',
                    model: 'TRIM-CAR-PLASTIC',
                    desc: 'Ốp trang trí đúc bằng chất dẻo (nhựa ABS/PP), có ngàm cài hoặc băng keo 2 mặt.',
                    use: 'gắn trang trí trên xe ô tô',
                    specs: 'Phụ kiện ốp trang trí nội ngoại thất gắn trên thân xe ô tô.'
                },
                'cong_tac': {
                    name: 'Công tắc chuyển mạch điện 220V 10A',
                    model: 'SWITCH-220V-10A',
                    desc: 'Vỏ nhựa chống cháy PC/ABS, tiếp điểm hợp kim đồng dẫn điện mạ bạc.',
                    use: 'Đóng ngắt mạch điện hạ thế dưới 1000V trong mạng gia dụng và công nghiệp.',
                    specs: 'Điện áp 220V, dòng điện định mức 10A (dòng điện dưới 16A), loại 1 phím.'
                },
                'cong_tac_10a': {
                    name: 'Công tắc chuyển mạch điện 220V 10A',
                    model: 'SWITCH-220V-10A',
                    desc: 'Vỏ nhựa chống cháy PC/ABS, tiếp điểm hợp kim đồng dẫn điện mạ bạc.',
                    use: 'Đóng ngắt mạch điện hạ thế dưới 1000V trong mạng gia dụng và công nghiệp.',
                    specs: 'Điện áp 220V, dòng điện định mức 10A (dòng điện dưới 16A), loại 1 phím.'
                },
                'vu_mo': {
                    name: 'Vú bơm mỡ bò bằng thép',
                    model: 'M6-GREASE-NIPPLE',
                    desc: 'Có ren M6, kt : 10x10mm',
                    use: 'dùng cấp mỡ bôi trơn cho máy móc, không nhãn hiệu có nhãn hàng hóa. Mới 100%',
                    specs: 'Ren M6, kích thước 10x10mm, cấu tạo bi thép và lò xo một chiều nạp mỡ'
                },
                'thanh_truot_bi': {
                    name: 'Thanh trượt bằng thép (có ổ bi), dài 300mm, rộng 30mm',
                    model: 'LINEAR-GUIDE-300MM',
                    desc: 'Thanh ray dẫn hướng tuyến tính bằng thép hợp kim, có lắp sẵn con trượt chứa các hàng ổ bi cầu tuần hoàn.',
                    use: 'Dẫn hướng tịnh tiến chính xác cho cụm đầu cắt máy dập kim loại tấm.',
                    specs: 'Chiều dài 300mm, chiều rộng 30mm, kết cấu có ổ bi (ball bearing).'
                },
                'thanh_truot_khong_bi': {
                    name: 'Thân trượt dẫn hướng dùng cho máy công cụ (không lắp ổ bi)',
                    model: 'SLIDE-HOUSING-NB',
                    desc: 'Thân trượt bằng gang đúc có rãnh mang cá lót bạc đồng, không lắp ổ bi hoặc ổ đũa.',
                    use: 'Dẫn hướng trượt ma sát cho bàn trượt máy gia công cơ khí.',
                    specs: 'Kích thước rãnh 40mm, không lắp ổ bi (without ball bearings).'
                },
                'phay_ngon': {
                    name: 'Dao phay ngón 4 me cắt bằng hợp kim carbide',
                    model: 'ENDMILL-4F-D10',
                    desc: 'Dụng cụ cắt gọt bằng hợp kim cứng tungsten carbide, chuôi trụ kẹp collet.',
                    use: 'Gia công phay tinh và phay thô kim loại trên máy phay CNC.',
                    specs: 'Đường kính cắt 10mm, chiều dài cắt 25mm, 4 me cắt (4 flutes).'
                },
                'may_cat_acb': {
                    name: 'Máy cắt không khí hạ thế ACB 3P 400V 1600A',
                    model: 'ACB-3P-1600A',
                    desc: 'Thiết bị đóng cắt không khí tự động (Air Circuit Breaker), 3 cực, có bộ bảo vệ rơ le kỹ thuật số.',
                    use: 'Đóng cắt và bảo vệ quá tải, ngắn mạch lộ tổng trạm biến áp hạ thế.',
                    specs: 'Điện áp định mức 400V (dưới 1000V), dòng định mức 1600A, Icu 65kA.'
                },
                'go_soi': {
                    name: 'Gỗ sồi xẻ sấy quy cách dày 25mm rộng 150mm dài 2000mm',
                    model: 'OAK-LUMBER-25MM',
                    desc: 'Gỗ sồi trắng tự nhiên đã qua cưa xẻ dọc thớ và sấy khô đạt độ ẩm 10-12%.',
                    use: 'Dùng làm nguyên liệu sản xuất đồ nội thất xuất khẩu.',
                    specs: 'Chiều dày 25mm (chiều dày lớn hơn 6mm), rộng 150mm, dài 2000mm.'
                },
                'bu_long': {
                    name: 'Bu lông lục giác bằng thép M12x50 cấp bền 8.8',
                    model: 'HEX-BOLT-M12X50',
                    desc: 'Bu lông bằng thép carbon cường độ cao cấp bền 8.8, tiện ren suốt thân, mạ kẽm điện phân.',
                    use: 'Liên kết các kết cấu cơ khí chịu lực trong máy ép nhựa.',
                    specs: 'Đường kính ren M12, chiều dài 50mm, bước ren 1.75mm.'
                },
                'drone_249g': {
                    name: 'Máy bay không người lái drone trọng lượng 249g kèm camera',
                    model: 'MINI-DRONE-249G',
                    desc: 'Thiết bị bay tự hành điều khiển từ xa 4 cánh quạt, tích hợp camera gimbal 4K, pin Li-po.',
                    use: 'Bay quay phim chụp ảnh khảo sát trên không.',
                    specs: 'Trọng lượng cất cánh tối đa 249g (không quá 250g), trần bay 500m.'
                },
                'luoi_cat': {
                    name: 'Lưỡi cắt bằng thép dùng cho máy tuốt đầu dây điện',
                    model: 'BLADE-STRIPPER-50X25',
                    desc: 'Thép hợp kim tôi cứng đặc biệt, kích thước 50x25x2mm, cạnh vát sắc bén, gắn vào cơ cấu cắt tuốt của máy gia công dây.',
                    use: 'Cắt vỏ cách điện và chia cắt dây cáp điện tự động trên máy bấm đầu cốt.',
                    specs: 'Kích thước 50mm x 25mm, độ dày 2.0mm, độ cứng HRC 62-64.'
                },
                'khau_trang': {
                    name: 'Khẩu trang y tế 4 lớp kháng khuẩn',
                    model: 'MEDICAL-MASK-4PLY',
                    desc: 'Vải không dệt polypropylene 4 lớp, có thanh nẹp mũi định hình bằng nhựa/kim loại và dây thun đeo tai co giãn.',
                    use: 'Bảo vệ đường hô hấp trong môi trường y tế và phòng sạch, ngăn ngừa giọt bắn và vi khuẩn.',
                    specs: 'Kích thước 175mm x 95mm, hiệu suất lọc khuẩn BFE >= 98%, đóng hộp 50 chiếc.'
                },
                'van_nhua': {
                    name: 'Van điện từ bằng nhựa 25mm điều khiển khí nén',
                    model: 'SOLENOID-VALVE-P25',
                    desc: 'Thân van làm bằng nhựa kỹ thuật PVC/PA chống ăn mòn, đường kính trong 25mm, có cuộn hút điện từ 24V DC.',
                    use: 'Đóng mở và điều tiết dòng khí nén trong hệ thống sản xuất tự động.',
                    specs: 'Đường kính danh định 25mm, áp suất làm việc 0.8 MPa, điện áp điều khiển 24V DC.'
                },
                'van': {
                    name: 'Van góc điều khiển khí nén bằng đồng',
                    model: 'ANGLE-VALVE-BRASS-DN20',
                    desc: 'Thân van đúc bằng đồng thau, đường kính danh định DN20 (20mm), dẫn động bằng actuator khí nén.',
                    use: 'Điều khiển đóng ngắt dòng chất lỏng hoặc hơi nước trong đường ống công nghiệp.',
                    specs: 'Đường kính 20mm, áp suất 1.6 MPa, kết nối ren.'
                },
                'terminal': {
                    name: 'Đầu nối dây điện dạng đầu cốt (Terminal) bằng đồng mạ thiếc',
                    model: 'CRIMP-TERMINAL-M4',
                    desc: 'Đầu cốt bấm dây điện bằng đồng nguyên chất mạ thiếc bề mặt, có lỗ bắt ốc M4, dùng cho dây tiết diện 0.5 - 2.0 mm2.',
                    use: 'Bấm vào đầu dây điện để kết nối vào rơ le, cầu đấu hoặc bảng điện xe ô tô.',
                    specs: 'Dùng cho điện áp dưới 1000V, dòng định mức 15A, lỗ bắt bulong M4.'
                },
                'sensor': {
                    name: 'Cảm biến áp suất khí nén điện tử hiển thị số',
                    model: 'PRESSURE-SENSOR-DP100',
                    desc: 'Cảm biến đo áp suất dạng màng bán dẫn áp điện, vỏ nhựa gắn màn hình LED kỹ thuật số, ngõ ra 4-20mA.',
                    use: 'Đo và giám sát áp suất đường ống khí nén trong máy tự động.',
                    specs: 'Dải đo -100 kPa đến +1000 kPa, nguồn cấp 12-24V DC.'
                },
                'applicator': {
                    name: 'Khuôn dập đầu cốt dây điện (Applicator Tooling)',
                    model: 'OTP-APPLICATOR-AUTO',
                    desc: 'Bộ khuôn đồ gá chuyên dụng gồm dao dập đực, dao dập cái, cữ dẫn hướng gắn trên máy dập ép đầu cốt tự động.',
                    use: 'Định hình và ép chặt đầu cốt terminal vào lõi dây cáp điện.',
                    specs: 'Gia công từ thép hợp kim SKD11 độ chính xác cao 0.01mm.'
                },
                'fuse_box': {
                    name: 'Hộp chứa cầu chì xe ô tô kèm tiếp điểm kim loại dẫn điện',
                    model: 'FUSE-BOX-ASSY-12V',
                    desc: 'Vỏ hộp nhựa đúc kỹ thuật bên trong đã gắn sẵn các thanh busbar đồng dẫn điện và chân cắm cầu chì tiêu chuẩn.',
                    use: 'Lắp đặt trên hệ thống dây dẫn điện ô tô để cắm cầu chì bảo vệ mạch điện.',
                    specs: 'Điện áp 12V/24V, chứa 16 rơ le và cầu chì.'
                },
                'tam_che_nhua': {
                    name: 'Tấm che bảo vệ an toàn bằng nhựa dùng cho máy dập',
                    model: 'SAFETY-GUARD-PBT',
                    desc: 'Tấm che bảo vệ gia công từ nhựa kỹ thuật polycarbonate/PBT trong suốt, có đục lỗ bắt vít gá đặt.',
                    use: 'Lắp che chắn an toàn vùng thao tác của máy cắt dập kim loại, chống tia lửa và phoi bắn ra ngoài.',
                    specs: 'Kích thước 400x300x5mm, chất liệu nhựa PBT (plastic).'
                },
                'mieng_thep_cam_bien': {
                    name: 'Miếng thép gắn cố định cảm biến, kích thước: 45x75x5mm',
                    model: 'BRACKET-SENSOR-45X75',
                    desc: 'Miếng thép gá đặt định vị cảm biến gia công từ thép tấm carbon, khoan sẵn lỗ ren gá.',
                    use: 'Gắn cố định cảm biến hành trình sử dụng cho đài kiểm tra thông mạch dây dẫn.',
                    specs: 'Kích thước 45x75x5mm, vật liệu thép carbon gia công cơ khí.'
                },
                'usb_flash': {
                    name: 'Ổ lưu trữ thể rắn USB flash drive dung lượng 32GB',
                    model: 'USB-FLASH-32GB',
                    desc: 'Thiết bị lưu trữ bán dẫn bền vững thể rắn (Solid-state non-volatile storage), cổng cắm USB 3.0, chưa ghi dữ liệu.',
                    use: 'Lưu trữ và truyền tải dữ liệu số trong môi trường công nghiệp.',
                    specs: 'Dung lượng 32GB, chip nhớ flash NAND, dạng thể rắn, chưa ghi dữ liệu.'
                }
            };

        const HS2022_KEYWORD_EXPANSIONS = {
            'flycam': { target: '88062', boost: 700, terms: ['phương tiện bay không người lái', 'điều khiển từ xa'] },
            'drone': { target: '88062', boost: 700, terms: ['phương tiện bay không người lái', 'điều khiển từ xa'] },
            'uav': { target: '88062', boost: 700, terms: ['phương tiện bay không người lái'] },
            'máy bay không người lái': { target: '8806', boost: 700, terms: ['phương tiện bay không người lái'] },
            'thiết bị bay không người lái': { target: '8806', boost: 700, terms: ['phương tiện bay không người lái'] },
            
            'máy in 3d': { target: '8485', boost: 700, terms: ['công nghệ sản xuất bồi đắp', 'lắng đọng'] },
            'may in 3d': { target: '8485', boost: 700, terms: ['công nghệ sản xuất bồi đắp'] },
            'in 3d': { target: '8485', boost: 700, terms: ['công nghệ sản xuất bồi đắp'] },
            '3d printer': { target: '8485', boost: 700, terms: ['additive manufacturing'] },
            
            'màn hình oled': { target: '852412', boost: 800, terms: ['mô-đun màn hình dẹt', 'oled'] },
            'màn hình phẳng': { target: '8524', boost: 700, terms: ['mô-đun màn hình dẹt'] },
            'mô đun màn hình': { target: '8524', boost: 700, terms: ['mô-đun màn hình dẹt'] },
            'mô-đun màn hình': { target: '8524', boost: 700, terms: ['mô-đun màn hình dẹt'] },
            'display module': { target: '8524', boost: 700, terms: ['flat panel display'] },
            
            'rác thải điện tử': { target: '8549', boost: 700, terms: ['phế liệu và phế thải điện và điện tử'] },
            'phế liệu điện tử': { target: '8549', boost: 700, terms: ['phế liệu và phế thải điện và điện tử'] },
            'e-waste': { target: '8549', boost: 700, terms: ['phế liệu và phế thải điện tử'] },
            
            'ô tô điện': { target: '870380', boost: 700, terms: ['chỉ sử dụng động cơ điện để tạo động lực'] },
            'xe ô tô điện': { target: '870380', boost: 700, terms: ['chỉ sử dụng động cơ điện để tạo động lực'] },
            'xe điện': { target: '870380', boost: 600, terms: ['động cơ điện'] },
            
            'nguồn tổ ong': { target: '85044019', boost: 800, terms: ['máy biến đổi tĩnh điện', 'bộ nguồn'] },
            'nguồn xung': { target: '85044019', boost: 800, terms: ['máy biến đổi tĩnh điện', 'bộ nguồn'] },
            'bộ nguồn': { target: '850440', boost: 500, terms: ['máy biến đổi tĩnh điện'] },
            'cáp mạng': { target: '85444', boost: 600, terms: ['dây cáp dẫn truyền điện', 'plastic'] },
            'dây cáp điện': { target: '8544', boost: 600, terms: ['dây dẫn cách điện'] },
            'ống thép': { target: '7304', boost: 600, terms: ['ống bằng sắt hoặc thép'] },
            'thuốc lá điện tử': { target: '85434000', boost: 700, terms: ['thiết bị bốc hơi điện tử'] },
            'vape': { target: '85434000', boost: 700, terms: ['thiết bị điện tử'] },
            'smartphone': { target: '85171300', boost: 700, terms: ['điện thoại thông minh'] },
            'điện thoại thông minh': { target: '85171300', boost: 700, terms: ['smartphone'] },
            'pin mặt trời': { target: '85414300', boost: 700, terms: ['tế bào quang điện'] },
            'tấm pin mặt trời': { target: '85414300', boost: 700, terms: ['tấm pin năng lượng mặt trời'] },
            'bu lông': { target: '731815', boost: 850, terms: ['bu lông', 'vít', 'sắt hoặc thép'] },
            'bu-lông': { target: '731815', boost: 850, terms: ['bu lông', 'vít', 'sắt hoặc thép'] },
            'bolt': { target: '731815', boost: 850, terms: ['bu lông', 'vít'] },
            'đai ốc': { target: '731816', boost: 850, terms: ['đai ốc', 'sắt hoặc thép'] },
            'ốc vít': { target: '731815', boost: 850, terms: ['vít', 'bu lông'] },
            'đinh vít': { target: '731815', boost: 850, terms: ['vít', 'bu lông'] },
            'vít': { target: '7318', boost: 750, terms: ['vít', 'bu lông'] },
            'test kit': { target: '3822', boost: 600, terms: ['chất thử chẩn đoán'] },

            // Chapter 85: Switches, Circuit Breakers, Relays, Panels
            'công tắc': { target: '853650', boost: 950, terms: ['thiết bị đóng ngắt mạch', 'công tắc'] },
            'công tắc điện': { target: '853650', boost: 950, terms: ['thiết bị đóng ngắt mạch', 'công tắc'] },
            'công tắc đảo chiều': { target: '85365095', boost: 1000, terms: ['công tắc đảo chiều', 'thiết bị đóng ngắt mạch'] },
            'công tắc bập bênh': { target: '85365033', boost: 950, terms: ['công tắc bập bênh', 'thiết bị đóng ngắt mạch'] },
            'công tắc xoay': { target: '85365033', boost: 950, terms: ['công tắc xoay', 'thiết bị đóng ngắt mạch'] },
            'công tắc trượt': { target: '85365033', boost: 950, terms: ['công tắc trượt', 'thiết bị đóng ngắt mạch'] },
            'công tắc bấm': { target: '85365096', boost: 950, terms: ['nút bấm', 'công tắc', 'thiết bị đóng ngắt mạch'] },
            'công tắc gạt': { target: '85365096', boost: 950, terms: ['công tắc', 'thiết bị đóng ngắt mạch'] },
            'nút nhấn': { target: '85365096', boost: 950, terms: ['nút ấn', 'công tắc', 'thiết bị đóng ngắt mạch'] },
            'nút ấn': { target: '85365096', boost: 950, terms: ['nút ấn', 'công tắc', 'thiết bị đóng ngắt mạch'] },
            'công tắc hành trình': { target: '85365061', boost: 1000, terms: ['công tắc điện cơ bật nhanh', 'công tắc'] },
            'micro switch': { target: '85365061', boost: 1000, terms: ['công tắc điện cơ bật nhanh', 'micro switch'] },
            'switch': { target: '853650', boost: 900, terms: ['thiết bị đóng ngắt mạch', 'switch'] },
            'cầu dao': { target: '853620', boost: 950, terms: ['cầu dao tự động', 'ngắt mạch'] },
            'aptomat': { target: '853620', boost: 950, terms: ['cầu dao tự động', 'ngắt mạch'] },
            'mcb': { target: '853620', boost: 950, terms: ['cầu dao tự động', 'ngắt mạch'] },
            'mccb': { target: '853620', boost: 950, terms: ['cầu dao tự động', 'ngắt mạch'] },
            'rơ le': { target: '853641', boost: 900, terms: ['rơ le', 'relay'] },
            'relay': { target: '853641', boost: 900, terms: ['rơ le', 'relay'] },
            'ổ cắm': { target: '853669', boost: 900, terms: ['ổ cắm', 'phích cắm'] },
            'phích cắm': { target: '853669', boost: 900, terms: ['phích cắm', 'ổ cắm'] },
            'tủ điện': { target: '853710', boost: 950, terms: ['bảng điều khiển', 'tủ điện', 'bảng phân phối'] },
            'bảng điều khiển': { target: '853710', boost: 950, terms: ['bảng điều khiển', 'tủ điện'] },
            'máy biến áp': { target: '8504', boost: 850, terms: ['máy biến áp', 'biến thế'] },
            'biến thế': { target: '8504', boost: 850, terms: ['máy biến áp', 'biến thế'] },
            'biến tần': { target: '850440', boost: 900, terms: ['máy biến đổi tĩnh điện', 'biến tần', 'inverter'] },
            'inverter': { target: '850440', boost: 900, terms: ['máy biến đổi tĩnh điện', 'inverter'] },
            'động cơ điện': { target: '8501', boost: 850, terms: ['động cơ điện', 'motor'] },
            'motor': { target: '8501', boost: 800, terms: ['động cơ điện', 'motor'] },

            // Chapter 84: Valves and Fluid Controllers (8481)
            'van': { target: '8481', boost: 850, terms: ['vòi', 'van', 'thiết bị điều khiển dòng lưu chất'] },
            'valve': { target: '8481', boost: 850, terms: ['vòi', 'van', 'thiết bị tương tự'] },
            'van điện từ': { target: '848120', boost: 950, terms: ['van điều khiển truyền động khí nén', 'van điện từ'] },
            'van khí nén': { target: '848120', boost: 950, terms: ['van điều khiển truyền động khí nén'] },
            'van thủy lực': { target: '848120', boost: 950, terms: ['van điều khiển truyền động dầu thủy lực'] },
            'van giảm áp': { target: '848110', boost: 950, terms: ['van giảm áp'] },
            'van một chiều': { target: '848130', boost: 950, terms: ['van một chiều', 'van giữ ngược'] },
            'van an toàn': { target: '848140', boost: 950, terms: ['van an toàn hoặc van xả'] },
            'van xả áp': { target: '848140', boost: 950, terms: ['van xả áp', 'van an toàn'] },
            'van bi': { target: '848180', boost: 900, terms: ['van bi', 'ball valve'] },
            'van bướm': { target: '848180', boost: 900, terms: ['van bướm', 'butterfly valve'] },
            'van cổng': { target: '848180', boost: 900, terms: ['van cổng', 'gate valve'] },
            'van cầu': { target: '848180', boost: 900, terms: ['van cầu', 'globe valve'] },

            // Chapter 90: Sensors and Measuring
            'cảm biến': { target: '9031', boost: 800, terms: ['dụng cụ thiết bị kiểm tra đo lường'] },
            'cảm biến áp suất': { target: '902620', boost: 950, terms: ['thiết bị đo hoặc kiểm tra áp suất'] }
        };


        const CHAPTER_TITLES = {
            "01": "Chương 01 - Động vật sống",
            "02": "Chương 02 - Thịt và phụ phẩm dạng thịt ăn được sau giết mổ",
            "03": "Chương 03 - Cá và động vật giáp xác, động vật thân mềm và động vật thủy sinh không xương sống khác",
            "04": "Chương 04 - Sản phẩm từ sữa; trứng chim và trứng gia cầm; mật ong tự nhiên; sản phẩm ăn được gốc động vật",
            "05": "Chương 05 - Sản phẩm gốc động vật, chưa được chi tiết hoặc ghi ở nơi khác",
            "06": "Chương 06 - Cây sống và các loại cây trồng khác; củ, rễ và các loại tương tự; cành hoa cắt và cành lá trang trí",
            "07": "Chương 07 - Rau và một số loại củ, thân củ và rễ ăn được",
            "08": "Chương 08 - Quả và quả hạch ăn được; vỏ quả thuộc chi cam quýt hoặc các loại dưa",
            "09": "Chương 09 - Cà phê, chè, chè Paragoay và các loại gia vị",
            "10": "Chương 10 - Ngũ cốc",
            "11": "Chương 11 - Các sản phẩm xay xát; malt; tinh bột; inulin; gluten bột mì",
            "12": "Chương 12 - Hạt và quả có dầu; các loại hạt, hạt ngũ cốc và quả khác; cây công nghiệp hoặc cây dược liệu; rơm rạ",
            "13": "Chương 13 - Gôm, nhựa cây và các chất nhựa và dịch chiết thực vật khác",
            "14": "Chương 14 - Vật liệu thực vật dùng để tết bện; các sản phẩm thực vật chưa được chi tiết hoặc ghi ở nơi khác",
            "15": "Chương 15 - Mỡ và dầu động vật, thực vật hoặc vi sinh vật và các sản phẩm tách từ chúng; mỡ ăn được đã chế biến",
            "16": "Chương 16 - Các chế phẩm từ thịt, cá, động vật giáp xác, động vật thân mềm hoặc động vật thủy sinh khác",
            "17": "Chương 17 - Đường và các loại kẹo đường",
            "18": "Chương 18 - Ca cao và các chế phẩm từ ca cao",
            "19": "Chương 19 - Chế phẩm từ ngũ cốc, bột, tinh bột hoặc sữa; các loại bánh",
            "20": "Chương 20 - Chế phẩm từ rau, quả, quả hạch hoặc các phần khác của cây",
            "21": "Chương 21 - Các chế phẩm ăn được khác",
            "22": "Chương 22 - Đồ uống, rượu và giấm",
            "23": "Chương 23 - Phế liệu và phế thải từ ngành công nghiệp thực phẩm; thức ăn gia súc đã chế biến",
            "24": "Chương 24 - Thuốc lá và các chất thay thế thuốc lá đã chế biến; sản phẩm chứa nicotin",
            "25": "Chương 25 - Muối; lưu huỳnh; đất và đá; thạch cao, vôi và xi măng",
            "26": "Chương 26 - Quặng, xỉ và tro",
            "27": "Chương 27 - Nhiên liệu khoáng, dầu khoáng và các sản phẩm chưng cất; chất chứa bitum; sáp khoáng chất",
            "28": "Chương 28 - Hóa chất vô cơ; các hợp chất vô cơ hoặc hữu cơ của kim loại quý, nguyên tố đất hiếm",
            "29": "Chương 29 - Hóa chất hữu cơ",
            "30": "Chương 30 - Dược phẩm",
            "31": "Chương 31 - Phân bón",
            "32": "Chương 32 - Các chất chiết xuất nhuộm hoặc thuộc da; thuốc nhuộm, sơn, vecni, chất gắn, mực in",
            "33": "Chương 33 - Tinh dầu và các chất tựa nhựa; nước hoa, mỹ phẩm hoặc chế phẩm vệ sinh",
            "34": "Chương 34 - Xà phòng, chất hữu cơ hoạt động bề mặt, chế phẩm giặt rửa, bôi trơn, sáp nhân tạo, nến",
            "35": "Chương 35 - Các chất chứa albumin; các dạng tinh bột biến tính; keo hồ; enzym",
            "36": "Chương 36 - Chất nổ; các sản phẩm pháo; diêm; các hợp kim tự cháy; các chế phẩm dễ cháy khác",
            "37": "Chương 37 - Vật liệu ảnh hoặc điện ảnh",
            "38": "Chương 38 - Các sản phẩm hóa chất khác",
            "39": "Chương 39 - Plastic và các sản phẩm bằng plastic",
            "40": "Chương 40 - Cao su và các sản phẩm bằng cao su",
            "41": "Chương 41 - Da sống (trừ da lông) và da thuộc",
            "42": "Chương 42 - Các sản phẩm bằng da thuộc; yên cương; túi xách, va li, đồ chứa tương tự",
            "43": "Chương 43 - Da lông và da lông nhân tạo; các sản phẩm làm từ da lông",
            "44": "Chương 44 - Gỗ và các mặt hàng bằng gỗ; than từ gỗ",
            "45": "Chương 45 - Lie và các sản phẩm bằng lie",
            "46": "Chương 46 - Sản phẩm làm từ rơm, cỏ giấy hoặc từ các loại vật liệu tết bện khác; song mây",
            "47": "Chương 47 - Bột giấy từ gỗ hoặc nguyên liệu xơ xenlulo khác; giấy loại hoặc bìa loại thu hồi",
            "48": "Chương 48 - Giấy và bìa; các sản phẩm làm bằng bột giấy, bằng giấy hoặc bằng bìa",
            "49": "Chương 49 - Sách, báo, tranh ảnh và các sản phẩm in; bản thảo viết tay, đánh máy và sơ đồ",
            "50": "Chương 50 - Tơ tằm",
            "51": "Chương 51 - Lông cừu, lông động vật loại mịn hoặc thô; sợi dệt và vải dệt thoi từ lông đuôi bờm ngựa",
            "52": "Chương 52 - Bông",
            "53": "Chương 53 - Xơ dệt gốc thực vật khác; sợi giấy và vải dệt thoi từ sợi giấy",
            "54": "Chương 54 - Sợi filament nhân tạo; dải và các dạng tương tự từ nguyên liệu dệt nhân tạo",
            "55": "Chương 55 - Xơ sợi staple nhân tạo",
            "56": "Chương 56 - Mền xơ, phớt và các sản phẩm không dệt; sợi đặc biệt; thừng, chão và dây cáp",
            "57": "Chương 57 - Thảm và các loại hàng dệt trải sàn khác",
            "58": "Chương 58 - Các loại vải dệt thoi đặc biệt; vải dệt tạo búi; hàng ren; thảm trang trí; hàng thêu",
            "59": "Chương 59 - Vải dệt ngâm tẩm, tráng, phủ hoặc ép lớp; các mặt hàng dệt dùng trong công nghiệp",
            "60": "Chương 60 - Các loại hàng dệt kim hoặc móc",
            "61": "Chương 61 - Quần áo và hàng may mặc phụ trợ, dệt kim hoặc móc",
            "62": "Chương 62 - Quần áo và các hàng may mặc phụ trợ, không dệt kim hoặc móc",
            "63": "Chương 63 - Các mặt hàng dệt đã hoàn thiện khác; bộ vải; quần áo dệt và hàng dệt cũ; vải vụn",
            "64": "Chương 64 - Giày, dép, ghệt và các sản phẩm tương tự; các bộ phận của chúng",
            "65": "Chương 65 - Mũ và các vật đội đầu khác và các bộ phận của chúng",
            "66": "Chương 66 - Ô, dù che, ba toong, roi, gậy điều khiển và các bộ phận của chúng",
            "67": "Chương 67 - Lông vũ và lông tơ chế biến; hoa nhân tạo; các sản phẩm làm từ tóc người",
            "68": "Chương 68 - Sản phẩm làm bằng đá, thạch cao, xi măng, amiăng, mica hoặc vật liệu tương tự",
            "69": "Chương 69 - Đồ gốm, sứ",
            "70": "Chương 70 - Thủy tinh và các sản phẩm bằng thủy tinh",
            "71": "Chương 71 - Ngọc trai tự nhiên, đá quý, kim loại quý, kim loại dát phủ kim loại quý; đồ trang sức",
            "72": "Chương 72 - Sắt và thép",
            "73": "Chương 73 - Các sản phẩm bằng sắt hoặc thép (Bulong, đai ốc, đinh vít, lò xo, ống thép...)",
            "74": "Chương 74 - Đồng và các sản phẩm bằng đồng",
            "75": "Chương 75 - Niken và các sản phẩm bằng niken",
            "76": "Chương 76 - Nhôm và các sản phẩm bằng nhôm",
            "77": "Chương 77 - (Dự phòng cho phân loại tương lai của Hệ thống hài hòa WCO)",
            "78": "Chương 78 - Chì và các sản phẩm bằng chì",
            "79": "Chương 79 - Kẽm và các sản phẩm bằng kẽm",
            "80": "Chương 80 - Thiếc và các sản phẩm bằng thiếc",
            "81": "Chương 81 - Kim loại cơ bản khác; gốm kim loại; các sản phẩm của chúng",
            "82": "Chương 82 - Dụng cụ, đồ nghề, dao, kéo, lưỡi cắt, bộ đồ ăn làm từ kim loại cơ bản",
            "83": "Chương 83 - Hàng tạp hóa làm từ kim loại cơ bản",
            "84": "Chương 84 - Lò phản ứng hạt nhân, nồi hơi, máy và thiết bị cơ khí; các bộ phận của chúng",
            "85": "Chương 85 - Máy điện và thiết bị điện; máy ghi âm thanh, hình ảnh và phụ tùng của chúng",
            "86": "Chương 86 - Đầu máy, toa xe đường sắt; thiết bị tín hiệu giao thông cơ điện",
            "87": "Chương 87 - Xe cộ trừ phương tiện đường sắt hoặc đường tàu điện; các bộ phận và phụ kiện",
            "88": "Chương 88 - Phương tiện bay, máy bay, tàu vũ trụ và các bộ phận của chúng",
            "89": "Chương 89 - Tàu thủy, thuyền và các kết cấu nổi",
            "90": "Chương 90 - Dụng cụ, thiết bị quang học, đo lường, kiểm tra, chính xác, y tế hoặc phẫu thuật",
            "91": "Chương 91 - Đồng hồ thời gian, đồng hồ cá nhân và các bộ phận của chúng",
            "92": "Chương 92 - Nhạc cụ; các bộ phận và phụ kiện của chúng",
            "93": "Chương 93 - Vũ khí và đạn; các bộ phận và phụ kiện của chúng",
            "94": "Chương 94 - Đồ nội thất; bộ đồ giường, đệm; đèn và bộ đèn; biển hiệu chiếu sáng; nhà lắp ghép",
            "95": "Chương 95 - Đồ chơi, thiết bị trò chơi và dụng cụ thể thao; các bộ phận và phụ kiện",
            "96": "Chương 96 - Các mặt hàng tạp hóa khác (Bút viết, nút bấm, bật lửa, bàn chải...)",
            "97": "Chương 97 - Các tác phẩm nghệ thuật, đồ sưu tầm và đồ cổ",
            "98": "Chương 98 - Quy định mã hàng và mức thuế suất ưu đãi đối với một số nhóm mặt hàng phục vụ công nghiệp hỗ trợ"
        };
        window.CHAPTER_TITLES = CHAPTER_TITLES;
    root.CHAPTER_TITLES = CHAPTER_TITLES;

    const LOADED_LIBS = new Set();
    function loadLibOnce(src) {
        if (LOADED_LIBS.has(src)) return Promise.resolve();
        return new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = src;
            s.async = true;
            s.onload = () => { LOADED_LIBS.add(src); resolve(); };
            s.onerror = () => reject(new Error('Không tải được thư viện: ' + src));
            document.head.appendChild(s);
        });
    }

    async function ensureExcelLibs() {
        if (!root.XLSX) {
            await loadLibOnce('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js');
        }
        if (!root.ExcelJS) {
            try {
                await loadLibOnce('exceljs.min.js');
            } catch (e) {
                await loadLibOnce('https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js').catch(() => {});
            }
        }
    }

    function copyToClipboard(text) {
        if (!navigator.clipboard) return;
        navigator.clipboard.writeText(String(text || '')).then(() => {
            const t = document.createElement('div');
            t.className = 'fixed bottom-5 right-5 z-50 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold shadow-lg';
            t.textContent = 'Đã sao chép: ' + String(text).substring(0, 40);
            document.body.appendChild(t);
            setTimeout(() => t.remove(), 1400);
        }).catch(() => {});
    }

    // --- 2. TAB 4 (6 QUY TẮC GRI) CASE STUDY RUNNER ---
    function loadCaseStudyAndRun(sampleKey) {
        const data = CASE_STUDY_SAMPLES[sampleKey];
        if (!data) return;
        const nameEl = document.getElementById('input-name');
        const specsEl = document.getElementById('input-specs');
        const useEl = document.getElementById('input-use');
        if (nameEl) nameEl.value = data.model ? `${data.name} (Model: ${data.model})` : data.name;
        if (specsEl) specsEl.value = [data.desc, data.specs].filter(Boolean).join(' — ');
        if (useEl) useEl.value = data.use || '';
        if (root.AppUIv2) {
            root.AppUIv2.switchTab('propose');
            root.AppUIv2.switchFormTab('info');
            setTimeout(() => root.AppUIv2.handleAnalyzeSubmit(false), 120);
        }
    }

    // --- 3. TAB 5 (CHÚ GIẢI WCO 2022 + DIRECT CHAPTER PDF VIEWER) ---
    let selectedWCOKey = null;
    let debounceWCOTimer = null;

    function handleWcoSearchInput() {
        clearTimeout(debounceWCOTimer);
        debounceWCOTimer = setTimeout(() => filterWCONotes(), 200);
    }

    function filterWCONotes() {
        const chapFilter = document.getElementById('wco-chapter-filter')?.value || '';
        const searchInputRaw = (document.getElementById('wco-search-input')?.value || '').toLowerCase().trim();
        const searchInput = searchInputRaw.replace(/\./g, '');
        const wcoData = root.WCO_NOTES_DATA || {};
        const listEl = document.getElementById('wco-headings-list');
        const countEl = document.getElementById('wco-count-badge');
        if (!listEl) return;

        const chapSel = document.getElementById('wco-chapter-filter');
        if (chapSel && chapSel.options.length <= 2) {
            for (let i = 1; i <= 97; i++) {
                if (i === 77) continue;
                const s = String(i).padStart(2, '0');
                if (!chapSel.querySelector(`option[value="${s}"]`)) {
                    const opt = document.createElement('option');
                    opt.value = s;
                    opt.textContent = CHAPTER_TITLES[s] ? CHAPTER_TITLES[s].substring(0, 48) : `Chương ${s}`;
                    chapSel.appendChild(opt);
                }
            }
        }

        const targetCodes = [];
        for (const term in HS2022_KEYWORD_EXPANSIONS) {
            if (searchInputRaw && searchInputRaw.includes(term)) {
                targetCodes.push(HS2022_KEYWORD_EXPANSIONS[term].target.substring(0, 4));
            }
        }

        const filtered = Object.keys(wcoData).filter(key => {
            if (!/^\d{4}$/.test(key)) return false;
            const item = wcoData[key];
            if (!item) return false;
            if (chapFilter && chapFilter !== 'all' && !key.startsWith(chapFilter)) return false;
            if (!searchInputRaw) return true;
            if (targetCodes.some(tc => key.startsWith(tc))) return true;
            const matchCode = key.includes(searchInput) || key.includes(searchInputRaw);
            const matchTitle = (item.title || '').toLowerCase().includes(searchInputRaw);
            const matchNote = (item.note_hqkv8 || item.official_note || '').toLowerCase().substring(0, 400).includes(searchInputRaw);
            return matchCode || matchTitle || matchNote;
        }).sort();

        if (countEl) countEl.innerText = `${filtered.length} nhóm`;

        if (filtered.length === 0) {
            listEl.innerHTML = `<div class="p-8 text-center text-slate-400"><i class="fa-solid fa-book-open text-3xl mb-2 text-slate-600 block"></i>Không tìm thấy Chú giải HS 2022 phù hợp.</div>`;
            return;
        }

        const displayList = filtered.slice(0, 50);
        let cardsHtml = '';
        displayList.forEach(key => {
            const item = wcoData[key];
            const isSelected = selectedWCOKey === key;
            cardsHtml += `
                <div id="wco-card-${key}" onclick="selectWCOHeading('${key}')"
                     class="p-2.5 rounded-xl cursor-pointer border transition-all duration-200 ${isSelected ? 'bg-sky-50 dark:bg-sky-500/20 border-sky-500 shadow-md shadow-sky-500/10' : 'bg-slate-50 hover:bg-sky-50/60 dark:bg-slate-900/60 dark:hover:bg-slate-800/80 border-slate-200 dark:border-slate-800 hover:border-sky-300 dark:hover:border-slate-700'}">
                    <div class="flex items-start justify-between">
                        <div>
                            <span class="px-2 py-0.5 rounded-md bg-sky-100 dark:bg-sky-500/20 text-sky-700 dark:text-sky-400 font-mono font-bold text-xs">
                                Nhóm ${key.substring(0,2)}.${key.substring(2,4)}
                            </span>
                            <h4 class="text-xs font-bold text-slate-900 dark:text-slate-100 mt-1 line-clamp-1">${item.title || 'Chú giải phân loại nhóm ' + key}</h4>
                        </div>
                        <i class="fa-solid fa-chevron-right text-slate-400 text-xs mt-1"></i>
                    </div>
                </div>`;
        });

        if (filtered.length > 50) {
            cardsHtml += `<p class="text-center text-[11px] text-slate-500 py-2">Đang hiển thị 50 / ${filtered.length} nhóm. Hãy nhập số nhóm để lọc nhanh hơn.</p>`;
        }
        listEl.innerHTML = cardsHtml;

        if (filtered.length > 0 && (!selectedWCOKey || !filtered.includes(selectedWCOKey))) {
            selectWCOHeading(filtered[0]);
        }
    }

    function loadInlinePdf(pageNum) {
        const container = document.getElementById('inline-pdf-container');
        const btn = document.getElementById('btn-load-pdf');
        if (container) {
            container.innerHTML = `<iframe src="pdf_docs/hqkv8.pdf#page=${pageNum}&navpanes=0&view=FitH" class="w-full h-[600px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950" title="HQKV8 PDF Viewer" loading="lazy"></iframe>`;
            if (btn) btn.classList.add('hidden');
        }
    }

    function selectWCOHeading(key) {
        selectedWCOKey = key;
        const wcoData = root.WCO_NOTES_DATA || {};
        const item = wcoData[key];
        if (!item) return;

        document.querySelectorAll('#wco-headings-list > div[id^="wco-card-"]').forEach(card => {
            card.className = card.id === `wco-card-${key}`
                ? 'p-2.5 rounded-xl cursor-pointer border transition-all duration-200 bg-sky-50 dark:bg-sky-500/20 border-sky-500 shadow-md shadow-sky-500/10'
                : 'p-2.5 rounded-xl cursor-pointer border transition-all duration-200 bg-slate-50 hover:bg-sky-50/60 dark:bg-slate-900/60 dark:hover:bg-slate-800/80 border-slate-200 dark:border-slate-800 hover:border-sky-300 dark:hover:border-slate-700';
        });

        const pageNum1810 = item.page_1810 || item.page_hqkv8 || 1;
        const pageNumHQKV8 = item.page_hqkv8 || pageNum1810;
        const formattedHead = `${key.substring(0,2)}.${key.substring(2,4)}`;
        const chapterNum = item.chapter || key.substring(0,2);
        const padChapter = String(chapterNum).padStart(2, '0');
        const chMeta = (root.WCO_CHAPTERS_DATA && root.WCO_CHAPTERS_DATA[`CH_${padChapter}`]) || {};
        const chStartPage = chMeta.page_hqkv8 || item.chapter_page || 1;
        const relChapterPage = Math.max(1, pageNumHQKV8 - chStartPage + 1);
        const chapterPdfUrl = `pdf_docs/chapters/ch_${padChapter}.pdf#page=${relChapterPage}&navpanes=0&view=FitH`;
        const chapterOpenUrl = `pdf_docs/chapters/ch_${padChapter}.pdf#page=${relChapterPage}&navpanes=0&view=FitH`;

        const rightContainer = document.getElementById('wco-detail-panel');
        if (rightContainer) {
            rightContainer.innerHTML = `
                <div class="space-y-2">
                    <div class="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-sky-500/30 shadow-sm space-y-1.5">
                        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div class="flex items-center gap-2 min-w-0">
                                <span class="px-2 py-0.5 rounded-lg bg-sky-600 text-white font-mono font-extrabold text-xs shrink-0 shadow-sm">Nhóm ${formattedHead}</span>
                                <h3 class="text-sm font-bold text-slate-900 dark:text-white truncate" title="${item.title || ''}">${item.title || 'Chú giải HS 2022 Nhóm ' + formattedHead}</h3>
                            </div>
                            <div class="flex items-center gap-1.5 shrink-0 flex-wrap sm:flex-nowrap">
                                <a href="pdf_docs/hqkv8.pdf#page=${pageNumHQKV8}&navpanes=0&view=FitH" target="_blank" class="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-[11px] flex items-center gap-1 shadow-sm whitespace-nowrap"><i class="fa-solid fa-book-open text-[10px]"></i><span>Đến Trang ${pageNumHQKV8}</span></a>
                                <a href="${chapterOpenUrl}" target="_blank" class="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold text-[11px] flex items-center gap-1 shadow-sm whitespace-nowrap"><i class="fa-solid fa-bolt text-yellow-300 text-[10px]"></i><span>Mở Chương ${chapterNum}</span></a>
                                <a href="pdf_docs/hqkv8.pdf" target="_blank" class="px-2 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 font-semibold text-[11px] border border-amber-500/30 flex items-center gap-1 whitespace-nowrap"><i class="fa-solid fa-file-pdf text-[10px] text-rose-500"></i><span>2.409 Trang</span></a>
                                <button onclick="copyWCOCitation('${key}')" class="px-2 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"><i class="fa-solid fa-copy text-[10px]"></i><span>Copy</span></button>
                            </div>
                        </div>
                        <div class="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 pt-0.5 border-t border-slate-200/60 dark:border-slate-800/60">
                            <span class="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-mono text-[10px] border border-emerald-200 dark:border-emerald-500/20">Chương ${chapterNum} (Tr.${relChapterPage})</span>
                            ${item.section_id ? `<span class="text-purple-600 dark:text-purple-400">• Phần ${item.section_id}</span>` : ''}
                            ${item.chapter_title ? `<span class="text-slate-500 dark:text-slate-400 truncate max-w-[300px]">• ${item.chapter_title}</span>` : ''}
                        </div>
                    </div>
                    <div class="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-1.5 sm:p-2 shadow-sm space-y-1.5">
                        <div class="flex items-center justify-between px-2 py-0.5">
                            <div class="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                                <i class="fa-solid fa-file-pdf text-amber-500 text-xs"></i>
                                <span>Văn bản gốc Chú giải WCO 2022 (Chương ${chapterNum} - Trang gốc ${pageNumHQKV8})</span>
                            </div>
                            <span class="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">Tải tức thì (~350KB)</span>
                        </div>
                        <div id="inline-pdf-container" class="relative w-full">
                            <iframe src="${chapterPdfUrl}" class="w-full h-[calc(100vh-210px)] min-h-[680px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-inner" title="HQKV8 Chapter PDF Viewer" loading="lazy"></iframe>
                        </div>
                    </div>
                </div>`;
        }
    }

    function copyWCOCitation(key) {
        const item = (root.WCO_NOTES_DATA || {})[key];
        if (!item) return;
        const pageNum1810 = item.page_1810 || item.page_hqkv8 || 1;
        const pageNumHQKV8 = item.page_hqkv8 || pageNum1810;
        const formattedHead = `${key.substring(0,2)}.${key.substring(2,4)}`;
        const noteText = item.note_hqkv8 || item.official_note || item.note_1810 || '';
        const citation = `[CĂN CỨ PHÁP LÝ HẢI QUAN VIỆT NAM - BỘ CHÚ GIẢI CHI TIẾT HS 2022]\n• Công văn 1810/TCHQ-TXNK (Trang ${pageNum1810}) | HQKV8 (Trang ${pageNumHQKV8})\n• Nhóm: ${formattedHead} - ${item.title || ''}\n• Nội dung Chú giải: ${noteText}`;
        copyToClipboard(citation);
    }

    // --- 4. TAB 3 (BIỂU THUẾ 98 CHƯƠNG — INTERACTIVE COLLAPSIBLE TREE) ---
    let TREE_CACHE = null;
    let debounceTreeTimer = null;

    function buildTariffTreeData() {
        if (TREE_CACHE) return TREE_CACHE;
        const db = root.HS_DATABASE || [];
        const chapters = {};
        for (let i = 1; i <= 98; i++) {
            const code = String(i).padStart(2, '0');
            chapters[code] = { code, title: CHAPTER_TITLES[code] || `Chương ${code}`, headings: {}, totalCount: 0 };
        }
        for (const item of db) {
            if (!item || !item.c) continue;
            const clean = String(item.c).replace(/\./g, '');
            if (clean.length < 2) continue;
            const chapCode = clean.substring(0, 2);
            if (!chapters[chapCode]) {
                chapters[chapCode] = { code: chapCode, title: CHAPTER_TITLES[chapCode] || `Chương ${chapCode}`, headings: {}, totalCount: 0 };
            }
            chapters[chapCode].totalCount++;
            if (clean.length >= 4) {
                const headCode = clean.substring(0, 4);
                if (!chapters[chapCode].headings[headCode]) {
                    chapters[chapCode].headings[headCode] = {
                        code: headCode,
                        title: clean.length === 4 ? (item.vn || '') : `Nhóm ${headCode.substring(0,2)}.${headCode.substring(2,4)}`,
                        items: []
                    };
                }
                if (clean.length === 4 && item.vn) chapters[chapCode].headings[headCode].title = item.vn;
                if (clean.length === 8) chapters[chapCode].headings[headCode].items.push(item);
            }
        }
        TREE_CACHE = chapters;
        return chapters;
    }

    function handleTreeSearchInput() {
        clearTimeout(debounceTreeTimer);
        debounceTreeTimer = setTimeout(() => filterTariffTree(), 220);
    }

    function renderTariffTree(filterText = '') {
        const container = document.getElementById('tree-container');
        if (!container) return;
        const chapters = buildTariffTreeData();
        const filterRaw = (filterText || '').trim();
        const filter = filterRaw.toLowerCase();
        const cleanDigits = filterRaw.replace(/[^0-9]/g, '');
        const isNumericSearch = cleanDigits.length >= 2;

        const expandedTargets = [];
        const expansionTerms = [];
        if (filter) {
            for (const k in HS2022_KEYWORD_EXPANSIONS) {
                if (filter.includes(k) || k.includes(filter)) {
                    expandedTargets.push(HS2022_KEYWORD_EXPANSIONS[k].target);
                    expansionTerms.push(...HS2022_KEYWORD_EXPANSIONS[k].terms);
                }
            }
        }

        const sortedChaps = Object.keys(chapters).sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
        let html = '';
        let renderedCount = 0;

        for (const chapCode of sortedChaps) {
            const chap = chapters[chapCode];
            const headKeys = Object.keys(chap.headings).sort();
            let matchesChap = false;

            if (!filter) {
                matchesChap = true;
            } else if (isNumericSearch) {
                matchesChap = (chapCode === cleanDigits.substring(0, 2));
            } else {
                if (chapCode.includes(filter) || chap.title.toLowerCase().includes(filter)) matchesChap = true;
                if (!matchesChap && expandedTargets.some(tgt => tgt.startsWith(chapCode))) matchesChap = true;
                if (!matchesChap) {
                    for (const hCode of headKeys) {
                        const h = chap.headings[hCode];
                        const hTitle = (h.title || '').toLowerCase();
                        if (hTitle.includes(filter) || expansionTerms.some(t => hTitle.includes(t.toLowerCase()))) { matchesChap = true; break; }
                        if ((h.items || []).some(it => {
                            const vn = (it.vn || '').toLowerCase();
                            const en = (it.en || '').toLowerCase();
                            return vn.includes(filter) || en.includes(filter) || expansionTerms.some(t => vn.includes(t.toLowerCase()) || en.includes(t.toLowerCase()));
                        })) { matchesChap = true; break; }
                    }
                }
            }
            if (!matchesChap) continue;
            renderedCount++;
            const autoOpen = filter ? 'block' : 'hidden';
            const rotateClass = filter ? 'rotate-180' : '';
            const spanClass = filter ? 'lg:col-span-2' : '';

            html += `
                <div id="card-chap-${chapCode}" class="border-b border-slate-900/15 dark:border-white/15 transition-colors ${spanClass}">
                    <div class="px-1.5 py-2 flex items-center justify-between gap-2.5 cursor-pointer rounded-lg hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.05] transition-colors" onclick="toggleTreeChap('${chapCode}')">
                        <div class="flex items-center gap-2.5 flex-1 min-w-0">
                            <span class="w-8 h-8 rounded-lg bg-cyan-900/12 dark:bg-cyan-400/15 text-cyan-950 dark:text-cyan-300 font-mono font-black text-xs flex items-center justify-center shrink-0">${chapCode}</span>
                            <div class="flex-1 min-w-0">
                                <h3 class="text-[13px] sm:text-sm font-bold text-slate-950 dark:text-slate-100 leading-snug line-clamp-1" title="${chap.title.replace(/"/g, '&quot;')}">${chap.title}</h3>
                                <div class="flex items-center gap-2 mt-0.5 text-xs text-slate-800 dark:text-slate-300 font-mono font-semibold">
                                    <span class="text-cyan-900 dark:text-cyan-300"><i class="fa-solid fa-folder-tree mr-1 text-[11px]"></i>${headKeys.length} nhóm</span>
                                    <span class="opacity-50">·</span><span>${chap.totalCount} dòng</span>
                                </div>
                            </div>
                        </div>
                        <i class="fa-solid fa-chevron-down text-slate-600 dark:text-slate-400 text-xs transition-transform duration-200 shrink-0 ${rotateClass}" id="icon-chap-${chapCode}"></i>
                    </div>
                    <div id="body-chap-${chapCode}" class="${autoOpen} pl-3 sm:pl-4 py-2 ml-4 border-l-2 border-cyan-800/30 dark:border-cyan-400/30 space-y-1.5" data-loaded="${filter ? 'true' : 'false'}">
                        ${filter ? `<div class="space-y-1.5">${renderHeadingsList(chap, filterRaw)}</div>` : ''}
                    </div>
                </div>`;
        }

        container.innerHTML = html || `<div class="lg:col-span-2 p-8 text-center text-sm font-semibold text-slate-700 dark:text-slate-300">Không tìm thấy Chương hoặc Nhóm hàng phù hợp với "<strong>${filterText}</strong>".</div>`;
        const badge = document.getElementById('tree-count-badge');
        if (badge) badge.innerText = `${renderedCount} Chương`;
    }

    function renderHeadingsList(chap, filterRaw = '') {
        const headKeys = Object.keys(chap.headings).sort();
        const filter = (filterRaw || '').toLowerCase().trim();
        const cleanDigits = filterRaw.replace(/[^0-9]/g, '');
        const isNumericSearch = cleanDigits.length >= 2;
        const expandedTargets = [];
        const expansionTerms = [];
        if (filter) {
            for (const k in HS2022_KEYWORD_EXPANSIONS) {
                if (filter.includes(k) || k.includes(filter)) {
                    expandedTargets.push(HS2022_KEYWORD_EXPANSIONS[k].target);
                    expansionTerms.push(...HS2022_KEYWORD_EXPANSIONS[k].terms);
                }
            }
        }
        let html = '';
        for (const hCode of headKeys) {
            const h = chap.headings[hCode];
            const hFormatted = `${hCode.substring(0,2)}.${hCode.substring(2,4)}`;
            const hTitle = h.title || `Nhóm ${hFormatted}`;
            let matchesHeading = !filter;
            if (filter) {
                if (isNumericSearch) {
                    matchesHeading = cleanDigits.length >= 4 ? (hCode === cleanDigits.substring(0, 4)) : hCode.startsWith(cleanDigits);
                } else {
                    if (hCode.includes(filter) || hTitle.toLowerCase().includes(filter)) matchesHeading = true;
                    if (!matchesHeading && expandedTargets.some(tgt => tgt.startsWith(hCode) || hCode.startsWith(tgt.substring(0,4)))) matchesHeading = true;
                    if (!matchesHeading) {
                        matchesHeading = (h.items || []).some(it => {
                            const vn = (it.vn || '').toLowerCase();
                            const en = (it.en || '').toLowerCase();
                            return vn.includes(filter) || en.includes(filter) || expansionTerms.some(t => vn.includes(t.toLowerCase()) || en.includes(t.toLowerCase()));
                        });
                    }
                }
            }
            if (filter && !matchesHeading) continue;
            const autoOpenHead = filter ? 'block' : 'hidden';
            const rotateClass = filter ? 'rotate-180' : '';
            html += `
                <div class="border-b border-slate-900/10 dark:border-white/10 last:border-b-0">
                    <div class="px-2 py-1.5 flex items-center justify-between gap-2 cursor-pointer rounded-lg hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.05] transition-colors" onclick="toggleTreeHeading('${hCode}', '${chap.code}')">
                        <div class="flex items-center gap-2 flex-1 min-w-0">
                            <span class="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-950 dark:text-amber-300 font-mono font-bold text-xs shrink-0">Nhóm ${hFormatted}</span>
                            <span class="text-[13px] font-bold text-slate-950 dark:text-slate-100 line-clamp-1">${hTitle}</span>
                            <span class="text-xs text-slate-700 dark:text-slate-300 font-mono shrink-0">(${h.items.length} mã)</span>
                        </div>
                        <i class="fa-solid fa-chevron-down text-slate-600 dark:text-slate-400 text-xs transition-transform duration-200 shrink-0 ${rotateClass}" id="icon-head-${hCode}"></i>
                    </div>
                    <div id="body-head-${hCode}" class="${autoOpenHead} pl-3 py-1.5 ml-3 border-l border-amber-600/35 dark:border-amber-400/30 space-y-1" data-loaded="${filter ? 'true' : 'false'}">
                        ${filter ? renderHeadingItems(h.items, filterRaw) : ''}
                    </div>
                </div>`;
        }
        return html || (filter ? `<p class="text-xs text-slate-600 dark:text-slate-300 italic p-2">Không có Nhóm hàng nào khớp với "${filterRaw}" trong Chương này.</p>` : '');
    }

    function renderHeadingItems(items, filterRaw = '') {
        if (!items || items.length === 0) return `<p class="text-xs text-slate-600 dark:text-slate-300 italic p-2">Không có mã HS 8 số trực tiếp dưới nhóm này.</p>`;
        const filter = (filterRaw || '').toLowerCase().trim();
        const cleanDigits = filterRaw.replace(/[^0-9]/g, '');
        const isNumericSearch = cleanDigits.length >= 4;
        let displayItems = items;
        if (filter) {
            const filtered = items.filter(it => {
                const c = String(it.c || '').replace(/\./g, '');
                if (isNumericSearch) return c.startsWith(cleanDigits);
                return c.includes(cleanDigits || filter) || (it.vn || '').toLowerCase().includes(filter) || (it.en || '').toLowerCase().includes(filter);
            });
            if (filtered.length > 0) displayItems = filtered;
        }
        return displayItems.map(it => {
            const cleanCode = String(it.c || '').replace(/\./g, '');
            const formattedCode = `${cleanCode.substring(0,4)}.${cleanCode.substring(4,6)}.${cleanCode.substring(6,8)}`;
            const mfn = it.mfn ? (String(it.mfn).includes('%') ? it.mfn : it.mfn + '%') : '0%';
            const vat = it.vat ? (String(it.vat).includes('%') ? it.vat : it.vat + '%') : '8%';
            const isExactMatch = cleanDigits && cleanDigits.length >= 6 && cleanCode.startsWith(cleanDigits);
            const rowHighlight = isExactMatch ? 'bg-amber-500/15 rounded-lg' : 'border-b border-slate-900/10 dark:border-white/10 last:border-b-0 hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.04] rounded-md';
            return `
                <div class="px-2 py-1.5 ${rowHighlight} flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs transition-colors">
                    <div class="space-y-0.5 flex-1 min-w-0">
                        <div class="flex items-center gap-2">
                            <span class="font-mono font-black ${isExactMatch ? 'text-amber-800 dark:text-amber-300' : 'text-cyan-950 dark:text-amber-300'} text-sm">${formattedCode}</span>
                            ${it.unit ? `<span class="px-1.5 py-0.5 rounded bg-slate-900/10 dark:bg-white/10 text-xs text-slate-800 dark:text-slate-200 font-mono">ĐVT: ${it.unit}</span>` : ''}
                        </div>
                        <h5 class="text-[13px] text-slate-950 dark:text-slate-100 font-bold leading-snug">${it.vn || it.en || ''}</h5>
                        ${it.en ? `<p class="text-xs text-slate-700 dark:text-slate-400 italic leading-snug">${it.en}</p>` : ''}
                        <div class="flex flex-wrap items-center gap-2.5 pt-0.5 text-xs text-slate-900 dark:text-slate-200 font-semibold">
                            <span>MFN: <strong class="font-mono">${mfn}</strong></span>
                            <span>VAT: <strong class="text-cyan-900 dark:text-cyan-300 font-mono">${vat}</strong></span>
                            <span>ATIGA: <strong class="text-emerald-800 dark:text-emerald-400 font-mono">${it.atiga || '0'}%</strong></span>
                            <span>Form E: <strong class="text-amber-800 dark:text-amber-300 font-mono">${it.acfta || '0'}%</strong></span>
                            <span>EVFTA: <strong class="text-purple-800 dark:text-purple-300 font-mono">${it.evfta || '0'}%</strong></span>
                        </div>
                    </div>
                    <div class="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                        <button onclick="copyToClipboard('${cleanCode}')" class="px-2.5 py-1 rounded-lg bg-slate-900/10 hover:bg-slate-900/15 dark:bg-white/10 dark:hover:bg-white/15 text-xs font-bold text-slate-950 dark:text-slate-100 cursor-pointer"><i class="fa-solid fa-copy mr-1"></i>Copy</button>
                        <button onclick="sendTreeCodeToAI('${cleanCode}')" class="px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#0a4a5e] to-[#0891b2] hover:brightness-110 text-white text-xs font-bold cursor-pointer"><i class="fa-solid fa-wand-magic-sparkles mr-1 text-amber-200"></i>Phân tích AI</button>
                    </div>
                </div>`;
        }).join('');
    }

    function toggleTreeChap(chapCode) {
        const card = document.getElementById(`card-chap-${chapCode}`);
        const body = document.getElementById(`body-chap-${chapCode}`);
        const icon = document.getElementById(`icon-chap-${chapCode}`);
        if (!body) return;
        const isHidden = body.classList.contains('hidden') || body.style.display === 'none';
        if (isHidden) {
            if (body.dataset.loaded !== 'true') {
                const chap = buildTariffTreeData()[chapCode];
                if (chap) { body.innerHTML = `<div class="space-y-2">${renderHeadingsList(chap)}</div>`; body.dataset.loaded = 'true'; }
            }
            body.classList.remove('hidden'); body.style.display = 'block';
            if (card) card.classList.add('lg:col-span-2');
            if (icon) icon.style.transform = 'rotate(180deg)';
        } else {
            body.classList.add('hidden'); body.style.display = 'none';
            if (card) card.classList.remove('lg:col-span-2');
            if (icon) icon.style.transform = 'rotate(0deg)';
        }
    }

    function toggleTreeHeading(headCode, chapCode) {
        const body = document.getElementById(`body-head-${headCode}`);
        const icon = document.getElementById(`icon-head-${headCode}`);
        if (!body) return;
        const isHidden = body.classList.contains('hidden') || body.style.display === 'none';
        if (isHidden) {
            if (body.dataset.loaded !== 'true') {
                const chap = buildTariffTreeData()[chapCode || headCode.substring(0, 2)];
                const h = chap && chap.headings[headCode];
                if (h) { body.innerHTML = renderHeadingItems(h.items); body.dataset.loaded = 'true'; }
            }
            body.classList.remove('hidden'); body.style.display = 'block';
            if (icon) icon.style.transform = 'rotate(180deg)';
        } else {
            body.classList.add('hidden'); body.style.display = 'none';
            if (icon) icon.style.transform = 'rotate(0deg)';
        }
    }

    function filterTariffTree() {
        renderTariffTree((document.getElementById('tree-search-input')?.value || '').trim());
    }

    function quickFilterTree(val) {
        const input = document.getElementById('tree-search-input');
        if (input) { input.value = val; filterTariffTree(); }
    }

    function expandAllTree() {
        const chapters = buildTariffTreeData();
        for (const c in chapters) {
            const card = document.getElementById(`card-chap-${c}`);
            const body = document.getElementById(`body-chap-${c}`);
            const icon = document.getElementById(`icon-chap-${c}`);
            if (body) {
                if (body.dataset.loaded !== 'true') { body.innerHTML = `<div class="space-y-2">${renderHeadingsList(chapters[c])}</div>`; body.dataset.loaded = 'true'; }
                body.classList.remove('hidden'); body.style.display = 'block';
            }
            if (card) card.classList.add('lg:col-span-2');
            if (icon) icon.style.transform = 'rotate(180deg)';
        }
    }

    function collapseAllTree() {
        const chapters = buildTariffTreeData();
        for (const c in chapters) {
            const card = document.getElementById(`card-chap-${c}`);
            const body = document.getElementById(`body-chap-${c}`);
            const icon = document.getElementById(`icon-chap-${c}`);
            if (card) card.classList.remove('lg:col-span-2');
            if (body) { body.classList.add('hidden'); body.style.display = 'none'; }
            if (icon) icon.style.transform = 'rotate(0deg)';
        }
    }

    function sendTreeCodeToAI(cleanCode) {
        const idx = root.HSClassifierV2.buildTariffIndex(root.HS_DATABASE || []);
        const item = idx.byClean[cleanCode];
        const desc = item ? (item.vn || item.en || '') : `Mặt hàng mã HS ${cleanCode}`;
        const nameEl = document.getElementById('input-name');
        const specsEl = document.getElementById('input-specs');
        const useEl = document.getElementById('input-use');
        if (nameEl) nameEl.value = desc;
        if (specsEl) specsEl.value = item && item.en ? `Tên tiếng Anh: ${item.en} (đối chiếu phân nhóm ${cleanCode})` : '';
        if (useEl) useEl.value = '';
        if (root.AppUIv2) {
            root.AppUIv2.switchTab('propose');
            root.AppUIv2.focusInputForm();
        }
    }

    // --- 5. TAB 2 (EXCEL HÀNG LOẠT — FULL STYLED EXCELJS + PURE HSClassifierV2 ZERO-GUESSING) ---
    let selectedExcelFile = null;
    let currentBatchResult = null;

    function handleExcelFileSelected(event) {
        const file = event.target.files?.[0];
        if (!file) return;
        const sizeKB = (file.size / 1024).toFixed(1);
        const reader = new FileReader();
        reader.onload = function (e) {
            const b64 = String(e.target.result || '').split(',')[1] || '';
            selectedExcelFile = { file, name: file.name, sizeKB, b64 };
            const badge = document.getElementById('excel-file-badge');
            const nameEl = document.getElementById('excel-file-name-text');
            const sizeEl = document.getElementById('excel-file-size-text');
            const uploadLabel = document.getElementById('excel-upload-label');
            const uploadSubtext = document.getElementById('excel-upload-subtext');
            const btnRun = document.getElementById('btn-run-batch');
            if (badge && nameEl && sizeEl) { nameEl.innerText = file.name; sizeEl.innerText = `(${sizeKB} KB)`; badge.classList.remove('hidden'); }
            if (uploadLabel) uploadLabel.innerText = 'Đã chọn tệp Excel thành công!';
            if (uploadSubtext) uploadSubtext.innerText = "Nhấn nút 'Bắt Đầu Tra Cứu' bên dưới để Gemini AI V2 phân loại chuẩn Zero-Guessing.";
            if (btnRun) btnRun.disabled = false;
        };
        reader.readAsDataURL(file);
    }

    function setupExcelDropzone() {
        const dropzone = document.getElementById('excel-dropzone');
        if (!dropzone || dropzone.dataset.bound) return;
        dropzone.dataset.bound = '1';
        ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(ev => dropzone.addEventListener(ev, e => { e.preventDefault(); e.stopPropagation(); }, false));
        ['dragenter', 'dragover'].forEach(ev => dropzone.addEventListener(ev, () => dropzone.classList.add('border-emerald-600', 'bg-emerald-100/70'), false));
        ['dragleave', 'drop'].forEach(ev => dropzone.addEventListener(ev, () => dropzone.classList.remove('border-emerald-600', 'bg-emerald-100/70'), false));
        dropzone.addEventListener('drop', (e) => {
            const files = e.dataTransfer?.files;
            if (files && files.length > 0) {
                const input = document.getElementById('excel-file-input');
                if (input) { input.files = files; handleExcelFileSelected({ target: { files } }); }
            }
        }, false);
    }

    function extractCleanCustomsEntity(text) {
        if (!text) return { name: '', specs: '', model: '' };
        let str = String(text).trim();
        str = str.replace(/^[#&•*\-\s]+/, '').replace(/#&[A-Z0-9]+$/, '');
        let name = '', specs = '', model = '';
        const mName = str.match(/(?:TÊN|TEN|NAME)\s*:\s*([^\n\r]+)/i);
        if (mName) name = mName[1].trim();
        const mSpecs = str.match(/(?:KÍCH THƯỚC|KICH THUOC|KT|SIZE|SPECS|THÔNG SỐ|THONG SO)\s*:\s*([^\n\r]+)/i);
        if (mSpecs) specs = mSpecs[1].trim();
        const mModel = str.match(/(?:GIỐNG MÃ|GIONG MA|MÃ|MA|MODEL|REF)\s*:\s*([^\n\r]+)/i);
        if (mModel) model = mModel[1].trim();
        return { name: name || str, specs, model };
    }

    function openBatchRowInPropose(rowIdx) {
        const items = currentBatchResult && currentBatchResult.preview_items;
        const it = items && items[rowIdx];
        if (!it) return;
        const nameEl = document.getElementById('input-name');
        const specsEl = document.getElementById('input-specs');
        const useEl = document.getElementById('input-use');
        if (nameEl) nameEl.value = it.raw_text || '';
        if (specsEl) specsEl.value = it.specs_text || '';
        if (useEl) useEl.value = it.use_text || '';
        if (root.AppUIv2) {
            root.AppUIv2.switchTab('propose');
            root.AppUIv2.updateCompletenessMeter();
            root.AppUIv2.handleAnalyzeSubmit(false);
        }
    }

    async function buildStyledExcelJSWorkbook(items, sheetTitle = 'DANH_MUC_HANG_HOA') {
        await ensureExcelLibs();
        const headers = [
            'STT', 'Mã hàng', 'Tên hàng (mô tả chi tiết)\n[Tên hàng + Kích thước/thông số + Công dụng]',
            'Mã HS\n(Nếu có)', 'Mã HS Code Ưu Tiên\n(AI: 8 số | Cục bộ: Nhóm 4 số)',
            'Nhóm / Mã Dự Phòng\n(Ứng viên cận kề)', 'Tên Hàng Sửa Đổi Phù Hợp HS Code\n(Chuẩn hóa theo WCO)',
            'Căn Cứ Pháp Lý WCO 2022\n(Trích dẫn Chú giải & Quy tắc GRI)'
        ];
        const colWidths = [8.0, 18.0, 46.0, 14.0, 24.0, 24.0, 46.0, 52.0];

        if (root.ExcelJS) {
            const workbook = new root.ExcelJS.Workbook();
            workbook.creator = 'HSCoder AI V2';
            const ws = workbook.addWorksheet(sheetTitle, { views: [{ showGridLines: true }] });
            ws.columns = colWidths.map((w, idx) => ({ key: 'col_' + (idx + 1), width: w }));
            const headerRow = ws.getRow(1);
            headerRow.height = 42.0;
            headers.forEach((hText, idx) => {
                const cell = headerRow.getCell(idx + 1);
                cell.value = hText;
                cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
                cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: idx < 4 ? 'FF1E40AF' : 'FF047857' } };
                cell.border = { top: { style: 'thin', color: { argb: 'FFCBD5E1' } }, left: { style: 'thin', color: { argb: 'FFCBD5E1' } }, bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } }, right: { style: 'thin', color: { argb: 'FFCBD5E1' } } };
            });
            items.forEach((item, rIdx) => {
                const row = ws.addRow({
                    col_1: item.stt ?? (rIdx + 1), col_2: item.part_no || '', col_3: item.name || '',
                    col_4: item.orig_hs || '', col_5: item.hs_pri || '', col_6: item.hs_alt || '',
                    col_7: item.revised_name || '', col_8: item.wco_reason || ''
                });
                row.height = 34.0;
                const cleanPri = String(item.hs_pri || '').replace(/\D/g, '');
                const isStop0 = /CHƯA ĐỦ|LỖI AI/i.test(String(item.hs_pri || '')) || cleanPri.length < 4;
                const isSafe46 = !isStop0 && cleanPri.length < 8;
                for (let c = 1; c <= 8; c++) {
                    const cell = row.getCell(c);
                    cell.border = { top: { style: 'thin', color: { argb: 'FFCBD5E1' } }, left: { style: 'thin', color: { argb: 'FFCBD5E1' } }, bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } }, right: { style: 'thin', color: { argb: 'FFCBD5E1' } } };
                    cell.alignment = { horizontal: (c === 1 || c === 2 || c === 4 || c === 5 || c === 6) ? 'center' : 'left', vertical: 'middle', wrapText: true };
                    if (c === 5) {
                        const colorArgb = isStop0 ? 'FFBE123C' : (isSafe46 ? 'FFB45309' : 'FF047857');
                        cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: colorArgb } };
                    } else {
                        cell.font = { name: 'Calibri', size: 11 };
                    }
                }
            });
            const buffer = await workbook.xlsx.writeBuffer();
            const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
            let binary = '';
            const bytes = new Uint8Array(buffer);
            for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
            return { buffer, blob, b64: root.btoa(binary) };
        }

        const aoa = [headers, ...items.map((it, i) => [it.stt ?? (i + 1), it.part_no || '', it.name || '', it.orig_hs || '', it.hs_pri || '', it.hs_alt || '', it.revised_name || '', it.wco_reason || ''])];
        const ws = root.XLSX.utils.aoa_to_sheet(aoa);
        ws['!cols'] = colWidths.map(w => ({ wch: w }));
        const wb = root.XLSX.utils.book_new();
        root.XLSX.utils.book_append_sheet(wb, ws, sheetTitle);
        return { b64: root.XLSX.write(wb, { bookType: 'xlsx', type: 'base64' }), blob: null };
    }

    async function downloadSampleExcelTemplate(event) {
        if (event) event.preventDefault();
        const sampleRows = [
            { stt: 1, part_no: '48A20029016', name: 'Lưỡi cắt bằng thép hợp kim - KT 40x30x10mm (phụ tùng thay thế của máy cắt dập kim loại) hàng mới 100%', orig_hs: '82089000' },
            { stt: 2, part_no: '48AC80E506', name: 'Thanh trượt bằng thép có ổ bi dẫn hướng - KT 30x10x250mm (phụ tùng máy dập kim loại) hàng mới 100%', orig_hs: '84821000' },
            { stt: 3, part_no: 'HEX-M12-50', name: 'Bu lông thép carbon lục giác có ren suốt, kích thước M12x50mm, cấp bền 8.8, dùng liên kết khung cơ khí', orig_hs: '73181510' },
            { stt: 4, part_no: 'PBS-10A', name: 'Công tắc chuyển mạch điện 220V dòng điện 10A (< 16A), nút bấm điều khiển nguồn máy dập', orig_hs: '85365096' },
            { stt: 5, part_no: 'MAG-5X', name: 'Kính lúp cầm tay thấu kính thủy tinh đường kính 75mm, phóng đại 5X, dùng soi kiểm tra bề mặt sản phẩm', orig_hs: '' }
        ];
        const res = await buildStyledExcelJSWorkbook(sampleRows, 'DANH_MUC_HANG_HOA');
        const blob = res.blob || new Blob([Uint8Array.from(atob(res.b64), c => c.charCodeAt(0))], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'FORM_EXCEL_MAU_TRA_CUU_HS_CODE.xlsx';
        document.body.appendChild(a); a.click(); a.remove();
    }

    async function startBatchExcelProcess() {
        if (!selectedExcelFile || !selectedExcelFile.b64) {
            alert('Vui lòng chọn hoặc kéo thả file Excel trước khi bắt đầu!');
            return;
        }
        const apiKey = (localStorage.getItem('user_gemini_api_key') || '').trim();
        const hasKey = apiKey && apiKey.length > 15;

        const btnRun = document.getElementById('btn-run-batch');
        const progressBox = document.getElementById('batch-progress-container');
        const progressBar = document.getElementById('batch-progress-bar');
        const progressPercent = document.getElementById('batch-progress-percent');
        const progressLabel = document.getElementById('batch-progress-label');
        const resultsBox = document.getElementById('batch-results-container');

        if (btnRun) {
            btnRun.disabled = true;
            btnRun.innerHTML = hasKey
                ? '<i class="fa-solid fa-spinner fa-spin"></i><span>Đang phân loại hàng loạt bằng Gemini AI 5 Tầng...</span>'
                : '<i class="fa-solid fa-spinner fa-spin"></i><span>Đang khoanh vùng Nhóm 4 số (Cục bộ BM25)...</span>';
        }
        if (progressBox) progressBox.classList.remove('hidden');
        if (resultsBox) resultsBox.classList.add('hidden');

        try {
            await ensureExcelLibs();
            const binary = atob(selectedExcelFile.b64);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
            const wb = root.XLSX.read(bytes, { type: 'array' });
            const ws = wb.Sheets[wb.SheetNames[0]];
            const rawRows = root.XLSX.utils.sheet_to_json(ws, { defval: '' });

            const parsedRows = rawRows.map((r, i) => {
                const keys = Object.keys(r);
                const pick = (pats) => {
                    for (const k of keys) {
                        const nk = root.HSClassifierV2.normalizeText(k);
                        if (pats.some(p => nk.includes(p))) return String(r[k] || '').trim();
                    }
                    return '';
                };
                const rawName = pick(['ten hang', 'product', 'description', 'mo ta', 'item', 'name']) || String(r[keys[2] || keys[0]] || '').trim();
                const cleaned = extractCleanCustomsEntity(rawName);
                const specsCol = pick(['thong so', 'quy cach', 'chat lieu', 'cau tao', 'spec', 'size', 'material']);
                const useCol = pick(['cong dung', 'cong nang', 'muc dich', 'use', 'function']);
                const partNo = pick(['ma hang', 'part', 'model', 'sku', 'code']) || cleaned.model;
                const origHs = pick(['ma hs', 'hs code', 'hs_code']);
                const stt = pick(['stt', 'no']) || (i + 1);
                const specs = [cleaned.specs, specsCol].filter(Boolean).join('. ');
                return { stt, part_no: partNo, name: cleaned.name, raw_name: rawName, specs, use: useCol, orig_hs: origHs };
            }).filter(x => x.name && x.name.length >= 2);

            if (parsedRows.length === 0) {
                alert('Không tìm thấy dòng hàng hợp lệ nào trong file Excel! Vui lòng kiểm tra lại cột Tên hàng (mô tả chi tiết).');
                if (progressBox) progressBox.classList.add('hidden');
                return;
            }

            const resultItems = [];
            const previewItems = [];

            for (let i = 0; i < parsedRows.length; i++) {
                const row = parsedRows[i];
                const pct = Math.round(((i + 1) / Math.max(1, parsedRows.length)) * 95);
                if (progressBar) progressBar.style.width = `${pct}%`;
                if (progressPercent) progressPercent.innerText = `${pct}%`;
                if (progressLabel) {
                    progressLabel.innerText = hasKey
                        ? `Gemini AI 5 Tầng đang phân loại dòng ${i + 1}/${parsedRows.length}: ${row.name.substring(0, 58)}...`
                        : `BM25 Cục bộ đang khoanh vùng Nhóm 4 số dòng ${i + 1}/${parsedRows.length}: ${row.name.substring(0, 58)}...`;
                }

                let priCode = 'CHƯA ĐỦ THÔNG TIN';
                let altCode = '—';
                let revisedName = row.name;
                let wcoCitation = '';
                let mfnRate = '—';
                let vatRate = '—';
                let vnDesc = '';
                let modeTag = hasKey ? 'ai' : 'offline_bm25';

                try {
                    const res = await root.HSClassifierV2.classify({
                        name: row.name, desc: '', specs: row.specs, use: row.use, model_en: row.part_no
                    }, { apiKey, env: root });

                    if (res._mode === 'offline_safe') modeTag = 'offline_bm25';
                    if (res.is_insufficient_info || !res.clean_code) {
                        priCode = 'CHƯA ĐỦ THÔNG TIN';
                        wcoCitation = `Dừng Cấp 0 (Zero-Guessing): ${res.warning_message || ''} | Cần bổ sung: ${(res.missing_criteria || []).join('; ')}`;
                    } else {
                        priCode = res.hs_code || res.clean_code;
                        const compList = Array.isArray(res.competing_candidates) && res.competing_candidates.length > 0
                            ? res.competing_candidates
                            : (Array.isArray(res.candidates) ? res.candidates.filter(c => String(c.clean_code || c.code || '').replace(/\D/g, '') !== res.clean_code) : []);
                        const compCodes = compList.map(c => c.code || c.hs_code).filter(Boolean).slice(0, 3);
                        altCode = compCodes.length > 0 ? compCodes.join(', ') : '—';
                        revisedName = res.decl_name || row.name;
                        vnDesc = res.item_description || '';
                        mfnRate = res.mfn || '—';
                        vatRate = res.vat || '—';
                        wcoCitation = [res.gri1, res.gri6, res._auto_downgraded_reason].filter(Boolean).join(' | ');
                    }
                } catch (err) {
                    priCode = 'LỖI AI (DỪNG AN TOÀN)';
                    wcoCitation = `Không đoán mò: ${err.message || 'Lỗi kết nối Gemini AI'}`;
                }

                resultItems.push({ stt: row.stt, part_no: row.part_no, name: row.raw_name || row.name, orig_hs: row.orig_hs, hs_pri: priCode, hs_alt: altCode, revised_name: revisedName, wco_reason: wcoCitation });
                previewItems.push({ row: row.stt, raw_text: row.name, specs_text: row.specs, use_text: row.use, hs_code_pri: priCode, hs_code_alt: altCode, mfn: mfnRate, vat: vatRate, revised_name: revisedName, vn_desc: vnDesc, wco_citation: wcoCitation, mode: modeTag });

                if (hasKey && i < parsedRows.length - 1) {
                    await new Promise(ok => setTimeout(ok, 1100));
                } else if (!hasKey && i % 15 === 14) {
                    await new Promise(ok => setTimeout(ok, 0));
                }
            }

            const styled = await buildStyledExcelJSWorkbook(resultItems, 'DANH_MUC_HANG_HOA');
            const outFilename = selectedExcelFile.name.replace(/\.[^/.]+$/, '') + (hasKey ? '_HS_Code_AI_KetQua.xlsx' : '_HS_Code_Nhom4So_BM25.xlsx');
            currentBatchResult = { status: 'success', hasKey, filename: outFilename, total_rows: previewItems.length, preview_items: previewItems, blob: styled.blob, file_b64: styled.b64 };

            if (progressBar) progressBar.style.width = '100%';
            if (progressPercent) progressPercent.innerText = '100%';
            setTimeout(() => {
                if (progressBox) progressBox.classList.add('hidden');
                renderBatchResults(currentBatchResult);
            }, 250);
        } catch (err) {
            alert('Lỗi xử lý Excel: ' + (err.message || err));
            if (progressBox) progressBox.classList.add('hidden');
        } finally {
            if (btnRun) { btnRun.disabled = false; btnRun.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles text-amber-300"></i><span>Bắt Đầu Tra Cứu &amp; Điền HS Code Hàng Loạt</span>'; }
        }
    }

    function renderBatchResults(data) {
        const resultsBox = document.getElementById('batch-results-container');
        const summaryText = document.getElementById('batch-summary-text');
        const tbody = document.getElementById('batch-table-body');
        if (!resultsBox || !tbody) return;
        const items = data.preview_items || [];
        let c8 = 0, c46 = 0, c0 = 0;
        items.forEach(it => {
            const clean = String(it.hs_code_pri || '').replace(/\D/g, '');
            if (/CHƯA ĐỦ|LỖI AI/i.test(it.hs_code_pri || '') || clean.length < 4) c0++;
            else if (clean.length >= 8) c8++;
            else c46++;
        });
        if (summaryText) {
            const modeLabel = data.hasKey
                ? '<b>Gemini AI 5 Tầng (GRI 1–6)</b>'
                : '<b>Chế độ Cục bộ BM25 (Khoanh vùng Nhóm 4 số · Cấm đoán 8 số)</b>';
            const statsStr = data.hasKey
                ? `Chốt 8 số: <b class="text-emerald-600">${c8}</b> · Dừng 4/6 số: <b class="text-amber-600">${c46}</b> · Thiếu dữ kiện: <b class="text-rose-600">${c0}</b>`
                : `Khoanh Nhóm 4 số: <b class="text-amber-600">${c46}</b> · Dừng Cấp 0: <b class="text-rose-600">${c0}</b> · <i>(Nhập Gemini API Key để chốt 8 số)</i>`;
            summaryText.innerHTML = `Đã xử lý <b>${data.total_rows}</b> dòng hàng bằng ${modeLabel} — ${statsStr} → <code>${data.filename}</code>.`;
        }

        tbody.innerHTML = items.map((it, idx) => {
            const priCode = it.hs_code_pri || '';
            const cleanPri = priCode.replace(/\D/g, '');
            const isStop0 = /CHƯA ĐỦ|LỖI AI/i.test(priCode) || cleanPri.length < 4;
            const priBadge = isStop0
                ? `<span class="inline-flex items-center px-2 py-1 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-700 font-extrabold text-[11px]">${priCode}</span>`
                : cleanPri.length < 8
                    ? `<span class="inline-flex items-center px-2.5 py-1 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700 font-extrabold text-xs font-mono">${priCode}</span><div class="text-[10px] text-amber-600 dark:text-amber-400 mt-1 font-semibold">${it.mode === 'offline_bm25' ? 'Nhóm 4 số (BM25)' : 'Dừng ' + cleanPri.length + ' số'}</div>`
                    : `<span class="inline-flex items-center px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 font-extrabold text-xs font-mono">${priCode}</span><div class="text-[10px] text-slate-400 mt-1">MFN: ${it.mfn} | VAT: ${it.vat}</div>`;

            return `
                <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td class="px-3 py-3 text-center font-bold text-slate-500">${it.row}</td>
                    <td class="px-4 py-3 font-medium text-slate-800 dark:text-slate-200 max-w-xs break-words">
                        <div>${it.raw_text}</div>
                        <button type="button" onclick="openBatchRowInPropose(${idx})" class="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer">
                            <i class="fa-solid fa-arrow-up-right-from-square"></i> Mở bảng 8 số / Phân tích chi tiết
                        </button>
                    </td>
                    <td class="px-3 py-3 text-center bg-emerald-50/40 dark:bg-emerald-950/20">${priBadge}</td>
                    <td class="px-3 py-3 text-center bg-amber-50/30 dark:bg-amber-950/20 font-mono text-xs">${it.hs_code_alt || '—'}</td>
                    <td class="px-4 py-3 text-xs"><div class="font-semibold text-sky-900 dark:text-sky-300">${it.revised_name}</div>${it.vn_desc ? `<div class="text-[10px] text-slate-400 italic">${it.vn_desc}</div>` : ''}</td>
                    <td class="px-4 py-3 text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">${it.wco_citation}</td>
                </tr>`;
        }).join('');
        resultsBox.classList.remove('hidden');
        resultsBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    function downloadResultExcelFile() {
        if (!currentBatchResult || !currentBatchResult.file_b64) return alert('Chưa có file kết quả để tải về!');
        const bin = atob(currentBatchResult.file_b64);
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        const blob = new Blob([arr], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = currentBatchResult.filename || 'HS_Code_V2_KetQua.xlsx';
        document.body.appendChild(a); a.click(); a.remove();
    }

    function filterBatchPreviewTable() {
        const q = (document.getElementById('batch-filter-input')?.value || '').toLowerCase().trim();
        document.querySelectorAll('#batch-table-body tr').forEach(tr => {
            tr.style.display = tr.innerText.toLowerCase().includes(q) ? '' : 'none';
        });
    }

    Object.assign(root, {
        copyToClipboard,
        loadCaseStudyAndRun,
        handleWcoSearchInput,
        filterWCONotes,
        selectWCOHeading,
        loadInlinePdf,
        copyWCOCitation,
        buildTariffTreeData,
        handleTreeSearchInput,
        renderTariffTree,
        toggleTreeChap,
        toggleTreeHeading,
        filterTariffTree,
        quickFilterTree,
        expandAllTree,
        collapseAllTree,
        sendTreeCodeToAI,
        handleExcelFileSelected,
        setupExcelDropzone,
        downloadSampleExcelTemplate,
        startBatchExcelProcess,
        openBatchRowInPropose,
        downloadResultExcelFile,
        filterBatchPreviewTable
    });

    document.addEventListener('DOMContentLoaded', () => {
        setupExcelDropzone();
    });
})(window);
