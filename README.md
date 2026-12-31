# Eclipse — The Endless Night · Starfall 3.2

Mở **index.html** trong trình duyệt máy tính sau khi giải nén. Giữ nguyên thư mục **js** và **styles** cùng cấp với index.html. Có thể chơi ngay bằng bản HTML độc lập. Cả hai cách đều chạy offline khi chơi một mình; chơi online cần Internet.

## Phím điều khiển

| Phím | Chức năng |
|---|---|
| WASD hoặc mũi tên | Di chuyển. Nhân vật tự đánh khi có mục tiêu trong tầm. |
| Space | Lướt theo hướng di chuyển và kích hoạt nội tại của class. |
| Q | Dùng chiêu cuối khi đầy năng lượng. |
| U | Bật hoặc tắt Auto Q. Nút nằm ngay dưới thanh Q. |
| T | Xem tier quái, lịch tiến hóa, buff đã quay và toàn bộ boss đang sống. |
| Tab | Xem chỉ số, nội tại, chiêu cuối, cài đặt và cơ chế bản đồ. |
| Chuột phải vào vũ khí | Xem và thay đổi 5 ô Support. |
| 1, 2, 3 | Chọn một thẻ thưởng. R để đổi thẻ nếu còn lượt. |
| Esc | Đóng bảng hoặc tạm dừng. |

Auto Q mặc định tắt. Khi bật, chiêu sẽ tự kích hoạt lúc đầy năng lượng và có mục tiêu trong tầm. Vẫn dùng Q bằng tay được. Có thể đổi trong Cài đặt. Trình duyệt lưu lựa chọn cho những lần sau.

## Chơi online: hợp tác 2–6 người, đấu nhau 2–12 người

1. Một người bấm **Hợp Tác Online** (hoặc **Đối Kháng**) **→ Tạo Phòng Mới** rồi gửi mã 6 số cho cả nhóm.
2. Những người khác mở game trên máy của mình, bấm **Hợp Tác Online** hoặc **Đối Kháng**, nhập mã và chọn nhân vật.
3. Chủ phòng bấm **Bắt Đầu Trận**. Người vào muộn vẫn tham gia được và nhận cấp gần bằng cả đội.

- Mỗi quái bị hạ đều cho EXP tất cả mọi người. Ai cũng tự chọn thẻ và Support của mình. Máu và số lượng quái tăng theo số người.
- Trận không dừng khi có người mở bảng. Người đang chọn thẻ hoặc tạm dừng sẽ đứng yên và miễn thương.
- Khi gục, đồng đội đứng cạnh 3 giây để cứu. Cả đội cùng gục thì trận kết thúc.
- Mỗi 10 cấp của chủ phòng, quái nhận ngay một buff ngẫu nhiên, không mở vòng quay để trận không bị ngắt. Chủ phòng thoát thì trận kết thúc, nên người có mạng và máy khỏe nhất nên làm chủ phòng.
- Cơ chế bản đồ và Arena Effect chạy riêng trên từng máy.
- Mọi người phải dùng cùng một bản game. Lượt chơi một mình đã lưu không bị ảnh hưởng.
- Các máy tìm nhau qua máy chủ công cộng miễn phí của PeerJS rồi truyền dữ liệu trực tiếp. Một số mạng công ty, trường học hoặc 4G có thể chặn kết nối này.

Để cả nhóm chơi bằng một đường link, đưa thư mục game lên dịch vụ lưu trữ web tĩnh bất kỳ. Tệp `index.html` phải nằm ở thư mục gốc. Không cần máy chủ riêng.

### Đối kháng 1 chọi 1

Nhìn ngang, hai người đánh nhau, thắng 2 trên 3 hiệp, mỗi hiệp 60 giây. Phòng nhận 2–12 người: hai người đấu, những người còn lại xem trực tiếp, ai thắng ở lại đấu tiếp với người kế. Phòng chỉ có hai người thì hết trận quay về phòng để đổi nhân vật.

