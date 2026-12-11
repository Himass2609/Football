# Sinh lại mục 1.9 "Thiết kế cơ sở dữ liệu" trong báo cáo từ server/prisma/schema.prisma.
# Chạy: python -X utf8 docs/db/gen-db-section.py "<docx vào>" "<docx ra>"
import re, sys, zipfile, shutil, os
from xml.sax.saxutils import escape

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SCHEMA = open(os.path.join(ROOT, 'server', 'prisma', 'schema.prisma'), encoding='utf8').read()

ORDER = [
    ('Danh mục và dữ liệu nền', ['Category', 'Brand', 'League', 'Team', 'ProductType', 'Size', 'Color']),
    ('Sản phẩm và tồn kho', ['Product', 'ProductImage', 'ProductVariant', 'InventoryLog']),
    ('Tài khoản, phân quyền và khách hàng', ['Role', 'Permission', 'RolePermission', 'Account', 'Otp', 'Customer', 'Address']),
    ('Giỏ hàng, đơn hàng và thanh toán', ['Cart', 'CartItem', 'Order', 'OrderDetail', 'OrderStatusHistory', 'Payment']),
    ('Khuyến mãi và đánh giá', ['Promotion', 'Voucher', 'Review']),
    ('Tin tức và cấu hình', ['NewsCategory', 'News', 'NewsOnCategory', 'SystemSetting']),
]

TITLE = {
    'Category': 'Danh mục sản phẩm', 'Brand': 'Thương hiệu', 'League': 'Giải đấu', 'Team': 'Đội bóng',
    'ProductType': 'Loại sản phẩm', 'Size': 'Kích cỡ', 'Color': 'Màu sắc', 'Product': 'Sản phẩm',
    'ProductImage': 'Hình ảnh sản phẩm', 'ProductVariant': 'Biến thể sản phẩm',
    'InventoryLog': 'Nhật ký tồn kho', 'Role': 'Vai trò', 'Permission': 'Quyền', 'RolePermission': 'Quyền của vai trò',
    'Account': 'Tài khoản đăng nhập', 'Otp': 'Mã xác thực OTP', 'Customer': 'Khách hàng', 'Address': 'Sổ địa chỉ',
    'Cart': 'Giỏ hàng', 'CartItem': 'Sản phẩm trong giỏ hàng', 'Order': 'Đơn hàng', 'OrderDetail': 'Chi tiết đơn hàng',
    'OrderStatusHistory': 'Lịch sử trạng thái đơn hàng', 'Payment': 'Thanh toán', 'Promotion': 'Chương trình khuyến mãi',
    'Voucher': 'Mã giảm giá', 'Review': 'Đánh giá sản phẩm', 'NewsCategory': 'Chuyên mục tin tức', 'News': 'Tin tức',
    'NewsOnCategory': 'Tin tức – chuyên mục', 'SystemSetting': 'Cấu hình cửa hàng',
}

