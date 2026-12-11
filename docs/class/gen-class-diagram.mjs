// Sinh sơ đồ lớp PlantUML từ server/prisma/schema.prisma + danh sách controller/service/enum.
// Chạy: node docs/class/gen-class-diagram.mjs   (từ gốc repo)
// Kết quả: docs/class/5.01-class-tong-quat.puml, 5.02-class-thuc-the.puml, 5.03-class-xu-ly.puml
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', '..');
const OUT = path.join(ROOT, 'docs', 'class');
const schema = fs.readFileSync(path.join(ROOT, 'server', 'prisma', 'schema.prisma'), 'utf8');

// ---------- 1. Đọc model Prisma ----------
const TYPE = { Int: 'int', String: 'string', Boolean: 'boolean', DateTime: 'datetime', Decimal: 'decimal', Float: 'float' };
const models = {};
for (const [, name, body] of schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)) {
  const fields = [];
  for (const raw of body.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('//') || line.startsWith('@@')) continue;
    const [fname, ftype] = line.split(/\s+/);
    const base = ftype.replace(/[?\[\]]/g, '');
    fields.push({ name: fname, base, optional: ftype.endsWith('?'), list: ftype.endsWith('[]'), scalar: base in TYPE, relationFk: (line.match(/@relation\([^)]*fields:\s*\[(\w+)/) || [])[1] });
  }
  models[name] = fields;
}

// Enum gắn với cột kiểu chuỗi (Prisma + SQL Server không có enum → VarChar + hằng số trong constants.js)
const ENUM_OF = {
  'Account.status': 'AccountStatus', 'Customer.gender': 'Gender', 'League.type': 'TeamType', 'Team.type': 'TeamType',
  'Team.kitPattern': 'KitPattern', 'Size.sizeType': 'SizeType', 'Product.status': 'ProductStatus', 'Product.gender': 'ProductGender',
  'InventoryLog.reason': 'InventoryReason', 'Order.status': 'OrderStatus', 'Order.paymentStatus': 'OrderPaymentStatus',
  'Order.paymentMethod': 'PaymentMethod', 'Payment.method': 'PaymentMethod', 'Payment.status': 'PaymentStatus',
  'Promotion.discountType': 'DiscountType', 'Voucher.discountType': 'DiscountType', 'Promotion.scope': 'PromotionScope',
  'Voucher.scope': 'VoucherScope', 'News.status': 'NewsStatus', 'Role.code': 'RoleCode',
};
const ENUMS = {
  RoleCode: ['ADMIN', 'CUSTOMER'], AccountStatus: ['ACTIVE', 'LOCKED'], Gender: ['MALE', 'FEMALE', 'OTHER'],
  TeamType: ['CLUB', 'NATIONAL'], KitPattern: ['PLAIN', 'STRIPES', 'HOOPS', 'HALVES', 'SASH'], SizeType: ['ADULT', 'KID', 'SHOE', 'GLOVE', 'ONE'],
  ProductStatus: ['DRAFT', 'ACTIVE', 'INACTIVE'], ProductGender: ['MEN', 'WOMEN', 'KIDS', 'UNISEX'], InventoryReason: ['IMPORT', 'ADJUST', 'ORDER', 'CANCEL'],
  OrderStatus: ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPING', 'DELIVERED', 'CANCELLED'], OrderPaymentStatus: ['UNPAID', 'PAID', 'FAILED', 'REFUNDED'],
  PaymentMethod: ['COD', 'ONLINE'], PaymentStatus: ['PENDING', 'SUCCESS', 'FAILED', 'CANCELLED'], DiscountType: ['PERCENT', 'FIXED'],
  PromotionScope: ['ALL', 'CATEGORY', 'TEAM', 'PRODUCT'], VoucherScope: ['ALL', 'CATEGORY', 'PRODUCT'], NewsStatus: ['DRAFT', 'PUBLISHED', 'ARCHIVED'],
};

function entityBlock(name) {
  const lines = models[name].filter((f) => f.scalar).map((f) => {
    const en = ENUM_OF[`${name}.${f.name}`];
    return `  -${f.name} : ${en || TYPE[f.base]}${f.optional ? ' [0..1]' : ''}`;
  });
  return `class ${name} <<Entity>> {\n${lines.join('\n')}\n}`;
}