| Phím | Tác dụng |
|---|---|
| A, D | Đi lùi, đi tới. |
| S | Giữ để đỡ. Đỡ nhiều quá sẽ vỡ đỡ và bị choáng. |
| K hoặc Space | Nhảy, bấm lần nữa trên không để nhảy tiếp. |
| L | Lướt. Đang bị đánh mà ô L sáng thì thế thân ra sau lưng đối thủ. |
| J | Đánh; bấm liên tiếp ra chuỗi 4 đòn. W+J hất tung, S+J quét chân. |
| U, W+U, S+U | Ba kỹ năng riêng của từng nhân vật. |
| I | Tuyệt chiêu, tốn 1 vạch năng lượng. |

Có thể dùng phím mũi tên với bàn phím số: 1 đánh, 2 nhảy, 3 lướt, 4 kỹ năng, 5 tuyệt chiêu. Trận chỉ gửi phím bấm qua mạng, khoảng 0,2 kB/s mỗi người.

### Đấu nhau nhìn từ trên xuống

Trong phòng chờ, chủ phòng chọn **Đấu điểm** hoặc **Sinh tử** rồi bấm **Bắt Đầu Đấu**. Phòng đấu nhau chứa 2–12 người. Phòng trên 6 người thì chủ phòng cần mạng và máy khỏe.

**Sinh tử:** mỗi người chỉ có một mạng, bắt đầu ở cấp 6 và lên cấp mỗi 15 giây. Bị loại thì chuyển sang xem người còn sống. Sân thu nhỏ từ giây 45 đến 2:30, sau đó mọi người mất máu nhanh dần. Người sống sót cuối cùng thắng. Ai vào phòng giữa trận thì xem tới trận sau.

**Đấu điểm:**

- Mỗi người tự đánh cho mình, không có quái hay Boss. Ai hạ đủ 10 mạng trước thì thắng. Hết 6 phút thì người nhiều mạng nhất thắng.
- Mọi người bắt đầu ở cấp 4 và cùng lên một cấp mỗi 18 giây. Đang chọn thẻ thì được miễn thương; sau 8 giây game tự chọn thẻ đầu tiên.
- Mở bảng tạm dừng hoặc bảng chỉ số thì vẫn bị đánh.
- Bị hạ thì hồi sinh sau 4 giây. Hạ được người khác thì hồi 35% máu và nạp 25% chiêu cuối.
- Sát thương được quy đổi riêng: đấu tay đôi tự động, 16 nhân vật thắng xấp xỉ 50%. Bị nhiều người vây thì mỗi người gây ít sát thương hơn. Hút máu và khiên bị giới hạn.
- Trận đấu nhau không tính vào kỷ lục sinh tồn.

## Giảm tải cho máy

Vào **Cài đặt → Chất lượng đồ họa**. Mức **Siêu nhẹ** dành cho máy yếu hoặc laptop chạy pin: khoảng 30 FPS, ít hiệu ứng và tối đa 240 quái. Mức mặc định là **Nhẹ**. Mục **Khung hình & tài nguyên** chỉnh riêng tốc độ khung hình.

## Nhân vật đã hoàn thành

1. Sống đủ 15 phút trong một lượt thường. Khi chạm 15:00, game thông báo đã đạt mốc. Nếu còn hồi sinh, tiếp tục chơi đến lần tử trận cuối. Lượt dùng Debug không tính vào kỷ lục.
2. Chọn **Mở khóa độc quyền** ở màn hình kết quả hoặc **Nhân vật đã hoàn thành** ở menu chính. Chọn chân dung của class vừa hoàn thành.
3. Mỗi class mở được 12 vũ khí và 24 nội tại riêng. Bấm **Mở khóa** cho từng món muốn đưa vào bộ thẻ của class đó. Không tốn tiền và chỉ cần hoàn thành một lần. Các class khác có thể xem trước bộ sưu tập của mình.
4. Món đầu được ghim tự động. Chọn **Ghim** để đổi hoặc **Bỏ ghim** để về cách quay thường. Thẻ ghim xuất hiện tại lần lên cấp đầu lượt sau khi chơi đúng class. Cần chọn thẻ đó nếu muốn trang bị. Vẫn có tối đa 5 vũ khí và 12 nội tại trong mỗi lượt.

