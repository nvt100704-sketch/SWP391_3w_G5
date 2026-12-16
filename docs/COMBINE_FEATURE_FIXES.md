# Hồ sơ, giỏ hàng và kho trên nền main e273d88

## Chạy với PostgreSQL

Dừng backend, sao lưu nếu có dữ liệu quan trọng, pull code rồi chạy lại backend. Không cần mở pgAdmin chạy script. Spring Boot chạy [script chuyển đổi](../bookstore-backend/src/main/resources/combine-inventory.sql) trước Hibernate. PostgreSQL thực hiện cả khối trong một giao dịch. Nếu có lỗi, backend dừng và các thay đổi của khối được hoàn tác.

- Database mới chưa có bảng phiếu nhập sẽ bỏ qua script để Hibernate tạo bảng.
- Database từ main có inventory_receipts.product_id bắt buộc sẽ chuyển đổi một lần. Sau khi chuyển đổi, cột này cho phép trống nên những lần chạy sau và database đã chạy SQL thủ công đều bỏ qua.
- Phiếu cũ giữ nguyên cột cũ, mỗi phiếu có một dòng đã nhận đủ, đơn giá chưa biết để trống. Không cộng lại lượng đã nhập. OPENING ghi số dư lúc chuyển đổi, không tái dựng lịch sử trước đó.
- OUT_OF_STOCK cũ có thể bao gồm sản phẩm chưa từng mở bán. Script chuyển nhóm này sang INACTIVE để tránh đăng nhầm. Người quản lý rà lại danh sách ngừng bán và mở bán lại những sản phẩm cần hiển thị. ACTIVE không đổi.
- Đối chiếu tổng tồn thực tế, tổng giữ chỗ và số phiếu trước và sau chuyển đổi. Muốn quay lại phiên bản cũ, phục hồi bản sao lưu cùng phiên bản code tương ứng trước khi phát sinh giao dịch mới.

## Các trang và quyền

| Đường dẫn | Hành vi |
| --- | --- |
| /customer/profile | Xem hồ sơ bằng văn bản. /profile chuyển tới đây |
| /customer/profile/edit và /customer/change-password | Hai form độc lập |
| /customer/orders, /customer/vouchers, /customer/reviews | Dùng chức năng của thành viên phụ trách. Giữ /orders và /orders/:id cho liên kết cũ |
| /customer/notifications | Chỉ có tiêu đề chờ tích hợp |
| /cart | Số đỏ trên Header đếm dòng sản phẩm, không cộng số lượng. GET /api/cart/count không điều chỉnh giỏ |
| /staff/inventory và /admin/inventory | Tra cứu theo tên hoặc mã. Hàng đang bán có 1–9 đơn vị khả dụng được đánh dấu sắp hết, 0 là hết hàng |
| /staff/inventory/receipts và /admin/inventory/receipts | Staff chỉ tìm và xem phiếu do mình lập. Admin xem tất cả phiếu. Thêm /new để lập, /:id để xem |
| /admin/inventory/receipts/:id/review | Chỉ Admin duyệt, kể cả phiếu mình tạo |
| /staff/inventory/history | Staff xem hoạt động và số lượng của cả kho. API ẩn mã phiếu, mã đơn và chặn lọc theo hai mã này |
| /admin/inventory/history | Admin tra theo sản phẩm, hoạt động, ngày, phiếu hoặc đơn |

## Quy tắc và điểm tích hợp

Một cửa hàng dùng một số dư inventory cho mỗi sản phẩm. Sản phẩm mới INACTIVE. Nhập kho không thay đổi quyền mở bán. Sản phẩm ACTIVE hết hàng vẫn hiển thị mờ. Ngừng bán bảo toàn lịch sử.

inventory_receipts lưu người lập, ghi chú, trạng thái và người duyệt. inventory_receipt_items lưu từng sản phẩm, số giao, đơn giá, số nhận và lý do trả. Chỉ người lập được hủy PENDING. Khi duyệt phải xử lý đủ từng dòng, số nhận từ 0 đến số giao. Nhận thiếu cần lý do. Phiếu mới yêu cầu đơn giá nguyên từ 1.000 đồng. Có thể ghi nhà cung cấp và mã hóa đơn trong ghi chú. Tìm theo số phiếu, mã PN hoặc nội dung ghi chú. Khi nâng cấp, thông tin từ hai trường cũ được bổ sung vào ghi chú nếu chưa có. Tổng tiền ban đầu tính theo số lượng được giao. Tổng tiền sau duyệt tính theo số lượng đạt chuẩn nhập kho. APPROVED nhận đủ, PARTIALLY_APPROVED nhận một phần, REJECTED không nhận gì. Phiếu đã xử lý không duyệt lại.

inventory_movements ghi chênh lệch và số dư sau giao dịch. Tồn khả dụng bằng tồn thực tế trừ phần đang giữ. Giỏ hàng không giữ chỗ.

| Sự kiện | Tồn thực tế | Giữ chỗ |
| --- | --- | --- |
| Duyệt nhận 7 trong 10 | +7 | 0 |
| OrderService.place đặt 3 COD hoặc VNPay | 0 | +3 |
| Thanh toán thành công | 0 | 0 |
| completeCancellation hoàn tất hủy trước khi giao | 0 | −3 |
| markShipped bàn giao đơn CONFIRMED thay cho hủy | −3 | −3 |

Nhóm Order gọi markShipped trong luồng bàn giao, tránh trừ kho thêm ở controller, callback hoặc giao diện. Giữ nguyên chính sách hủy và thời hạn thanh toán trên main. Nếu đơn chỉ đang yêu cầu hủy, chờ xử lý xong mới nhả giữ chỗ.

## Kiểm tra khi tích hợp

1. Lập phiếu hai sản phẩm. Kiểm tra chưa tăng tồn. Staff không thể duyệt. Người khác không thể hủy.
2. Nhận 7/10 với đơn giá 10.000 đồng, ghi lý do trả 3. Dòng này có giá trị hàng nhập 70.000 đồng. Duyệt đồng thời hai lần chỉ ghi một lần.
3. Kiểm tra hàng ngừng bán vẫn ẩn sau khi nhập. Mở bán thủ công, kiểm tra lọc sắp hết và hiển thị hết hàng khi khả dụng bằng 0.
4. Đặt COD rồi hủy, số dư phải trở về ban đầu. Với đơn khác đã xác nhận, bàn giao làm giảm tồn thực tế và giữ chỗ cùng lượng, khả dụng không giảm lần nữa.
5. Khi có môi trường VNPay, kiểm tra thanh toán thành công, hết hạn, callback lặp và yêu cầu hủy đang chờ đối soát.