function relations() {
  const out = [];
  for (const [child, fields] of Object.entries(models)) {
    for (const f of fields) {
      if (f.scalar || f.list || !f.relationFk) continue;
      const parent = f.base;
      const back = models[parent].filter((g) => g.base === child);
      const many = back.some((g) => g.list);
      const fkOptional = models[child].find((g) => g.name === f.relationFk).optional;
      const label = child === parent ? ` : ${f.name}` : '';
      out.push(`${parent} "${fkOptional ? '0..1' : '1'}" -- "${many ? '0..*' : '0..1'}" ${child}${label}`);
    }
  }
  return out;
}

function enumBlocks() {
  return Object.entries(ENUMS).map(([n, vals]) => `enum ${n} <<enumeration>> {\n${vals.map((v) => '  ' + v).join('\n')}\n}`);
}

// ---------- 2. Controller / Service (theo server/src) ----------
const CONTROLLERS = {
  AuthController: ['register', 'login', 'logout', 'me', 'changePassword', 'forgotPassword', 'verifyOtp', 'resetPassword'],
  ProfileController: ['get', 'update'],
  AddressController: ['list', 'create', 'update', 'remove'],
  CartController: ['get', 'add', 'update', 'remove'],
  OrderController: ['preview', 'place', 'list', 'get', 'cancel', 'pay', 'listAdmin', 'getAdmin', 'changeStatus'],
  ReviewController: ['create', 'listForProduct', 'listAdmin', 'setHidden'],
  ProductController: ['listPublic', 'getPublic', 'list', 'get', 'create', 'update', 'setStatus', 'remove'],
  VariantController: ['generate', 'update', 'remove'],
  ImageController: ['add', 'update', 'reorder', 'remove'],
  InventoryController: ['list', 'adjust', 'logs'],
  CatalogController: ['masterData', 'promotions', 'vouchers', 'settings'],
  NewsController: ['listPublic', 'getPublic', 'listAdmin', 'get', 'create', 'update', 'changeStatus', 'remove'],
  UserController: ['list', 'get', 'create', 'update', 'setStatus', 'setRole', 'resetPassword', 'remove'],
  RoleController: ['list', 'permissions', 'updatePermissions'],
  MasterDataController: ['list', 'get', 'create', 'update', 'remove'],
  CrudController: ['list', 'get', 'create', 'update', 'remove'],
  SettingController: ['get', 'update'],
  UploadController: ['images'],
  OverviewController: ['get'],
  StatsController: ['get'],
};
const SERVICES = {
  AuthService: ['register', 'login', 'changePassword', 'forgotPassword', 'verifyOtp', 'resetPassword', 'hashPassword', 'assertEmailAndPhoneAvailable'],
  ProfileService: ['get', 'update'],
  AddressService: ['create', 'update', 'remove', 'formatAddress'],
  CartService: ['get', 'add', 'update', 'remove', 'loadCartLines'],
  OrderService: ['preview', 'place', 'listForCustomer', 'getForCustomer', 'cancelByCustomer', 'payOnline', 'listAdmin', 'getAdmin', 'changeStatus'],
  VoucherCheckService: ['evaluateVoucher'],
  PricingService: ['priceFor', 'getRunningPromotions', 'invalidatePromotionCache'],
  ReviewService: ['create', 'listForProduct', 'listAdmin', 'setHidden'],
  ProductService: ['listPublic', 'getPublicBySlug', 'listAdmin', 'getAdmin', 'create', 'update', 'setStatus', 'remove'],
  VariantService: ['generate', 'update', 'remove'],
  ImageService: ['add', 'update', 'reorder', 'remove'],
  InventoryService: ['list', 'adjust', 'detail', 'logs'],
  MasterDataService: ['listAdmin', 'listPublic', 'getById', 'create', 'update', 'remove'],
  PromotionService: ['list', 'get', 'create', 'update', 'remove'],
  VoucherService: ['list', 'get', 'create', 'update', 'remove', 'listPublicVouchers'],
  NewsService: ['listAdmin', 'listPublic', 'getPublicBySlug', 'getById', 'create', 'update', 'changeStatus', 'remove'],
  UserService: ['list', 'getById', 'create', 'update', 'setStatus', 'setRole', 'resetPassword', 'remove'],
  RoleService: ['list', 'updatePermissions'],
  SettingService: ['get', 'update'],
  OverviewService: ['getOverview'],
  StatsService: ['getStats'],
};
const CTRL_USES = {
  AuthController: ['AuthService'], ProfileController: ['ProfileService'], AddressController: ['AddressService'], CartController: ['CartService'],
  OrderController: ['OrderService'], ReviewController: ['ReviewService'], ProductController: ['ProductService'], VariantController: ['VariantService'],
  ImageController: ['ImageService'], InventoryController: ['InventoryService'], CatalogController: ['MasterDataService', 'PromotionService', 'VoucherService', 'SettingService'],
  NewsController: ['NewsService'], UserController: ['UserService'], RoleController: ['RoleService'], MasterDataController: ['MasterDataService'],
  CrudController: ['PromotionService', 'VoucherService'], SettingController: ['SettingService'], OverviewController: ['OverviewService'], StatsController: ['StatsService'],
};
const SERVICE_USES = {
  OrderService: ['AddressService', 'CartService', 'VoucherCheckService', 'PricingService'], CartService: ['PricingService'], ProductService: ['PricingService'],
  PromotionService: ['PricingService'], ProfileService: ['AuthService'], UserService: ['AuthService'],
};
// Service → entity chính (chỉ quan hệ tiêu biểu để sơ đồ còn đọc được)
const SERVICE_ENTITY = {
  AuthService: ['Account', 'Otp'], ProfileService: ['Customer'], AddressService: ['Address'], CartService: ['Cart'], OrderService: ['Order', 'InventoryLog'],
  VoucherCheckService: ['Voucher'], PricingService: ['Promotion'], ReviewService: ['Review'], ProductService: ['Product'], VariantService: ['ProductVariant'],
  ImageService: ['ProductImage'], InventoryService: ['InventoryLog'], MasterDataService: ['Category', 'Team'], PromotionService: ['Promotion'], VoucherService: ['Voucher'],
  NewsService: ['News'], UserService: ['Account'], RoleService: ['Role'], SettingService: ['SystemSetting'], StatsService: ['Order'], OverviewService: ['Product'],
};
const ops = (list) => list.map((m) => `  +${m}()`).join('\n');
const classBlock = (name, stereo, list) => `class ${name} <<${stereo}>> {\n${ops(list)}\n}`;