PURPOSE = {
    'Category': 'Lưu danh mục sản phẩm, hỗ trợ danh mục cha – con (ví dụ: Áo đấu → Áo câu lạc bộ).',
    'Brand': 'Lưu các thương hiệu sản xuất (Nike, Adidas, Puma...).',
    'League': 'Lưu các giải đấu để nhóm đội bóng (Premier League, La Liga, đội tuyển quốc gia...).',
    'Team': 'Lưu đội bóng (câu lạc bộ hoặc đội tuyển) kèm màu áo dùng để vẽ ảnh minh họa khi sản phẩm chưa có ảnh.',
    'ProductType': 'Lưu loại sản phẩm (áo đấu, quần, bộ quần áo, giày, găng tay, phụ kiện).',
    'Size': 'Lưu danh sách kích cỡ theo từng nhóm (người lớn, trẻ em, giày, găng tay, cỡ duy nhất).',
    'Color': 'Lưu danh sách màu sắc dùng cho biến thể và ảnh sản phẩm.',
    'Product': 'Lưu thông tin chung của sản phẩm. Tồn kho không nằm ở bảng này mà ở từng biến thể (ProductVariant).',
    'ProductImage': 'Lưu nhiều ảnh cho một sản phẩm; ảnh có thể gắn với một màu để đổi ảnh khi khách chọn màu.',
    'ProductVariant': 'Mỗi biến thể là một tổ hợp size × màu của sản phẩm, có mã SKU, giá riêng (nếu có) và số lượng tồn kho. Thay thế bảng ProductSizeMapping trong bản thiết kế ban đầu.',
    'InventoryLog': 'Ghi lại mọi lần tồn kho thay đổi (nhập, điều chỉnh, đặt đơn, hủy đơn) để truy vết.',
    'Role': 'Lưu vai trò người dùng (ADMIN, CUSTOMER).',
    'Permission': 'Lưu danh sách quyền chi tiết theo từng chức năng quản trị.',
    'RolePermission': 'Bảng trung gian n – n giữa Role và Permission.',
    'Account': 'Tài khoản đăng nhập dùng chung cho cả khách hàng và quản trị viên; vai trò xác định qua roleId.',
    'Otp': 'Lưu mã OTP (đã băm) gửi qua email khi quên mật khẩu.',
    'Customer': 'Hồ sơ khách hàng, quan hệ 1 – 1 với Account có vai trò CUSTOMER.',
    'Address': 'Sổ địa chỉ giao hàng của khách hàng (tối đa 10 địa chỉ, một địa chỉ mặc định).',
    'Cart': 'Giỏ hàng của khách hàng, mỗi khách có đúng một giỏ.',
    'CartItem': 'Các biến thể sản phẩm khách đã thêm vào giỏ.',
    'Order': 'Đơn hàng; lưu bản sao thông tin người nhận và địa chỉ tại thời điểm đặt.',
    'OrderDetail': 'Từng dòng sản phẩm của đơn hàng; lưu bản sao (snapshot) tên, size, màu, đơn giá tại thời điểm đặt để admin sửa giá không ảnh hưởng đơn cũ.',
    'OrderStatusHistory': 'Ghi lại mỗi lần đơn hàng chuyển trạng thái để hiển thị dòng thời gian.',
    'Payment': 'Lưu từng lần thanh toán của đơn hàng (COD hoặc thanh toán trực tuyến mô phỏng).',
    'Promotion': 'Chương trình giảm giá tự động áp vào giá sản phẩm theo phạm vi (toàn shop, danh mục, đội bóng, sản phẩm).',
    'Voucher': 'Mã giảm giá khách nhập khi thanh toán.',
    'Review': 'Đánh giá của khách hàng cho sản phẩm trong đơn đã giao; mỗi sản phẩm trong một đơn chỉ được đánh giá một lần.',
    'NewsCategory': 'Chuyên mục của bài viết tin tức.',
    'News': 'Bài viết tin tức hiển thị trên website.',
    'NewsOnCategory': 'Bảng trung gian n – n giữa News và NewsCategory.',
    'SystemSetting': 'Cấu hình chung của cửa hàng (chỉ có một bản ghi).',
}

