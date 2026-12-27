/* 繁中／越文語系。
 * 固定介面文字在正式 Renderer 渲染後翻譯；資料名稱沿用 nameVi，空白時維持中文。
 */
const fyhLocalization = (() => {

  const LANGUAGE_KEY = "fyh.language";
  const VI = "vi-VN";
  const ZH = "zh-TW";
  let language = localStorage.getItem(LANGUAGE_KEY) === VI ? VI : ZH;
  let labelsLoaded = false;
  let labels = { groups: [], departments: [], members: [], shifts: [], leaves: [], roles: [], mealProducts: [] };
  let applying = false;

  const fixedVi = new Map(Object.entries({
    "首頁": "Trang chủ",
    "打卡": "Chấm công",
    "手機定位權限未開啟，請允許瀏覽器定位後再打卡": "Chưa cấp quyền vị trí. Vui lòng cho phép trình duyệt truy cập vị trí rồi chấm công lại",
    "手機定位逾時，請到空曠處或重新開啟定位後再打卡": "Hết thời gian xác định vị trí. Hãy ra chỗ thoáng hoặc bật lại định vị rồi thử lại",
    "手機無法取得 GPS 定位，請確認定位服務已開啟": "Không lấy được vị trí GPS. Hãy kiểm tra dịch vụ định vị",
    "手機瀏覽器無法使用定位，請開啟定位服務或改用支援定位的瀏覽器": "Trình duyệt điện thoại không thể dùng định vị. Hãy bật định vị hoặc dùng trình duyệt khác",
    "手機沒有提供 GPS 定位，請允許瀏覽器定位後再打卡": "Điện thoại không cung cấp vị trí GPS. Hãy cho phép trình duyệt truy cập vị trí rồi thử lại",
    "所屬群組已啟用打卡的單位尚未設定經緯度": "Các bộ phận cho phép chấm công trong nhóm chưa cài đặt tọa độ GPS",
    "所屬群組目前沒有啟用打卡的單位，請洽管理員確認打卡設定": "Nhóm của bạn không có bộ phận được phép chấm công. Hãy liên hệ quản trị viên",
    "所屬群組尚未設定可打卡單位的固定對外 IP，請洽管理員": "Nhóm chưa cài đặt địa chỉ IP công cộng cố định để chấm công. Hãy liên hệ quản trị viên",
    "目前網路的對外 IP 不符合允許打卡的單位設定，請連接公司網路或洽管理員": "IP công cộng của mạng hiện tại không được phép chấm công. Hãy dùng mạng công ty hoặc liên hệ quản trị viên",
    "無法辨識目前連線的對外 IP，請檢查網路後重試": "Không xác định được IP công cộng hiện tại. Hãy kiểm tra mạng rồi thử lại",
    "無法連線到打卡服務，請檢查網路後重試": "Không kết nối được dịch vụ chấm công. Hãy kiểm tra mạng rồi thử lại",
    "登入狀態已失效，請重新登入": "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại",
    "打卡請求過於頻繁，請稍後再試": "Yêu cầu chấm công quá thường xuyên. Hãy thử lại sau",
    "無法取得失敗原因，請重新嘗試或洽管理員": "Không xác định được nguyên nhân thất bại. Hãy thử lại hoặc liên hệ quản trị viên",
    "打卡服務未接受本次打卡": "Dịch vụ không chấp nhận lần chấm công này",
    "帳號不在有效任職期間或尚未設定群組，無法打卡": "Tài khoản không còn trong thời gian làm việc hợp lệ hoặc chưa được gán nhóm",
    "只能在今天的紀錄列打卡": "Chỉ có thể chấm công ở dòng hôm nay",
    "請先登入": "Vui lòng đăng nhập trước",
    "訂餐": "Đặt cơm",
    "紀錄": "Lịch sử",
    "簽到簿": "Sổ chấm công",
    "附檔": "Tệp đính kèm",
    "附檔管理": "Quản lý tệp",
    "上傳附件": "Tải tệp lên",
    "附件儲存用量": "Dung lượng tệp",
    "拍照": "Chụp ảnh",
    "整批刪除": "Xóa hàng loạt",
    "關閉": "Đóng",
    "提示": "Thông báo",
    "檔案": "Tệp",
    "大小": "Dung lượng",
    "存檔": "Lưu",
    "選擇檔案（可多選）": "Chọn tệp (có thể chọn nhiều)",
    "說明（選填）": "Mô tả (không bắt buộc)",
    "也可以將檔案拖曳至此": "Hoặc kéo thả tệp vào đây",
    "尚未選擇檔案": "Chưa chọn tệp",
    "移除": "Gỡ bỏ",
    "沒有檔案": "Không có tệp",
    "沒有附件": "Không có tệp đính kèm",
    "剩餘": "Còn lại",
    "全選本頁": "Chọn tất cả trên trang",
    "查看／下載": "Xem / tải xuống",
    "查看附件": "Xem tệp đính kèm",
    "上傳檔案": "Tải tệp lên",
    "載入中...": "Đang tải...",
    "請先選擇檔案": "Vui lòng chọn tệp trước",
    "請勾選檔案": "Vui lòng đánh dấu chọn tệp",
    "格式不支援": "Định dạng không được hỗ trợ",
    "檔案必須介於 1 B 至 10 MB": "Dung lượng tệp phải từ 1 B đến 10 MB",
    "每次最多五個檔案": "Tối đa 5 tệp mỗi lần",
    "以下檔案未加入：": "Không thể thêm các tệp sau: ",
    "該日期已審核或不能修改": "Ngày này đã được duyệt hoặc không thể chỉnh sửa",
    "附件清單載入失敗": "Không tải được danh sách tệp",
    "無法讀取附件": "Không thể tải tệp đính kèm",
    "附件已刪除": "Đã xóa tệp đính kèm",
    "未知錯誤": "Lỗi không xác định",
    "請重新整理頁面": "Vui lòng tải lại trang",
    "附件已送出，更新附檔欄失敗：": "Tệp đã được gửi nhưng không thể cập nhật cột tệp đính kèm: ",
    "返回附檔": "Quay lại danh sách tệp",
    "此帳號目前無法使用附件功能": "Tài khoản này hiện không thể sử dụng chức năng tệp đính kèm",
    "人員識別碼錯誤": "Mã định danh nhân viên không hợp lệ",
    "無法存取此人員的附件": "Không thể truy cập tệp đính kèm của nhân viên này",
    "沒有該群組的附件權限": "Không có quyền truy cập tệp đính kèm của nhóm này",
    "沒有簽到審核權限": "Không có quyền duyệt chấm công",
    "該日期已審核，不能修改附件": "Ngày này đã được duyệt, không thể sửa tệp đính kèm",
    "附件識別碼錯誤": "Mã định danh tệp đính kèm không hợp lệ",
    "附件不存在或已刪除": "Tệp đính kèm không tồn tại hoặc đã bị xóa",
    "日期範圍不正確": "Khoảng ngày không hợp lệ",
    "沒有該人員的附件權限": "Không có quyền xem tệp đính kèm của nhân viên này",
    "上傳日期無效": "Ngày tải lên không hợp lệ",
    "不支援此檔案類型或檔案超過 10 MB": "Loại tệp không được hỗ trợ hoặc dung lượng vượt quá 10 MB",
    "只能編輯自己的附件": "Chỉ có thể sửa tệp đính kèm của chính mình",
    "說明文字太長": "Nội dung mô tả quá dài",
    "沒有刪除權限": "Không có quyền xóa",
    "刪除失敗": "Xóa thất bại",
    "附件日期不正確": "Ngày của tệp đính kèm không hợp lệ",
    "不支援的附件操作": "Thao tác với tệp đính kèm không được hỗ trợ",
    "附件操作失敗": "Thao tác với tệp đính kèm thất bại",
    "班表": "Lịch ca",
    "登入": "Đăng nhập",
    "登出": "Đăng xuất",
    "修改密碼": "Đổi mật khẩu",
    "語言": "Ngôn ngữ",
    "設定": "Cài đặt",
    "排班": "Xếp ca",
    "匯出": "Xuất",
    "匯入": "Nhập",
    "功能": "Chức năng",
    "藍色": "Xanh dương",
    "深藍": "Xanh đậm",
    "海軍藍": "Xanh navy",
    "鋼藍": "Xanh thép",
    "綠色": "Xanh lá",
    "墨綠": "Xanh lá đậm",
    "青綠": "Xanh ngọc",
    "森林綠": "Xanh rừng",
    "紅色": "Đỏ",
    "深紅": "Đỏ đậm",
    "磚紅": "Đỏ gạch",
    "橘紅": "Đỏ cam",
    "橙色": "Cam",
    "土橘": "Cam đất",
    "琥珀": "Hổ phách",
    "草綠": "Xanh cỏ",
    "紫色": "Tím",
    "深紫": "Tím đậm",
    "莓紫": "Tím mâm xôi",
    "灰紫": "Tím xám",
    "粉紅": "Hồng",
    "薄荷": "Xanh bạc hà",
    "石灰": "Xanh chanh",
    "目前沒有符合範圍的班別": "Không có ca phù hợp",
    "可將人員拖曳到此單位": "Kéo nhân viên vào bộ phận này",
    "目前沒有所屬人員": "Chưa có nhân viên",
    "雙擊修改人員": "Nhấp đúp để sửa nhân viên",
    "休息1": "Nghỉ 1",
    "休息2": "Nghỉ 2",
    "目前還沒有資料": "Chưa có dữ liệu",
    "休息1開始": "Bắt đầu nghỉ 1",
    "休息1結束": "Kết thúc nghỉ 1",
    "休息2開始": "Bắt đầu nghỉ 2",
    "休息2結束": "Kết thúc nghỉ 2",
    "拖曳人員到這裡": "Kéo nhân viên vào đây",
    "目前還沒有單位": "Chưa có bộ phận",
    "打卡地點地址": "Địa chỉ chấm công",
    "例如 25.033964": "VD: 25.033964",
    "例如 121.564468": "VD: 121.564468",
    "可用逗號或空白分隔多組 IP": "Tách các IP bằng dấu phẩy hoặc dấu cách",
    "目前還沒有人員": "Chưa có nhân viên",
    "沒有符合篩選條件的人員": "Không có nhân viên phù hợp",
    "讀取人員資料中…": "Đang tải nhân viên…",
    "此功能": "Chức năng này",
    "開啟功能": "Mở chức năng",
    "請輸入工號": "Nhập mã NV",
    "密碼": "Mật khẩu",
    "請輸入密碼": "Nhập mật khẩu",
    "新密碼": "Mật khẩu mới",
    "請輸入新密碼": "Nhập mật khẩu mới",
    "確認新密碼": "Xác nhận mật khẩu",
    "請再次輸入新密碼": "Nhập lại mật khẩu mới",
    "帳號選單": "Menu tài khoản",
    "訂餐頁分頁": "Tab đặt cơm",
    "訂餐統計": "Thống kê đặt cơm",
    "商品": "Sản phẩm",
    "此品項備註": "Ghi chú món",
    "儲存訂餐": "Lưu đơn cơm",
    "目前沒有可訂購的商品": "Không có món để đặt",
    "簽到簿分頁": "Tab sổ công",
    "沒有訂餐資料": "Không có đơn cơm",
    "訂餐日數": "Số ngày đặt cơm",
    "金額": "Số tiền",
    "自付額": "Tự trả",
    "報表內容": "Nội dung báo cáo",
    "明細": "Chi tiết",
    "總數量": "Tổng số lượng",
    "總金額": "Tổng tiền",
    "截止時間": "Hạn chót",
    "尚無商品": "Chưa có sản phẩm",
    "編輯簽到紀錄": "Sửa chấm công",
    "上班地點": "Nơi vào ca",
    "下班地點": "Nơi tan ca",
    "本次異動原因": "Lý do sửa",
    "選填，會保存於修改歷程": "Không bắt buộc; lưu vào lịch sử sửa",
    "每個備註請用換行分隔": "Mỗi ghi chú một dòng",
    "每行一個常用備註": "Mỗi dòng một ghi chú",
    "時間": "Thời gian",
    "時數": "Số giờ",
    "簽到審核列印預覽": "Xem trước bản in duyệt công",
    "讀取中，請稍候...": "Đang tải...",
    "休假明細": "Chi tiết nghỉ",
    "開始時間": "Giờ bắt đầu",
    "結束時間": "Giờ kết thúc",
    "原因內容": "Lý do",
    "請輸入原因": "Nhập lý do",
    "修改加班": "Sửa tăng ca",
    "加班開始": "Bắt đầu tăng ca",
    "加班結束": "Kết thúc tăng ca",
    "檢查範圍": "Phạm vi kiểm tra",
    "檢查結果": "Kết quả",
    "檢查說明": "Giải thích",
    "目前檢查畫面顯示的 8 週，每 7 天為一週。": "Kiểm tra 8 tuần đang hiển thị, mỗi tuần 7 ngày.",
    "到職日或離職日落在該週時，每週例假／休息日檢查會略過，改檢查「未在職日＋例假＋休息日」是否至少 2 天。": "Nếu ngày vào làm hoặc nghỉ việc nằm trong tuần, bỏ qua kiểm tra ngày nghỉ hằng tuần; thay vào đó kiểm tra tổng số ngày không làm việc, ngày nghỉ cố định và ngày nghỉ có ít nhất 2 ngày hay không.",
    "這版只檢查系統內已標記的「例假 0036」；空白未排班不自動視為例假。": "Chỉ kiểm tra ngày nghỉ cố định 0036 đã đánh dấu; ô lịch trống không tự động tính là ngày nghỉ.",
    "檢查完成": "Đã kiểm tra",
    "目前依系統標記，顯示的 8 週未發現例假缺漏。": "Theo dữ liệu đã đánh dấu, không thiếu ngày nghỉ cố định trong 8 tuần hiển thị.",
    "人員管理": "Quản lý NV",
    "啟用班表編輯": "Bật sửa lịch",
    "編輯中，點擊切回檢視": "Đang sửa, nhấn để xem",
    "班表操作歷程": "Lịch sử sửa lịch",
    "加班設定": "Cài đặt tăng ca",
    "班表檢視": "Xem lịch",
    "班表顯示範圍": "Phạm vi lịch",
    "排班預覽操作": "Thao tác xem trước",
    "沒有管理目前群組班表的權限": "Không có quyền quản lý lịch nhóm này",
    "至少選擇 2 位人員": "Chọn ít nhất 2 nhân viên",
    "限額必須大於等於 1，且小於選取人數": "Giới hạn phải từ 1 và nhỏ hơn số người đã chọn",
    "請先啟用班表編輯": "Bật sửa lịch trước",
    "請確認自動補班期間": "Kiểm tra kỳ bổ ca tự động",
    "自動補班預覽沒有需要套用的變更": "Không có thay đổi bổ ca để áp dụng",
    "已取消自動補班預覽": "Đã hủy xem trước bổ ca",
    "請確認自動排班期間": "Kiểm tra kỳ xếp ca tự động",
    "目前沒有自動排班預覽": "Chưa có bản xem trước xếp ca",
    "自動排班預覽沒有需要套用的變更": "Không có thay đổi xếp ca để áp dụng",
    "已套用自動排班預覽": "Đã áp dụng xếp ca",
    "已取消自動排班預覽": "Đã hủy xem trước xếp ca",
    "請填寫完整的上班時間和下班時間": "Vui lòng nhập đầy đủ giờ vào và giờ ra.",
    "請填寫完整的上班時間": "Vui lòng nhập đầy đủ giờ vào.",
    "請填寫完整的下班時間": "Vui lòng nhập đầy đủ giờ ra.",
    "上班時間必須早於下班時間": "Giờ vào phải trước giờ ra",
    "請選擇適用單位": "Chọn bộ phận áp dụng",
    "休息1開始時間必須早於結束時間": "Giờ bắt đầu nghỉ 1 phải trước giờ kết thúc",
    "休息2開始時間必須早於結束時間": "Giờ bắt đầu nghỉ 2 phải trước giờ kết thúc",
    "目前班表沒有可使用的群組": "Không có nhóm khả dụng",
    "開始日期必須早於結束日期": "Ngày bắt đầu phải trước ngày kết thúc",
    "緯度必須介於 -90 到 90": "Vĩ độ phải từ -90 đến 90",
    "經度必須介於 -180 到 180": "Kinh độ phải từ -180 đến 180",
    "這個單位還有人員，請先將人員移轉到其他單位後再刪除。": "Bộ phận còn nhân viên; hãy chuyển họ sang bộ phận khác trước khi xóa.",
    "沒有權限開啟人員設定": "Không có quyền mở cài đặt nhân viên",
    "沒有權限刪除此帳號": "Không có quyền xóa tài khoản này",
    "未輸入目前密碼，已取消刪除": "Chưa nhập mật khẩu hiện tại; đã hủy xóa",
    "只有管理員可以重設管理員密碼": "Chỉ quản trị viên được đặt lại mật khẩu quản trị viên",
    "沒有班表管理權限": "Không có quyền quản lý lịch",
    "請填寫群組代碼與群組名稱": "Nhập mã và tên nhóm",
    "角色排序儲存中...": "Đang lưu thứ tự vai trò...",
    "角色排序已儲存": "Đã lưu thứ tự vai trò",
    "請填寫角色名稱": "Nhập tên vai trò",
    "封存日期範圍不正確": "Kỳ lưu trữ không hợp lệ",
    "沒有權限修改此帳號": "Không có quyền sửa tài khoản này",
    "到職日必須早於離職日": "Ngày vào làm phải trước ngày nghỉ việc",
    "請填寫人員編號與姓名": "Nhập mã NV và họ tên",
    "請選擇所屬群組": "Chọn nhóm",
    "請選擇所屬單位": "Chọn bộ phận",
    "密碼至少需要 4 碼": "Mật khẩu phải có ít nhất 4 ký tự",
    "兩次輸入的密碼不一致": "Hai mật khẩu không khớp",
    "密碼已修改": "Đã đổi mật khẩu",
    "請選擇正確的開始日期與結束日期": "Chọn ngày bắt đầu và kết thúc hợp lệ",
    "列印結束日期不可超過班表公開日期": "Ngày kết thúc in không được sau ngày công bố lịch",
    "簽到紀錄已異動，請重新載入": "Dữ liệu chấm công đã thay đổi. Vui lòng tải lại trang.",
    "儲存簽到資料失敗": "Không thể lưu dữ liệu chấm công",
    "簽到資料已更新，狀態已回到未審": "Đã cập nhật chấm công, chuyển về chưa duyệt",
    "常用備註已儲存": "Đã lưu ghi chú",
    "請先勾選簽到紀錄": "Chọn bản ghi chấm công trước",
    "請確認特殊出勤匯出的開始日期及結束日期": "Kiểm tra kỳ xuất chấm công đặc biệt",
    "正在準備特殊出勤資料...": "Đang chuẩn bị dữ liệu công đặc biệt...",
    "所選期間沒有可匯出的特殊出勤班別": "Không có ca đặc biệt để xuất trong kỳ",
    "簽到審核資料仍在載入中": "Đang tải dữ liệu duyệt công",
    "匯出簽到簿失敗：": "Lỗi xuất sổ công:",
    "正在準備加班資料...": "Đang chuẩn bị dữ liệu tăng ca...",
    "所選期間沒有可匯出的加班資料": "Không có dữ liệu tăng ca trong kỳ",
    "今日訂餐已取消": "Đã hủy đơn cơm hôm nay",
    "品項已刪除": "Đã xóa món",
    "訂餐設定已儲存": "Đã lưu cài đặt cơm",
    "目前篩選條件沒有可列印資料": "Không có dữ liệu phù hợp để in",
    "開始時間必須早於結束時間": "Giờ bắt đầu phải trước giờ kết thúc",
    "請確認加班資料": "Kiểm tra dữ liệu tăng ca",
    "加班開始時間必須早於加班結束時間": "Giờ bắt đầu tăng ca phải trước giờ kết thúc",
    "例休檢查模組尚未載入": "Chưa tải chức năng kiểm tra ngày nghỉ",
    "正在準備匯出資料...": "Đang chuẩn bị dữ liệu xuất...",
    "匯出失敗：不支援的設定類型": "Lỗi xuất: loại cài đặt không được hỗ trợ",
    "匯入失敗：不支援的設定類型": "Lỗi nhập: loại cài đặt không được hỗ trợ",
    "沒有匯出權限": "Không có quyền xuất",
    "目前沒有可匯出的上班日資料": "Không có ngày công để xuất",
    "請選擇開始日期與結束日期": "Chọn từ ngày và đến ngày",
    "開始日期必須早於或等於結束日期": "Ngày bắt đầu không được sau ngày kết thúc",
    "目前沒有可匯出的訂餐資料": "Không có dữ liệu đặt cơm để xuất",
    "班別": "Ca làm",
    "假別": "Loại nghỉ",
    "加班": "Tăng ca",
    "例休檢查": "Kiểm tra ngày nghỉ",
    "權限設定": "Phân quyền",
    "群組設定": "Cài đặt nhóm",
    "修改群組": "Sửa nhóm",
    "新增群組": "Thêm nhóm",
    "週期設定": "Cài đặt chu kỳ",
    "班表封存": "Lưu trữ lịch",
    "排班條件": "Điều kiện xếp ca",
    "公開日期": "Ngày công bố",
    "公開截止日期": "Công bố đến ngày",
    "請選擇公開截止日期": "Vui lòng chọn ngày cuối được công bố",
    "班表尚未公開": "Lịch chưa được công bố",
    "沒有「班表管理」權限的人，只能查看公開截止日期及之前的班表。": "Người không có quyền quản lý lịch chỉ xem được lịch đến hết ngày công bố.",
    "修改排班條件": "Sửa điều kiện xếp ca",
    "新增排班條件": "Thêm điều kiện xếp ca",
    "封存班表": "Lịch đã lưu trữ",
    "自動排班期間": "Kỳ xếp ca tự động",
    "自動補班期間": "Kỳ bổ ca tự động",
    "產生預覽": "Tạo bản xem trước",
    "預覽列印": "Xem trước khi in",
    "條件類型": "Loại điều kiện",
    "限額": "Giới hạn",
    "同班限制": "Giới hạn cùng ca",
    "同休限制": "Giới hạn cùng nghỉ",
    "目前未生效": "Chưa có hiệu lực",
    "目前還沒有排班條件": "Hiện chưa có điều kiện xếp ca",
    "請選擇人員": "Chọn nhân viên",
    "日期範圍": "Khoảng ngày",
    "封存時間": "Thời gian lưu trữ",
    "封存人員": "Người lưu trữ",
    "人員數": "Số nhân viên",
    "資料筆數": "Số bản ghi",
    "封存": "Lưu trữ",
    "解除封存": "Bỏ lưu trữ",
    "尚無封存班表": "Chưa có lịch đã lưu trữ",
    "群組－單位": "Nhóm－Bộ phận",
    "沒有班表資料": "Không có dữ liệu lịch làm việc",
    "班表查看": "Xem lịch",
    "班表管理": "Quản lý lịch",
    "八週起算日": "Đầu chu kỳ 8 tuần",
    "每週起算日": "Đầu tuần",
    "每月起算日": "Đầu tháng",
    "說明": "Giải thích",
    "星期日": "Chủ nhật",
    "星期一": "Thứ hai",
    "星期二": "Thứ ba",
    "星期三": "Thứ tư",
    "星期四": "Thứ năm",
    "星期五": "Thứ sáu",
    "星期六": "Thứ bảy",
    "週日": "Chủ nhật",
    "週一": "Thứ hai",
    "週二": "Thứ ba",
    "週三": "Thứ tư",
    "週四": "Thứ năm",
    "週五": "Thứ sáu",
    "週六": "Thứ bảy",
    "重設密碼為 000000": "Đặt lại mật khẩu thành 000000",
    "密碼至少需要 6 個字元。": "Mật khẩu phải có ít nhất 6 ký tự.",
    "同步人員資料失敗：密碼至少需要 6 個字元。": "Đồng bộ dữ liệu nhân viên thất bại: Mật khẩu phải có ít nhất 6 ký tự.",
    "重設密碼失敗：密碼至少需要 6 個字元。": "Đặt lại mật khẩu thất bại: Mật khẩu phải có ít nhất 6 ký tự.",
    "自動排班預覽": "Xem trước xếp ca tự động",
    "自動補班預覽": "Xem trước bổ ca",
    "套用預覽": "Áp dụng",
    "取消預覽": "Hủy xem trước",
    "匯出上班日": "Xuất ngày công",
    "統計上班日": "Thống kê ngày công",
    "統計人數": "Thống kê nhân sự",
    "排班日數": "Số ngày được xếp ca",
    "年份": "Năm",
    "月份": "Tháng",
    "匯出 Excel": "Xuất Excel",
    "目前沒有符合條件的人員": "Hiện không có nhân viên phù hợp",
    "依每月起算日當天的到職日、離職日，統計目前群組在職人員。": "Thống kê nhân viên đang làm việc trong nhóm vào ngày bắt đầu tháng, theo ngày vào làm và nghỉ việc.",
    "請選擇有效的年份與月份": "Chọn năm và tháng hợp lệ",
    "群組已變更，請重新統計": "Nhóm đã thay đổi, hãy thống kê lại",
    "正在準備統計資料...": "Đang chuẩn bị dữ liệu thống kê...",
    "匯出休例假": "Xuất ngày nghỉ",
    "匯出請假": "Xuất phép",
    "匯出加班": "Xuất tăng ca",
    "特殊出勤": "Chấm công đặc biệt",
    "匯出簽到簿": "Xuất sổ công",
    "列印簽到簿": "In sổ công",
    "正在準備簽到簿資料...": "Đang chuẩn bị dữ liệu sổ chấm công...",
    "目前篩選條件沒有可匯出的簽到簿資料": "Không có dữ liệu sổ chấm công phù hợp để xuất",
    "列印班表": "In lịch",
    "匯出班表": "Xuất lịch",
    "匯出班表期間": "Kỳ xuất lịch",
    "匯出上班日期間": "Kỳ xuất ngày công",
    "匯出休例假期間": "Kỳ xuất ngày nghỉ",
    "匯出請假期間": "Kỳ xuất phép",
    "匯出加班期間": "Kỳ xuất tăng ca",
    "依每月起算日當天的到職日、離職日，統計所有可查看群組的在職人員。": "Thống kê nhân viên đang làm việc trong tất cả các nhóm có quyền xem, căn cứ vào ngày vào làm và ngày nghỉ việc tại ngày bắt đầu tháng.",
    "班表預設顯示今天所在的八週週期；週期由八週起算日往前後每 56 天推算。": "Lịch mặc định hiển thị chu kỳ 8 tuần chứa ngày hôm nay; mỗi chu kỳ cách ngày bắt đầu chu kỳ 8 tuần một bội số của 56 ngày.",
    "只補月薪人員完全空白的班表格，班別使用人員設定中的第一個排班班別；日薪人員及已有班別、假別或加班的格子不變。": "Chỉ bổ sung vào ô lịch hoàn toàn trống của nhân viên hưởng lương tháng, sử dụng ca đầu tiên trong cài đặt nhân viên; không thay đổi ô của nhân viên hưởng lương ngày hoặc ô đã có ca, loại nghỉ hay tăng ca.",
    "目前沒有符合範圍的人員": "Hiện không có nhân viên trong phạm vi đã chọn",
    "目前沒有可選人員": "Hiện không có nhân viên để chọn",
    "此期間班表已封存": "Lịch trong khoảng thời gian này đã được lưu trữ",
    "班表列印預覽": "Xem trước bản in",
    "列印": "In",
    "返回": "Quay lại",
    "方向": "Hướng",
    "每頁人數": "Số người mỗi trang",
    "每頁日數": "Số ngày mỗi trang",
    "每頁筆數": "Số bản ghi mỗi trang",
    "自動": "Tự động",
    "直式": "Dọc",
    "橫式": "Ngang",
    "前八週": "8 tuần trước",
    "前一週": "Tuần trước",
    "後一週": "Tuần sau",
    "後八週": "8 tuần sau",
    "人員檢視": "Theo nhân viên",
    "人員檢視-統計欄": "Theo NV + thống kê",
    "班別檢視": "Theo ca",
    "單位": "Bộ phận",
    "人員": "Nhân viên",
    "員工": "Nhân viên",
    "統計": "Thống kê",
    "姓名": "Họ tên",
    "工號": "Mã nhân viên",
    "開始日期": "Từ ngày",
    "結束日期": "Đến ngày",
    "到職日": "Ngày vào làm",
    "離職日": "Ngày nghỉ việc",
    "狀態": "Trạng thái",
    "操作": "Thao tác",
    "編輯": "Sửa",
    "刪除": "Xóa",
    "新增": "Thêm",
    "儲存": "Lưu",
    "儲存修改": "Lưu thay đổi",
    "取消": "Hủy",
    "確認": "Xác nhận",
    "全部": "Tất cả",
    "全部顯示": "Hiển thị tất cả",
    "全部群組": "Tất cả nhóm",
    "全部人員": "Tất cả NV",
    "全部單位": "Tất cả bộ phận",
    "未指定": "Chưa chỉ định",
    "未設定": "Chưa cài đặt",
    "啟用": "Bật",
    "停用": "Tắt",
    "是": "Có",
    "否": "Không",
    "月薪": "Lương tháng",
    "日薪": "Lương ngày",
    "計薪方式": "Cách tính lương",
    "例假星期": "Ngày nghỉ cố định",
    "所屬群組": "Nhóm",
    "所屬單位": "Bộ phận",
    "排班班別": "Ca có thể xếp",
    "群組": "Nhóm",
    "群組名稱": "Tên nhóm",
    "群組代碼": "Mã nhóm",
    "單位名稱": "Tên bộ phận",
    "越文名稱": "Tên tiếng Việt",
    "所屬人員": "Nhân viên thuộc bộ phận",
    "預覽": "Xem trước",
    "底色": "Màu nền",
    "字色": "Màu chữ",
    "自動字色": "Màu chữ tự động",
    "假別代碼": "Mã loại nghỉ",
    "適用單位": "Bộ phận áp dụng",
    "需求人數": "Số người cần",
    "排班人員": "Nhân viên xếp ca",
    "時段": "Khung giờ",
    "需填時間": "Yêu cầu nhập giờ",
    "需填原因": "Yêu cầu lý do",
    "角色名稱": "Tên vai trò",
    "適用群組": "Nhóm áp dụng",
    "權限項目": "Quyền hạn",
    "共用權限": "Quyền dùng chung",
    "群組權限": "Quyền theo nhóm",
    "權限": "Quyền",
    "在職": "Đang làm việc",
    "離職": "Đã nghỉ việc",
    "名稱": "Tên",
    "上班時間": "Giờ vào",
    "下班時間": "Giờ ra",
    "查看": "Xem",
    "管理": "Quản lý",
    "修改單位": "Sửa bộ phận",
    "新增單位": "Thêm bộ phận",
    "修改人員": "Sửa nhân viên",
    "新增人員": "Thêm nhân viên",
    "修改班別": "Sửa ca",
    "新增班別": "Thêm ca",
    "修改假別": "Sửa loại nghỉ",
    "新增假別": "Thêm loại nghỉ",
    "修改角色": "Sửa vai trò",
    "新增角色": "Thêm vai trò",
    "不顯示於班表": "Không hiển thị trên lịch",
    "請輸入單位名稱": "Nhập tên bộ phận",
    "請輸入班別": "Nhập tên ca",
    "請輸入名稱": "Nhập tên",
    "輸入姓名": "Nhập họ tên",
    "可留空": "Có thể để trống",
    "可留空；越文模式會顯示中文": "Có thể để trống; nếu trống sẽ hiển thị tiếng Trung",
    "可否訂餐": "Cho phép đặt cơm",
    "不顯示": "Không hiển thị",
    "可否打卡": "Cho phép chấm công",
    "是否啟用打卡": "Bật chấm công",
    "地址": "Địa chỉ",
    "緯度": "Vĩ độ",
    "經度": "Kinh độ",
    "固定對外 IP": "IP công cộng cố định",
    "人員設定": "Cài đặt nhân viên",
    "單位設定": "Cài đặt bộ phận",
    "班別設定": "Cài đặt ca",
    "假別設定": "Cài đặt loại nghỉ",
    "訂餐管理": "Quản lý đặt cơm",
    "訂餐設定": "Cài đặt đặt cơm",
    "品項": "Món",
    "價格": "Giá",
    "公司補助（元）": "Trợ cấp công ty (NT$)",
    "新增商品": "Thêm món",
    "儲存設定": "Lưu cài đặt",
    "今日訂餐": "Đặt cơm hôm nay",
    "數量": "Số lượng",
    "單價": "Đơn giá",
    "小計": "Thành tiền",
    "備註": "Ghi chú",
    "常用備註": "Ghi chú thường dùng",
    "個人記錄": "Lịch sử cá nhân",
    "簽到審核": "Duyệt công",
    "日期": "Ngày",
    "圖示": "Biểu tượng",
    "打卡時間": "Giờ chấm công",
    "上班時數": "Giờ làm",
    "加班時數": "Giờ tăng ca",
    "填寫加班時數時，備註為必填": "Khi nhập giờ tăng ca, bắt buộc phải ghi chú",
    "異常": "Bất thường",
    "審核": "Duyệt",
    "未審": "Chưa duyệt",
    "已審": "Đã duyệt",
    "批次審核": "Duyệt hàng loạt",
    "批次退回": "Trả lại hàng loạt",
    "設為未審": "Đặt thành chưa duyệt",
    "設為已審": "Đặt thành đã duyệt",
    "歷程": "Lịch sử",
    "簽到修改歷程": "Lịch sử chỉnh sửa chấm công",
    "異動類型": "Loại thay đổi",
    "變更內容": "Nội dung thay đổi",
    "操作人": "Người thao tác",
    "原因": "Lý do",
    "沒有歷程": "Không có lịch sử",
    "刪除歷程": "Xóa lịch sử",
    "刪除簽到歷程失敗": "Không thể xóa lịch sử chấm công",
    "確定刪除此筆簽到修改歷程？刪除後無法復原。": "Bạn có chắc muốn xóa mục lịch sử này? Không thể khôi phục.",
    "歷程紀錄不存在或已刪除": "Mục lịch sử không tồn tại hoặc đã bị xóa",
    "找不到簽到紀錄": "Không tìm thấy bản ghi chấm công",
    "缺少簽到或歷程識別碼": "Thiếu mã bản ghi chấm công hoặc lịch sử",
    "上班": "Vào ca",
    "下班": "Tan ca",
    "上班打卡": "Chấm công vào ca",
    "下班打卡": "Chấm công tan ca",
    "上一頁": "Trang trước",
    "下一頁": "Trang sau",
    "讀取中…": "Đang tải…",
    "載入中…": "Đang tải…",
    "沒有資料": "Không có dữ liệu",
    "正常": "Bình thường",
    "使用者": "Người dùng",
    "拖曳排序": "Kéo để sắp xếp",
    "返回首頁": "Về trang chủ",
    "上一步（Ctrl+Z）": "Hoàn tác (Ctrl+Z)",
    "下一步（Ctrl+Y）": "Làm lại (Ctrl+Y)",
    "收合工具列": "Thu gọn thanh công cụ"
  }));

  function normalizeLabelRows(value) {
    return Array.isArray(value) ? value.map((row) => ({ id: String(row?.id || ""), nameVi: String(row?.nameVi || "").trim() })) : [];
  }

  function setLabels(payload) {
    labels = {
      groups: normalizeLabelRows(payload?.groups),
      departments: normalizeLabelRows(payload?.departments),
      members: normalizeLabelRows(payload?.members),
      shifts: normalizeLabelRows(payload?.shifts),
      leaves: normalizeLabelRows(payload?.leaves),
      roles: normalizeLabelRows(payload?.roles),
      mealProducts: normalizeLabelRows(payload?.mealProducts)
    };
    labelsLoaded = true;
  }

  function labelMap(category) {
    return new Map((labels[category] || []).map((row) => [row.id, row.nameVi]));
  }

  function applyLabels(items, category) {
    const byId = labelMap(category);
    return Array.isArray(items) ? items.map((item) => ({ ...item, nameVi: byId.get(String(item?.id || "")) || item?.nameVi || "" })) : items;
  }

  function mergeGlobalLabels() {
    try {
      if (typeof state !== "undefined" && state) {
        state.departments = applyLabels(state.departments, "departments");
        state.members = applyLabels(state.members, "members");
        state.shifts = applyLabels(state.shifts, "shifts");
        state.leaves = applyLabels(state.leaves, "leaves");
      }
      if (typeof groupFeatureState !== "undefined" && groupFeatureState?.bundle) {
        groupFeatureState.bundle.groups = applyLabels(groupFeatureState.bundle.groups, "groups");
        groupFeatureState.bundle.roles = applyLabels(groupFeatureState.bundle.roles, "roles");
      }
      if (typeof recordsState !== "undefined" && recordsState?.mealAdmin?.products) {
        recordsState.mealAdmin.products = applyLabels(recordsState.mealAdmin.products, "mealProducts");
      }
      if (typeof mealOrderState !== "undefined" && mealOrderState?.status?.products) {
        mealOrderState.status.products = applyLabels(mealOrderState.status.products, "mealProducts");
      }
    } catch (error) {
      console.warn("套用越文名稱失敗", error);
    }
  }

  let labelRefreshPromise = null;

  function isAuthenticated() {
    return Boolean(window.schedulerApi?.getAuthContext?.()?.authenticated);
  }

  async function refreshLabels() {
    if (!isAuthenticated() || typeof window.schedulerApi?.getVietnameseLabels !== "function") return labels;
    if (labelRefreshPromise) return labelRefreshPromise;
    labelRefreshPromise = Promise.resolve(window.schedulerApi.getVietnameseLabels())
      .then((payload) => {
        setLabels(payload || {});
        mergeGlobalLabels();
        return labels;
      })
      .finally(() => { labelRefreshPromise = null; });
    return labelRefreshPromise;
  }

  function upsertCachedLabel(category, id, nameVi) {
    if (!id) return;
    const rows = labels[category] || [];
    const index = rows.findIndex((row) => row.id === id);
    const next = { id, nameVi: String(nameVi || "").trim() };
    if (index >= 0) rows[index] = next;
    else rows.push(next);
  }

  async function saveLabel(entity, category, id, value) {
    const normalizedId = String(id || "").trim();
    if (!normalizedId || typeof window.schedulerApi?.saveVietnameseLabel !== "function") return;
    await window.schedulerApi.saveVietnameseLabel(entity, normalizedId, String(value || "").trim());
    upsertCachedLabel(category, normalizedId, value);
    mergeGlobalLabels();
  }

  function entityTranslationMap() {
    const map = new Map();
    const add = (items) => (items || []).forEach((item) => {
      const zh = String(item?.name || item?.full_name || "").trim();
      const vi = String(item?.nameVi || "").trim();
      if (zh && vi) map.set(zh, vi);
    });
    try {
      if (typeof groupFeatureState !== "undefined") { add(groupFeatureState.bundle?.groups); add(groupFeatureState.bundle?.roles); }
      if (typeof state !== "undefined") {
        add(state.departments); add(state.members); add(state.shifts); add(state.leaves);
      }
      if (typeof recordsState !== "undefined") add(recordsState.mealAdmin?.products);
      if (typeof mealOrderState !== "undefined") add(mealOrderState.status?.products);
    } catch {}
    return map;
  }

  function normalizeAuthErrorText(text) {
    return String(text || "")
      .replace(/Password should be at least 6 characters\.?/gi, "密碼至少需要 6 個字元。");
  }

  function translateDynamic(text, entityMap) {
    const numberedMember = text.match(/^人員 (\d+)$/);
    if (numberedMember) return `Nhân viên ${numberedMember[1]}`;
    const complianceCount = text.match(/^(缺漏|待確認)：(\d+) 筆$/);
    if (complianceCount) return `${complianceCount[1] === "缺漏" ? "Thiếu" : "Cần xác nhận"}: ${complianceCount[2]}`;
    const failure = text.match(/^(匯出|匯入|統計|匯出班表|載入列印班表|匯出簽到簿)失敗：\s*(.+)$/);
    if (failure) {
      const actions = { "匯出": "Xuất", "匯入": "Nhập", "統計": "Thống kê", "匯出班表": "Xuất lịch", "載入列印班表": "Tải lịch in", "匯出簽到簿": "Xuất sổ công" };
      return `${actions[failure[1]]} thất bại: ${fixedVi.get(failure[2]) || failure[2]}`;
    }
    const punchFailure = text.match(/^(上班|下班)打卡失敗：(.+)$/);
    if (punchFailure) {
      const prefix = punchFailure[1] === "上班" ? "Chấm công vào ca" : "Chấm công tan ca";
      const reason = punchFailure[2].split("；")
        .map((part) => fixedVi.get(part) || translateDynamic(part, entityMap) || part)
        .join("; ");
      return prefix + " thất bại: " + reason;
    }
    const distanceFailure = text.match(/^目前距離最近可打卡單位約 (\d+) 公尺，需在 (\d+) 公尺內$/);
    if (distanceFailure) {
      return "Cách bộ phận chấm công gần nhất khoảng " + distanceFailure[1]
        + " m; yêu cầu trong phạm vi " + distanceFailure[2] + " m";
    }
    const punchRefresh = text.match(/^(上班|下班)打卡已完成，但畫面更新失敗，請重新整理確認紀錄$/);
    if (punchRefresh) {
      return "Đã chấm công " + (punchRefresh[1] === "上班" ? "vào ca" : "tan ca")
        + " nhưng không cập nhật được màn hình. Hãy tải lại trang để kiểm tra";
    }
    // 附件各頁的日期、檔名及進度狀態，統一由語系模組翻譯。
    const attTitle = text.match(/^(上傳附件|附檔)｜(\d{4}-\d{2}-\d{2})$/);
    if (attTitle) return `${attTitle[1] === "上傳附件" ? "Tải tệp lên" : "Tệp đính kèm"} | ${attTitle[2]}`;
    const attDesc = text.match(/^(.+)的說明$/);
    if (attDesc) return `Mô tả của ${attDesc[1]}`;
    const attProgress = text.match(/^正在上傳 (\d+) \/ (\d+)：(.+)$/);
    if (attProgress) return `Đang tải lên ${attProgress[1]} / ${attProgress[2]}: ${attProgress[3]}`;
    const attUploaded = text.match(/^已成功上傳 (\d+) 個附件$/);
    if (attUploaded) return `Đã tải lên thành công ${attUploaded[1]} tệp`;
    const attInterrupted = text.match(/^已成功 (\d+) 個，上傳中斷：(.+)$/);
    if (attInterrupted) return `Đã tải lên ${attInterrupted[1]} tệp; quá trình tải lên bị gián đoạn: ${attInterrupted[2]}`;
    const attEditError = text.match(/^已儲存 (\d+) 個附件說明；以下 (\d+) 個失敗，請重試：(.+)$/);
    if (attEditError) return `Đã lưu mô tả của ${attEditError[1]} tệp; ${attEditError[2]} tệp sau không thành công, vui lòng thử lại: ${attEditError[3]}`;
    const attDeleteConfirm = text.match(/^確定要刪除 (\d+) 個檔案（(.+)）嗎？此操作無法復原。$/);
    if (attDeleteConfirm) return `Bạn có chắc muốn xóa ${attDeleteConfirm[1]} tệp (${attDeleteConfirm[2]}) không? Thao tác này không thể hoàn tác.`;
    const attDeleteError = text.match(/^有 (\d+) 個刪除失敗：(.+)$/);
    if (attDeleteError) return `Không thể xóa ${attDeleteError[1]} tệp: ${attDeleteError[2]}`;
    const statisticsSummary = text.match(/^(統計日期：)?(\d{4}-\d{2}-\d{2}(?: ～ \d{4}-\d{2}-\d{2})?)；人員數：(\d+)$/);
    if (statisticsSummary) return `${statisticsSummary[1] ? "Ngày thống kê: " : ""}${statisticsSummary[2]}; Số nhân viên: ${statisticsSummary[3]}`;
    const resetConfirm = text.match(/^確定要將 (.+) 的密碼重設為 000000 嗎？$/);
    if (resetConfirm) return `Bạn có chắc muốn đặt lại mật khẩu của ${resetConfirm[1]} thành 000000 không?`;
    const resetSuccess = text.match(/^(.+) 的密碼已重設為 000000$/);
    if (resetSuccess) return `Mật khẩu của ${resetSuccess[1]} đã được đặt lại thành 000000`;
    const conditionTitle = text.match(/^排班條件－(.+)$/);
    if (conditionTitle) return `Điều kiện xếp ca－${entityMap.get(conditionTitle[1]) || conditionTitle[1]}`;
    const archiveTitle = text.match(/^(.+)封存班表$/);
    if (archiveTitle) return `${entityMap.get(archiveTitle[1]) || archiveTitle[1]}－Lịch đã lưu trữ`;
    const monthDay = text.match(/^(\d{1,2})\s*日$/);
    if (monthDay) return `Ngày ${Number(monthDay[1])}`;
    const month = text.match(/^(\d{4})\s*年\s*(\d{1,2})\s*月$/);
    if (month) return `Tháng ${Number(month[2])} năm ${month[1]}`;
    const page = text.match(/^共\s*(\d+)\s*筆，第\s*(\d+)\s*\/\s*(\d+)\s*頁$/);
    if (page) return `Tổng ${page[1]} mục, trang ${page[2]} / ${page[3]}`;
    const total = text.match(/^目前合計\s*(\d+)\s*份，\$(.+)$/);
    if (total) return `Tổng hiện tại ${total[1]} phần, $${total[2]}`;
    return "";
  }

  function translateText(text, entityMap) {
    const normalizedText = normalizeAuthErrorText(text);
    const trimmed = normalizedText.trim();
    if (!trimmed) return normalizedText;
    if (language !== VI) return normalizedText;
    const translated = fixedVi.get(trimmed) || entityMap.get(trimmed) || translateDynamic(trimmed, entityMap);
    if (!translated) return normalizedText;
    const leading = normalizedText.match(/^\s*/)?.[0] || "";
    const trailing = normalizedText.match(/\s*$/)?.[0] || "";
    return `${leading}${translated}${trailing}`;
  }

  function translateDom(root = document.body) {
    if (!root || applying) return;
    applying = true;
    try {
      const entities = entityTranslationMap();
      const viTextValues = new Set([...fixedVi.values(), ...entities.values()]
        .map((value) => String(value || "").trim())
        .filter(Boolean));
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      nodes.forEach((node) => {
        const parent = node.parentElement;
        if (!parent || ["SCRIPT", "STYLE", "TEXTAREA"].includes(parent.tagName)) return;
        const before = node.nodeValue || "";
        const next = translateText(before, entities);
        if (next !== before) {
          node.nodeValue = next;
          if (language === VI) parent.classList.add("fyh-vi-text");
        } else if (language === VI && viTextValues.has(String(before).trim())) {
          parent.classList.add("fyh-vi-text");
        }
      });
      root.querySelectorAll?.("[title], [aria-label], [placeholder]").forEach((element) => {
        ["title", "aria-label", "placeholder"].forEach((attribute) => {
          const value = element.getAttribute(attribute);
          if (!value) return;
          const next = translateText(value, entities).trim();
          if (next !== value) {
            element.setAttribute(attribute, next);
            if (language === VI && attribute === "placeholder") element.classList.add("fyh-vi-placeholder");
          }
        });
      });
      document.documentElement.lang = language === VI ? "vi" : "zh-TW";
    } finally {
      applying = false;
    }
  }

  function renderLanguageControl() {
    return `<div class="fyh-language-switch"><select id="fyhLanguageSelect" aria-label="語言"><option value="${ZH}" ${language === ZH ? "selected" : ""}>繁體中文</option><option value="${VI}" ${language === VI ? "selected" : ""}>Tiếng Việt</option></select></div>`;
  }

  function setLanguage(value) {
    localStorage.setItem(LANGUAGE_KEY, value === VI ? VI : ZH);
    window.location.reload();
  }

  function prepareData() {
    if (labelsLoaded) mergeGlobalLabels();
  }

  function refresh(root = document.body) {
    prepareData();
    if (isAuthenticated() && !labelsLoaded && !labelRefreshPromise) {
      refreshLabels()
        .then(() => queueMicrotask(() => refresh(document.body)))
        .catch((error) => console.warn("讀取越文名稱失敗", error));
    }
    translateDom(root);
  }

  return {
    get language() { return language; },
    isVietnamese: () => language === VI,
    displayName(item) {
      const vi = String(item?.nameVi || "").trim();
      return language === VI && vi ? vi : String(item?.name || "");
    },
    refreshLabels,
    saveLabel,
    translate: (message) => translateText(String(message ?? ""), entityTranslationMap()),
    refresh,
    prepareData,
    renderLanguageControl,
    setLanguage
  };
})();

window.fyhI18n = {
  get language() { return fyhLocalization.language; },
  isVietnamese: fyhLocalization.isVietnamese,
  displayName: fyhLocalization.displayName,
  refreshLabels: fyhLocalization.refreshLabels,
  saveLabel: fyhLocalization.saveLabel,
  translate: fyhLocalization.translate,
  refresh: fyhLocalization.refresh
};

function prepareLocalizationData() {
  fyhLocalization.prepareData();
}

function refreshLocalization(root = document.body) {
  fyhLocalization.refresh(root);
}

function renderLanguageControl() {
  return fyhLocalization.renderLanguageControl();
}

function setApplicationLanguage(value) {
  fyhLocalization.setLanguage(value);
}
