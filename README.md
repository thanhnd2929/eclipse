# Eclipse — The Endless Night · Starfall 3.1

Mở **index.html** trong trình duyệt máy tính sau khi giải nén. Giữ nguyên thư mục **js** và **styles** cùng cấp với index.html. Có thể chơi ngay bằng bản HTML độc lập. Cả hai cách đều chạy offline khi chơi một mình; chơi online cần Internet.

## Phím điều khiển

| Phím | Chức năng |
|---|---|
| WASD hoặc mũi tên | Di chuyển. Nhân vật tự đánh khi có mục tiêu trong tầm. |
| Space | Lướt theo hướng di chuyển và kích hoạt nội tại của class. |
| Q | Dùng chiêu cuối khi đầy năng lượng. |
| U | Bật hoặc tắt Auto Q. Nút nằm ngay dưới thanh Q. |
| T | Xem tier quái, lịch tiến hóa, buff đã chọn và toàn bộ boss đang sống. |
| Tab | Xem chỉ số, nội tại, chiêu cuối, cài đặt và cơ chế bản đồ. |
| Chuột phải vào vũ khí | Xem và thay đổi 5 ô Support. |
| 1, 2, 3 | Chọn thẻ. Mỗi 10 cấp cần chọn thêm một buff cho địch. |
| Esc | Đóng bảng hoặc tạm dừng. |

Auto Q mặc định tắt. Khi bật, chiêu sẽ tự kích hoạt lúc đầy năng lượng và có mục tiêu trong tầm. Vẫn dùng Q bằng tay được. Có thể đổi trong Cài đặt. Trình duyệt lưu lựa chọn cho những lần sau.

## Chơi online 2–6 người

1. Một người bấm **Chơi Online Cùng Đồng Đội → Tạo Phòng Mới** rồi gửi mã 6 số cho cả nhóm.
2. Những người khác mở game trên máy của mình, bấm **Chơi Online**, nhập mã và chọn nhân vật.
3. Chủ phòng bấm **Bắt Đầu Trận**. Người vào muộn vẫn tham gia được và nhận cấp gần bằng cả đội.

- Mỗi quái bị hạ đều cho EXP tất cả mọi người. Ai cũng tự chọn thẻ và Support của mình. Máu và số lượng quái tăng theo số người.
- Trận không dừng khi có người mở bảng. Người đang chọn thẻ hoặc tạm dừng sẽ đứng yên và miễn thương.
- Khi gục, đồng đội đứng cạnh 3 giây để cứu. Cả đội cùng gục thì trận kết thúc.
- Chủ phòng chọn buff cho địch. Chủ phòng thoát thì trận kết thúc, nên người có mạng và máy khỏe nhất nên làm chủ phòng.
- Cơ chế bản đồ và Arena Effect chạy riêng trên từng máy.
- Mọi người phải dùng cùng một bản game. Lượt chơi một mình đã lưu không bị ảnh hưởng.
- Các máy tìm nhau qua máy chủ công cộng miễn phí của PeerJS rồi truyền dữ liệu trực tiếp. Một số mạng công ty, trường học hoặc 4G có thể chặn kết nối này.

Để cả nhóm chơi bằng một đường link, đưa thư mục game lên dịch vụ lưu trữ web tĩnh bất kỳ. Tệp `index.html` phải nằm ở thư mục gốc. Không cần máy chủ riêng.

## Chín class Starfall

Vào **Chọn nhân vật → Starfall · 9 mới**. Thanh dưới máu của nhân vật thể hiện tài nguyên hoặc tiến độ nội tại. Trong màn hình Tab có mô tả chi tiết.