# Mô tả chung theo tên trường; mô tả riêng theo "Bảng.trường" được ưu tiên.
COMMON = {
    'id': 'Khóa chính, tự tăng', 'name': 'Tên', 'slug': 'Chuỗi không dấu dùng trên URL',
    'description': 'Mô tả', 'isActive': 'Đang sử dụng (1) hay đã ẩn (0)', 'sortOrder': 'Thứ tự hiển thị',
    'createdAt': 'Thời điểm tạo', 'updatedAt': 'Thời điểm cập nhật gần nhất', 'deletedAt': 'Thời điểm xóa mềm (Null = chưa xóa)',
    'logoUrl': 'Đường dẫn ảnh logo', 'imageUrl': 'Đường dẫn ảnh', 'phone': 'Số điện thoại', 'note': 'Ghi chú',
    'email': 'Địa chỉ email', 'isDefault': 'Là địa chỉ mặc định', 'country': 'Quốc gia',
    'startAt': 'Thời điểm bắt đầu hiệu lực', 'endAt': 'Thời điểm kết thúc hiệu lực',
    'discountType': 'Kiểu giảm: PERCENT (theo %) / FIXED (số tiền)', 'discountValue': 'Giá trị giảm (% hoặc số tiền)',
    'customerId': 'Khách hàng', 'productId': 'Sản phẩm', 'variantId': 'Biến thể sản phẩm', 'orderId': 'Đơn hàng',
    'categoryId': 'Danh mục', 'teamId': 'Đội bóng', 'colorId': 'Màu', 'quantity': 'Số lượng',
}
DESC = {
    'Category.name': 'Tên danh mục', 'Category.parentId': 'Danh mục cha (Null nếu là danh mục gốc)',
    'Brand.name': 'Tên thương hiệu', 'League.name': 'Tên giải đấu',
    'League.type': 'Loại giải: CLUB (câu lạc bộ) / NATIONAL (đội tuyển)',
    'Team.name': 'Tên đội bóng', 'Team.shortName': 'Tên viết tắt (MUN, RMA...)',
    'Team.type': 'Loại đội: CLUB / NATIONAL', 'Team.leagueId': 'Giải đấu của đội',
    'Team.primaryColor': 'Màu chính của áo (mã HEX)', 'Team.secondaryColor': 'Màu phụ của áo (mã HEX)',
    'Team.kitPattern': 'Họa tiết áo: PLAIN / STRIPES / HOOPS / HALVES / SASH', 'Team.isFeatured': 'Hiển thị ở mục đội bóng nổi bật trang chủ',
    'ProductType.name': 'Tên loại sản phẩm',
    'Size.name': 'Tên size (S, M, L, 40, 42...)', 'Size.sizeType': 'Nhóm size: ADULT / KID / SHOE / GLOVE / ONE',
    'Color.name': 'Tên màu', 'Color.hex': 'Mã màu HEX (#RRGGBB)',
    'Product.name': 'Tên sản phẩm', 'Product.categoryId': 'Danh mục', 'Product.brandId': 'Thương hiệu',
    'Product.productTypeId': 'Loại sản phẩm', 'Product.season': 'Mùa giải (ví dụ 2025/26)',
    'Product.playerName': 'Tên cầu thủ in trên áo (nếu có)', 'Product.playerNumber': 'Số áo cầu thủ (nếu có)',
    'Product.gender': 'Đối tượng: MEN / WOMEN / KIDS / UNISEX', 'Product.material': 'Chất liệu',
    'Product.description': 'Mô tả chi tiết', 'Product.basePrice': 'Giá gốc (VNĐ)', 'Product.salePrice': 'Giá bán sau giảm của shop (Null nếu không giảm)',
    'Product.status': 'Trạng thái: DRAFT (nháp) / ACTIVE (đang bán) / INACTIVE (ngừng bán)',
    'Product.isFeatured': 'Sản phẩm nổi bật', 'Product.soldCount': 'Số lượng đã bán (cộng khi đơn giao thành công)',
    'Product.ratingAvg': 'Điểm đánh giá trung bình', 'Product.ratingCount': 'Số lượt đánh giá',
    'ProductImage.url': 'Đường dẫn ảnh', 'ProductImage.alt': 'Văn bản thay thế cho ảnh',
    'ProductImage.colorId': 'Màu mà ảnh thể hiện (Null = dùng chung)', 'ProductImage.isPrimary': 'Là ảnh đại diện',
    'ProductVariant.sizeId': 'Kích cỡ', 'ProductVariant.colorId': 'Màu sắc', 'ProductVariant.sku': 'Mã SKU duy nhất của biến thể',
    'ProductVariant.price': 'Giá riêng của biến thể (Null = dùng giá sản phẩm)', 'ProductVariant.stockQuantity': 'Số lượng tồn kho',
    'ProductVariant.isActive': 'Biến thể đang bán',
    'InventoryLog.change': 'Số lượng thay đổi (+ nhập, − xuất)', 'InventoryLog.stockAfter': 'Tồn kho sau khi thay đổi',
    'InventoryLog.reason': 'Lý do: IMPORT (nhập) / ADJUST (điều chỉnh) / ORDER (đặt đơn) / CANCEL (hủy đơn)',
    'InventoryLog.orderId': 'Đơn hàng liên quan (tham chiếu logic tới Order.id)',
    'InventoryLog.createdById': 'Tài khoản thực hiện (tham chiếu logic tới Account.id)',
    'Role.code': 'Mã vai trò: ADMIN / CUSTOMER', 'Role.name': 'Tên vai trò',
    'Permission.code': 'Mã quyền (ví dụ product.manage)', 'Permission.name': 'Tên quyền', 'Permission.module': 'Nhóm chức năng của quyền',
    'RolePermission.roleId': 'Vai trò', 'RolePermission.permissionId': 'Quyền',
    'Account.email': 'Email đăng nhập', 'Account.passwordHash': 'Mật khẩu đã băm bằng bcrypt', 'Account.roleId': 'Vai trò',
    'Account.status': 'Trạng thái: ACTIVE (hoạt động) / LOCKED (bị khóa)', 'Account.lastLogin': 'Lần đăng nhập gần nhất',
    'Otp.email': 'Email nhận mã', 'Otp.codeHash': 'Mã OTP đã băm', 'Otp.purpose': 'Mục đích: RESET_PASSWORD',
    'Otp.attempts': 'Số lần nhập sai (tối đa 5)', 'Otp.expiresAt': 'Thời điểm hết hạn (10 phút)', 'Otp.usedAt': 'Thời điểm đã dùng',
    'Customer.accountId': 'Tài khoản của khách hàng', 'Customer.fullName': 'Họ tên', 'Customer.phone': 'Số điện thoại (kiểm tra trùng ở tầng service)',
    'Customer.gender': 'Giới tính: MALE / FEMALE / OTHER', 'Customer.birthday': 'Ngày sinh',
    'Address.receiverName': 'Tên người nhận', 'Address.phone': 'Số điện thoại người nhận', 'Address.line': 'Số nhà, tên đường',
    'Address.ward': 'Phường / xã', 'Address.district': 'Quận / huyện', 'Address.province': 'Tỉnh / thành phố',
    'CartItem.cartId': 'Giỏ hàng', 'CartItem.quantity': 'Số lượng (1 – 10)',
    'Order.orderCode': 'Mã đơn: JS + yyMMdd + 4 ký tự ngẫu nhiên', 'Order.status': 'Trạng thái: PENDING / CONFIRMED / PROCESSING / SHIPPING / DELIVERED / CANCELLED',
    'Order.paymentStatus': 'Trạng thái thanh toán: UNPAID / PAID / FAILED / REFUNDED (tạo đơn gán UNPAID)',
    'Order.paymentMethod': 'Phương thức: COD / ONLINE', 'Order.subtotal': 'Tổng tiền hàng', 'Order.discountAmount': 'Số tiền giảm từ voucher',
    'Order.shippingFee': 'Phí vận chuyển', 'Order.total': 'Tổng thanh toán', 'Order.voucherId': 'Voucher đã áp dụng',
    'Order.voucherCode': 'Mã voucher tại thời điểm đặt', 'Order.receiverName': 'Tên người nhận', 'Order.receiverPhone': 'SĐT người nhận',
    'Order.shippingAddress': 'Địa chỉ giao hàng đầy đủ', 'Order.note': 'Ghi chú của khách', 'Order.cancelReason': 'Lý do hủy',
    'Order.cancelledAt': 'Thời điểm hủy', 'Order.deliveredAt': 'Thời điểm giao thành công',
    'OrderDetail.productName': 'Tên sản phẩm tại thời điểm đặt', 'OrderDetail.sizeName': 'Tên size tại thời điểm đặt',
    'OrderDetail.colorName': 'Tên màu tại thời điểm đặt', 'OrderDetail.imageUrl': 'Ảnh sản phẩm tại thời điểm đặt',
    'OrderDetail.unitPrice': 'Đơn giá tại thời điểm đặt', 'OrderDetail.lineTotal': 'Thành tiền = đơn giá × số lượng',
    'OrderStatusHistory.fromStatus': 'Trạng thái trước (Null khi mới tạo đơn)', 'OrderStatusHistory.toStatus': 'Trạng thái mới',
    'OrderStatusHistory.changedById': 'Tài khoản thực hiện (tham chiếu logic tới Account.id)', 'OrderStatusHistory.changedAt': 'Thời điểm chuyển',
    'Payment.method': 'Phương thức: COD / ONLINE', 'Payment.amount': 'Số tiền', 'Payment.status': 'Trạng thái: PENDING / SUCCESS / FAILED / CANCELLED',
    'Payment.transactionRef': 'Mã giao dịch từ cổng thanh toán', 'Payment.paidAt': 'Thời điểm thanh toán thành công',
    'Promotion.name': 'Tên chương trình', 'Promotion.bannerUrl': 'Ảnh banner', 'Promotion.scope': 'Phạm vi: ALL / CATEGORY / TEAM / PRODUCT',
    'Promotion.categoryId': 'Danh mục áp dụng (khi scope = CATEGORY)', 'Promotion.teamId': 'Đội bóng áp dụng (khi scope = TEAM)',
    'Promotion.productId': 'Sản phẩm áp dụng (khi scope = PRODUCT)',
    'Voucher.code': 'Mã voucher khách nhập', 'Voucher.maxDiscount': 'Số tiền giảm tối đa (với kiểu PERCENT)',
    'Voucher.minOrderValue': 'Giá trị đơn tối thiểu', 'Voucher.usageLimit': 'Tổng số lượt dùng (Null = không giới hạn)',
    'Voucher.usedCount': 'Số lượt đã dùng', 'Voucher.perUserLimit': 'Số lượt mỗi khách được dùng (Null = không giới hạn)',
    'Voucher.scope': 'Phạm vi: ALL / CATEGORY / PRODUCT', 'Voucher.categoryId': 'Danh mục áp dụng (khi scope = CATEGORY)',
    'Voucher.productId': 'Sản phẩm áp dụng (khi scope = PRODUCT)',
    'Review.orderId': 'Đơn hàng chứa sản phẩm (đã giao)', 'Review.rating': 'Số sao (1 – 5)', 'Review.content': 'Nội dung đánh giá',
    'Review.images': 'Danh sách đường dẫn ảnh (JSON)', 'Review.isHidden': 'Bị quản trị viên ẩn',
    'NewsCategory.name': 'Tên chuyên mục',
    'News.title': 'Tiêu đề', 'News.summary': 'Tóm tắt', 'News.content': 'Nội dung (văn bản thuần)', 'News.thumbnailUrl': 'Ảnh đại diện',
    'News.status': 'Trạng thái: DRAFT / PUBLISHED / ARCHIVED', 'News.publishedAt': 'Thời điểm xuất bản', 'News.authorId': 'Tác giả',
    'NewsOnCategory.newsId': 'Bài viết', 'NewsOnCategory.categoryId': 'Chuyên mục',
    'SystemSetting.storeName': 'Tên cửa hàng', 'SystemSetting.storeEmail': 'Email cửa hàng', 'SystemSetting.storePhone': 'SĐT cửa hàng',
    'SystemSetting.storeAddress': 'Địa chỉ cửa hàng', 'SystemSetting.currency': 'Đơn vị tiền tệ', 'SystemSetting.shippingFee': 'Phí vận chuyển mặc định',
    'SystemSetting.freeShipThreshold': 'Giá trị đơn được miễn phí vận chuyển',
}
NO_DEFAULT = {'Order.paymentStatus'}  # default trong schema không dùng (service luôn gán UNPAID)

