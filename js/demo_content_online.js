// LEGAL1 (19/11/2026): final Terms and Privacy text for the online build. Every factual
// statement below is backed by server/client code; change the code and this text together.
// PLAYDATA1 (20/11/2026): play-data recording is on by default for accounts created from this version
// (js/play_data.js); nothing asks about it at entry any more.
export { POLICY_VERSION } from './shared/policy.js';
export const DEMO_REWARD = Object.freeze({ id: 'pho_cang_pioneer', permanent: true, grantPhase: 'economy',
  name: { vi: 'Người khai phá Phố Cảng', en: 'Phố Cảng Pioneer' } });
// Only official invitation links belong here; never send players to guessed groups.
export const COMMUNITY = Object.freeze({ zalo: null, discord: null });
// Interface strings. vi/en are literal twins so tools/check_i18n_js.mjs can prove every pair.
const BASE = {
  vi: {
    brand: 'Phố Cảng', subtitle: 'Thành phố Hoa Phượng Đỏ', settings: 'Cài đặt demo', close: 'Đóng',
    terms: 'Điều khoản', privacy: 'Quyền riêng tư', about: 'Giới thiệu demo', feedback: 'Góp ý / Khiếu nại', download: 'Tải / Cài trò chơi',
    updated: 'Cập nhật lần cuối: 20/11/2026',
    consent: 'Đăng ký demo — đọc và đồng ý', year: 'Năm sinh', readTerms: 'Đã đọc Điều khoản', readPrivacy: 'Đã đọc Quyền riêng tư',
    accept: 'Tôi đồng ý điều khoản và việc xử lý dữ liệu cần thiết đã mô tả.', register: 'Đồng ý và tiếp tục', cancel: 'Huỷ', ageError: 'Demo dành cho người từ 16 tuổi. Hãy kiểm tra năm sinh.',
    playData: 'Cài đặt dữ liệu chơi',
    // YEAR1: shared birth-year guidance for both entry screens.
    yearExample: 'Ví dụ: 2005', yearAria: 'Năm sinh, bốn chữ số',
    yearInvalid: 'Bạn hãy nhập NĂM SINH (ví dụ 2005), không phải tuổi.',
    entryAge: 'Từ 16 tuổi.',
    entryAgeConsent: 'Từ 16 tuổi. Bấm Chơi là bạn đồng ý Điều khoản và Quyền riêng tư.',
    feedbackBody: 'Mô tả góp ý / khiếu nại, thời điểm và biệt danh liên quan. Không ghi mã khôi phục hoặc thông tin riêng tư. Tải bản góp ý rồi gửi về hotro@phocang.app.',
    saveFeedback: 'Tải bản góp ý', unavailable: 'Chưa có liên kết nhóm chính thức.', thanks: 'Cảm ơn bạn đã chơi thử!',
    installBody: 'Chơi trực tiếp trên trình duyệt. Trên máy tính/Android, dùng nút Cài trò chơi ở màn bắt đầu nếu trình duyệt hỗ trợ. Trên Safari iPhone/iPad: Chia sẻ → Thêm vào màn hình chính. Không cần tải APK.',
    play: 'Vào chơi', callBike: 'Gọi xe máy', language: 'Ngôn ngữ', sound: 'Âm thanh', help: 'Hướng dẫn',
  },
  en: {
    brand: 'Phố Cảng — Port Town', subtitle: 'The city of red flamboyant flowers', settings: 'Demo settings', close: 'Close',
    terms: 'Terms', privacy: 'Privacy', about: 'About the demo', feedback: 'Feedback / Appeals', download: 'Get / Install the game',
    updated: 'Last updated: 20 November 2026',
    consent: 'Demo registration — read and agree', year: 'Birth year', readTerms: 'I have read the Terms', readPrivacy: 'I have read the Privacy policy',
    accept: 'I agree to the terms and the necessary data processing described here.', register: 'Agree and continue', cancel: 'Cancel', ageError: 'This demo is for ages 16 and over. Please check your birth year.',
    playData: 'Play data settings',
    // YEAR1
    yearExample: 'e.g. 2005', yearAria: 'Birth year, four digits',
    yearInvalid: 'Please enter the YEAR you were born (e.g. 2005), not your age.',
    entryAge: 'Ages 16+.',
    entryAgeConsent: 'Ages 16+. By playing, you agree to the Terms and Privacy policy.',
    feedbackBody: 'Describe your feedback or appeal, the time and relevant nickname. Do not include recovery codes or private information. Download your feedback and send it to hotro@phocang.app.',
    saveFeedback: 'Download feedback', unavailable: 'There is no official group link yet.', thanks: 'Thank you for trying the demo!',
    installBody: 'Play in your browser. On desktop/Android, use Install on the start screen if your browser supports it. On iPhone/iPad Safari: Share → Add to Home Screen. No APK download is needed.',
    play: 'Play', callBike: 'Call a motorbike', language: 'Language', sound: 'Sound', help: 'Help',
  },
};
// Documents: section key → { h: heading, p1…pN: paragraphs }. Both languages carry the same keys.
const LEGAL = {
  vi: {
    about: {
      a1: 'Chào bạn đến Phố Cảng! Dạo phố, lên xe, ghé các địa danh, thử các nghề và gặp gỡ mọi người. Trò chơi miễn phí và vẫn đang được hoàn thiện.',
      a2: 'Gặp lỗi hay có góp ý, bạn dùng nút Góp ý / Khiếu nại trong game hoặc viết về hotro@phocang.app. Cảm ơn bạn đã giúp phố ngày một vui và đẹp hơn!',
    },
    terms: {
      intro: {
        h: '1. Về Phố Cảng',
        p1: 'Phố Cảng là trò chơi 3D chạy trên trình duyệt, dựng lại phố phường Hải Phòng để bạn dạo phố, làm nghề và gặp gỡ người chơi khác. Trò chơi do nhóm phát triển Phố Cảng — một nhóm cá nhân làm dự án cộng đồng phi thương mại — vận hành. Trong trang này, “chúng mình” và “người vận hành” là nhóm đó.',
        p2: 'Khi tạo tài khoản và vào chơi, bạn đồng ý với Điều khoản này và xác nhận đã đọc trang Quyền riêng tư. Nếu không đồng ý, bạn vui lòng không tạo tài khoản. Vào chơi cũng có nghĩa là bạn đồng ý để ứng dụng ghi dữ liệu chơi nêu ở trang Quyền riêng tư nhằm phát triển và cải thiện ứng dụng; phần này bạn tắt được bất cứ lúc nào trong Góp ý → Cài đặt dữ liệu.',
      },
      who: {
        h: '2. Ai được chơi',
        p1: 'Phố Cảng dành cho người từ 16 tuổi trở lên. Khi đăng ký, bạn khai năm sinh để kiểm tra tuổi; chưa đủ 16 tuổi thì không tạo được tài khoản. Hãy khai đúng tuổi của mình.',
        p2: 'Nếu bạn 16–17 tuổi, hãy cho cha mẹ hoặc người giám hộ biết bạn tham gia. Một số tính năng trò chuyện được giới hạn thêm cho nhóm tuổi này; chi tiết ở trang Quyền riêng tư.',
      },
      account: {
        h: '3. Tài khoản',
        p1: 'Bạn có thể chơi ngay bằng tài khoản khách và liên kết Google sau để giữ nhân vật khi đổi máy hoặc xoá dữ liệu trình duyệt. Liên kết giữ nguyên tiến độ; nếu Google đã có nhân vật khác, bạn chọn một tài khoản để chơi tiếp, tiền và đồ trong game không được gộp lại.',
        p2: 'Tài khoản khách chưa liên kết chỉ gắn với trình duyệt đang dùng: xoá dữ liệu trang hoặc đổi máy có thể làm mất tài khoản. Khách chưa liên kết chỉ dùng được các câu nói nhanh soạn sẵn và chưa dùng được mic.',
        p3: 'Mỗi người dùng tài khoản của chính mình. Không mua bán hay cho mượn tài khoản; không dùng công cụ tự động, phần mềm gian lận hoặc lợi dụng lỗi của trò chơi.',
      },
      conduct: {
        h: '4. Ứng xử trong phố',
        p1: 'Hãy tôn trọng mọi người trong chat và mic. Không quấy rối, bắt nạt, kỳ thị, đe doạ, gạ gẫm hay lừa đảo; không đăng nội dung khiêu dâm, bạo lực hoặc trái pháp luật; không spam, không quảng cáo.',
        p2: 'Không tiết lộ thông tin cá nhân của người khác (họ tên thật, địa chỉ, số điện thoại, trường lớp, hình ảnh) khi họ chưa đồng ý, và nên giữ kín thông tin của chính bạn. Không ghi âm hay chụp lại cuộc trò chuyện của người khác để phát tán.',
        p3: 'Biệt danh và mọi tên hiển thị phải phù hợp: không tục tĩu, không xúc phạm, không mạo danh người khác, thầy cô, nhà trường, cơ quan hay người vận hành trò chơi.',
        p4: 'Trong khuôn viên Trường THPT Ngô Quyền, bạn có thể tự khai vai (học sinh, cựu học sinh hoặc khách), tên và niên khóa để người chơi ở gần trong khuôn viên nhìn thấy. Thông tin này do bạn tự khai và không được xác minh: hãy dùng tên của chính mình, đừng nhận mình là người khác. Tên không phải chờ duyệt trước khi hiện; tên vi phạm rõ ràng bị từ chối tự động, còn lại được kiểm duyệt sau.',
      },
      moderation: {
        h: '5. Kiểm duyệt và xử lý vi phạm',
        p1: 'Bộ lọc tự động chặn hoặc đánh dấu tin nhắn có dấu hiệu vi phạm. Bạn có thể chặn một người chơi, tắt mic của mình và dùng nút Báo cáo trong menu của người chơi đó. Cố ý báo cáo sai cũng là vi phạm.',
        p2: 'Người vận hành xem xét báo cáo và, tuỳ mức độ, có thể ẩn nội dung hoặc tên hiển thị, nhắc nhở, tắt chat, ngắt quyền dùng mic, đưa bạn ra khỏi phiên chơi, khoá tài khoản có thời hạn hoặc vĩnh viễn. Tài khoản phá rối chat, mic hoặc vi phạm quy định đặt tên có thể bị khoá mà không cần báo trước.',
        p3: 'Về mic: máy chủ không ghi âm các cuộc trò chuyện, nên việc xử lý dựa trên báo cáo của người chơi. Người báo cáo có thể tự chọn gửi kèm một đoạn ngắn (khoảng 30 giây) làm bằng chứng; chi tiết ở trang Quyền riêng tư.',
        p4: 'Nếu cho rằng mình bị xử lý nhầm, bạn gửi thư tới hotro@phocang.app, ghi biệt danh, thời điểm và điều bạn muốn được xem lại. Người vận hành sẽ xem lại và trả lời qua thư. Đừng gửi mật khẩu hay mã khôi phục.',
      },
      anticheat: {
        h: '6. Chống gian lận',
        p1: 'Để chống gian lận và giữ an toàn cho máy chủ, máy chủ kiểm tra hành động của nhân vật và có thể ghi vị trí trong game, hành động đã xác minh và các vi phạm. Dữ liệu thô giữ 30 ngày; điểm nghi ngờ giữ 180 ngày; chỉ quản trị viên được xem. Tệp hành vi không chứa địa chỉ IP, chat hay giọng nói. Điểm nghi ngờ chỉ là gợi ý để người quản trị xem xét. Quy định này áp dụng như nhau cho người chơi dưới 18 tuổi, và khi xoá tài khoản thì các dữ liệu này cũng bị xoá.',
      },
      health: {
        h: '7. Giờ chơi và sức khoẻ',
        p1: 'Phố Cảng không khoá giờ chơi theo ngày. Máy chủ đếm thời gian bạn chơi trong ngày chỉ để nhắc bạn nghỉ sau mỗi 3 giờ chơi: đứng dậy vận động, uống nước và cho mắt nghỉ. Bạn hãy tự cân đối với việc học, công việc và giấc ngủ.',
      },
      noncommercial: {
        h: '8. Phi thương mại',
        p1: 'Phố Cảng là dự án phi thương mại: chơi miễn phí, không nạp tiền thật và không bán vật phẩm bằng tiền thật. Tiền và đồ trong game chỉ có giá trị trong trò chơi, không đổi được ra tiền thật. Không mua bán tiền, đồ hay tài khoản trong game bằng tiền thật.',
      },
      service: {
        h: '9. Dịch vụ và tiến độ của bạn',
        p1: 'Trò chơi vẫn đang được phát triển. Tính năng, nội dung và cân bằng trong game có thể thay đổi; máy chủ có thể bảo trì, quá tải hoặc tạm ngừng mà không báo trước.',
        p2: 'Chúng mình cố gắng giữ tiến độ của bạn qua các bản cập nhật, nhưng không cam kết trò chơi luôn sẵn sàng hay tiến độ không bao giờ mất. Trò chơi được cung cấp miễn phí, như hiện có.',
      },
      content: {
        h: '10. Nội dung và bản quyền',
        p1: 'Mã nguồn, hình ảnh, mô hình, âm thanh, câu chuyện và tên gọi riêng của Phố Cảng do nhóm phát triển tự sáng tạo hoặc được dùng theo giấy phép. Bạn được chơi cho mục đích cá nhân; vui lòng không sao chép, phát hành lại hay khai thác thương mại khi chưa được đồng ý bằng văn bản. Tên địa danh và công trình của thành phố là tên thật, không thuộc riêng ai.',
        p2: 'Bạn chịu trách nhiệm về những gì mình viết, nói và đăng trong game: tin nhắn, lời nhắn trên bảng, tên hiển thị, ảnh chụp trong game. Bạn đồng ý để trò chơi hiển thị các nội dung đó cho người chơi khác trong đúng tính năng tương ứng, và người vận hành có thể gỡ nội dung vi phạm.',
      },
      changes: {
        h: '11. Thay đổi điều khoản',
        p1: 'Khi điều khoản thay đổi, ngày cập nhật ở đầu trang sẽ đổi theo. Với thay đổi quan trọng, chúng mình sẽ cố gắng thông báo trong game hoặc trên trang đầu. Nếu không đồng ý với bản mới, bạn có thể ngừng chơi và yêu cầu xoá tài khoản.',
      },
      contact: {
        h: '12. Liên hệ',
        p1: 'Mọi câu hỏi, góp ý, khiếu nại hay yêu cầu về dữ liệu: hotro@phocang.app. Trong game, bạn có thể dùng nút Góp ý / Khiếu nại và nút Báo cáo. Bạn cũng có quyền khiếu nại tới cơ quan nhà nước có thẩm quyền.',
      },
    },
    privacy: {
      summary: {
        h: '1. Tóm tắt',
        p1: 'Trang này cho biết Phố Cảng thu thập dữ liệu gì, để làm gì, giữ bao lâu và bạn có những quyền gì. Bên quyết định việc xử lý dữ liệu là nhóm phát triển Phố Cảng, một nhóm cá nhân làm dự án cộng đồng phi thương mại. Liên hệ: hotro@phocang.app.',
        p2: 'Nói ngắn gọn: chúng mình chỉ thu những gì cần để ứng dụng chạy được, để giữ an toàn cho người chơi và để phát triển ứng dụng. Năm sinh không được lưu. Máy chủ không ghi âm giọng nói và chat thường không được lưu; các ngoại lệ hẹp được nêu rõ ở mục 3 và mục 4. Dữ liệu không bị bán và trang không gắn quảng cáo.',
      },
      collect: {
        h: '2. Dữ liệu được thu thập và mục đích',
        p1: 'Đăng ký: biệt danh, giới tính nhân vật và năm sinh bạn khai. Năm sinh được gửi qua kết nối mã hoá chỉ để kiểm tra đủ 16 tuổi; máy chủ chỉ lưu nhóm tuổi (16–17 hoặc từ 18). Máy chủ cũng lưu phiên bản điều khoản bạn đã đồng ý và thời điểm đồng ý.',
        p2: 'Đăng nhập: khách dùng Supabase Auth ẩn danh, có bước kiểm tra chống bot Turnstile. Trình duyệt của bạn giữ một mã thiết bị ngẫu nhiên và mã phiên; máy chủ lưu mã thiết bị đó và giữ mã phiên ở dạng băm. Liên kết Google là tuỳ chọn và giữ nguyên tài khoản cùng tiến độ: máy chủ game chỉ giữ một mã băm của định danh đăng nhập, không lưu email Google hay mật khẩu. Supabase giữ hồ sơ đăng nhập của tài khoản đã liên kết, có thể gồm địa chỉ email của tài khoản bạn dùng để liên kết.',
        p3: 'Dữ liệu trò chơi: nhân vật và ngoại hình, vị trí nhân vật trong game, tiến độ nhiệm vụ và nghề, tiền và đồ trong game, nhà, quán, Hội, danh sách bạn bè và danh sách chặn, lời mời bạn bè đã dùng (kèm một mã băm để chống mời trùng), cài đặt, tổng thời gian chơi và lần vào game gần nhất. Dùng để lưu tiến độ và vận hành các tính năng.',
        p4: 'Thời gian chơi trong ngày: số giây bạn chơi mỗi ngày, dùng để nhắc nghỉ sau mỗi 3 giờ chơi. Không có giới hạn giờ chơi theo ngày.',
        p5: 'Nội dung bạn tạo: lời nhắn trên Bảng lời tri ân và Bức tường niên khóa ở Trường THPT Ngô Quyền, tin nhắn trong nhóm chơi chung, ảnh chụp trong game bạn lưu vào hồ sơ hoặc gửi dự thi. Dùng để hiển thị cho người chơi khác trong đúng tính năng đó.',
        p6: 'Trò chuyện và báo cáo: tin nhắn đi qua bộ lọc tự động rồi được chuyển tới người nhận; các dòng gần nhất nằm tạm trong bộ nhớ máy chủ, nơi người vận hành có thể xem để kiểm duyệt. Khi có người báo cáo, hoặc khi bộ lọc gặp dấu hiệu nghiêm trọng, máy chủ lưu một bản chép ngữ cảnh ngắn (thường khoảng 20 dòng quanh thời điểm đó), biệt danh liên quan và địa chỉ IP của người báo cáo để người vận hành xem xét.',
        p7: 'Chống gian lận và bảo mật: máy chủ có thể ghi vị trí trong game khoảng mỗi 2 giây, hành động đã xác minh và các vi phạm, lưu trong bảng riêng và kho lưu trữ riêng tư trên Supabase. Dữ liệu thô và vệt vị trí giữ 30 ngày; đặc trưng và điểm nghi ngờ giữ 180 ngày; chỉ quản trị viên truy cập. Việc phân tích dùng mã rút gọn thay cho tài khoản; tệp hành vi không chứa địa chỉ IP, chat hay giọng nói. Điểm nghi ngờ chỉ là gợi ý để con người xem xét. Cùng một quy định cho người chơi dưới 18 tuổi; yêu cầu xoá tài khoản xoá cả các dữ liệu này.',
        p8: 'Địa chỉ IP: máy chủ dùng địa chỉ IP trong bộ nhớ để giới hạn tần suất và chống lạm dụng. Khi bạn đăng ký, máy chủ lưu một mã băm của địa chỉ IP theo ngày để giới hạn số tài khoản tạo mỗi ngày; mã chỉ dùng trong ngày và được dọn sau khi sang ngày mới.',
        p9: 'Góp ý và báo lỗi: nội dung bạn viết, có thể kèm ảnh màn hình game nếu bạn chọn, vị trí trong game, phiên bản, mức đồ hoạ, loại card đồ hoạ và nhật ký lỗi gần nhất. Khảo sát cuối buổi lưu điểm đánh giá và câu trả lời của bạn. Lỗi tự động chỉ gồm thông báo lỗi và phiên bản, không gắn với tài khoản.',
        p10: 'Số liệu khởi động: mỗi lần vào game, trình duyệt gửi mức đồ hoạ, loại GPU, lần đầu hay quay lại và thời gian tải. Máy chủ chỉ cộng vào bộ đếm gộp theo ngày, không lưu tài khoản, địa chỉ IP hay thời điểm chính xác.',
        p11: 'Dữ liệu chơi để phát triển ứng dụng (mặc định bật, tắt được): từ khi bạn bấm Chơi, ứng dụng ghi vị trí nhân vật mỗi 15 giây và các sự kiện nghề, nhiệm vụ, mua bán, kẹt đường để nhóm phát triển xem lại phiên chơi, tìm lỗi và cải thiện ứng dụng. Đây không phải quay màn hình và không gồm chat hay giọng nói; dữ liệu giữ 30 ngày, không bán và không dùng cho quảng cáo. Bạn tắt bất cứ lúc nào trong Góp ý → Cài đặt dữ liệu: phiên đã ghi bị xoá, việc ghi dừng ngay và bạn vẫn chơi bình thường. Tài khoản tạo trước ngày 20/11/2026 giữ nguyên lựa chọn đã có.',
        p12: 'Thông báo đẩy (tuỳ chọn): nếu bạn bật thông báo, máy chủ lưu địa chỉ nhận thông báo do trình duyệt cấp; tắt thông báo sẽ xoá địa chỉ đó.',
      },
      notCollected: {
        h: '3. Những gì không được thu thập',
        p1: 'Ngày sinh và năm sinh không được lưu; máy chủ chỉ lưu nhóm tuổi.',
        p2: 'Tài khoản không cần họ tên thật, số điện thoại, địa chỉ hay giấy tờ tuỳ thân. Trò chơi không dùng vị trí thật của bạn: “vị trí” trong trang này luôn là vị trí của nhân vật trong game.',
        p3: 'Chat thường không được lưu vào cơ sở dữ liệu: tin ngoài phố, tin riêng, chat ghế đá và chat trong nhà chỉ nằm tạm trong bộ nhớ máy chủ để chuyển tin và để lấy ngữ cảnh khi có báo cáo. Riêng tin nhắn trong nhóm chơi chung được lưu 14 ngày để các thành viên xem lại.',
        p4: 'Máy chủ không ghi âm giọng nói (xem mục 4).',
        p5: 'Tên và niên khóa bạn tự khai ở Trường THPT Ngô Quyền được lưu trên máy bạn. Khi chơi trực tuyến, máy chủ chỉ giữ chúng trong bộ nhớ của phiên chơi, không ghi vào cơ sở dữ liệu, và xoá khoảng 30 phút sau khi bạn rời game. Người ở gần trong khuôn viên thấy tên gọi (học sinh) hoặc họ tên (cựu học sinh, có thể tắt).',
        p6: 'Ảnh lớp chụp ở trường được dựng và lưu ngay trên máy bạn; máy chủ không nhận ảnh này.',
      },
      voice: {
        h: '4. Mic và giọng nói',
        p1: 'Mic cần quyền của trình duyệt và do bạn tự bật. Chỉ tài khoản đã liên kết, từ 16 tuổi, đã đạt mức tin cậy và không bị xử lý vi phạm trong 7 ngày gần nhất mới dùng được mic. Gọi riêng chỉ có giữa hai người đã kết bạn với nhau.',
        p2: 'Giọng nói được truyền qua Cloudflare Realtime; người chơi khác không nhận được địa chỉ IP của bạn. Máy chủ game chỉ chuyển tín hiệu kết nối và không ghi âm.',
        p3: 'Có một trường hợp âm thanh được lưu, và chỉ khi người chơi chủ động: nếu ai đó bật tuỳ chọn giữ khoảng 30 giây giọng người ở gần, trình duyệt của họ giữ đoạn gần nhất trong bộ nhớ. Đoạn này chỉ được gửi lên máy chủ khi họ bấm Báo cáo mic, được dùng làm bằng chứng cho báo cáo và giữ 30 ngày.',
      },
      where: {
        h: '5. Dữ liệu được xử lý ở đâu',
        p1: 'Cloudflare: phân phối trang web, bảo vệ và mã hoá kết nối tới máy chủ game, kiểm tra chống bot (Turnstile) và truyền giọng nói (Realtime). Cloudflare xử lý địa chỉ IP và nhật ký truy cập để làm các việc này.',
        p2: 'Supabase: dịch vụ đăng nhập và cơ sở dữ liệu nơi lưu dữ liệu trò chơi.',
        p3: 'Supabase, Google và Cloudflare xử lý dữ liệu xác thực theo chính sách riêng của họ, và máy chủ của các dịch vụ này có thể đặt ở nước ngoài. Nhà cung cấp đăng nhập bên ngoài chỉ tham gia khi bạn chủ động chọn liên kết tài khoản.',
        p4: 'Máy chủ game do nhóm phát triển tự vận hành. Phông chữ và tệp trò chơi được tải từ chính trang này; trang không tải quảng cáo hay công cụ theo dõi của bên thứ ba.',
      },
      retention: {
        h: '6. Thời hạn lưu giữ',
        p1: 'Tài khoản, nhân vật, tiến độ và nội dung bạn tạo: tới khi yêu cầu xoá tài khoản được xử lý.',
        p2: 'Thời gian chơi theo ngày: 30 ngày. Tin nhắn nhóm chơi chung: 14 ngày. Chat thường: không lưu.',
        p3: 'Báo cáo vi phạm: bản chép ngữ cảnh của báo cáo đã xử lý bị xoá sau 30 ngày, và mọi bản chép bị xoá muộn nhất sau 90 ngày. Địa chỉ IP của người báo cáo bị xoá sau 30 ngày. Báo cáo bị bỏ qua bị xoá sau 90 ngày; phần thông tin còn lại của báo cáo đã xử lý hoặc còn mở bị xoá sau tối đa 365 ngày. Lịch sử xử lý vi phạm (nhắc nhở, tắt chat, khoá) được giữ cùng tài khoản.',
        p4: 'Góp ý, khảo sát, lỗi tự động, phiên dữ liệu chơi và bằng chứng mic kèm báo cáo: 30 ngày. Số liệu khởi động gộp: 180 ngày. Chống gian lận: dữ liệu thô 30 ngày, điểm nghi ngờ 180 ngày.',
        p5: 'Sau khi tài khoản bị xoá, một bản ghi ẩn danh và lịch sử xử lý vi phạm được giữ thêm 30 ngày rồi xoá hẳn; báo cáo còn mở và lệnh khoá còn hiệu lực được giữ tới khi kết thúc. Bản sao lưu kỹ thuật của nhà cung cấp cơ sở dữ liệu, nếu có, có thể còn chứa dữ liệu đã xoá thêm một thời gian trước khi tự hết hạn.',
      },
      device: {
        h: '7. Dữ liệu lưu trên máy bạn',
        p1: 'Trình duyệt lưu trong localStorage: mã thiết bị ngẫu nhiên (hp3d.device); phiên đăng nhập (hp3d.mp.v1, phocang.identity.v1); lựa chọn đồng ý và thông báo đã xem (hp3d.demoConsent.v1, hp3d.demoSeen.v1); lựa chọn về dữ liệu chơi (hp3d.playData.v2); trạng thái bước tuổi, yêu cầu xoá và giờ chơi (hp3d.ageGate, hp3d.delRequested, hp3d.playtimeOver); cấu hình đồ hoạ và âm thanh (hp3d.bootProfile.v1, hp3d.quality, hp3d.graphics.v1, hp.audio.v1); vị trí gần nhất của nhân vật (hp3d.lastPos); vai, tên và niên khóa tự khai ở trường (hp3d.nq.role.v1); cùng các khoá hp3d.* khác cho tuỳ chọn giao diện và tiến độ cục bộ.',
        p2: 'sessionStorage, tự xoá khi đóng thẻ: phocang.age16 (đã qua bước tuổi), hp3d.boots (đếm lần khởi động), hp3d.navIntent (điều hướng giữa các trang), phocang.linking (đang liên kết tài khoản).',
        p3: 'Trình duyệt cũng lưu tệp trò chơi trong bộ nhớ đệm, gồm cache Service Worker hpworld-heavy-v3, để tải lại nhanh hơn. Trò chơi không tự đặt cookie; bước kiểm tra chống bot của Cloudflare có thể dùng cookie kỹ thuật của riêng nó.',
        p4: 'Xoá dữ liệu trang trong cài đặt trình duyệt sẽ xoá hết các mục trên. Với khách chưa liên kết, việc đó cũng làm mất đường vào tài khoản. Trên máy dùng chung, người dùng sau có thể vào tài khoản của bạn nếu dữ liệu trang còn đó.',
      },
      rights: {
        h: '8. Quyền của bạn',
        p1: 'Bạn có quyền được biết, xem, sửa, nhận bản sao, yêu cầu xoá hoặc hạn chế xử lý dữ liệu của mình, rút lại đồng ý và khiếu nại.',
        p2: 'Xoá tài khoản: bấm Yêu cầu xoá tài khoản ở cuối bảng Người chơi quanh đây. Không cần email hay số điện thoại. Người vận hành xử lý từng yêu cầu; trong lúc chờ, bạn vẫn chơi bình thường. Khi xoá xong, biệt danh, nhân vật, nhóm tuổi, tiến độ, thời gian chơi, phiên đăng nhập và danh tính trên Supabase đều bị xoá, không khôi phục được.',
        p3: 'Để bảo vệ người chơi khác, báo cáo mà người khác đã gửi về tài khoản đó vẫn được giữ theo thời hạn ở mục 6. Trong các bản chép ngữ cảnh của báo cáo khác, những dòng bạn viết được thay bằng “[đã xoá]” và tên bạn được gỡ.',
        p4: 'Yêu cầu khác (xem, sửa, nhận bản sao, hạn chế xử lý), hoặc khi tài khoản bị cấm nên bạn không vào game được: gửi thư tới hotro@phocang.app và ghi biệt danh của bạn. Chúng mình có thể hỏi thêm vài chi tiết về tài khoản để chắc rằng yêu cầu đúng là của chủ tài khoản, rồi trả lời trong thời gian sớm nhất.',
        p5: 'Bạn có thể tắt việc ghi dữ liệu chơi bất cứ lúc nào trong Góp ý → Cài đặt dữ liệu. Rút lại đồng ý với việc xử lý cần thiết cho tài khoản đồng nghĩa với ngừng chơi và xoá tài khoản. Bạn cũng có quyền khiếu nại tới cơ quan nhà nước có thẩm quyền.',
      },
      minors: {
        h: '9. Người chơi 16–17 tuổi',
        p1: 'Trò chơi không dành cho người dưới 16 tuổi. Với người chơi 16–17 tuổi: tin nhắn riêng giữa người dưới 18 và người từ 18 tuổi chỉ dùng được câu soạn sẵn; mic với người ở gần không tự bật mà phải do bạn bật trong cài đặt; ở Trường THPT Ngô Quyền chỉ hiện tên gọi, không hiện họ tên đầy đủ.',
        p2: 'Cha mẹ hoặc người giám hộ có thể bấm Yêu cầu xoá tài khoản ngay trên máy của con, hoặc viết thư cho chúng mình. Nếu biết một tài khoản thuộc về người dưới 16 tuổi, chúng mình sẽ đóng tài khoản đó.',
      },
      security: {
        h: '10. Bảo mật',
        p1: 'Kết nối tới trang và tới máy chủ game được mã hoá. Mã phiên và mã khôi phục được lưu ở dạng băm; dữ liệu kiểm duyệt và chống gian lận chỉ quản trị viên xem được. Không hệ thống nào an toàn tuyệt đối: nếu có sự cố ảnh hưởng tới dữ liệu của bạn, chúng mình sẽ cố gắng thông báo sớm trong game hoặc trên trang đầu.',
        p2: 'Bạn cũng hãy tự bảo vệ mình: đừng chia sẻ mật khẩu, mã khôi phục, địa chỉ nhà hay thông tin nhạy cảm trong chat.',
      },
      basis: {
        h: '11. Cơ sở xử lý',
        p1: 'Việc tạo tài khoản và xử lý dữ liệu cần thiết dựa trên sự đồng ý chủ động của bạn khi bấm Chơi sau khi đã đọc hai trang Điều khoản và Quyền riêng tư; nếu từ chối, tài khoản không được tạo. Việc ghi dữ liệu chơi để phát triển ứng dụng (mục 2) nằm trong sự đồng ý đó; bạn có thể rút riêng phần này bất cứ lúc nào trong Góp ý → Cài đặt dữ liệu mà không ảnh hưởng tới việc chơi.',
        p2: 'Cách xử lý dữ liệu ở Phố Cảng được thiết kế theo các nguyên tắc của Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 và các văn bản hướng dẫn hiện hành: thu tối thiểu, đúng mục đích đã nêu, có thời hạn và xoá khi bạn yêu cầu. Đây là mô tả cách chúng mình làm, không phải chứng nhận của cơ quan nào.',
      },
      changes: {
        h: '12. Thay đổi',
        p1: 'Khi trang này thay đổi, ngày cập nhật ở đầu trang sẽ đổi theo. Nếu thêm mục đích xử lý mới hoặc bộ thu dữ liệu mới, chúng mình sẽ thông báo và xin lại đồng ý khi cần.',
      },
      contact: {
        h: '13. Liên hệ',
        p1: 'Nhóm phát triển Phố Cảng — hotro@phocang.app.',
      },
    },
  },
  en: {
    about: {
      a1: 'Welcome to Phố Cảng! Walk the streets, ride around, visit landmarks, try local jobs and meet people. The game is free and still being improved.',
      a2: 'Found a bug or have an idea? Use Feedback / Appeals in the game or write to hotro@phocang.app. Thank you for helping make this town a better place!',
    },
    terms: {
      intro: {
        h: '1. About Phố Cảng',
        p1: 'Phố Cảng is a 3D browser game that recreates the streets of Hải Phòng so you can walk around, try local jobs and meet other players. It is run by the Phố Cảng development team, a group of individuals working on a non-commercial community project. On this page, “we” and “the operator” mean that team.',
        p2: 'By creating an account and playing, you agree to these Terms and confirm that you have read the Privacy page. If you do not agree, please do not create an account. Playing also means you agree that the app records the play data described on the Privacy page in order to develop and improve the app; you can turn this part off at any time in Feedback → Data settings.',
      },
      who: {
        h: '2. Who can play',
        p1: 'Phố Cảng is for players aged 16 and over. You enter your birth year when you register so your age can be checked; if you are under 16, an account cannot be created. Please give your real age.',
        p2: 'If you are 16 or 17, let a parent or guardian know that you play. Some chat features are more limited for this age group; see the Privacy page.',
      },
      account: {
        h: '3. Accounts',
        p1: 'You can start right away as a guest and link Google later to keep your character when you change devices or clear your browser data. Linking keeps your progress. If Google already has another character, you choose which account to continue with; in-game money and items are never merged.',
        p2: 'An unlinked guest account lives only in the browser you are using: clearing site data or switching devices can lose it. Unlinked guests can use the ready-made quick phrases only and cannot use the microphone yet.',
        p3: 'Use your own account. Do not sell, buy or lend accounts, and do not use bots, cheating software or game bugs to gain an advantage.',
      },
      conduct: {
        h: '4. Behaviour in the city',
        p1: 'Respect everyone in chat and voice. No harassment, bullying, discrimination, threats, grooming or scams; no sexual, violent or unlawful content; no spam or advertising.',
        p2: 'Do not reveal other people’s personal information (real name, address, phone number, school or class, photos) without their consent, and keep your own private. Do not record or capture other people’s conversations in order to spread them.',
        p3: 'Nicknames and any displayed name must be appropriate: nothing obscene or insulting, and no impersonation of other people, teachers, a school, an authority or the game operator.',
        p4: 'Inside the campus of Ngô Quyền High School (THPT Ngô Quyền) you can declare a role (student, alumni or guest), a name and a cohort, which nearby players inside the campus can see. This is self-declared and not verified: use your own name and do not pretend to be someone else. Names are not held for review before they appear; clearly abusive names are refused automatically and the rest are moderated afterwards.',
      },
      moderation: {
        h: '5. Moderation and enforcement',
        p1: 'An automatic filter blocks or flags messages that look like violations. You can block a player, mute your own microphone and use Report in that player’s menu. Knowingly false reports are a violation too.',
        p2: 'The operator reviews reports and, depending on how serious the case is, may hide content or a displayed name, issue a warning, mute chat, remove microphone access, remove you from the session, or ban the account for a period or permanently. Accounts that disrupt chat or voice, or break the naming rules, may be banned without prior notice.',
        p3: 'About voice: the server does not record conversations, so enforcement relies on player reports. A reporter may choose to attach a short clip (about 30 seconds) as evidence; see the Privacy page.',
        p4: 'If you think a decision was a mistake, email hotro@phocang.app with your nickname, the time and what you would like reviewed. The operator will look again and reply by email. Never send passwords or recovery codes.',
      },
      anticheat: {
        h: '6. Anti-cheat',
        p1: 'To prevent cheating and keep the server safe, the server checks character actions and may record in-game position, server-verified actions and violations. Raw data is kept for 30 days and suspicion scores for 180 days; only administrators can view them. Behaviour files contain no IP address, chat or voice. A score is only a hint for a human administrator to review. The same rule applies to players under 18, and account deletion removes this data as well.',
      },
      health: {
        h: '7. Play time and health',
        p1: 'Phố Cảng has no daily play-time lock. The server counts your play time each day only to remind you to take a break after every 3 hours of play: stand up, move around, drink some water and rest your eyes. Please balance the game with school, work and sleep.',
      },
      noncommercial: {
        h: '8. Non-commercial',
        p1: 'Phố Cảng is a non-commercial project: it is free to play, with no real-money top-ups and no items sold for real money. In-game money and items have value only inside the game and cannot be exchanged for real money. Do not trade in-game money, items or accounts for real money.',
      },
      service: {
        h: '9. The service and your progress',
        p1: 'The game is still being developed. Features, content and balance may change; the server may be under maintenance, overloaded or paused without notice.',
        p2: 'We do our best to keep your progress across updates, but we do not promise that the game will always be available or that progress can never be lost. The game is provided free of charge, as it is.',
      },
      content: {
        h: '10. Content and copyright',
        p1: 'The code, artwork, models, audio, stories and original names of Phố Cảng were created by the development team or are used under licence. You may play for personal purposes; please do not copy, republish or commercially exploit them without written permission. The names of the city’s places and landmarks are real names and belong to no one in particular.',
        p2: 'You are responsible for what you write, say and post in the game: messages, board notes, displayed names and in-game photos. You agree that the game may show that content to other players within the relevant feature, and that the operator may remove content that breaks these Terms.',
      },
      changes: {
        h: '11. Changes to these Terms',
        p1: 'When these Terms change, the date at the top of the page changes with them. For important changes we will try to tell you in the game or on the front page. If you do not agree with a new version, you can stop playing and request deletion of your account.',
      },
      contact: {
        h: '12. Contact',
        p1: 'Questions, feedback, complaints or data requests: hotro@phocang.app. In the game you can use Feedback / Appeals and Report. You may also complain to the competent state authority.',
      },
    },
    privacy: {
      summary: {
        h: '1. Summary',
        p1: 'This page explains what data Phố Cảng collects, why, how long it is kept and what rights you have. The party that decides how data is processed is the Phố Cảng development team, a group of individuals running a non-commercial community project. Contact: hotro@phocang.app.',
        p2: 'In short: we collect only what the app needs to run, to keep players safe and to develop the app. Your birth year is not stored. The server does not record voice and ordinary chat is not stored; the narrow exceptions are set out in sections 3 and 4. Data is not sold and the site carries no advertising.',
      },
      collect: {
        h: '2. What is collected and why',
        p1: 'Registration: your nickname, character gender and the birth year you enter. The birth year is sent over an encrypted connection only to check that you are 16 or over; the server stores just an age band (16–17 or 18 and over). The server also stores the version of the terms you accepted and when.',
        p2: 'Sign-in: guests use Supabase anonymous Auth with a Turnstile bot check. Your browser keeps a random device identifier and session tokens; the server stores that device identifier and keeps session tokens in hashed form. Optional Google linking preserves the user id and progress: the game server keeps only a hash of the sign-in identifier and does not store your Google email or passwords. Supabase keeps the sign-in record of a linked account, which may include the email address of the account you linked.',
        p3: 'Game data: your character and appearance, in-game position, quest and job progress, in-game money and items, home, food stall, club, friends list and block list, friend invitations you used (with a hash to prevent duplicate invitations), settings, total play time and last visit. Used to save progress and run the features.',
        p4: 'Daily play time: the number of seconds you play each day, used to remind you to take a break after every 3 hours of play. There is no daily play-time limit.',
        p5: 'Things you create: notes on the Board of thanks and the “Our years at school” wall at Ngô Quyền High School, messages in a party you play with, and in-game photos you save to your profile or enter in a contest. Used to show them to other players within that feature.',
        p6: 'Chat and reports: messages pass through an automatic filter and are delivered to their recipients; the most recent lines stay temporarily in server memory, where the operator can view them for moderation. When someone files a report, or when the filter meets a serious signal, the server stores a short context copy (usually about 20 lines around that moment), the nicknames involved and the reporter’s IP address so the operator can review it.',
        p7: 'Anti-cheat and security: the server may record in-game position about every 2 seconds, server-verified actions and violations, in dedicated tables and private storage on Supabase. Raw data and position traces are kept for 30 days; derived features and suspicion scores for 180 days; only administrators can access them. Analysis uses a shortened identifier instead of the account; behaviour files contain no IP address, chat or voice. A score is only a hint for a human to review. The same rule applies to players under 18; an account deletion request deletes this data too.',
        p8: 'IP address: the server uses IP addresses in memory to rate-limit requests and prevent abuse. When you register, the server stores a hash of your IP address for that day to limit how many accounts can be created per day; it is used for that day only and cleared after the next day begins.',
        p9: 'Feedback and bug reports: what you write, optionally a game screenshot if you choose, in-game position, version, graphics tier, graphics card type and recent error logs. The end-of-session survey stores your rating and answers. Automatic error reports contain only the error message and version and are not tied to an account.',
        p10: 'Startup metrics: each time the game starts, the browser sends the graphics tier, GPU class, whether it is a first visit and the loading time. The server only adds to an aggregate daily counter and stores no account, IP address or exact time.',
        p11: 'Play data for developing the app (on by default, can be turned off): from the moment you press Play, the app records your character’s position every 15 seconds and job, quest, trade and stuck events so the development team can review play sessions, find bugs and improve the app. This is not screen recording and includes no chat or voice; the data is kept for 30 days, is not sold and is not used for advertising. You can turn it off at any time in Feedback → Data settings: recorded sessions are deleted, recording stops at once and you can keep playing as usual. Accounts created before 20 November 2026 keep the choice they already had.',
        p12: 'Push notifications (optional): if you turn notifications on, the server stores the delivery address issued by your browser; turning them off deletes it.',
      },
      notCollected: {
        h: '3. What is not collected',
        p1: 'Your date of birth and birth year are not stored; the server stores only an age band.',
        p2: 'An account needs no real name, phone number, address or identity document. The game does not use your real location: “position” on this page always means your character’s position in the game.',
        p3: 'Ordinary chat is not written to the database: street chat, direct messages, bench chat and home chat stay only temporarily in server memory to deliver messages and to provide context if a report is filed. The exception is party messages, which are kept for 14 days so members can read back.',
        p4: 'The server does not record voice (see section 4).',
        p5: 'The name and cohort you declare at Ngô Quyền High School are saved on your device. When you play online, the server keeps them only in the memory of your session, never writes them to the database, and removes them about 30 minutes after you leave the game. Nearby players inside the campus see a given name (students) or a full name (alumni, which you can turn off).',
        p6: 'Class photos taken at the school are rendered and saved on your own device; the server never receives them.',
      },
      voice: {
        h: '4. Microphone and voice',
        p1: 'The microphone needs browser permission and is turned on by you. Only linked accounts of players aged 16 or over, which have reached the required trust level and have had no moderation action in the last 7 days, can use it. Private calls are possible only between two players who have added each other as friends.',
        p2: 'Voice is carried through Cloudflare Realtime; other players do not receive your IP address. The game server only relays connection signalling and does not record audio.',
        p3: 'There is one case in which audio is stored, and only when a player chooses it: if someone turns on the option to keep about 30 seconds of nearby voice, their browser keeps the most recent clip in memory. It is sent to the server only when they press Report voice, is used as evidence for that report and is kept for 30 days.',
      },
      where: {
        h: '5. Where data is processed',
        p1: 'Cloudflare: delivers the website, protects and encrypts connections to the game server, runs the bot check (Turnstile) and carries voice (Realtime). Cloudflare processes IP addresses and access logs to do this.',
        p2: 'Supabase: the sign-in service and the database where game data is stored.',
        p3: 'Supabase, Google and Cloudflare process authentication data under their own policies, and their servers may be located outside Vietnam. An external sign-in provider is involved only if you choose to link an account.',
        p4: 'The game server is run by the development team. Fonts and game files are loaded from this site itself; the site loads no third-party advertising or tracking tools.',
      },
      retention: {
        h: '6. How long data is kept',
        p1: 'Account, character, progress and things you create: until your account deletion request has been processed.',
        p2: 'Daily play time: 30 days. Party messages: 14 days. Ordinary chat: not stored.',
        p3: 'Reports: the context copy of a resolved report is removed after 30 days, and every context copy within 90 days at the latest. The reporter’s IP address is removed after 30 days. Dismissed reports are deleted after 90 days; what remains of a resolved or still-open report is deleted within 365 days. Moderation history (warnings, mutes, bans) is kept with the account.',
        p4: 'Feedback, surveys, automatic error reports, play-data sessions and voice evidence attached to a report: 30 days. Aggregate startup metrics: 180 days. Anti-cheat: raw data 30 days, suspicion scores 180 days.',
        p5: 'After an account is deleted, an anonymous record and its moderation history are kept for a further 30 days and then removed for good; open reports and bans still in force are kept until they end. Technical backups made by the database provider, if any, may still contain deleted data for a while before they expire on their own.',
      },
      device: {
        h: '7. Data stored on your device',
        p1: 'Your browser keeps in localStorage: a random device identifier (hp3d.device); the sign-in session (hp3d.mp.v1, phocang.identity.v1); consent choices and notices already seen (hp3d.demoConsent.v1, hp3d.demoSeen.v1); your play-data choice (hp3d.playData.v2); the state of the age step, deletion request and play time (hp3d.ageGate, hp3d.delRequested, hp3d.playtimeOver); graphics and audio settings (hp3d.bootProfile.v1, hp3d.quality, hp3d.graphics.v1, hp.audio.v1); your character’s last position (hp3d.lastPos); the role, name and cohort you declared at the school (hp3d.nq.role.v1); and other hp3d.* keys for interface preferences and local progress.',
        p2: 'sessionStorage, cleared when the tab closes: phocang.age16 (age step passed), hp3d.boots (boot attempt counter), hp3d.navIntent (navigation between pages), phocang.linking (account linking in progress).',
        p3: 'Your browser also caches game files, including the hpworld-heavy-v3 Service Worker cache, so the game reloads faster. The game sets no cookies of its own; the Cloudflare bot check may use its own technical cookie.',
        p4: 'Clearing site data in your browser settings removes all of the above. For an unlinked guest, that also removes the way back into the account. On a shared device, the next person can enter your account if the site data is still there.',
      },
      rights: {
        h: '8. Your rights',
        p1: 'You have the right to be informed, to access, correct or receive a copy of your data, to request deletion or restriction of processing, to withdraw consent and to complain.',
        p2: 'Deleting your account: press Request account deletion at the bottom of the Players nearby panel. No email or phone number is needed. The operator handles each request; you can keep playing while it is pending. Once it is done, your nickname, character, age band, progress, play time, sign-in sessions and Supabase identity are deleted and cannot be restored.',
        p3: 'To protect other players, reports that others filed about the account are still kept for the periods in section 6. In the context copies of other reports, the lines you wrote are replaced with a “deleted” placeholder and your name is removed.',
        p4: 'Other requests (access, correction, a copy, restriction), or if your account is banned and you cannot enter the game: email hotro@phocang.app and include your nickname. We may ask a few details about the account to make sure the request comes from its owner, and will reply as soon as we can.',
        p5: 'You can turn play-data recording off at any time in Feedback → Data settings. Withdrawing consent to the processing an account needs means stopping play and deleting the account. You may also complain to the competent state authority.',
      },
      minors: {
        h: '9. Players aged 16–17',
        p1: 'The game is not for anyone under 16. For players aged 16–17: direct messages between a player under 18 and a player aged 18 or over are limited to ready-made phrases; nearby voice is not on by default and has to be enabled by you in settings; at Ngô Quyền High School only a given name is shown, never a full name.',
        p2: 'A parent or guardian can press Request account deletion on their child’s device, or write to us. If we learn that an account belongs to someone under 16, we will close it.',
      },
      security: {
        h: '10. Security',
        p1: 'Connections to the site and to the game server are encrypted. Session tokens and recovery codes are stored in hashed form; moderation and anti-cheat data can be viewed by administrators only. No system is perfectly secure: if an incident affects your data, we will try to tell you promptly in the game or on the front page.',
        p2: 'Please protect yourself too: never share passwords, recovery codes, your home address or sensitive information in chat.',
      },
      basis: {
        h: '11. Basis for processing',
        p1: 'Creating an account and the processing it needs are based on your active consent when you press Play after reading the Terms and Privacy pages; if you decline, no account is created. Recording play data to develop the app (section 2) is part of that consent; you can withdraw this part on its own at any time in Feedback → Data settings without affecting play.',
        p2: 'Data handling in Phố Cảng is designed around the principles of Vietnam’s Law on Personal Data Protection No. 91/2025/QH15 and its current implementing rules: collect the minimum, use it for the stated purpose, keep it for a limited time and delete it when you ask. This describes how we work; it is not a certification by any authority.',
      },
      changes: {
        h: '12. Changes',
        p1: 'When this page changes, the date at the top changes with it. If we add a new purpose or a new kind of data collection, we will tell you and ask for consent again where needed.',
      },
      contact: {
        h: '13. Contact',
        p1: 'The Phố Cảng development team — hotro@phocang.app.',
      },
    },
  },
};
// Section list for the page renderer, plus the flat paragraph list older callers read.
const sections = doc => Object.values(doc).map(({ h, ...rest }) => ({ h, p: Object.values(rest) }));
const flat = list => list.flatMap(section => [section.h, ...section.p]);
function build(language) {
  const legal = LEGAL[language], terms = sections(legal.terms), privacy = sections(legal.privacy);
  return { ...BASE[language], termsSections: terms, termsBody: flat(terms), privacySections: privacy, privacyBody: flat(privacy),
    aboutBody: Object.values(legal.about) };
}
export const COPY = Object.fromEntries(['vi', 'en'].map(language => [language, build(language)]));
