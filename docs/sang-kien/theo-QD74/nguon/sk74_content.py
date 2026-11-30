# -*- coding: utf-8 -*-
# Nội dung hồ sơ sáng kiến Quickplay theo mẫu Trường TH số 1 Tân Uyên và Phụ lục 01, 03 QĐ 74/2025.
TEN = "Ứng dụng phần mềm trắc nghiệm tương tác Quickplay để đổi mới việc ôn tập, kiểm tra và đánh giá thường xuyên cho học sinh lớp 5 tại Trường Tiểu học số 1 Tân Uyên"
QH = "CỘNG HOÀ XÃ HỘI CHỦ NGHĨA VIỆT NAM"
TN = "Độc lập - Tự do - Hạnh phúc"
TRUONG = "Trường Tiểu học số 1 Tân Uyên"

def don(d):
    d.center(QH); d.center(TN); d.center("–––––––––––––––––––", bold=False, after=4)
    d.right("Tân Uyên, ngày [[…]] tháng [[…]] năm 2026")
    d.center("ĐƠN YÊU CẦU CÔNG NHẬN SÁNG KIẾN CẤP TRƯỜNG", size=14, after=6)
    d.center("Kính gửi: Trường Tiểu học số 1 Tân Uyên.", bold=False, after=6)
    d.h("I. THÔNG TIN CHUNG")
    d.p("Tôi ghi tên dưới đây:")
    d.tbl([["STT", "Họ và tên", "Ngày tháng năm sinh", "Nơi công tác (hoặc nơi thường trú)", "Chức danh", "Trình độ chuyên môn", "Tỷ lệ (%) đóng góp vào việc tạo ra sáng kiến"],
           ["1", "Nguyễn Thanh Liêm", "[[…/…/……]]", TRUONG + ", xã Tân Uyên, tỉnh Lai Châu", "Giáo viên Tin học", "[[………]]", "100%"]],
          [0.07, 0.17, 0.14, 0.22, 0.13, 0.14, 0.13])
    d.p("Là tác giả đề nghị công nhận sáng kiến và hiệu quả áp dụng của sáng kiến: **“" + TEN + "”**.")
    d.p("* Chủ đầu tư tạo ra sáng kiến: " + TRUONG + ".")
    d.p("* Lĩnh vực áp dụng sáng kiến: Chuyên môn giảng dạy (ứng dụng công nghệ thông tin trong ôn tập, kiểm tra và đánh giá học sinh tiểu học).")
    d.p("* Ngày sáng kiến được áp dụng: [[ngày … tháng 12 năm 2026 (ghi đúng ngày bắt đầu áp dụng)]].")

    d.h("II. NỘI DUNG SÁNG KIẾN")
    d.h("1. Mô tả giải pháp trước khi tạo ra sáng kiến", 2)
    d.p("Trước khi có sáng kiến, việc ôn tập, củng cố và kiểm tra thường xuyên ở khối lớp 5 của nhà trường được thực hiện bằng ba cách sau.")
    d.h("1.1. Giải pháp 1: Ôn tập và kiểm tra bằng phiếu giấy, bảng con, hỏi đáp miệng", 3)
    d.p("**Các bước thực hiện:** giáo viên soạn câu hỏi trên Word, in phiếu cho từng học sinh; học sinh làm bài trên phiếu hoặc bảng con; giáo viên thu bài, chấm tay, ghi điểm vào sổ và nhận xét.")
    d.p("**Điều kiện:** máy in, giấy, mực; thời gian chấm bài ngoài giờ lên lớp.")
    d.p("**Ưu điểm:** dễ thực hiện, không phụ thuộc mạng và thiết bị; học sinh rèn được kĩ năng trình bày.")
    d.p("**Nhược điểm:** tốn giấy in và công chấm; kết quả đến chậm nên giáo viên khó điều chỉnh ngay trong tiết học; không có số liệu cho biết câu nào cả lớp sai nhiều; hỏi đáp miệng mỗi lần chỉ kiểm tra được vài em, học sinh rụt rè ít có cơ hội trả lời.")
    d.p("**Nguyên nhân của nhược điểm:** mọi khâu ra đề, chấm, tổng hợp đều làm thủ công, phụ thuộc vào thời gian của một giáo viên với nhiều lớp.")
    d.h("1.2. Giải pháp 2: Dùng các phần mềm trắc nghiệm trực tuyến có sẵn", 3)
    d.p("**Các bước thực hiện:** giáo viên đăng kí tài khoản trên các nền tảng trắc nghiệm trực tuyến hoặc biểu mẫu trực tuyến, soạn câu hỏi, gửi mã hoặc đường link; học sinh dùng thiết bị cá nhân để làm bài.")
    d.p("**Điều kiện:** mỗi học sinh có một thiết bị kết nối Internet; giáo viên có tài khoản trên nền tảng.")
    d.p("**Ưu điểm:** chấm tự động, có bảng điểm, học sinh hứng thú hơn so với làm phiếu.")
    d.p("**Nhược điểm:** bản miễn phí của một số nền tảng giới hạn tính năng hoặc có quảng cáo; giao diện và thuật ngữ chưa hoàn toàn bằng tiếng Việt, học sinh tiểu học khó tự thao tác; câu hỏi và kết quả của học sinh nằm trên máy chủ của nhà cung cấp; lớp không đủ thiết bị thì không tổ chức được; không có chế độ kiểm tra gắn với danh sách lớp và mã số học sinh của nhà trường.")
    d.p("**Nguyên nhân của nhược điểm:** các nền tảng này được thiết kế cho số đông người dùng trên thế giới, không thiết kế riêng cho điều kiện thiết bị và cách tổ chức lớp học ở trường tiểu học miền núi.")
    d.h("1.3. Giải pháp 3: Cả lớp trả lời bằng cách giơ tay hoặc giơ thẻ màu", 3)
    d.p("**Các bước thực hiện:** giáo viên chiếu câu hỏi, học sinh giơ tay hoặc giơ thẻ màu theo phương án; giáo viên quan sát và đếm bằng mắt.")
    d.p("**Ưu điểm:** không cần thiết bị, cả lớp cùng tham gia.")
    d.p("**Nhược điểm:** đếm bằng mắt không chính xác; không lưu lại được em nào trả lời đúng, sai; học sinh dễ nhìn bạn để giơ theo; không có số liệu sau tiết học.")
    d.p("Từ ba giải pháp trên, tôi thấy cần một công cụ: miễn phí, giao diện tiếng Việt, dữ liệu do chính giáo viên giữ, dùng được cả khi lớp không đủ thiết bị, chấm tự động và cho số liệu ngay trong tiết học. Đó là lí do tôi xây dựng phần mềm Quickplay và các giải pháp sử dụng dưới đây.")

    d.h("2. Mô tả giải pháp sau khi có sáng kiến", 2)
    d.p("Quickplay là phần mềm trắc nghiệm tương tác do tôi tự xây dựng, chạy trên trình duyệt tại địa chỉ https://quickplay-delta.vercel.app và có bản cài cho máy tính Windows. Giáo viên soạn bộ câu hỏi, mở phòng bằng mã PIN 6 số hoặc mã QR; học sinh vào làm bài bằng điện thoại, máy tính bảng, máy tính, hoặc bằng thẻ giấy. Bộ đề, danh sách lớp và kết quả được lưu trong Google Drive của chính giáo viên.")
    d.h("2.1. Các giải pháp", 2)

    d.h("2.1.1. Giải pháp 1: Xây dựng kho câu hỏi số theo từng bài học với bảy dạng câu hỏi", 3)
    d.p("**a) Các bước thực hiện**")
    d.bl(["Bước 1: Đăng nhập phần mềm, vào Thư viện, bấm Tạo bộ đề; đặt tên và gắn bộ đề với khối lớp, môn học, chủ đề, bài.",
          "Bước 2: Bấm Thêm câu hỏi, chọn một trong bảy dạng: một đáp án, nhiều đáp án, đúng / sai, điền chỗ trống, sắp xếp, nối cột, trả lời miệng.",
          "Bước 3: Nhập nội dung, các phương án, đánh dấu đáp án đúng; thêm ảnh, âm thanh hoặc video khi cần; ghi lời giải để đọc cho cả lớp sau khi trả lời.",
          "Bước 4: Chọn thời gian suy nghĩ và điểm cho từng câu; bấm Chơi thử để làm thử như học sinh rồi lưu.",
          "Bước 5: Sắp xếp bộ đề trong cây khối lớp, môn, chủ đề, bài để dùng lại ở các năm học sau."])
    d.img("b-lib", "Thư viện bộ đề của giáo viên, sắp xếp theo khối lớp và môn học")
    d.img("b-q1", "Hộp soạn câu hỏi: bảy dạng câu hỏi ở hàng trên, phần xem trước ở bên phải")
    d.p("**b) Điều kiện cần thiết để áp dụng giải pháp:** giáo viên có máy tính kết nối Internet và một tài khoản Google; biết soạn thảo văn bản cơ bản. Không cần cài đặt phần mềm, không mất phí bản quyền.")
    d.p("**c) Điểm mới của giải pháp:** kho câu hỏi được tổ chức theo đúng khối lớp, môn, chủ đề, bài của chương trình tiểu học; có dạng trả lời miệng và dạng nghe (ghi âm trực tiếp) phù hợp với học sinh tiểu học; có thể nhập nội dung bằng giọng nói; dữ liệu nằm trong Google Drive của giáo viên nên giáo viên chủ động sao lưu và mang theo.")

    d.h("2.1.2. Giải pháp 2: Rút ngắn thời gian soạn đề bằng nhập tài liệu có sẵn, trí tuệ nhân tạo và chia sẻ trong tổ chuyên môn", 3)
    d.p("**a) Các bước thực hiện**")
    d.bl(["Bước 1: Trong Thư viện bấm Nhập từ tệp; tải lên tệp Word, PDF, PowerPoint, Excel đã có, hoặc dán nội dung đề vào ô.",
          "Bước 2: Chọn cách xử lý: giữ nguyên tài liệu, nhờ AI bóc tách khi tệp trình bày lộn xộn, hoặc nhờ AI soạn câu hỏi mới từ nội dung bài học theo mức độ nhận biết, thông hiểu, vận dụng.",
          "Bước 3: Với đề đã có trên Google Form hoặc trang Wayground, dán đường link hoặc tải tệp đã lưu để lấy câu hỏi và đáp án.",
          "Bước 4: Kiểm tra từng câu trong khung kết quả, bỏ câu không phù hợp, sửa đáp án nếu cần rồi lưu thành bộ đề.",
          "Bước 5: Dùng Tạo từ kho câu hỏi để ghép đề từ các bộ đã có; dùng Chia sẻ để xuất tệp gửi đồng nghiệp trong tổ."])
    d.img("b-nhap", "Tạo câu hỏi từ tài liệu: tải tệp, dán nội dung, hoặc lấy từ Google Form")
    d.img("b-ai2", "AI sinh đề: chọn số câu, mức độ và dạng câu hỏi")
    d.p("**b) Điều kiện cần thiết để áp dụng giải pháp:** có sẵn giáo án, đề cũ dưới dạng tệp; muốn dùng AI thì giáo viên tạo khóa Gemini miễn phí bằng tài khoản Google. Giáo viên phải đọc lại và chịu trách nhiệm về từng câu hỏi trước khi dùng trên lớp.")
    d.p("**c) Điểm mới của giải pháp:** tận dụng được tài liệu giáo viên đã có thay vì gõ lại; AI chỉ đóng vai trò gợi ý, giáo viên là người duyệt cuối; cả tổ chuyên môn cùng góp và dùng chung kho câu hỏi qua tệp chia sẻ.")

    d.h("2.1.3. Giải pháp 3: Tổ chức ôn tập, củng cố trong tiết học và giao bài về nhà bằng mã PIN, mã QR", 3)
    d.p("**a) Các bước thực hiện**")
    d.bl(["Bước 1: Bấm Tổ chức trên bộ đề, chọn hình thức: trực tiếp tự do (mỗi em làm theo tốc độ riêng), giáo viên điều khiển nhịp (mở từng câu cho cả lớp), hoặc giao bài về nhà (đặt giờ mở và hạn nộp).",
          "Bước 2: Chọn các tùy chọn: xáo trộn câu hỏi và đáp án, hiện bảng xếp hạng, số lượt làm lại câu sai, nhạc nền.",
          "Bước 3: Bấm Mở phòng chờ và chiếu mã PIN, mã QR; học sinh quét mã, nhập tên và lớp để vào phòng, không cần tài khoản.",
          "Bước 4: Bấm Bắt đầu. Sau mỗi câu, màn hình hiện đáp án đúng, số em đúng, sai; giáo viên chữa ngay câu nhiều em sai rồi mới chuyển câu.",
          "Bước 5: Kết thúc buổi học, xem bục vinh danh và báo cáo; xuất Excel hoặc PDF để lưu hồ sơ."])
    d.img("c-setup", "Chọn hình thức tổ chức và các tùy chọn")
    d.img("c-gv-cau", "Màn hình giáo viên khi câu hỏi đang chạy: đồng hồ, số em đã trả lời, các thẻ thống kê")
    d.img("c-hs-cau", "Màn hình học sinh trên điện thoại")
    d.p("**b) Điều kiện cần thiết để áp dụng giải pháp:** lớp học có máy chiếu hoặc ti vi và mạng Internet; học sinh có thiết bị (của phòng Tin học, của nhà trường hoặc của gia đình khi làm bài về nhà).")
    d.p("**c) Điểm mới của giải pháp:** giáo viên có số liệu đúng, sai của từng câu ngay trong tiết học để điều chỉnh; học sinh sai được làm lại theo số lượt giáo viên cho phép, nên việc ôn tập hướng tới hiểu bài chứ không chỉ lấy điểm; cùng một bộ đề dùng được cho cả trên lớp và ở nhà.")

    d.h("2.1.4. Giải pháp 4: Dùng thẻ trả lời giấy để cả lớp cùng tham gia khi không đủ thiết bị", 3)
    d.p("**a) Các bước thực hiện**")
    d.bl(["Bước 1: Vào mục Trên lớp, tải tệp PDF bộ thẻ và in trên giấy A4. Mỗi thẻ có bốn chữ A, B, C, D ở bốn cạnh và một ô mã riêng; in một lần dùng cả năm học.",
          "Bước 2: Bấm Thêm lớp, dán danh sách học sinh; thứ tự trong danh sách là số thẻ của từng em.",
          "Bước 3: Chọn lớp, chọn bộ đề, bấm Tạo buổi học; phần mềm tự lọc các câu dùng được với thẻ giấy.",
          "Bước 4: Giáo viên quét mã QR trên màn hình bằng điện thoại để mở máy quét. Với mỗi câu hỏi, học sinh xoay thẻ sao cho chữ của đáp án mình chọn nằm phía trên rồi giơ lên.",
          "Bước 5: Giáo viên đưa điện thoại quét một lượt khắp lớp; phần mềm nhận từng thẻ, ghi đáp án vào bảng điểm và cho biết em nào chưa được nhận."])
    d.img("d-the", "In thẻ trả lời: theo danh sách lớp hoặc bộ thẻ dùng chung từ 1 đến 100")
    d.img("d-chonde", "Chọn lớp và bộ đề để tạo buổi học dùng thẻ giấy")
    d.p("**b) Điều kiện cần thiết để áp dụng giải pháp:** một máy tính có máy chiếu, một điện thoại có camera của giáo viên, bộ thẻ in sẵn. Học sinh không cần thiết bị.")
    d.p("**c) Điểm mới của giải pháp:** khắc phục được trở ngại lớn nhất của các phần mềm trắc nghiệm trực tuyến là mỗi học sinh phải có một thiết bị; kết quả của từng em vẫn được ghi lại và thống kê như khi làm trên máy; vì bạn bên cạnh không biết em đang giơ chữ nào nên hạn chế việc nhìn bài nhau.")

    d.h("2.1.5. Giải pháp 5: Tổ chức bài kiểm tra có mã số học sinh và dùng báo cáo để điều chỉnh việc dạy", 3)
    d.p("**a) Các bước thực hiện**")
    d.bl(["Bước 1: Trong mục Trên lớp, đặt mã số cho từng học sinh của lớp (phần mềm tạo tự động hoặc dán từ Excel) và phát mã cho các em.",
          "Bước 2: Bấm Tổ chức trên bộ đề, chọn Bài kiểm tra; chọn lớp, thời gian làm bài, cách trình bày (từng câu, cả bài trên một trang, hoặc như đề giấy) và thời điểm học sinh được xem lại bài.",
          "Bước 3: Khi cần, bật chế độ thi nghiêm túc: yêu cầu làm bài toàn màn hình, chặn sao chép, ghi nhận khi học sinh rời màn hình làm bài, đặt số lần vi phạm được phép.",
          "Bước 4: Mở phòng kiểm tra; theo dõi mục Tình trạng cả lớp để biết em nào chưa vào, đang làm, đã nộp.",
          "Bước 5: Thu bài, mở báo cáo: tỉ lệ đúng, sai từng câu, nhóm làm tốt, nhóm cần hỗ trợ thêm; lập kế hoạch giảng lại, phụ đạo theo đúng nội dung học sinh còn yếu."])
    d.img("d-kt1", "Thiết lập bài kiểm tra: lớp, thời gian, cách trình bày")
    d.img("c-gv-thongke", "Thẻ Thống kê: tỉ lệ hoàn thành, mức đánh giá, nhóm cần hỗ trợ thêm")
    d.img("c-gv-buc", "Bục vinh danh và báo cáo chi tiết cuối buổi")
    d.p("**b) Điều kiện cần thiết để áp dụng giải pháp:** phòng máy tính hoặc đủ thiết bị cho số học sinh làm bài; danh sách lớp đã có mã số; mạng Internet ổn định trong giờ kiểm tra.")
    d.p("**c) Điểm mới của giải pháp:** bài kiểm tra gắn với danh sách lớp thật của nhà trường, mỗi mã chỉ làm một lần; có biện pháp hạn chế gian lận phù hợp với học sinh tiểu học; báo cáo chỉ ra câu hỏi và học sinh cần quan tâm, giúp việc đánh giá phục vụ trực tiếp cho việc dạy tiếp theo.")
    d.p("Số liệu do phần mềm ghi nhận chỉ là một căn cứ. Việc nhận xét, đánh giá học sinh vẫn do giáo viên thực hiện theo quy định hiện hành về đánh giá học sinh tiểu học.", italic=True)

    d.h("2.2. Khả năng áp dụng của sáng kiến", 2)
    d.p("**Áp dụng tại đơn vị:** sáng kiến được áp dụng tại 5 lớp khối 5 khu trung tâm của " + TRUONG + " với 200 học sinh, trong các tiết Tin học và các tiết ôn tập do giáo viên chủ nhiệm phối hợp, thời gian từ tháng 12 năm 2026 đến tháng 3 năm 2027. [[Bổ sung sau khi áp dụng: số tiết đã tổ chức, số bộ đề đã dùng, số lượt học sinh tham gia.]]")
    d.p("**Khả năng mở rộng:** phần mềm chạy trên trình duyệt, miễn phí, không cần cài đặt; mỗi giáo viên tự kết nối với Google Drive của mình. Vì vậy sáng kiến có thể áp dụng cho các khối lớp và môn học khác của nhà trường, cho các điểm trường và phân hiệu, và cho các trường tiểu học, trung học cơ sở khác có điều kiện tương tự. Lớp không có thiết bị vẫn áp dụng được bằng thẻ trả lời giấy.")
    d.p("**Tài liệu kèm theo để nhân rộng:** bộ hướng dẫn sử dụng 69 trang có ảnh minh họa đánh số từng bước, mở được ngay trong phần mềm ở mục Hướng dẫn.")

    d.h("2.3. Những thông tin cần được bảo mật: Không.", 2)

    d.h("2.4. Đánh giá lợi ích thu được do áp dụng sáng kiến theo ý kiến của tác giả", 2)
    d.p("Các ô tô vàng dưới đây được điền bằng số liệu thật sau thời gian áp dụng, theo Phiếu thu thập số liệu kèm hồ sơ.", italic=True)
    d.p("*** Hiệu quả kinh tế**")
    d.bl(["Nhà trường và giáo viên không phải trả phí bản quyền phần mềm và phí thuê máy chủ; phần mềm dùng dịch vụ miễn phí của Google Drive bằng tài khoản của giáo viên.",
          "Giảm giấy in và mực in phiếu bài tập, phiếu kiểm tra. Số tiền làm lợi tính theo công thức: số tờ giấy không phải in × đơn giá một tờ (giấy và mực).",
          "Giảm thời gian chấm bài của giáo viên do phần mềm chấm tự động các câu trắc nghiệm."])
    d.tbl([["Nội dung", "Trước khi áp dụng", "Sau khi áp dụng", "Chênh lệch"],
           ["Số tờ giấy in phiếu ôn tập, kiểm tra của khối 5 trong thời gian áp dụng", "[[…]]", "[[…]]", "[[…]]"],
           ["Chi phí in (đồng)", "[[…]]", "[[…]]", "[[…]]"],
           ["Thời gian soạn một bộ đề 10 câu (phút)", "[[…]]", "[[…]]", "[[…]]"],
           ["Thời gian chấm bài một lớp (phút)", "[[…]]", "[[…]]", "[[…]]"]], [0.46, 0.18, 0.18, 0.18])
    d.p("*** Hiệu quả kỹ thuật**")
    d.bl(["Bài làm được chấm tự động, kết quả có ngay sau mỗi câu và cuối buổi; xuất được Excel và PDF để lưu hồ sơ.",
          "Một phần mềm dùng được cho bốn hình thức tổ chức và cho cả lớp có thiết bị lẫn lớp chỉ có thẻ giấy.",
          "Dữ liệu lưu trong Google Drive của giáo viên, có sao lưu và khôi phục; bản cài Windows cho phép soạn đề khi mất mạng và tự đồng bộ khi có mạng.",
          "Giáo viên nâng cao năng lực ứng dụng công nghệ thông tin và trí tuệ nhân tạo trong dạy học."])
    d.p("*** Hiệu quả xã hội**")
    d.bl(["Mọi học sinh trong lớp đều được trả lời từng câu hỏi, kể cả các em rụt rè; giáo viên biết ngay em nào chưa hiểu bài để giúp đỡ.",
          "Học sinh hứng thú hơn với giờ ôn tập; phụ huynh theo dõi được việc làm bài ở nhà của con.",
          "Học sinh ở lớp không có thiết bị vẫn được tham gia nhờ thẻ giấy, góp phần thu hẹp chênh lệch về điều kiện học tập."])
    d.tbl([["Tiêu chí (200 học sinh khối 5)", "Trước khi áp dụng", "Sau khi áp dụng"],
           ["Tỉ lệ học sinh tham gia trả lời trong tiết ôn tập", "[[… %]]", "[[… %]]"],
           ["Số học sinh hoàn thành tốt bài kiểm tra", "[[… em = … %]]", "[[… em = … %]]"],
           ["Số học sinh hoàn thành", "[[… em = … %]]", "[[… em = … %]]"],
           ["Số học sinh chưa hoàn thành", "[[… em = … %]]", "[[… em = … %]]"],
           ["Số học sinh trả lời “thích” hoặc “rất thích” giờ ôn tập", "[[… em = … %]]", "[[… em = … %]]"]], [0.5, 0.25, 0.25])
    d.p("[[Sau khi có số liệu, viết 3 đến 5 câu nhận xét: tiêu chí nào tăng, tăng bao nhiêu, tiêu chí nào chưa đạt và nguyên nhân.]]")

    d.h("2.5. Đánh giá lợi ích thu được do áp dụng sáng kiến theo ý kiến của cá nhân đã tham gia áp dụng sáng kiến lần đầu", 2)
    d.tbl([["STT", "Họ và tên", "Chức danh, lớp", "Nội dung đã áp dụng", "Ý kiến đánh giá"],
           ["1", "[[…]]", "[[Giáo viên chủ nhiệm lớp 5A…]]", "[[Giải pháp …]]", "[[…]]"],
           ["2", "[[…]]", "[[…]]", "[[…]]", "[[…]]"],
           ["3", "[[…]]", "[[…]]", "[[…]]", "[[…]]"]], [0.07, 0.2, 0.2, 0.23, 0.3])
    d.p("[[Ghi nguyên văn ý kiến của giáo viên đã cùng áp dụng; không viết thay.]]")

    d.h("III. ĐỀ XUẤT, KIẾN NGHỊ")
    d.bl(["Với nhà trường: tạo điều kiện về đường truyền Internet tại các lớp học và phòng Tin học; cho phép dùng thiết bị của nhà trường trong các tiết ôn tập; tổ chức một buổi sinh hoạt chuyên môn để tôi hướng dẫn giáo viên các khối sử dụng phần mềm.",
          "Với tổ chuyên môn: cùng xây dựng và dùng chung kho câu hỏi theo từng bài học; thống nhất cách dùng kết quả từ phần mềm làm căn cứ tham khảo khi nhận xét học sinh.",
          "Với giáo viên áp dụng: đọc lại mọi câu hỏi do AI gợi ý trước khi dùng; không đưa thông tin riêng tư của học sinh vào câu hỏi; sao lưu dữ liệu định kì."])
    d.p("Tôi xin cam đoan mọi thông tin nêu trong đơn là trung thực, đúng sự thật và hoàn toàn chịu trách nhiệm trước pháp luật.")
    d.sp(6)
    d.two("", "**Người nộp đơn**\n\n\n\n\n**Nguyễn Thanh Liêm**")