SCALAR = {'Int', 'String', 'Boolean', 'DateTime', 'Decimal', 'Float'}


def parse():
    models = {}
    for m in re.finditer(r'^model (\w+) \{(.*?)^\}', SCHEMA, re.S | re.M):
        name, body = m.group(1), m.group(2)
        fields, rel, block = [], {}, []
        for line in body.splitlines():
            line = line.split('//')[0].strip()
            if not line:
                continue
            if line.startswith('@@'):
                block.append(line)
                continue
            parts = line.split(None, 2)
            fname, ftype = parts[0], parts[1]
            attrs = parts[2] if len(parts) > 2 else ''
            base = ftype.rstrip('?[]')
            r = re.search(r'@relation\((?:"\w+",\s*)?fields: \[(\w+)\], references: \[(\w+)\](?:, onDelete: (\w+))?', attrs)
            if r:
                rel[r.group(1)] = (base, r.group(2), r.group(3))
            if base in SCALAR:
                fields.append(dict(name=fname, base=base, optional=ftype.endswith('?'), attrs=attrs))
        models[name] = dict(fields=fields, rel=rel, block=block)
    return models


def type_of(f):
    a, b = f['attrs'], f['base']
    m = re.search(r'@db\.(\w+)(?:\(([^)]*)\))?', a)
    if b == 'String':
        kind, ln = (m.group(1).upper(), (m.group(2) or '').upper()) if m else ('NVARCHAR', '1000')
        return kind, ln.replace('MAX', 'MAX')
    if b == 'Decimal':
        return 'DECIMAL', (m.group(2).replace(' ', '') if m else '12,0')
    if b == 'DateTime':
        return ('DATE', '-') if m and m.group(1) == 'Date' else ('DATETIME2', '-')
    return {'Int': 'INT', 'Boolean': 'BIT', 'Float': 'FLOAT'}[b], '-'