| Class | Cách tận dụng nội tại |
|---|---|
| Razor Dancer | Tích tối đa 5 Nguyệt ấn bằng song đao. Lướt khi đầy để phân thân chém 6 lần và hồi ngay 1 giây lướt. Q đánh 8 nhát và phóng hai vòng đao. |
| Thorn Seer | Hai totem tự tìm mục tiêu và bắn hạt độc. Khi lướt, trụ cũ nhất mọc lại gần điểm đáp và cả đội khai hỏa. Vũ khí cấp 4 có 3 trụ, cấp 12 có 4. Twin Summon thêm một trụ. Q gọi Cổ Thụ, trói quái thường quanh trụ và tăng tốc bắn trong 6 giây. |
| Sun Lancer | Ghim tối đa 5 ngọn giáo trong 8 giây. Di chuyển sang phía bên kia đàn quái rồi lướt hoặc dùng Q để thu giáo xuyên qua địch. |
| Starcaller | Mỗi thiên thạch trúng ít nhất một mục tiêu tích một tàn tinh. Cứ 3 lần trúng tạo một vùng hút rồi nổ. Q gọi 9 thiên thạch. |
| Tide Warden | Quét trúng 3 lần, sau đó lướt để chặn đạn và đóng băng quanh điểm đáp. Mọi lần lướt đều tạo khiên. |
| Hex Gunner | Giữ bắn liên tục để súng sáu nòng quay nhanh dần và tích nhiệt. Đủ 100 nhiệt sẽ vào Nòng Đỏ, bắn đạn nổ cháy trong 3,5 giây. Lướt để thả lựu đạn, nã shotgun và nạp 20 nhiệt. Q phóng 6 tên lửa rồi xả đạn sáu hướng trong 4 giây. |
| Raven Shinobi | Cứ 5 phi tiêu trúng mở một câu ngọc. Đủ 3 sẽ gọi Amaterasu, lửa đen bám mục tiêu nhiều máu nhất và nhảy sang con khác khi mục tiêu chết. Lướt hóa 6 con quạ và làm choáng quái. Q làm choáng diện rộng, châm lửa đen 8 mục tiêu và gọi hộ thần trong 5 giây. |
| Null Hunter | Áp sát để luân phiên katana, giáo xích và côn tam khúc. Mỗi đòn trúng tích một sát khí, tối đa 6. Lướt xuyên đàn quái để chém cả hàng, đầy sát khí thì hồi 60% thời gian lướt. Miễn nhiễm làm chậm. Q ám sát liên tục 4,5 giây rồi phóng giáo kết liễu. |
| Chronist | Lướt để đặt đồng hồ giữ tới 8 đạn địch. Sau 2,2 giây, đồng hồ phóng trả đạn kèm 3 mảnh thời gian. Mỗi 8 đòn trúng giảm nửa giây hồi lướt. |

## Kinh nghiệm và lưu trận

Cấp càng cao càng cần nhiều EXP. Nếu vượt nhanh nhịp dự kiến theo thời gian sinh tồn, thanh tiếp theo cần thêm EXP. Khi bắt đầu mỗi cấp, hệ thống chốt yêu cầu của thanh đó. Mốc không tăng trong khi đang tích và EXP dư luôn được chuyển sang cấp kế tiếp. Vào Tab để xem riêng hệ số thời gian và hệ số vượt nhịp.

Từ phút 10, mỗi đợt gọi 1 boss cộng 1 cho mỗi 20 cấp nhân vật. Số boss còn sống không có giới hạn. Dùng T để xem toàn bộ danh sách khi HUD thu gọn.

Lượt lưu dùng bộ nhớ cục bộ của trình duyệt. Đổi trình duyệt, hồ sơ hoặc tên và đường dẫn của tệp HTML có thể tạo vùng lưu riêng. Bản mới đọc được định dạng lưu 3.0 nếu cùng vùng lưu. Với lượt lưu cũ, thanh EXP đang tích tiếp tục theo mốc đã chốt. Công thức mới áp dụng từ cấp sau.

## Các tệp chính

- `js/config.js` chứa công thức EXP, cấu hình mặc định và lịch boss. Mục `SKILL_POWER` chỉnh sát thương và phạm vi chiêu, mục `MOVEMENT` chỉnh cảm giác di chuyển.
- `js/systems/ClassMechanics.js` xử lý trạng thái nội tại, chuỗi đòn, trụ, giáo ghim và đồng hồ.
- `js/core/ClassArt.js` và `js/core/SpellArt.js` vẽ các kỹ năng và hiệu ứng.
- `js/systems/StarfallCombat.js` và `js/systems/WeaponSystem.js` điều khiển vũ khí, đạn và va chạm.
- `js/engine/GameEngine.js` xử lý vòng lặp, lưu trận và Auto Q.
- `js/net/` xử lý phòng online, đồng bộ trận đấu và vẽ đồng đội. `js/ui/OnlineUI.js` là màn hình phòng chờ.
- Mở `tests/test_runner.html` để chạy 37 bài kiểm thử. Dùng F2 khi cần thử vũ khí, nạp Q hoặc tạo quái trong một lượt riêng.