16 class dùng chung 12 kiểu tấn công và 24 nhóm hiệu ứng nội tại. Trận online cũng được tính nếu tự mình sống đủ 15 phút kể từ lúc vào trận. Mỗi bộ có tên, màu, hiệu ứng vũ khí và chỉ số cộng theo class. Ví dụ, vũ khí của Razor Dancer đặt ấn lên địch, còn với Thorn Seer cứ 5 lần trúng sẽ đẩy nhanh nhịp bắn của các trụ gai.

## Vòng quay, thiên thạch và đạn nảy

- Ở cấp 10, 20, 30 và mỗi 10 cấp tiếp theo, vòng quay chọn ngẫu nhiên một buff cho quái rồi tự đóng. Khi chơi một mình, trận đấu tạm dừng lúc quay. Nếu tiếp tục lượt đã lưu, game giữ kết quả. Phím T mở lịch sử.
- **Sunstrike – Thiên Quang Phán Quyết** có thể xuất hiện trong bộ thẻ chung ngay từ lượt đầu. Tia sáng bám đầu địch đúng 2 giây theo đồng hồ chiến đấu rồi nổ. Mục tiêu chính chịu sát thương gấp đôi. Ưu tiên boss và Elite. Cấp vũ khí 8 khóa 2 địch và cấp 12 khóa 3 địch nếu có đủ mục tiêu.
- **Mưa Sao** của Starcaller hướng đến cụm quái còn sống. Nếu mất mục tiêu giữa đường, sao chuyển sang con khác. Khi hết địch, các thiên thạch còn lại của Q chờ tối đa 3 giây. Không có địch trong tầm thì Q giữ nguyên năng lượng.
- **Meteor Call** và **Astral Censer** nhận bổ trợ Projectile. Số lượng và tốc độ đạn tác động lên trận mưa sao. Xuyên, nảy, tách và quay về tác động lên mảnh vỡ sau va chạm.
- **Bẻ Góc** thêm 5 lần nảy. Đạn tìm mục tiêu mới trong bán kính 420, tăng 8% sát thương sau mỗi lần nảy. Kết hợp Phản Ứng Chuỗi và Dây Tiếp Địa để nâng số lần nảy và sát thương.
- Chuột phải vào vũ khí để xem số lần nảy cộng thêm hoặc số trụ trước và sau khi lắp hỗ trợ.

## Chín class Starfall

Vào **Chọn nhân vật → Starfall · 9 mới**. Thanh dưới máu của nhân vật thể hiện tài nguyên hoặc tiến độ nội tại. Trong màn hình Tab có mô tả chi tiết.