def constraints(model, mname, f):
    a, out = f['attrs'], []
    pk = [x for x in model['block'] if x.startswith('@@id')]
    pk_cols = re.findall(r'\w+', pk[0][4:]) if pk else []
    if '@id' in a:
        out.append('Primary key, Identity' if 'autoincrement' in a else 'Primary key')
    elif f['name'] in pk_cols:
        out.append('Primary key (khóa kép)')
    if f['name'] in model['rel']:
        tgt, col, od = model['rel'][f['name']]
        out.append(f'Foreign key → {tgt}({col})' + (', xóa dây chuyền' if od == 'Cascade' else ''))
    if '@unique' in a:
        out.append('Unique')
    for u in model['block']:
        if u.startswith('@@unique'):
            cols = re.findall(r'\w+', u[8:])
            if f['name'] in cols:
                out.append('Unique (' + ', '.join(cols) + ')')
    if '@id' not in a:
        out.append('Null' if f['optional'] else 'Not null')
    d = re.search(r'@default\(([^)]*\)?)\)', a)
    key = f'{mname}.{f["name"]}'
    if d and 'autoincrement' not in d.group(1) and key not in NO_DEFAULT:
        v = d.group(1)
        v = {'now()': 'GETDATE()', 'true': '1', 'false': '0'}.get(v, v.replace('"', "'"))
        out.append(f'Default {v}')
    if '@updatedAt' in a:
        out.append('Tự cập nhật')
    return ', '.join(out)


