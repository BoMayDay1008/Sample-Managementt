# Quản lý Vật mẫu (SampleManager) — iOS Native App

Ứng dụng **iOS Native** được xây dựng bằng **React Native (Expo SDK 58 + TypeScript + Expo Router)** theo chuẩn thiết kế **Apple Human Interface Guidelines (HIG)**, mô phỏng trực quan hệ thống kệ 4 khay vật mẫu, tích hợp quét QR/Barcode bằng camera thật + chế độ giả lập, quy trình Mượn/Trả có xác nhận ô kệ, in tem nhãn AirPrint và sẵn sàng đóng gói file **`.ipa`** thông qua GitHub Actions.

---

## Tính năng nổi bật

- **Giao diện chuẩn iOS (Apple HIG)**: Tab Bar kính mờ (`expo-blur`), hỗ trợ Dynamic Island & Home Indicator (`react-native-safe-area-context`), chuyển đổi tức thì **Light Mode / Dark Mode** lưu vào `AsyncStorage`.
- **Dashboard Tổng quan**: 4 thẻ thống kê trạng thái (`Trong kho`, `Đang mượn`, `Quá hạn`, `Bảo trì`), tìm kiếm nhanh theo tên/mã linh kiện/vị trí, danh sách mẫu quá hạn cần thu hồi gấp và nhật ký gần đây.
- **Sơ đồ Kệ Lưu trữ Vật lý**: Mô phỏng 4 khay bề mặt xanh dương đặc trưng:
  1. **Khay 1**: `MẪU NGOẠI QUAN`
  2. **Khay 2**: `AIR/C CLEANER`
  3. **Khay 3**: `CASE, COVER HVN`
  4. **Khay 4**: `LINH KIỆN ĐỘNG CƠ / ĐIỆN`
  - Thứ tự ô vị trí trên mỗi khay chuẩn xác: **`01`, `04`, `07`, `02`, `05`, `03`, `06`**, gắn nhãn trạng thái động (mẫu quá hạn có hiệu ứng nhấp nháy cảnh báo).
- **Trình quét QR/Barcode Native (`expo-camera`) + Simulator**: Khung ngắm 4 góc chữ thập, tia laser chuyển động mượt (`react-native-reanimated`), bật/tắt đèn Flash (`enableTorch`), phát tiếng "bíp" WAV nội bộ (`expo-audio`) + rung Haptics (`expo-haptics`), kèm công tắc chuyển sang **Chế độ giả lập**.
- **Ngăn kéo Chi tiết, Mượn/Trả & In tem QR**:
  - Thông số kỹ thuật, lịch sử kiểm toán (Audit Trail).
  - Giả lập in tem QR (`react-native-qrcode-svg`), in trực tiếp qua **AirPrint** hoặc xuất **PDF** (`expo-print` & `expo-sharing`).
  - Form **Mượn mẫu** dùng bộ chọn ngày iOS (`@react-native-community/datetimepicker`) và Form **Trả mẫu** bắt buộc **Xác nhận đúng ô vị trí trên kệ**.
- **Xem trước trên Web**: Khi chạy trên trình duyệt máy tính có nút bật/tắt **Khung iPhone**; khi chạy trên iPhone thật sẽ tự động hiển thị full-screen chuẩn native.

---

## Chạy thử trên máy tính

```bash
# 1. Cài đặt thư viện
npm install

# 2. Chạy trên Web (có khung giả lập iPhone) hoặc Expo Go
npx expo start
# hoặc mở trực tiếp bản Web:
npx expo start --web
```

---

## Hướng dẫn đẩy code lên GitHub để tự động build file `.ipa` (không cần tài khoản Apple Developer trả phí)

Dự án đã cấu hình sẵn workflow [`.github/workflows/build-ios-ipa.yml`](.github/workflows/build-ios-ipa.yml) chạy trên máy chủ macOS của GitHub (`macos-latest`) để tự động tạo file **unsigned `SampleManager.ipa`**.

### Bước 1: Tạo repository mới trên GitHub
1. Đăng nhập GitHub và bấm **New repository** (ví dụ đặt tên `sample-manager-ios`).
2. Không cần tạo sẵn README/gitignore vì dự án đã có đầy đủ.

### Bước 2: Đẩy mã nguồn từ thư mục `d:\App` lên GitHub
Mở terminal tại `d:\App` và chạy:

```bash
git init
git add .
git commit -m "feat: initial SampleManager iOS Expo app"
git branch -M main
git remote add origin https://github.com/<TEN_TAI_KHOAN>/<TEN_REPO>.git
git push -u origin main
```

### Bước 3: Tải file `SampleManager.ipa` từ GitHub Actions
1. Vào tab **Actions** trên trang GitHub repository của bạn.
2. Chọn workflow **Build Unsigned iOS IPA** (tự động chạy khi push lên nhánh `main`, hoặc bạn có thể bấm **Run workflow** thủ công).
3. Đợi khoảng 8–12 phút để GitHub runner `macos-latest` thực hiện:
   - `npx expo prebuild --platform ios --clean`
   - `pod install`
   - `xcodebuild` (Release, unsigned)
   - Đóng gói `Payload/SampleManager.app` thành `SampleManager.ipa`
4. Khi workflow báo xanh (**Success**), kéo xuống mục **Artifacts** ở cuối trang run và tải về **`SampleManager-unsigned-ipa`** (giải nén sẽ được file `SampleManager.ipa`).

### Bước 4: Cài đặt `SampleManager.ipa` lên iPhone
Vì đây là file `.ipa` chưa ký (unsigned), bạn có thể cài trực tiếp lên iPhone bằng một trong các công cụ phổ biến:
- **Sideloadly** (Windows / macOS): Cắm iPhone vào máy tính, kéo file `SampleManager.ipa` vào Sideloadly, nhập Apple ID miễn phí và bấm **Start**. (Trên iPhone vào *Cài đặt → Cài đặt chung → Quản lý VPN & Thiết bị* để Tin cậy chứng chỉ).
- **AltStore / SideStore**: Mở trực tiếp file `.ipa` trong AltStore trên iPhone để tự động ký bằng Apple ID cá nhân.
- **TrollStore** (nếu thiết bị hỗ trợ): Cài trực tiếp file `.ipa` vĩnh viễn không cần ký lại.