def pl1(d):
    d.center(QH); d.center(TN); d.center("–––––––––––––––––––", bold=False, after=6)
    d.center("BÁO CÁO", size=14); d.center("Hiệu quả áp dụng và khả năng nhân rộng của sáng kiến", after=6)
    d.center("Kính gửi: Hội đồng công nhận sáng kiến xã Tân Uyên.", bold=False, after=6)
    d.h("I. THÔNG TIN CHUNG")
    d.p("**1. Tên sáng kiến:** " + TEN + ".")
    d.p("**2. Lĩnh vực áp dụng sáng kiến:** Chuyên môn giảng dạy.")
    d.p("**3. Số Quyết định công nhận sáng kiến:** Số [[……]]/QĐ-THS1TU ngày [[…/…/20…]] của " + TRUONG + ".")
    d.p("**4. Tác giả/đồng tác giả**")
    d.p("* Tác giả")
    d.bl(["Họ và tên: Nguyễn Thanh Liêm; Nam (nữ): [[…]].", "Năm sinh: [[……]].", "Trình độ chuyên môn: [[………]]; Điện thoại: 0888358363; Email: [[………]].",
          "Chức vụ, đơn vị công tác: Giáo viên Tin học, " + TRUONG + ", xã Tân Uyên, tỉnh Lai Châu.", "Tỷ lệ đóng góp tạo ra sáng kiến: 100%."])
    d.p("**5. Hiệu quả áp dụng và khả năng nhân rộng của sáng kiến**")
    d.h("5.1. Hiệu quả áp dụng", 2)
    d.p("**a) Hiệu quả về kinh tế**")
    d.bl(["Không phát sinh chi phí bản quyền phần mềm và chi phí thuê máy chủ.",
          "Số tiền làm lợi do giảm in phiếu ôn tập, kiểm tra: [[… tờ × … đồng = … đồng]] (cách tính: số tờ không phải in × đơn giá một tờ gồm giấy và mực; minh chứng: sổ theo dõi in ấn của khối 5).",
          "Thời gian chấm bài giảm từ [[… phút]] xuống [[… phút]] cho mỗi lớp."])
    d.p("**b) Hiệu quả về kỹ thuật**")
    d.bl(["Chấm tự động, có thống kê từng câu và từng học sinh ngay trong tiết học; xuất Excel, PDF.",
          "Dùng được cho bốn hình thức tổ chức và cho lớp không đủ thiết bị nhờ thẻ trả lời giấy.",
          "Dữ liệu do giáo viên giữ trong Google Drive, có sao lưu và khôi phục."])
    d.p("**c) Hiệu quả về xã hội**")
    d.bl(["Tỉ lệ học sinh tham gia trả lời trong tiết ôn tập: trước [[… %]], sau [[… %]].",
          "Kết quả bài kiểm tra của 200 học sinh khối 5: hoàn thành tốt [[… %]] (trước: [[… %]]); hoàn thành [[… %]] (trước: [[… %]]); chưa hoàn thành [[… %]] (trước: [[… %]]).",
          "So với khi không áp dụng: [[nêu rõ nhược điểm nào của cách làm cũ đã khắc phục được và đến mức nào]]."])
    d.h("5.2. Về khả năng nhân rộng của sáng kiến", 2)
    d.p("- Số lượng và danh sách các đơn vị, cá nhân ứng dụng sáng kiến:")
    d.tbl([["TT", "Họ và tên", "Ngày tháng năm sinh", "Nơi công tác", "Chức danh", "Trình độ chuyên môn", "Nội dung công việc áp dụng"],
           ["1", "[[…]]", "[[…]]", "[[…]]", "[[…]]", "[[…]]", "[[Giải pháp …]]"],
           ["2", "[[…]]", "[[…]]", "[[…]]", "[[…]]", "[[…]]", "[[Giải pháp …]]"]], [0.06, 0.17, 0.13, 0.17, 0.13, 0.14, 0.2])
    d.p("- Giải pháp đã được áp dụng tại 5 lớp khối 5 khu trung tâm của " + TRUONG + " từ tháng 12 năm 2026 đến tháng 3 năm 2027. Giải pháp có khả năng áp dụng cho các khối lớp, môn học khác của nhà trường, cho các điểm trường, phân hiệu và các trường tiểu học, trung học cơ sở có điều kiện tương tự, vì phần mềm miễn phí, chạy trên trình duyệt và có hình thức thẻ giấy cho lớp không có thiết bị.")
    d.p("**6. Các tài liệu, hình ảnh minh chứng**")
    d.bl(["Văn bản xác nhận việc áp dụng nhân rộng và hiệu quả của sáng kiến (có chữ ký xác nhận và dấu của đơn vị đã áp dụng sáng kiến).",
          "Hình ảnh minh chứng trong quá trình triển khai: [[ảnh tiết học có dùng phần mềm, ảnh học sinh giơ thẻ, ảnh báo cáo xuất từ phần mềm]].",
          "Bộ hướng dẫn sử dụng phần mềm Quickplay."])
    d.sp(6)
    d.two("**Tác giả**\n\n\n\n\n**Nguyễn Thanh Liêm**", "Tân Uyên, ngày [[…]] tháng [[…]] năm 20[[…]]\n**HIỆU TRƯỞNG**")