def desc(mname, fname):
    return DESC.get(f'{mname}.{fname}') or COMMON.get(fname) or ''


# ───────────── dựng XML ─────────────
W = [1750, 1550, 750, 2150, 2800]
HEADERS = ['Tên trường', 'Kiểu dữ liệu', 'Độ dài', 'Ràng buộc', 'Mô tả']
BORDER = '<w:tcBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:left w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:right w:val="single" w:sz="4" w:space="0" w:color="000000"/></w:tcBorders>'


def run(text, bold=False, size=24, italic=False):
    rpr = ('<w:b/><w:bCs/>' if bold else '') + ('<w:i/><w:iCs/>' if italic else '') + f'<w:sz w:val="{size}"/><w:szCs w:val="{size}"/>'
    return f'<w:r><w:rPr>{rpr}</w:rPr><w:t xml:space="preserve">{escape(text)}</w:t></w:r>'


def cell(text, width, header=False):
    shd = '<w:shd w:val="clear" w:color="auto" w:fill="D9D9D9"/>' if header else ''
    jc = '<w:jc w:val="center"/>' if header else '<w:jc w:val="left"/>'
    return (f'<w:tc><w:tcPr><w:tcW w:w="{width}" w:type="dxa"/>{BORDER}{shd}<w:vAlign w:val="center"/></w:tcPr>'
            f'<w:p><w:pPr><w:spacing w:before="40" w:after="40" w:line="240" w:lineRule="auto"/><w:ind w:left="0" w:firstLine="0"/>{jc}</w:pPr>'
            f'{run(text, bold=header, size=22)}</w:p></w:tc>')


def table(rows):
    grid = ''.join(f'<w:gridCol w:w="{w}"/>' for w in W)
    head = '<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>' + ''.join(cell(h, w, True) for h, w in zip(HEADERS, W)) + '</w:tr>'
    body = ''.join('<w:tr><w:trPr><w:cantSplit/></w:trPr>' + ''.join(cell(c, w) for c, w in zip(r, W)) + '</w:tr>' for r in rows)
    return (f'<w:tbl><w:tblPr><w:tblW w:w="{sum(W)}" w:type="dxa"/><w:jc w:val="center"/><w:tblLayout w:type="fixed"/>'
            f'<w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr>'
            f'<w:tblGrid>{grid}</w:tblGrid>{head}{body}</w:tbl>')


def para(text, bold=False, italic=False, indent=True, after=120):
    ind = '<w:ind w:left="0" w:firstLine="567"/>' if indent else '<w:ind w:left="0" w:firstLine="0"/>'
    return f'<w:p><w:pPr><w:spacing w:before="60" w:after="{after}"/>{ind}<w:jc w:val="both"/></w:pPr>{run(text, bold, 26, italic)}</w:p>'


_bm = [9000]


def heading(text, level):
    _bm[0] += 1
    n = _bm[0]
    return (f'<w:p><w:pPr><w:pStyle w:val="Heading{level}"/><w:spacing w:after="160" w:before="120" w:lineRule="auto"/><w:ind w:left="0" w:firstLine="0"/></w:pPr>'
            f'<w:bookmarkStart w:id="{n}" w:name="_db_{n}"/><w:bookmarkEnd w:id="{n}"/>'
            f'<w:r><w:t xml:space="preserve">{escape(text)}</w:t></w:r></w:p>')


