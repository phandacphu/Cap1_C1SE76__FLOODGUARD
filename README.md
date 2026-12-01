# FLOODGUARD

FLOODGUARD là dự án Capstone xây dựng hệ thống cảnh báo lũ và hỗ trợ cứu hộ, gồm ứng dụng Android, cổng Web, Backend API và ứng dụng SMS Gateway.

Hệ thống hỗ trợ người dân theo dõi cảnh báo, xem bản đồ, tìm địa điểm an toàn, gửi yêu cầu SOS và theo dõi kết quả cứu hộ.

## 1. Vai trò sử dụng

| Vai trò | Chức năng chính |
|---|---|
| Người dân — Resident | Xem cảnh báo, bản đồ, địa điểm an toàn; gửi SOS và xem trạng thái, lịch sử yêu cầu. |
| Nhân viên cứu hộ — Rescue Staff | Xem yêu cầu SOS, vị trí và thông tin liên quan; xác nhận đã cứu và xem lịch sử. |
| Quản trị viên — Admin | Quản lý người dùng, dữ liệu vùng, cảnh báo, địa điểm an toàn; theo dõi SOS và các báo cáo đã triển khai. |

Luồng SOS hiện tại:

**Người dân gửi yêu cầu → Cứu hộ xem và thực hiện cứu hộ → Cứu hộ xác nhận Đã cứu.**

Yêu cầu SOS mới sử dụng trạng thái `submitted` và `assisted`. Dữ liệu trạng thái cũ được xử lý theo hợp đồng API hiện hành.

## 2. Cấu trúc repository

| Đường dẫn | Nội dung |
|---|---|
| `backend/` | Backend Node.js và Express. |
| `backend/src/` | Routes, controllers, services và cấu hình Backend. |
| `backend/tests/` | Các bộ kiểm thử Backend. |
| `backend/scripts/` | Script kiểm thử và kiểm tra dữ liệu theo chức năng. |
| `web/` | Ứng dụng Web sử dụng React, TypeScript và Vite. |
| `mobile/` | Android project sử dụng Gradle Wrapper. |
| `mobile/app/` | Ứng dụng FLOODGUARD dành cho người dân và cứu hộ. |
| `mobile/sms-gateway/` | Ứng dụng Android riêng để tiếp nhận và chuyển tiếp SMS SOS. |
| `docs/` | Hợp đồng API, cấu hình và tài liệu tích hợp. |
| `docs/handoff/` | Tài liệu bàn giao theo chức năng và thành viên. |
| `tools/` | Công cụ hỗ trợ dữ liệu và vận hành theo tài liệu riêng. |

## 3. Công nghệ và yêu cầu môi trường

### Công nghệ

- Backend: Node.js, Express, Firebase Admin SDK và Firestore.
- Web: React, TypeScript, Vite, Leaflet và MapTiler.
- Mobile: Kotlin, Jetpack Compose, Google Maps, Retrofit và Firebase Messaging.
- SMS Gateway: ứng dụng Android riêng, chuyển tiếp SMS đến Backend qua HTTPS.

### Công cụ cần chuẩn bị

- Git.
- Node.js và npm tương thích với dependency trong repository.
- Android Studio và Android SDK.
- Kết nối Internet để tải dependency.
- Cấu hình Firebase và API key bản đồ do nhóm cung cấp.
- Thiết bị Android thật có SIM khi kiểm thử SMS.

### Cấu hình Android tại mốc nguồn đối chiếu

| Thành phần | Giá trị |
|---|---|
| `minSdk` | 26 |
| `compileSdk` / `targetSdk` | 37 |
| Gradle Wrapper | 9.6.0 |
| Gradle daemon toolchain | Java 25 |

## 4. Cấu hình riêng

| Thành phần | File hoặc cấu hình |
|---|---|
| Backend local | `backend/.env` |
| Firebase Backend local | `backend/serviceAccountKey.json` |
| Web | `web/.env.local` |
| Android SDK và bản đồ | `mobile/local.properties` |
| Firebase Android | `mobile/app/google-services.json` |
| SMS Gateway | Backend HTTPS và khóa Gateway nhập trên ứng dụng |


## 5. Cài đặt và chạy Backend

Từ thư mục gốc repository:

```powershell
cd backend
npm ci
```

Nếu chưa có `.env`:

```powershell
Copy-Item .env.example .env
```

Cấu hình các biến theo môi trường được bàn giao:

| Biến | Mục đích |
|---|---|
| `PORT` | Cổng Backend local; mặc định trong mã nguồn là `5000`. |
| `JWT_SECRET` | Khóa ký JWT. |
| `JWT_EXPIRES_IN` | Thời hạn JWT. |
| `FIREBASE_SERVICE_ACCOUNT_BASE64` | Service account JSON được mã hóa Base64. |
| `ORS_API_KEY` | Khóa phía server cho chức năng sử dụng OpenRouteService. |


Chạy ở chế độ phát triển:

```powershell
npm run dev
```

Hoặc chạy bằng:

```powershell
npm start
```

Kiểm tra Backend local khi sử dụng cổng `5000`:

```powershell
Invoke-RestMethod "http://localhost:5000/api/health"
```

Tài liệu triển khai hiện liệt kê Backend demo:

```text
https://floodguard-backend-demo.onrender.com
```


## 6. Cài đặt và chạy Web

Mở PowerShell khác, từ thư mục gốc repository:

```powershell
cd web
npm ci
```

Nếu chưa có `.env.local`:

```powershell
Copy-Item .env.example .env.local
```

Nếu dùng Backend demo đã được xác nhận:

```dotenv
VITE_API_URL=https://floodguard-backend-demo.onrender.com/api
```

`VITE_API_URL` có hậu tố `/api`, không thêm dấu `/` ở cuối.

Chạy Web:

```powershell
npm run dev
```

Cho phép truy cập qua mạng nội bộ:

```powershell
npm run dev -- --host 0.0.0.0
```

Build Web:

```powershell
npm run build
```

Kiểm tra lint:

```powershell
npm run lint
```

## 7. Cấu hình và build Mobile

1. Mở thư mục `mobile/` bằng Android Studio.
2. Chuẩn bị SDK và JDK phù hợp với cấu hình Gradle.
3. Kiểm tra `mobile/local.properties`.
4. Cung cấp file Firebase Android phù hợp.
5. Gradle Sync, build và chọn thiết bị chạy ứng dụng.


Đặt file Firebase Android tại:

```text
mobile/app/google-services.json
```

Không dùng `serviceAccountKey.json` thay cho `google-services.json`.

Backend URL của Mobile nằm tại:

```text
mobile/app/src/main/java/com/example/floodguard/core/config/AppConfig.kt
```

Tại mốc nguồn đối chiếu, `BASE_URL` trỏ đến Backend demo. Kiểm tra cấu hình trước khi nghiệm thu; không tự thêm `/api` vì các API client đang xử lý URL theo cách riêng.

Từ thư mục gốc repository, build:

```powershell
cd mobile
.\gradlew.bat :app:assembleDebug --console=plain
```

APK debug:

```text
mobile/app/build/outputs/apk/debug/app-debug.apk
```

Chạy unit test:

```powershell
.\gradlew.bat :app:testDebugUnitTest --console=plain
```

## 8. Build và cấu hình SMS Gateway

Gateway là ứng dụng riêng với application ID:

```text
com.example.floodguard.gateway
```

Từ thư mục `mobile/`:

```powershell
.\gradlew.bat :sms-gateway:assembleDebug --no-configuration-cache --console=plain
```

APK:

```text
mobile/sms-gateway/build/outputs/apk/debug/sms-gateway-debug.apk
```

Cài APK lên thiết bị Android test có SIM, sau đó:

1. Mở ứng dụng Gateway.
2. Chọn **Cấp quyền nhận SMS**.
3. Nhập địa chỉ Backend HTTPS, không thêm `/api`.
4. Nhập khóa Gateway được cung cấp.
5. Chọn **Lưu cấu hình**.
6. Giữ thiết bị có sóng SIM và Internet để chuyển tiếp tin.

Biến Backend liên quan:

```dotenv
SOS_SMS_ENABLED=false
SOS_SMS_RECIPIENT=
SOS_SMS_GATEWAY_KEY=
SOS_SMS_SIGNING_KEY=
```

Luồng sử dụng:

- Người dân chuẩn bị mã SMS khi còn Internet.
- Khi mở trình soạn SMS, người dân phải tự nhấn Gửi.
- Gateway nhận tin và chuyển lên Backend.
- Backend tạo hoặc tìm lại yêu cầu SOS tương ứng.
- Cứu hộ cần Internet để xem và xử lý yêu cầu.

Mở trình soạn SMS, gửi SMS, Gateway nhận tin và Backend tạo SOS là các bước riêng. Không báo tiếp nhận thành công chỉ dựa vào việc mở trình soạn.

Tài liệu:

- [Bắt đầu với SMS Gateway](docs/handoff/sos-sms/00_BAT_DAU.md)
- [API và định dạng SMS](docs/handoff/sos-sms/01_API_VA_MAU_SMS.md)
- [Bàn giao và kiểm thử SMS](docs/handoff/sos-sms/02_BAN_GIAO_THANH_VIEN.md)


## 9. Cảnh báo FCM và thông báo SOS

Cảnh báo lũ V2 có worker và sender riêng:

```dotenv
FLOOD_WARNING_V2_EVENT_WORKER_ENABLED=false
FLOOD_WARNING_V2_PUSH_ENABLED=false
FLOOD_WARNING_V2_PUSH_MODE=test
FLOOD_WARNING_V2_TEST_RECIPIENT_IDS=
```

Chạy Backend không đồng nghĩa sender FCM đã bật.

Kiểm thử push cần đúng Firebase project, ứng dụng, quyền thông báo, tài khoản, thiết bị và cấu hình môi trường đã được xác nhận.

Bản ghi thông báo SOS trong Firestore và push đến điện thoại phải được đánh giá riêng. `deliveryStatus=pending` không chứng minh thiết bị đã nhận thông báo.


Tài liệu:

- [Hợp đồng cảnh báo lũ V2](docs/flood-warning-v2-api.md)
- [Sender cảnh báo lũ](docs/flood-warning-v2-sender.md)
- [Bàn giao Mobile ngày 26/11](docs/mobile-warning-v2-handoff-20261126.md)
- [Thông báo trạng thái SOS](docs/sos-status-notification.md)


## 10. Kiểm thử

Từ thư mục `backend/`, chạy bộ hồi quy SOS:

```powershell
node scripts/test-sos-direct-rescue.js
```

Kiểm thử Backend SMS:

```powershell
node --test tests/sos-sms.test.js
```

`backend/package.json` tại mốc đối chiếu chưa khai báo script `npm test`. Sử dụng đúng lệnh của từng bộ test.

Mỗi lần kiểm thử cần ghi:

- Source SHA, môi trường và phiên bản công cụ.
- Lệnh đã chạy và kết quả thực tế.
- Thiết bị, Android version và APK nếu có.
- PASS, FAIL.
- Lỗi còn lại và kết quả retest.

## 11. Tài liệu chức năng

| Nội dung | Tài liệu |
|---|---|
| Môi trường demo | [Demo environment](docs/demo-environment.md) |
| Triển khai Backend | [Backend deployment](docs/backend-demo-deployment.md) |
| Luồng SOS v2 | [Direct rescue API](backend/docs/sos-direct-rescue-api.md) |
| Kiểm thử Backend SOS | [SOS validation](backend/docs/sos-backend-validation.md) |
| Bản đồ Web | [Web map handoff](docs/ccf-81-verification/README.md) |
| Địa điểm an toàn | [Safe location API](docs/safe-location-catalog-api.md) |
| Rescue Web SOS | [Rescue Web README](docs/rescue-web-direct-sos/README.md) |
| Lịch sử cứu hộ | [Rescue history README](docs/rescue-history/README.md) |
| Bàn giao cảnh báo V2 | [Đọc trước](docs/handoff/flood-warning-v2/00_DOC_TRUOC.md) |

## 12. Bàn giao và xác nhận

| Người phụ trách | Phần cần xác nhận |
|---|---|
| Phú | Backend, môi trường triển khai, Firebase, Gateway và Rescue Mobile |
| Huy | Admin Web |
| Khoa | Rescue Web |
| Thiên | Resident Mobile và cấu hình Android dùng chung |
| Tú | Tổng hợp README, đối chiếu nguồn và ghi kết quả người khác làm thử |