def pl3(d):
    d.two("UBND XÃ TÂN UYÊN\n**TRƯỜNG TH SỐ 1 TÂN UYÊN**", "**" + QH + "**\n**" + TN + "**")
    d.sp(10)
    d.center("GIẤY XÁC NHẬN", size=14); d.center("HIỆU QUẢ ÁP DỤNG VÀ KHẢ NĂNG NHÂN RỘNG CỦA SÁNG KIẾN", after=8)
    d.h("I. THÔNG TIN CHUNG")
    d.p("**1. Tên sáng kiến:** " + TEN + ".")
    d.p("**2. Tác giả tạo ra sáng kiến**")
    d.tbl([["STT", "Họ và tên", "Ngày tháng năm sinh", "Nơi công tác", "Chức danh", "Trình độ chuyên môn", "Ghi chú"],
           ["1", "Nguyễn Thanh Liêm", "[[…/…/……]]", TRUONG, "Giáo viên Tin học", "[[………]]", ""]], [0.07, 0.19, 0.14, 0.2, 0.14, 0.15, 0.11])
    d.p("**3. Tác giả đã được công nhận sáng kiến tại:** Quyết định công nhận sáng kiến số [[……]]/QĐ-THS1TU ngày [[…/…/20…]] của " + TRUONG + ".")
    d.p("**4. Đơn vị và người áp dụng sáng kiến**")
    d.bl(["Đơn vị: " + TRUONG + ", xã Tân Uyên, tỉnh Lai Châu.", "Người áp dụng sáng kiến:", "+ Nguyễn Thanh Liêm - Chức vụ: Giáo viên Tin học;", "+ [[Họ tên]] - Chức vụ: [[Giáo viên chủ nhiệm lớp 5A…]];", "+ [[…]]."])
    d.p("**5. Thời gian áp dụng sáng kiến:** Từ tháng 12/2026 đến tháng 3/2027.")
    d.p("**6. Hình thức tiếp nhận sáng kiến để ứng dụng**")
    d.p("Nhà trường tiếp nhận sáng kiến do tác giả đề xuất thông qua: tiếp nhận hồ sơ đăng ký sáng kiến; nghe tác giả báo cáo, thuyết minh nội dung sáng kiến; tổ chức họp Hội đồng để đánh giá, nghiệm thu. Tác giả hướng dẫn giáo viên áp dụng bằng buổi tập huấn trực tiếp tại trường và bằng bộ hướng dẫn sử dụng có ảnh minh họa từng bước đặt ngay trong phần mềm. [[Sửa lại cho đúng cách nhà trường đã tiếp nhận trên thực tế.]]")
    d.h("II. HIỆU QUẢ ÁP DỤNG VÀ KHẢ NĂNG NHÂN RỘNG SÁNG KIẾN")
    d.p("**1. Hiệu quả áp dụng**")
    d.p("**a) Hiệu quả về kinh tế:** không mất phí bản quyền và phí máy chủ; giảm in phiếu ôn tập, kiểm tra. Số tiền làm lợi: [[… tờ × … đồng = … đồng]] (minh chứng kèm theo: [[…]]).")
    d.p("**b) Hiệu quả về kỹ thuật:** chấm tự động, có thống kê ngay trong tiết học, xuất được Excel và PDF; khắc phục được nhược điểm của cách làm cũ là chấm tay và không có số liệu theo từng câu; lớp không đủ thiết bị vẫn tổ chức được bằng thẻ trả lời giấy.")
    d.p("**c) Hiệu quả về xã hội:** tỉ lệ học sinh tham gia trả lời trong tiết ôn tập tăng từ [[… %]] lên [[… %]]; tỉ lệ học sinh hoàn thành tốt bài kiểm tra từ [[… %]] lên [[… %]]; [[nhận xét của nhà trường]].")
    d.p("**2. Khả năng nhân rộng của sáng kiến**")
    d.p("- Số lượng và danh sách các đơn vị cùng ứng dụng sáng kiến:")
    d.tbl([["TT", "Họ và tên", "Ngày tháng năm sinh", "Nơi công tác", "Chức danh", "Trình độ chuyên môn", "Nội dung công việc áp dụng"],
           ["1", "[[…]]", "[[…]]", "[[…]]", "[[…]]", "[[…]]", "[[…]]"]], [0.06, 0.17, 0.13, 0.17, 0.13, 0.14, 0.2])
    d.p("- Giải pháp đã được áp dụng tại 5 lớp khối 5 của nhà trường; có khả năng áp dụng cho các khối lớp, môn học khác, các điểm trường, phân hiệu và các trường tiểu học, trung học cơ sở có điều kiện tương tự.")
    d.h("III. Ý KIẾN KHÁC: Không.")
    d.sp(8)
    d.two("**NGƯỜI ÁP DỤNG**\n\n\n\n\n[[Họ và tên]]", "**XÁC NHẬN CỦA ĐƠN VỊ**")