def build():
    models = parse()
    listed = [m for _, ms in ORDER for m in ms]
    missing = set(models) - set(listed)
    assert not missing, f'Bảng chưa xếp nhóm: {missing}'
    out = [heading('1.9. Thiết kế cơ sở dữ liệu', 2)]
    out.append(para(f'Cơ sở dữ liệu của hệ thống được triển khai trên Microsoft SQL Server, lược đồ được quản lý bằng Prisma ORM '
                    f'(tệp server/prisma/schema.prisma, các bản migration trong server/prisma/migrations). Thiết kế gồm {len(models)} bảng, '
                    f'chia thành {len(ORDER)} nhóm: ' + '; '.join(f'{g.lower()} ({len(ms)} bảng)' for g, ms in ORDER) + '.'))
    out.append(para('So với bản thiết kế ban đầu ở giai đoạn khảo sát, nhóm đã chuẩn hóa lại như sau:'))
    for b in [
        'Tồn kho được quản lý theo biến thể sản phẩm (ProductVariant = sản phẩm × size × màu) thay cho hai bảng ProductSize và ProductSizeMapping; bổ sung bảng Size, Color và InventoryLog để truy vết mọi thay đổi tồn kho.',
        'Bảng Account dùng chung cho khách hàng và quản trị viên; quyền được quản lý qua Role, Permission và RolePermission. Thông tin cá nhân của khách hàng tách sang bảng Customer, địa chỉ giao hàng tách sang bảng Address.',
        'Bổ sung các bảng phục vụ nghiệp vụ mua hàng: Payment, OrderStatusHistory, Promotion, Voucher, Review và nhóm tin tức News, NewsCategory, NewsOnCategory.',
    ]:
        out.append(para('- ' + b))
    out.append(para('Các quy ước chung:'))
    for b in [
        'Khóa chính là cột id kiểu INT tự tăng (Identity); bảng trung gian dùng khóa chính kép.',
        'Tiền tệ VNĐ lưu kiểu DECIMAL(12,0). Thời gian lưu kiểu DATETIME2; createdAt lấy thời điểm tạo, updatedAt tự cập nhật khi sửa.',
        'SQL Server không hỗ trợ kiểu enum qua Prisma nên các cột trạng thái lưu VARCHAR; danh sách giá trị hợp lệ được khai báo trong mã nguồn (constants.js) và kiểm tra ở tầng xử lý.',
        'Khóa ngoại mặc định là NO ACTION vì SQL Server không cho phép nhiều đường xóa dây chuyền; chỉ các bảng con phụ thuộc hoàn toàn (ProductImage, CartItem, RolePermission, NewsOnCategory) dùng xóa dây chuyền (CASCADE).',
        'Dữ liệu đang được tham chiếu không xóa cứng mà xóa mềm bằng cột deletedAt (Account, Product, News) hoặc ẩn bằng cột isActive / status.',
        'Cột cho phép Null không đặt ràng buộc Unique (SQL Server chỉ cho phép một giá trị NULL), ví dụ số điện thoại khách hàng được kiểm tra trùng ở tầng xử lý.',
    ]:
        out.append(para('- ' + b))
    i = 0
    for _, ms in ORDER:
        for mname in ms:
            i += 1
            model = models[mname]
            out.append(heading(f'1.9.{i}. Bảng {mname} ({TITLE[mname]})', 3))
            out.append(para(PURPOSE[mname]))
            rows = []
            for f in model['fields']:
                t, ln = type_of(f)
                d = desc(mname, f['name'])
                assert d, f'Thiếu mô tả {mname}.{f["name"]}'
                rows.append([f['name'], t, ln, constraints(model, mname, f), d])
            out.append(table(rows))
            out.append(para('', after=60, indent=False))
    return ''.join(out), len(models)


def toc_paragraphs(x):
    """Các đoạn mục lục tĩnh (hyperlink tới _heading=...) nằm trước heading đầu tiên của thân bài."""
    out = []
    for m in re.finditer(r'<w:p [^>]*>(?:(?!</w:p>).)*?<w:hyperlink w:anchor="([^"]+)">.*?</w:p>', x, re.S):
        out.append((m.start(), m.end(), m.group(1), m.group(0)))
    return out


def patch_toc(x):
    paras = toc_paragraphs(x)
    texts = [(s, e, a, p, ''.join(re.findall(r'<w:t[^>]*>([^<]*)</w:t>', p))) for s, e, a, p in paras]
    i0 = next(i for i, t in enumerate(texts) if 'Database Design' in t[4])
    i1 = next(i for i, t in enumerate(texts) if i > i0 and 'Sitemap' in t[4])
    lvl2_tpl, lvl3_tpl = texts[i0][3], texts[i0 + 1][3]

    def entry(tpl, anchor, text):
        p = re.sub(r'w:anchor="[^"]+"', f'w:anchor="{anchor}"', tpl, count=1)
        # thay văn bản: <w:t>tiêu đề</w:t><w:tab/><w:t>số trang</w:t>
        p = re.sub(r'(<w:hyperlink[^>]*>.*?<w:t[^>]*>)[^<]*(</w:t><w:tab/><w:t[^>]*>)[^<]*(</w:t>)',
                   lambda m: m.group(1) + escape(text) + m.group(2) + '0' + m.group(3), p, count=1, flags=re.S)
        return re.sub(r' w14:paraId="[^"]+"', '', p)

    heads = re.findall(r'<w:bookmarkStart w:id="\d+" w:name="(_db_\d+)"/><w:bookmarkEnd w:id="\d+"/><w:r><w:t xml:space="preserve">([^<]*)</w:t>', x)
    new = [entry(lvl2_tpl if t.startswith('1.9. ') else lvl3_tpl, a, t.replace('&amp;', '&')) for a, t in heads]
    return x[:texts[i0][0]] + ''.join(new) + x[texts[i1 - 1][1]:]