| Class | Cách tận dụng nội tại |
|---|---|
| Razor Dancer | Đao ném nhẹ đặt ấn 6 giây. Bấm Space khi địch có ấn ở gần để biến mất, nhảy chém chí mạng tối đa 5 mục tiêu rồi chém kết thúc. Đủ 5 ấn hoàn 1 giây hồi lướt. Q chém 8 nhát. Nội tại Nguyệt Ấn Nguyên Tố có thể xuất hiện ngay trong lượt thường, thêm ấn khi gây cháy, lạnh, đóng băng hoặc sốc. |
| Thorn Seer | Bắt đầu với 2 trụ. Thêm 1 trụ ở các cấp 3, 6, 9 và 12 theo cấp cao hơn giữa nhân vật và Trụ Gai Độc. Có thể đạt 9 trụ thường nhờ Song Sinh (+1) và Quần Thể Trụ (+2). Hai hỗ trợ cũng dùng được với tụ điện của Trụ Lôi Thạch. Lướt để dời trụ cũ nhất. Q gọi thêm Cổ Thụ tạm thời. |
| Sun Lancer | Ghim tối đa 5 ngọn giáo trong 8 giây. Di chuyển sang phía bên kia đàn quái rồi lướt hoặc dùng Q để thu giáo xuyên qua địch. |
| Starcaller | Mỗi thiên thạch trúng ít nhất một mục tiêu tích một tàn tinh. Cứ 3 lần trúng tạo một vùng hút rồi nổ. Q gọi 9 thiên thạch cơ bản, nhận hỗ trợ từ Lư Hương Tinh Tú. |
| Tide Warden | Quét trúng 3 lần, sau đó lướt để chặn đạn và đóng băng quanh điểm đáp. Mọi lần lướt đều tạo khiên. |
| Hex Gunner | Giữ bắn liên tục để súng sáu nòng quay nhanh dần và tích nhiệt. Đủ 100 nhiệt sẽ vào Nòng Đỏ, bắn đạn nổ cháy trong 3,5 giây. Lướt để thả lựu đạn, nã shotgun và nạp 20 nhiệt. Q phóng 6 tên lửa rồi xả đạn sáu hướng trong 4 giây. |
| Raven Shinobi | Cứ 5 phi tiêu trúng mở một câu ngọc. Đủ 3 sẽ gọi Amaterasu, lửa đen bám mục tiêu nhiều máu nhất và nhảy sang con khác khi mục tiêu chết. Lướt hóa 6 con quạ và làm choáng quái. Q làm choáng diện rộng, châm lửa đen 8 mục tiêu và gọi hộ thần trong 5 giây. |
| Null Hunter | Áp sát để luân phiên katana, giáo xích và côn tam khúc. Mỗi đòn trúng tích một sát khí, tối đa 6. Lướt xuyên đàn quái để chém cả hàng, đầy sát khí thì hồi 60% thời gian lướt. Miễn nhiễm làm chậm. Q ám sát liên tục 4,5 giây rồi phóng giáo kết liễu. |
| A Hòn Heno | Bắn tiền trúng địch để làm đầy két, két đầy thì đánh đau hơn 60%. Lướt vào giữa đám đông để rải sạch tiền: nổ lớn, bắn xu và tạo khiên. Q gọi mưa thỏi vàng. |
| Chronist | Lướt để đặt đồng hồ giữ tới 8 đạn địch. Sau 2,2 giây, đồng hồ phóng trả đạn kèm 3 mảnh thời gian. Mỗi 8 đòn trúng giảm nửa giây hồi lướt. |

## Kinh nghiệm và lưu trận

Cấp càng cao càng cần nhiều EXP. Nếu vượt nhanh nhịp dự kiến theo thời gian sinh tồn, thanh tiếp theo cần thêm EXP. Khi bắt đầu mỗi cấp, hệ thống chốt yêu cầu của thanh đó. Mốc không tăng trong khi đang tích và EXP dư luôn được chuyển sang cấp kế tiếp. Vào Tab để xem riêng hệ số thời gian và hệ số vượt nhịp.

Từ phút 10, mỗi đợt gọi 1 boss cộng 1 cho mỗi 20 cấp nhân vật. Số boss còn sống không có giới hạn. Dùng T để xem toàn bộ danh sách khi HUD thu gọn.

Tiến độ được lưu cục bộ trong hồ sơ trình duyệt. Đổi trình duyệt, đổi tên hoặc di chuyển bản HTML có thể tạo vùng lưu riêng. Nếu nâng từ 3.1, hãy sao lưu tệp cũ trước rồi dùng đúng tên và vị trí cũ trong cùng hồ sơ. Khi đọc được dữ liệu cũ, bản 3.2 tự ghi nhận các class từng đạt ít nhất 15 phút. Chế độ riêng tư hoặc chặn lưu trữ có thể làm mất tiến độ khi đóng cửa sổ.