def phieu(d):
    d.center("BỘ PHIẾU THU THẬP SỐ LIỆU", size=14)
    d.center("Dùng để điền các ô tô vàng trong hồ sơ sáng kiến Quickplay", bold=False, italic=True, after=8)
    d.p("Bộ phiếu này không nộp cho Hội đồng. Thầy dùng để ghi số liệu thật trong thời gian áp dụng (tháng 12/2026 đến tháng 3/2027), sau đó chép sang Đơn, Phụ lục 1 và Phụ lục 3. Mỗi con số trong hồ sơ nên có một dòng tương ứng trong các phiếu dưới đây.", indent=False)
    d.h("Phiếu 1. Khảo sát đầu vào và đầu ra (mỗi lớp một dòng)")
    d.p("Đầu vào: dùng kết quả một bài kiểm tra làm trước ngày áp dụng. Đầu ra: dùng một bài kiểm tra tương đương về nội dung và độ khó, làm vào cuối thời gian áp dụng.", indent=False)
    d.tbl([["Lớp", "Sĩ số", "Đầu vào: HTT / HT / CHT", "Ngày kiểm tra", "Đầu ra: HTT / HT / CHT", "Ngày kiểm tra"],
           ["5A1", "", "", "", "", ""], ["5A2", "", "", "", "", ""], ["5A3", "", "", "", "", ""], ["5A4", "", "", "", "", ""], ["5A5", "", "", "", "", ""], ["Cộng", "200", "", "", "", ""]],
          [0.1, 0.1, 0.25, 0.15, 0.25, 0.15])
    d.p("HTT: hoàn thành tốt; HT: hoàn thành; CHT: chưa hoàn thành. Tên lớp ghi theo tên thật của nhà trường.", indent=False, italic=True)
    d.h("Phiếu 2. Nhật kí các buổi có dùng phần mềm")
    d.tbl([["Ngày", "Lớp", "Môn, bài", "Hình thức (trực tiếp / điều khiển nhịp / về nhà / thẻ giấy / kiểm tra)", "Số HS tham gia / sĩ số", "Tỉ lệ đúng trung bình", "Ghi chú"]] + [[""] * 7 for _ in range(8)],
          [0.1, 0.08, 0.17, 0.25, 0.14, 0.12, 0.14])
    d.p("Số học sinh tham gia và tỉ lệ đúng lấy từ mục Báo cáo của phần mềm (xuất Excel để lưu làm minh chứng).", indent=False, italic=True)
    d.h("Phiếu 3. Thời gian và chi phí")
    d.tbl([["Nội dung", "Cách làm cũ", "Dùng Quickplay", "Cách đo"],
           ["Thời gian soạn một bộ đề 10 câu (phút)", "", "", "Bấm giờ 3 lần, lấy trung bình"],
           ["Thời gian chấm bài một lớp (phút)", "", "", "Bấm giờ 3 lần, lấy trung bình"],
           ["Số tờ giấy in cho một lần ôn tập của một lớp", "", "", "Đếm thực tế"],
           ["Đơn giá một tờ in (giấy và mực, đồng)", "", "", "Theo hóa đơn của nhà trường"],
           ["Số lần ôn tập, kiểm tra trong thời gian áp dụng", "", "", "Theo Phiếu 2"]], [0.4, 0.17, 0.17, 0.26])
    d.h("Phiếu 4. Hỏi ý kiến học sinh (làm trước và sau khi áp dụng)")
    d.p("Em hãy khoanh vào một ý đúng với em nhất. Phiếu không cần ghi tên.", indent=False)
    d.tbl([["Câu hỏi", "Rất thích / Luôn luôn", "Thích / Thường xuyên", "Bình thường / Thỉnh thoảng", "Không thích / Hiếm khi"],
           ["1. Em có thích giờ ôn tập không?", "", "", "", ""],
           ["2. Trong giờ ôn tập, em có được trả lời câu hỏi không?", "", "", "", ""],
           ["3. Sau mỗi câu, em có biết ngay mình làm đúng hay sai không?", "", "", "", ""],
           ["4. Em có muốn làm thêm bài ôn tập ở nhà không?", "", "", "", ""]], [0.4, 0.15, 0.15, 0.15, 0.15])
    d.h("Phiếu 5. Ý kiến của giáo viên đã cùng áp dụng")
    d.tbl([["Họ và tên, lớp", "Giải pháp đã áp dụng", "Điều làm được", "Điều còn khó", "Đề nghị"]] + [[""] * 5 for _ in range(3)], [0.22, 0.2, 0.2, 0.2, 0.18])
    d.p("Ghi nguyên văn ý kiến của giáo viên và xin chữ ký; đây là căn cứ cho mục 2.5 của Đơn.", indent=False, italic=True)
    # ô trống cao hai dòng để viết tay
    NB = chr(160)
    for i, b in enumerate(d.b):
        if b[0] == "t": d.b[i] = (b[0], [[c if c != "" else NB + chr(10) + NB for c in r] for r in b[1]]) + tuple(b[2:])

FILES = [
    ("1. Don yeu cau cong nhan sang kien - Quickplay", "Đơn yêu cầu công nhận sáng kiến cấp trường", don),
    ("2. Phu luc 1 - Bao cao hieu qua ap dung - Quickplay", "Báo cáo hiệu quả áp dụng và khả năng nhân rộng của sáng kiến", pl1),
    ("3. Phu luc 3 - Giay xac nhan hieu qua - Quickplay", "Giấy xác nhận hiệu quả áp dụng và khả năng nhân rộng của sáng kiến", pl3),
    ("4. Phieu thu thap so lieu - Quickplay", "Bộ phiếu thu thập số liệu", phieu),
]