def fill_pages(path, heads_file):
    """Điền số trang vào mục lục từ danh sách heading Word xuất ra (cấp\ttrang\ttiêu đề)."""
    heads = []
    for line in open(heads_file, encoding='utf-8-sig'):
        p = line.rstrip('\n').split('\t')
        if len(p) == 3:
            heads.append((int(p[1]), ' '.join(p[2].split())))
    z = zipfile.ZipFile(path)
    x = z.read('word/document.xml').decode('utf8')
    paras = toc_paragraphs(x)
    norm = lambda s: ' '.join(s.replace(' ', ' ').split()).lower()
    j, changed, miss, pieces, last = 0, 0, [], [], 0
    for s, e, a, p in paras:
        cut = p.find('<w:tab/>')
        if cut < 0:
            continue
        t = norm(''.join(re.findall(r'<w:t[^>]*>([^<]*)</w:t>', p[:cut])).replace('&amp;', '&'))
        k = j
        while k < len(heads) and not (t.endswith(norm(heads[k][1])) and norm(heads[k][1])):
            k += 1
        if k == len(heads):
            miss.append(t)
            continue
        j = k + 1
        page = str(heads[k][0])
        np_ = re.sub(r'(<w:tab/><w:t[^>]*>)[^<]*(</w:t>)', lambda m: m.group(1) + page + m.group(2), p, count=1)
        pieces.append(x[last:s]); pieces.append(np_); last = e; changed += 1
    pieces.append(x[last:])
    x = ''.join(pieces)
    tmp = path + '.tmp'
    with zipfile.ZipFile(tmp, 'w', zipfile.ZIP_DEFLATED) as o:
        for it in z.infolist():
            o.writestr(it, x.encode('utf8') if it.filename == 'word/document.xml' else z.read(it.filename))
    z.close()
    shutil.move(tmp, path)
    print('TOC: cập nhật', changed, 'dòng; không khớp:', miss)


def main(src, dst):
    z = zipfile.ZipFile(src)
    x = z.read('word/document.xml').decode('utf8')
    # Heading "Database Design" trong thân bài (lần xuất hiện thứ 2, lần 1 là mục lục)
    hits = [m.start() for m in re.finditer(r'Database Design', x)]
    assert len(hits) == 2, hits
    s = x.rfind('<w:p ', 0, hits[1])
    assert '<w:pStyle w:val="Heading2"/>' in x[s:hits[1]], 'không đúng heading 1.9'
    sm = [m.start() for m in re.finditer(r'Sitemap', x) if m.start() > hits[1]]
    assert sm, 'không thấy heading 1.10 Sitemap'
    e = x.rfind('<w:p ', 0, sm[0])
    assert 'Heading2' in x[e:sm[0]]
    new, n = build()
    x = x[:s] + new + x[e:]
    x = patch_toc(x)
    # Đoạn "Nhận xét: Qua khảo sát..." bị đặt style Heading2 → Word đánh số thành mục 1.4, lệch số các mục sau
    k = x.find('>Nhận xét:</w:t>')
    if k > 0:
        ps = x.rfind('<w:p ', 0, k)
        seg = x[ps:k].replace('<w:pStyle w:val="Heading2"/>', '', 1)
        seg = re.sub(r'<w:numPr>.*?</w:numPr><w:ind [^>]*/>', '<w:ind w:left="0" w:firstLine="567"/>', seg, count=1)
        x = x[:ps] + seg + x[k:]
    tmp = dst + '.tmp'
    with zipfile.ZipFile(tmp, 'w', zipfile.ZIP_DEFLATED) as o:
        for it in z.infolist():
            o.writestr(it, x.encode('utf8') if it.filename == 'word/document.xml' else z.read(it.filename))
    z.close()
    shutil.move(tmp, dst)
    print('OK', n, 'bảng →', dst)


if __name__ == '__main__':
    if sys.argv[1] == '--pages':
        fill_pages(sys.argv[2], sys.argv[3])
    else:
        main(sys.argv[1], sys.argv[2])