## Hiệu năng

Giữ lịch sinh quái và mốc tối đa theo cài đặt đồ họa. Mức thấp, vừa, cao và siêu cao lần lượt là 240, 380, 540 và 760. Khi cảnh đông, hệ thống giảm chi tiết phụ, giới hạn số hiệu ứng trang trí chồng lấp và điều chỉnh độ phân giải vẽ. Có thể bật hiện FPS để xem đồng thời số quái. Nếu máy vẫn chậm, thử giảm hiệu ứng và tắt số sát thương trước khi hạ mức đồ họa.

## Các tệp chính

- `js/config.js` chứa công thức EXP, cấu hình mặc định và lịch boss. Mục `SKILL_POWER` chỉnh sát thương và phạm vi chiêu, mục `MOVEMENT` chỉnh cảm giác di chuyển.
- `js/systems/ClassMechanics.js` xử lý trạng thái nội tại, chuỗi đòn, trụ, giáo ghim và đồng hồ.
- `js/core/ClassArt.js` và `js/core/SpellArt.js` vẽ các kỹ năng và hiệu ứng.
- `js/systems/StarfallCombat.js` và `js/systems/WeaponSystem.js` điều khiển vũ khí, đạn và va chạm.
- `js/engine/GameEngine.js` xử lý vòng lặp, lưu trận và Auto Q.
- `js/fight/` là chế độ đối kháng nhìn ngang 1 chọi 1: `FightData` (bộ chiêu, hệ số cân bằng), `FightSim` (luật, thuần tính toán và giống hệt nhau ở mọi máy), `FightNet` (chỉ gửi phím bấm, tính lại khi đoán sai), `FightArt`/`FightView` (vẽ), `FightArena` (vòng lặp, lượt đấu thắng ở lại).
- `js/net/` xử lý phòng online, đồng bộ trận đấu và vẽ đồng đội. `js/net/Duel.js` là chế độ đấu nhau và bảng cân bằng sát thương, `js/net/DuelWire.js` là gói tin nén của chế độ này. `js/ui/OnlineUI.js` là màn hình phòng chờ.
- `js/systems/SkyCombat.js` xử lý chọn mục tiêu, thời gian rơi, mảnh vỡ và Sunstrike.
- `js/data/legacies.js` khai báo bộ sưu tập. `js/systems/LegacyCombat.js` xử lý chiến đấu và `js/ui/Hall.js` quản lý giao diện mở khóa.

## Đóng gói và kiểm thử

Mở `tests/test_runner.html` để chạy 52 bài kiểm thử trong trình duyệt. Nhấn F2 trong game nếu muốn thử vũ khí hoặc tạo quái ở một lượt riêng. Chạy `python build.py` từ thư mục mã nguồn để tạo lại bản HTML độc lập. Việc chơi game chỉ cần trình duyệt.

Có thêm bộ kiểm thử mô phỏng chạy bằng Node.js với Canvas phần mềm. Cài thư viện trong thư mục mã nguồn nếu muốn chạy các bài này.

```sh
npm install --no-save @napi-rs/canvas@0.1.100
node tests/node/game32.cjs
node tests/node/combat32.cjs
node tests/node/unlock32.cjs
node tests/node/stress32.cjs
node tests/node/hot32.cjs 6
```

Bài cuối dùng 540 mục tiêu máu cao, 5 vũ khí cấp 12, 501 bước mô phỏng và vẽ một khung sau mỗi 6 bước. Hai nhóm số đầu là thời gian tính toán và dựng hình, tính bằng mili giây theo thứ tự trung bình, trung vị, phân vị 95 và phân vị 99. Bài thử chạy bằng CPU, không đo FPS trên trình duyệt sử dụng GPU.
