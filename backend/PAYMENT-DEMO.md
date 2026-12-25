# Thanh toán mô phỏng cho đồ án

Màn hình QR hiển thị nhãn mô phỏng, mã QR minh họa và một mã OTP 6 chữ số.
Người dùng nhập mã OTP rồi bấm “Xác nhận thanh toán”. Backend ghi nhận thanh toán
100% hoặc khoản cọc theo giá trị trên đơn, sau đó frontend chuyển tới
`/payment-result/:code` và đọc lại kết quả từ backend. Chưa tích hợp ngân hàng thực.

## Bật trên bản deploy

- Development (`NODE_ENV` khác `production`): luôn bật.
- Deploy với `NODE_ENV=production`: đặt `DEMO_MODE=true` trên backend rồi khởi động lại.
  Frontend tự hỏi backend, không cần biến riêng.
- `ENABLE_PAYMENT_SIMULATION=false` tắt thanh toán mô phỏng ở mọi môi trường.

`DEMO_MODE=true` cũng hiển thị OTP đặt COD của khách chưa đăng nhập thay vì gửi SMS.
Không bật cho cửa hàng thật: ai cũng có thể tự xác nhận đơn của mình là đã thanh toán.

## API

- `POST /api/orders/:orderCode/demo-payment/otp`: tạo mã mới (hiệu lực 5 phút, mã cũ mất hiệu lực)
  và trả về `demoCode`. Trả `{ enabled: false }` khi mô phỏng tắt.
- `POST /api/orders/:orderCode/demo-payment` với `{ code, phone }`: xác nhận bằng OTP.

Cả hai yêu cầu tài khoản sở hữu đơn hoặc số điện thoại khớp đơn hàng. Gọi lại không ghi nhận trùng.
Đơn COD không cần cọc không sử dụng luồng này.

Để trình bày nhánh lỗi, nhập sai mã OTP; có thể nhập lại hoặc bấm “Lấy mã mới” trên cùng đơn hàng.

Kiểm tra logic backend: `npm run build` rồi `node test/payment-demo.cjs`.