const HEADER = (id, title) => `@startuml ${id}
!pragma layout smetana
title ${title}
skinparam shadowing false
skinparam defaultFontName Arial
skinparam classFontStyle bold
skinparam classAttributeIconSize 0
skinparam linetype ortho
skinparam nodesep 40
skinparam ranksep 60
skinparam class {
  BorderColor #555555
  ArrowColor #444444
  BackgroundColor<<Entity>> #FFFFCC
  BackgroundColor<<Controller>> #E6E0F8
  BackgroundColor<<Service>> #D5E8D4
  BackgroundColor<<enumeration>> #7FD1F3
}
hide <<Entity>> stereotype
hide <<Controller>> stereotype
hide <<Service>> stereotype
hide empty members
`;

const entities = Object.keys(models);
const entityPart = [
  'package "Lớp thực thể (Entity – Prisma)" {', ...entities.map(entityBlock), '}',
  'package "Kiểu liệt kê (hằng số trong constants)" {', ...enumBlocks(), '}',
  ...relations(),
].join('\n');
const controllerPart = ['package "Controller" {', ...Object.entries(CONTROLLERS).map(([n, m]) => classBlock(n, 'Controller', m)), '}'].join('\n');
const servicePart = ['package "Service" {', ...Object.entries(SERVICES).map(([n, m]) => classBlock(n, 'Service', m)), '}'].join('\n');
const ctrlDeps = Object.entries(CTRL_USES).flatMap(([c, ss]) => ss.map((s) => `${c} ..> ${s}`)).join('\n');
const svcDeps = Object.entries(SERVICE_USES).flatMap(([c, ss]) => ss.map((s) => `${c} ..> ${s}`)).join('\n');
const svcEntity = Object.entries(SERVICE_ENTITY).flatMap(([s, es]) => es.map((e) => `${s} ..> ${e}`)).join('\n');

const files = {
  '5.01-class-tong-quat.puml': [HEADER('Class_TongQuat', 'Hình 5.1 – Biểu đồ lớp tổng quát'), controllerPart, servicePart, entityPart, ctrlDeps, svcDeps, svcEntity, '@enduml'],
  '5.02-class-thuc-the.puml': [HEADER('Class_ThucThe', 'Hình 5.2 – Biểu đồ lớp thực thể'), entityPart, '@enduml'],
  '5.03-class-xu-ly.puml': [HEADER('Class_XuLy', 'Hình 5.3 – Biểu đồ lớp xử lý (Controller – Service)'), 'left to right direction', controllerPart, servicePart, ctrlDeps, svcDeps, '@enduml'],
};
for (const [f, parts] of Object.entries(files)) fs.writeFileSync(path.join(OUT, f), parts.join('\n\n') + '\n');
console.log('entities', entities.length, 'relations', relations().length, 'files', Object.keys(files).join(', '));
