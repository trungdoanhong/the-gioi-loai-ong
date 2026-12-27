# Thế giới loài ong

Vườn ong 3D cho bé khoảng 5 tuổi. Bé trồng hoa xem ong hút mật, nhìn vào trong tổ, soi ong phóng to, rồi học chữ cái, nối vần, thanh điệu, tập đọc và hát bằng tiếng Việt và tiếng Anh.

**Mở app:** https://trungdoanhong.github.io/the-gioi-loai-ong/

## Cài lên máy

- **Android:** mở link bằng Chrome, chạm nút ba chấm, chọn “Thêm vào màn hình chính”, rồi chọn Cài đặt.
- **iPhone, iPad:** mở link bằng Safari, chạm nút Chia sẻ, chọn “Thêm vào MH chính”, rồi chạm Thêm.

Lần đầu mở cần có mạng để tải khoảng 20 MB. Bé vào chơi được ngay khi tải xong phần đầu (khoảng 2 MB). Phần 3D được giữ lại trong máy trước, tranh và giọng đọc tải dần phía sau; thoát giữa chừng thì lần sau tải nốt. Tải đủ thì app chạy được cả khi không có mạng. Khi có bản mới, app tự lấy về ở lần mở có mạng tiếp theo.

## Chạy thử trên máy tính

```
python -m http.server 8080
```

Rồi mở http://localhost:8080. Mở thẳng `index.html` sẽ không chạy, vì trình duyệt chặn mã nạp từ ổ đĩa.

## Sửa app

App viết bằng JavaScript thuần, không cần bước đóng gói. Sau mỗi lần sửa, chạy `node tools-sw.mjs` rồi mới đẩy lên, để máy đã cài app nhận bản mới.

| Tệp | Nội dung |
| --- | --- |
| `js/data.js`, `js/rimes.js` | chữ, vần, truyện, bài hát, hoa và món thử |
| `js/species.js` | các loài ong |
| `js/foes.js` | kẻ lạ tới tổ |
| `js/sim.js` | hành vi đàn ong |
| `js/world.js` | tổ ong và khu vườn |
| `js/learn.js` | các màn học |
| `audio/` | giọng đọc và bài hát |

Dùng [three.js](https://threejs.org) (giấy phép MIT), phông chữ Andika và Baloo 2 (giấy phép SIL OFL, xem `fonts/OFL.txt`).
