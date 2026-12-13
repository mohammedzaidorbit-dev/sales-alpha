import { DEFAULT_AUTO_PART_CATEGORIES } from "@/lib/constants";
import { computeGstSplit } from "@/lib/utils/gst";
import type {
  BusinessRow,
  CategoryRow,
  CustomerRow,
  NotificationRow,
  PaymentMethodDb,
  PaymentStatusDb,
  ProductRow,
  ProfileRow,
  PurchaseItemRow,
  PurchaseRow,
  SaleItemRow,
  SaleRow,
  StockMovementRow,
  SupplierRow,
} from "@/types/database";

export interface DemoUserRecord {
  id: string;
  email: string;
  profile: ProfileRow;
}

export interface HeldBillItem {
  product_id: string;
  quantity: number;
  discount_type: "fixed" | "percent";
  discount_value: number;
}

export interface HeldBill {
  id: string;
  label: string;
  customer_id: string | null;
  discount_type: "fixed" | "percent";
  discount_value: number;
  round_off: boolean;
  notes: string;
  items: HeldBillItem[];
  created_at: string;
}

export interface SaleReturnItemRecord {
  sale_item_id: string;
  product_id: string;
  product_name: string;
  quantity: number;
  refund_amount: number;
}

export interface SaleReturnRecord {
  id: string;
  sale_id: string;
  items: SaleReturnItemRecord[];
  total_refund: number;
  reason: string;
  user_id: string;
  created_at: string;
}

export interface WorkspaceSettings {
  invoicePrefix: string;
  invoiceFooter: string;
  defaultTaxRate: number;
  defaultReceiptSize: "a4" | "thermal";
  lowStockAlertsEnabled: boolean;
  defaultReorderLevel: number;
  alertEmailRecipients: string;
}

export interface ActiveAlertEntry {
  notificationId: string;
  status: "low_stock" | "out_of_stock";
}

export const DEFAULT_WORKSPACE_SETTINGS: WorkspaceSettings = {
  invoicePrefix: "INV",
  invoiceFooter:
    "Thank you for choosing us! Electrical items & opened oils are non-returnable unless defective.",
  defaultTaxRate: 18,
  defaultReceiptSize: "a4",
  lowStockAlertsEnabled: true,
  defaultReorderLevel: 5,
  alertEmailRecipients: "",
};

export interface DemoStoreState {
  business: BusinessRow;
  users: DemoUserRecord[];
  activeUserId: string;
  categories: CategoryRow[];
  suppliers: SupplierRow[];
  products: ProductRow[];
  customers: CustomerRow[];
  purchases: PurchaseRow[];
  purchaseItems: PurchaseItemRow[];
  sales: SaleRow[];
  saleItems: SaleItemRow[];
  stockMovements: StockMovementRow[];
  notifications: NotificationRow[];
  heldBills: HeldBill[];
  saleReturns: SaleReturnRecord[];
  settings: WorkspaceSettings;
  activeLowStockAlerts: Record<string, ActiveAlertEntry>;
}

export const DEMO_BUSINESS_ID = "00000000-0000-4000-8000-000000000001";

const OWNER_ID = "00000000-0000-4000-8000-000000000101";
const MANAGER_ID = "00000000-0000-4000-8000-000000000102";
const CASHIER_ID = "00000000-0000-4000-8000-000000000103";

export const SAMPLE_STAFF_MEMBERS: DemoUserRecord[] = [
  {
    id: OWNER_ID,
    email: "",
    profile: {
      id: OWNER_ID,
      business_id: DEMO_BUSINESS_ID,
      full_name: "Mohammed Zaid",
      phone: "9845001100",
      role: "owner",
      created_at: "2026-01-10T09:00:00.000Z",
      updated_at: "2026-01-10T09:00:00.000Z",
    },
  },
  {
    id: MANAGER_ID,
    email: "",
    profile: {
      id: MANAGER_ID,
      business_id: DEMO_BUSINESS_ID,
      full_name: "Rehan",
      phone: "9845002200",
      role: "manager",
      created_at: "2026-02-01T09:00:00.000Z",
      updated_at: "2026-02-01T09:00:00.000Z",
    },
  },
  {
    id: CASHIER_ID,
    email: "",
    profile: {
      id: CASHIER_ID,
      business_id: DEMO_BUSINESS_ID,
      full_name: "Malik",
      phone: "9845003300",
      role: "cashier",
      created_at: "2026-03-05T09:00:00.000Z",
      updated_at: "2026-03-05T09:00:00.000Z",
    },
  },
];

export const DEMO_BUSINESS: BusinessRow = {
  id: DEMO_BUSINESS_ID,
  owner_id: OWNER_ID,
  name: "AlphaStock",
  owner_name: "",
  phone: null,
  email: null,
  address: null,
  city: "Hubli",
  state: "Karnataka",
  state_code: "29",
  pincode: null,
  gst_number: null,
  logo_url: null,
  currency: "INR",
  created_at: "2026-01-10T09:00:00.000Z",
  updated_at: "2026-01-10T09:00:00.000Z",
};

export const DEMO_CATEGORIES: CategoryRow[] = DEFAULT_AUTO_PART_CATEGORIES.map(
  (c) => ({
    id: c.id,
    business_id: DEMO_BUSINESS_ID,
    name: c.name,
    description: c.description,
    created_at: "2026-01-10T09:00:00.000Z",
  })
);

function isoIstDaysAgo(
  baseNow: Date,
  daysAgo: number,
  istHour: number,
  istMinute: number,
  preferWeekday = false
): string {
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
  let effectiveDaysAgo = daysAgo;

  if (preferWeekday && daysAgo > 0) {
    const approxIst = new Date(
      baseNow.getTime() + IST_OFFSET_MS - daysAgo * 86400_000
    );
    const dayOfWeek = approxIst.getUTCDay();
    if (dayOfWeek === 0) {
      effectiveDaysAgo = daysAgo + 1;
    } else if (dayOfWeek === 6 && daysAgo % 2 === 0) {
      effectiveDaysAgo = daysAgo + 2;
    }
  }

  const targetIst = new Date(
    baseNow.getTime() + IST_OFFSET_MS - effectiveDaysAgo * 86400_000
  );
  targetIst.setUTCHours(istHour, istMinute, 0, 0);

  let utcMs = targetIst.getTime() - IST_OFFSET_MS;
  if (effectiveDaysAgo === 0 && utcMs > baseNow.getTime() - 60_000) {
    utcMs = baseNow.getTime() - 60_000;
  }
  return new Date(utcMs).toISOString();
}

function dateOnlyFromIsoIst(iso: string): string {
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
  return new Date(new Date(iso).getTime() + IST_OFFSET_MS)
    .toISOString()
    .slice(0, 10);
}

interface ProductSeedSpec {
  id: string;
  name: string;
  sku: string;
  category_id: string;
  brand: string;
  compatible_model: string;
  supplier_id: string;
  unit: string;
  purchase_price: number;
  selling_price: number;
  opening_stock: number;
  reorder_level: number;
  hsn_code: string;
  part_number: string;
  warranty_months: number;
}

const SUPPLIER_SPECS: Array<{
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  gst_number: string;
}> = [
  {
    id: "sup-sahil",
    name: "Sahil Auto Parts (Sahil)",
    phone: "9845112233",
    email: "sahil@sahilautoparts.in",
    address: "PB Road, Unkal Cross, Hubli, Karnataka 580031",
    gst_number: "29AABCS1122A1Z5",
  },
  {
    id: "sup-shifan",
    name: "Shifan Auto Traders (Shifan)",
    phone: "9845223344",
    email: "shifan@shifantraders.in",
    address: "Lamington Road, Hubli, Karnataka 580020",
    gst_number: "29AABCS2233B1Z8",
  },
  {
    id: "sup-malik",
    name: "Malik Car Spares (Malik)",
    phone: "9845334455",
    email: "malik@malikcarspares.in",
    address: "Station Road, Dharwad, Karnataka 580001",
    gst_number: "29AABCM3344C1Z1",
  },
  {
    id: "sup-muheeb",
    name: "Muheeb Motors Supply (Muheeb)",
    phone: "9845445566",
    email: "muheeb@muheebmotors.in",
    address: "Khanapur Road, Tilakwadi, Belagavi, Karnataka 590006",
    gst_number: "29AABCM4455D1Z4",
  },
];

const CUSTOMER_SPECS: Array<{
  id: string;
  name: string;
  car_model: string;
  vehicle_number: string;
  phone: string;
  email: string;
  address: string;
  gstin: string | null;
}> = [
  {
    id: "cust-shifan",
    name: "Shifan - BMW",
    car_model: "BMW",
    vehicle_number: "KA-25-MA-1001",
    phone: "9845501001",
    email: "shifan.bmw@gmail.com",
    address: "Vidyanagar, Hubli, Karnataka",
    gstin: "29AABCS9001K1Z2",
  },
  {
    id: "cust-huzaif",
    name: "Huzaif - Audi",
    car_model: "Audi",
    vehicle_number: "KA-25-MB-2002",
    phone: "9845602002",
    email: "huzaif.audi@gmail.com",
    address: "Keshwapur, Hubli, Karnataka",
    gstin: null,
  },
  {
    id: "cust-asif",
    name: "Asif - Mercedes-Benz",
    car_model: "Mercedes-Benz",
    vehicle_number: "KA-25-MC-3003",
    phone: "9845703003",
    email: "asif.merc@gmail.com",
    address: "Gokul Road, Hubli, Karnataka",
    gstin: null,
  },
  {
    id: "cust-krishna",
    name: "Krishna - Toyota Fortuner",
    car_model: "Toyota Fortuner",
    vehicle_number: "KA-25-MD-4004",
    phone: "9845804004",
    email: "krishna.fortuner@gmail.com",
    address: "Deshpande Nagar, Hubli, Karnataka",
    gstin: null,
  },
];

const PRODUCT_SPECS: ProductSeedSpec[] = [
  {
    id: "prod-01",
    name: "Mobil 1 5W-30 Synthetic Oil 4L",
    sku: "OIL-MOB-5W30-4L",
    category_id: "cat-engine-oil",
    brand: "Mobil",
    compatible_model: "BMW, Audi",
    supplier_id: "sup-sahil",
    unit: "Piece",
    purchase_price: 3600,
    selling_price: 4400,
    opening_stock: 24,
    reorder_level: 6,
    hsn_code: "27101980",
    part_number: "MOB1-5W30-4L",
    warranty_months: 0,
  },
  {
    id: "prod-02",
    name: "Castrol Edge 5W-40 Oil 4L",
    sku: "OIL-CAS-5W40-4L",
    category_id: "cat-engine-oil",
    brand: "Castrol",
    compatible_model: "Mercedes-Benz",
    supplier_id: "sup-sahil",
    unit: "Piece",
    purchase_price: 3500,
    selling_price: 4300,
    opening_stock: 20,
    reorder_level: 6,
    hsn_code: "27101980",
    part_number: "CAS-EDGE-5W40",
    warranty_months: 0,
  },
  {
    id: "prod-03",
    name: "Toyota Genuine 15W-40 Diesel Oil 5L",
    sku: "OIL-TOY-15W40-5L",
    category_id: "cat-engine-oil",
    brand: "Toyota",
    compatible_model: "Fortuner",
    supplier_id: "sup-shifan",
    unit: "Piece",
    purchase_price: 2600,
    selling_price: 3200,
    opening_stock: 18,
    reorder_level: 5,
    hsn_code: "27101980",
    part_number: "TOY-08883-5L",
    warranty_months: 0,
  },
  {
    id: "prod-04",
    name: "BMW 3 Series Oil Filter",
    sku: "FLT-BMW-3S-OIL",
    category_id: "cat-filters",
    brand: "Mann",
    compatible_model: "BMW",
    supplier_id: "sup-muheeb",
    unit: "Piece",
    purchase_price: 650,
    selling_price: 950,
    opening_stock: 15,
    reorder_level: 5,
    hsn_code: "84212300",
    part_number: "HU816X",
    warranty_months: 6,
  },
  {
    id: "prod-05",
    name: "Audi A4 Air Filter",
    sku: "FLT-AUD-A4-AIR",
    category_id: "cat-filters",
    brand: "Bosch",
    compatible_model: "Audi",
    supplier_id: "sup-muheeb",
    unit: "Piece",
    purchase_price: 900,
    selling_price: 1350,
    opening_stock: 10,
    reorder_level: 4,
    hsn_code: "84213100",
    part_number: "F026400289",
    warranty_months: 6,
  },
  {
    id: "prod-06",
    name: "Fortuner Diesel Fuel Filter",
    sku: "FLT-TOY-FOR-FUEL",
    category_id: "cat-filters",
    brand: "Denso",
    compatible_model: "Fortuner",
    supplier_id: "sup-shifan",
    unit: "Piece",
    purchase_price: 1100,
    selling_price: 1600,
    opening_stock: 3,
    reorder_level: 5,
    hsn_code: "84212300",
    part_number: "DEN-23390-0L070",
    warranty_months: 6,
  },
  {
    id: "prod-07",
    name: "Mercedes C-Class Cabin Filter",
    sku: "FLT-MB-CC-CAB",
    category_id: "cat-filters",
    brand: "Mann",
    compatible_model: "Mercedes-Benz",
    supplier_id: "sup-muheeb",
    unit: "Piece",
    purchase_price: 700,
    selling_price: 1100,
    opening_stock: 12,
    reorder_level: 4,
    hsn_code: "84213920",
    part_number: "CUK26007",
    warranty_months: 6,
  },
  {
    id: "prod-08",
    name: "BMW Front Brake Pad Set",
    sku: "BRK-BMW-3S-F",
    category_id: "cat-brake-parts",
    brand: "Brembo",
    compatible_model: "BMW",
    supplier_id: "sup-malik",
    unit: "Set",
    purchase_price: 5200,
    selling_price: 7200,
    opening_stock: 8,
    reorder_level: 3,
    hsn_code: "87083000",
    part_number: "P06088N",
    warranty_months: 12,
  },
  {
    id: "prod-09",
    name: "Audi A4 Front Brake Disc Pair",
    sku: "BRK-AUD-A4-DISC",
    category_id: "cat-brake-parts",
    brand: "Bosch",
    compatible_model: "Audi",
    supplier_id: "sup-malik",
    unit: "Pair",
    purchase_price: 7800,
    selling_price: 10500,
    opening_stock: 4,
    reorder_level: 3,
    hsn_code: "87083000",
    part_number: "0986479751",
    warranty_months: 12,
  },
  {
    id: "prod-10",
    name: "Fortuner Front Brake Pad Set",
    sku: "BRK-TOY-FOR-F",
    category_id: "cat-brake-parts",
    brand: "Toyota",
    compatible_model: "Fortuner",
    supplier_id: "sup-shifan",
    unit: "Set",
    purchase_price: 2800,
    selling_price: 3900,
    opening_stock: 2,
    reorder_level: 4,
    hsn_code: "87083000",
    part_number: "TOY-04465-0K240",
    warranty_months: 12,
  },
  {
    id: "prod-11",
    name: "Mercedes E-Class Shock Absorber",
    sku: "SUS-MB-EC-SHK",
    category_id: "cat-suspension",
    brand: "Sachs",
    compatible_model: "Mercedes-Benz",
    supplier_id: "sup-malik",
    unit: "Piece",
    purchase_price: 6500,
    selling_price: 8800,
    opening_stock: 6,
    reorder_level: 2,
    hsn_code: "87088000",
    part_number: "SAC-317368",
    warranty_months: 12,
  },
  {
    id: "prod-12",
    name: "Fortuner Front Stabilizer Link Pair",
    sku: "SUS-TOY-FOR-STB",
    category_id: "cat-suspension",
    brand: "Toyota",
    compatible_model: "Fortuner",
    supplier_id: "sup-shifan",
    unit: "Pair",
    purchase_price: 1400,
    selling_price: 2100,
    opening_stock: 9,
    reorder_level: 3,
    hsn_code: "87088000",
    part_number: "TOY-48820-0K030",
    warranty_months: 6,
  },
  {
    id: "prod-13",
    name: "Exide 12V 74Ah Car Battery",
    sku: "BAT-EXD-74AH",
    category_id: "cat-batteries",
    brand: "Exide",
    compatible_model: "BMW, Audi, Mercedes-Benz",
    supplier_id: "sup-sahil",
    unit: "Piece",
    purchase_price: 7500,
    selling_price: 9400,
    opening_stock: 7,
    reorder_level: 3,
    hsn_code: "85071000",
    part_number: "EXD-DIN74",
    warranty_months: 36,
  },
  {
    id: "prod-14",
    name: "Philips LED Headlight Bulb H7 Pair",
    sku: "LGT-PHL-H7-LED",
    category_id: "cat-lighting",
    brand: "Philips",
    compatible_model: "Audi, BMW",
    supplier_id: "sup-sahil",
    unit: "Pair",
    purchase_price: 2200,
    selling_price: 3100,
    opening_stock: 14,
    reorder_level: 4,
    hsn_code: "85392120",
    part_number: "PHL-11972U50",
    warranty_months: 12,
  },
  {
    id: "prod-15",
    name: "Bosch Aerotwin Wiper Blade Set",
    sku: "WPR-BSH-AERO-SET",
    category_id: "cat-wipers",
    brand: "Bosch",
    compatible_model: "Mercedes-Benz, BMW",
    supplier_id: "sup-muheeb",
    unit: "Set",
    purchase_price: 1300,
    selling_price: 1900,
    opening_stock: 16,
    reorder_level: 5,
    hsn_code: "85124000",
    part_number: "3397007297",
    warranty_months: 6,
  },
  {
    id: "prod-16",
    name: "3M Car Shampoo and Wax 1L",
    sku: "CAR-3M-SHMP-1L",
    category_id: "cat-car-care",
    brand: "3M",
    compatible_model: "All cars",
    supplier_id: "sup-sahil",
    unit: "Piece",
    purchase_price: 380,
    selling_price: 600,
    opening_stock: 30,
    reorder_level: 8,
    hsn_code: "34053000",
    part_number: "3M-IA260166",
    warranty_months: 0,
  },
];

interface PurchaseSeedSpec {
  id: string;
  invoice_number: string;
  supplier_id: string;
  daysAgo: number;
  payment_status: PaymentStatusDb;
  notes: string;
  items: Array<{ product_id: string; quantity: number }>;
}

const PURCHASE_SPECS: PurchaseSeedSpec[] = [
  {
    id: "pur-demo-01",
    invoice_number: "SUP-SAH-001",
    supplier_id: "sup-sahil",
    daysAgo: 43,
    payment_status: "paid",
    notes: "Received — Engine oils and Exide DIN74 batteries stock-in",
    items: [
      { product_id: "prod-01", quantity: 10 },
      { product_id: "prod-02", quantity: 8 },
      { product_id: "prod-13", quantity: 6 },
    ],
  },
  {
    id: "pur-demo-02",
    invoice_number: "SUP-SHF-002",
    supplier_id: "sup-shifan",
    daysAgo: 39,
    payment_status: "paid",
    notes: "Received — Toyota Fortuner service parts batch",
    items: [
      { product_id: "prod-03", quantity: 10 },
      { product_id: "prod-06", quantity: 6 },
      { product_id: "prod-10", quantity: 5 },
      { product_id: "prod-12", quantity: 6 },
    ],
  },
  {
    id: "pur-demo-03",
    invoice_number: "SUP-MLK-003",
    supplier_id: "sup-malik",
    daysAgo: 34,
    payment_status: "paid",
    notes: "Received — Brembo brake pads, Bosch discs & Sachs dampers",
    items: [
      { product_id: "prod-08", quantity: 6 },
      { product_id: "prod-09", quantity: 5 },
      { product_id: "prod-11", quantity: 5 },
    ],
  },
  {
    id: "pur-demo-04",
    invoice_number: "SUP-MHB-004",
    supplier_id: "sup-muheeb",
    daysAgo: 29,
    payment_status: "paid",
    notes: "Received — German car OEM filters & Bosch wipers",
    items: [
      { product_id: "prod-04", quantity: 12 },
      { product_id: "prod-05", quantity: 10 },
      { product_id: "prod-07", quantity: 10 },
      { product_id: "prod-15", quantity: 8 },
    ],
  },
  {
    id: "pur-demo-05",
    invoice_number: "SUP-SAH-005",
    supplier_id: "sup-sahil",
    daysAgo: 22,
    payment_status: "paid",
    notes: "Received — Lighting, car care & synthetic oil replenishment",
    items: [
      { product_id: "prod-14", quantity: 10 },
      { product_id: "prod-16", quantity: 20 },
      { product_id: "prod-01", quantity: 6 },
    ],
  },
  {
    id: "pur-demo-06",
    invoice_number: "SUP-MHB-006",
    supplier_id: "sup-muheeb",
    daysAgo: 15,
    payment_status: "paid",
    notes: "Received — Fast-moving service filter restock",
    items: [
      { product_id: "prod-04", quantity: 8 },
      { product_id: "prod-05", quantity: 6 },
      { product_id: "prod-07", quantity: 6 },
    ],
  },
  {
    id: "pur-demo-07",
    invoice_number: "SUP-MLK-007",
    supplier_id: "sup-malik",
    daysAgo: 9,
    payment_status: "partial",
    notes: "50% advance paid via NEFT; balance due to Malik Car Spares",
    items: [
      { product_id: "prod-08", quantity: 5 },
      { product_id: "prod-11", quantity: 5 },
    ],
  },
  {
    id: "pur-demo-08",
    invoice_number: "SUP-SHF-008",
    supplier_id: "sup-shifan",
    daysAgo: 4,
    payment_status: "pending",
    notes: "Pending credit settlement against 15-day supplier terms",
    items: [
      { product_id: "prod-03", quantity: 8 },
      { product_id: "prod-12", quantity: 6 },
    ],
  },
];

interface SaleSeedSpec {
  index: number;
  daysAgo: number;
  hour: number;
  minute: number;
  customer_id: string | null;
  payment_method: PaymentMethodDb;
  payment_status: PaymentStatusDb;
  partialRatio?: number;
  cashierId: string;
  items: Array<{ product_id: string; quantity: number }>;
  notes: string;
  cancelledReason?: string;
  partialReturn?: {
    product_id: string;
    quantity: number;
    reason: string;
  };
}

const SALE_SPECS: SaleSeedSpec[] = [
  {
    index: 1,
    daysAgo: 29,
    hour: 11,
    minute: 15,
    customer_id: null,
    payment_method: "upi",
    payment_status: "paid",
    cashierId: CASHIER_ID,
    items: [{ product_id: "prod-16", quantity: 2 }],
    notes: "Walk-in detailing supplies",
  },
  {
    index: 2,
    daysAgo: 28,
    hour: 14,
    minute: 20,
    customer_id: "cust-shifan",
    payment_method: "cash",
    payment_status: "paid",
    cashierId: CASHIER_ID,
    items: [
      { product_id: "prod-01", quantity: 1 },
      { product_id: "prod-04", quantity: 2 },
      { product_id: "prod-15", quantity: 1 },
    ],
    notes: "BMW 3 Series routine oil service",
  },
  {
    index: 3,
    daysAgo: 27,
    hour: 16,
    minute: 40,
    customer_id: "cust-krishna",
    payment_method: "upi",
    payment_status: "paid",
    cashierId: CASHIER_ID,
    items: [
      { product_id: "prod-03", quantity: 2 },
      { product_id: "prod-06", quantity: 2 },
    ],
    notes: "Fortuner diesel 40k service",
  },
  {
    index: 4,
    daysAgo: 25,
    hour: 12,
    minute: 10,
    customer_id: "cust-huzaif",
    payment_method: "card",
    payment_status: "paid",
    cashierId: CASHIER_ID,
    items: [
      { product_id: "prod-05", quantity: 2 },
      { product_id: "prod-09", quantity: 1 },
    ],
    notes: "Audi A4 front brake rotor replacement",
  },
  {
    index: 5,
    daysAgo: 24,
    hour: 15,
    minute: 35,
    customer_id: "cust-asif",
    payment_method: "upi",
    payment_status: "paid",
    cashierId: MANAGER_ID,
    items: [
      { product_id: "prod-02", quantity: 1 },
      { product_id: "prod-07", quantity: 2 },
    ],
    notes: "Mercedes C-Class AC cabin service",
  },
  {
    index: 6,
    daysAgo: 22,
    hour: 11,
    minute: 50,
    customer_id: "cust-krishna",
    payment_method: "cash",
    payment_status: "paid",
    cashierId: CASHIER_ID,
    items: [
      { product_id: "prod-10", quantity: 2 },
      { product_id: "prod-12", quantity: 1 },
    ],
    notes: "Fortuner front brakes and suspension links",
  },
  {
    index: 7,
    daysAgo: 21,
    hour: 10,
    minute: 45,
    customer_id: "cust-shifan",
    payment_method: "card",
    payment_status: "paid",
    cashierId: CASHIER_ID,
    items: [
      { product_id: "prod-08", quantity: 1 },
      { product_id: "prod-14", quantity: 1 },
    ],
    notes: "BMW Brembo brake pads & Philips H7 LED upgrade",
  },
  {
    index: 8,
    daysAgo: 21,
    hour: 17,
    minute: 25,
    customer_id: null,
    payment_method: "cash",
    payment_status: "paid",
    cashierId: CASHIER_ID,
    items: [
      { product_id: "prod-01", quantity: 1 },
      { product_id: "prod-16", quantity: 2 },
    ],
    notes: "Walk-in workshop counter bill",
  },
  {
    index: 9,
    daysAgo: 19,
    hour: 13,
    minute: 15,
    customer_id: "cust-huzaif",
    payment_method: "upi",
    payment_status: "paid",
    cashierId: CASHIER_ID,
    items: [
      { product_id: "prod-01", quantity: 2 },
      { product_id: "prod-05", quantity: 1 },
      { product_id: "prod-09", quantity: 1 },
    ],
    notes: "Audi A4 major service package",
  },
  {
    index: 10,
    daysAgo: 18,
    hour: 16,
    minute: 5,
    customer_id: "cust-asif",
    payment_method: "cash",
    payment_status: "paid",
    cashierId: CASHIER_ID,
    items: [
      { product_id: "prod-11", quantity: 1 },
      { product_id: "prod-15", quantity: 1 },
    ],
    notes: "Mercedes E-Class front damper & wiper replacement",
  },
  {
    index: 11,
    daysAgo: 17,
    hour: 12,
    minute: 40,
    customer_id: null,
    payment_method: "cash",
    payment_status: "paid",
    cashierId: MANAGER_ID,
    items: [
      { product_id: "prod-15", quantity: 1 },
      { product_id: "prod-16", quantity: 1 },
    ],
    notes: "Walk-in counter order",
    cancelledReason: "Customer cancelled — ordered wrong wiper arm length",
  },
  {
    index: 12,
    daysAgo: 16,
    hour: 15,
    minute: 10,
    customer_id: "cust-krishna",
    payment_method: "bank_transfer",
    payment_status: "paid",
    cashierId: CASHIER_ID,
    items: [
      { product_id: "prod-03", quantity: 1 },
      { product_id: "prod-06", quantity: 2 },
      { product_id: "prod-10", quantity: 1 },
    ],
    notes: "Fortuner fleet brake & fuel filter order",
  },
  {
    index: 13,
    daysAgo: 14,
    hour: 11,
    minute: 30,
    customer_id: "cust-shifan",
    payment_method: "credit",
    payment_status: "pending",
    cashierId: CASHIER_ID,
    items: [
      { product_id: "prod-04", quantity: 2 },
      { product_id: "prod-08", quantity: 1 },
      { product_id: "prod-13", quantity: 1 },
    ],
    notes: "Credit bill — BMW battery & brake overhaul (7 days credit)",
  },
  {
    index: 14,
    daysAgo: 14,
    hour: 18,
    minute: 0,
    customer_id: "cust-huzaif",
    payment_method: "upi",
    payment_status: "paid",
    cashierId: CASHIER_ID,
    items: [
      { product_id: "prod-09", quantity: 1 },
      { product_id: "prod-14", quantity: 1 },
    ],
    notes: "Audi spare brake discs & headlight pair",
  },
  {
    index: 15,
    daysAgo: 12,
    hour: 14,
    minute: 5,
    customer_id: "cust-asif",
    payment_method: "card",
    payment_status: "paid",
    cashierId: MANAGER_ID,
    items: [
      { product_id: "prod-02", quantity: 2 },
      { product_id: "prod-07", quantity: 2 },
      { product_id: "prod-16", quantity: 1 },
    ],
    notes: "Mercedes periodic maintenance & car care",
  },
  {
    index: 16,
    daysAgo: 11,
    hour: 12,
    minute: 20,
    customer_id: null,
    payment_method: "upi",
    payment_status: "paid",
    cashierId: CASHIER_ID,
    items: [
      { product_id: "prod-01", quantity: 1 },
      { product_id: "prod-14", quantity: 1 },
    ],
    notes: "Walk-in workshop purchase",
  },
  {
    index: 17,
    daysAgo: 10,
    hour: 15,
    minute: 45,
    customer_id: "cust-krishna",
    payment_method: "cash",
    payment_status: "paid",
    cashierId: CASHIER_ID,
    items: [
      { product_id: "prod-12", quantity: 2 },
      { product_id: "prod-10", quantity: 1 },
    ],
    notes: "Fortuner suspension link pairs & brake pads",
  },
  {
    index: 18,
    daysAgo: 9,
    hour: 11,
    minute: 5,
    customer_id: "cust-shifan",
    payment_method: "upi",
    payment_status: "paid",
    cashierId: CASHIER_ID,
    items: [
      { product_id: "prod-01", quantity: 1 },
      { product_id: "prod-04", quantity: 2 },
    ],
    notes: "BMW quick oil & filter top-up",
  },
  {
    index: 19,
    daysAgo: 8,
    hour: 16,
    minute: 30,
    customer_id: "cust-asif",
    payment_method: "card",
    payment_status: "paid",
    cashierId: MANAGER_ID,
    items: [
      { product_id: "prod-02", quantity: 2 },
      { product_id: "prod-15", quantity: 2 },
    ],
    notes: "Mercedes oil & wiper blade sets",
    partialReturn: {
      product_id: "prod-15",
      quantity: 1,
      reason: "Customer had an extra Bosch wiper set in trunk",
    },
  },
  {
    index: 20,
    daysAgo: 7,
    hour: 10,
    minute: 50,
    customer_id: "cust-huzaif",
    payment_method: "credit",
    payment_status: "partial",
    partialRatio: 0.5,
    cashierId: CASHIER_ID,
    items: [
      { product_id: "prod-05", quantity: 1 },
      { product_id: "prod-09", quantity: 1 },
      { product_id: "prod-13", quantity: 1 },
    ],
    notes: "Audi battery + disc pair — 50% advance received, balance pending",
  },
  {
    index: 21,
    daysAgo: 7,
    hour: 17,
    minute: 15,
    customer_id: "cust-krishna",
    payment_method: "upi",
    payment_status: "paid",
    cashierId: CASHIER_ID,
    items: [
      { product_id: "prod-03", quantity: 2 },
      { product_id: "prod-16", quantity: 1 },
    ],
    notes: "Fortuner engine oil & exterior care",
  },
  {
    index: 22,
    daysAgo: 6,
    hour: 13,
    minute: 55,
    customer_id: null,
    payment_method: "cash",
    payment_status: "paid",
    cashierId: CASHIER_ID,
    items: [
      { product_id: "prod-07", quantity: 1 },
      { product_id: "prod-16", quantity: 2 },
    ],
    notes: "Walk-in accessory & cabin filter bill",
  },
  {
    index: 23,
    daysAgo: 4,
    hour: 15,
    minute: 20,
    customer_id: "cust-shifan",
    payment_method: "bank_transfer",
    payment_status: "paid",
    cashierId: MANAGER_ID,
    items: [
      { product_id: "prod-01", quantity: 1 },
      { product_id: "prod-04", quantity: 2 },
      { product_id: "prod-08", quantity: 1 },
    ],
    notes: "BMW brake & oil service settled by NEFT",
  },
  {
    index: 24,
    daysAgo: 3,
    hour: 12,
    minute: 10,
    customer_id: "cust-krishna",
    payment_method: "upi",
    payment_status: "paid",
    cashierId: CASHIER_ID,
    items: [
      { product_id: "prod-03", quantity: 1 },
      { product_id: "prod-06", quantity: 2 },
      { product_id: "prod-12", quantity: 1 },
    ],
    notes: "Fortuner fuel filters & stabilizer kit",
  },
  {
    index: 25,
    daysAgo: 2,
    hour: 14,
    minute: 40,
    customer_id: "cust-asif",
    payment_method: "card",
    payment_status: "paid",
    cashierId: CASHIER_ID,
    items: [
      { product_id: "prod-02", quantity: 1 },
      { product_id: "prod-07", quantity: 1 },
      { product_id: "prod-11", quantity: 1 },
    ],
    notes: "Mercedes suspension shock & cabin filter",
  },
  {
    index: 26,
    daysAgo: 2,
    hour: 18,
    minute: 25,
    customer_id: "cust-huzaif",
    payment_method: "upi",
    payment_status: "paid",
    cashierId: CASHIER_ID,
    items: [
      { product_id: "prod-01", quantity: 1 },
      { product_id: "prod-05", quantity: 2 },
      { product_id: "prod-09", quantity: 1 },
    ],
    notes: "Audi A4 brake rotor & air filter service",
  },
  {
    index: 27,
    daysAgo: 1,
    hour: 11,
    minute: 35,
    customer_id: "cust-shifan",
    payment_method: "cash",
    payment_status: "paid",
    cashierId: CASHIER_ID,
    items: [
      { product_id: "prod-14", quantity: 1 },
      { product_id: "prod-15", quantity: 1 },
      { product_id: "prod-16", quantity: 1 },
    ],
    notes: "BMW monsoon visibility & wash bundle",
  },
  {
    index: 28,
    daysAgo: 0,
    hour: 11,
    minute: 15,
    customer_id: "cust-krishna",
    payment_method: "upi",
    payment_status: "paid",
    cashierId: CASHIER_ID,
    items: [
      { product_id: "prod-03", quantity: 1 },
      { product_id: "prod-10", quantity: 1 },
      { product_id: "prod-15", quantity: 1 },
    ],
    notes: "Same-day Fortuner service & wiper replacement",
  },
];

function buildPresentationDemoState(baseNow = new Date()): DemoStoreState {
  const createdBase = isoIstDaysAgo(baseNow, 50, 9, 30);

  const suppliers: SupplierRow[] = SUPPLIER_SPECS.map((s) => ({
    id: s.id,
    business_id: DEMO_BUSINESS_ID,
    name: s.name,
    phone: s.phone,
    email: s.email,
    address: s.address,
    gst_number: s.gst_number,
    created_at: createdBase,
  }));

  const customers: CustomerRow[] = CUSTOMER_SPECS.map((c) => ({
    id: c.id,
    business_id: DEMO_BUSINESS_ID,
    name: c.name,
    car_model: c.car_model,
    vehicle_number: c.vehicle_number,
    phone: c.phone,
    email: c.email,
    address: c.address,
    state: "Karnataka",
    gstin: c.gstin,
    created_at: createdBase,
  }));

  const productsMap = new Map<string, ProductRow>();
  const stockMovements: StockMovementRow[] = [];

  for (const spec of PRODUCT_SPECS) {
    const product: ProductRow = {
      id: spec.id,
      business_id: DEMO_BUSINESS_ID,
      category_id: spec.category_id,
      supplier_id: spec.supplier_id,
      name: spec.name,
      sku: spec.sku,
      barcode: `890${spec.sku.replace(/[^A-Z0-9]/g, "").slice(0, 9)}`,
      brand: spec.brand,
      compatible_model: spec.compatible_model,
      part_number: spec.part_number,
      hsn_code: spec.hsn_code,
      warranty_months: spec.warranty_months,
      description: `${spec.brand} genuine auto spare for ${spec.compatible_model}.`,
      unit: spec.unit,
      purchase_price: spec.purchase_price,
      selling_price: spec.selling_price,
      tax_rate: 18,
      current_stock: spec.opening_stock,
      reorder_level: spec.reorder_level,
      image_url: null,
      is_active: true,
      created_at: createdBase,
      updated_at: createdBase,
    };
    productsMap.set(product.id, product);

    stockMovements.push({
      id: `mov-open-${spec.id}`,
      business_id: DEMO_BUSINESS_ID,
      product_id: spec.id,
      movement_type: "adjustment",
      quantity_change: spec.opening_stock,
      reference_id: null,
      reference_type: "opening_stock",
      note: "Opening stock balance",
      user_id: OWNER_ID,
      created_at: createdBase,
    });
  }

  const purchases: PurchaseRow[] = [];
  const purchaseItems: PurchaseItemRow[] = [];
  const sales: SaleRow[] = [];
  const saleItems: SaleItemRow[] = [];
  const saleReturns: SaleReturnRecord[] = [];
  const notifications: NotificationRow[] = [];

  type TimelineEvent =
    | { kind: "purchase"; sortKey: number; spec: PurchaseSeedSpec }
    | { kind: "sale"; sortKey: number; spec: SaleSeedSpec };

  const timeline: TimelineEvent[] = [
    ...PURCHASE_SPECS.map((spec) => ({
      kind: "purchase" as const,
      sortKey: -spec.daysAgo,
      spec,
    })),
    ...SALE_SPECS.map((spec) => ({
      kind: "sale" as const,
      sortKey: -spec.daysAgo + spec.index * 0.001,
      spec,
    })),
  ].sort((a, b) => a.sortKey - b.sortKey);

  for (const ev of timeline) {
    if (ev.kind === "purchase") {
      const pSpec = ev.spec;
      const ts = isoIstDaysAgo(baseNow, pSpec.daysAgo, 10, 30);
      const purchaseDate = dateOnlyFromIsoIst(ts);
      let subtotal = 0;
      let taxAmount = 0;

      pSpec.items.forEach((line, idx) => {
        const prod = productsMap.get(line.product_id)!;
        const lineSub = Number((line.quantity * prod.purchase_price).toFixed(2));
        const lineTax = Number((lineSub * (prod.tax_rate / 100)).toFixed(2));
        const lineTotal = Number((lineSub + lineTax).toFixed(2));
        subtotal += lineSub;
        taxAmount += lineTax;

        purchaseItems.push({
          id: `pi-${pSpec.id}-${idx + 1}`,
          purchase_id: pSpec.id,
          product_id: prod.id,
          quantity: line.quantity,
          purchase_price: prod.purchase_price,
          tax_rate: prod.tax_rate,
          line_total: lineTotal,
        });

        prod.current_stock += line.quantity;
        prod.updated_at = ts;

        stockMovements.push({
          id: `mov-${pSpec.id}-${idx + 1}`,
          business_id: DEMO_BUSINESS_ID,
          product_id: prod.id,
          movement_type: "purchase",
          quantity_change: line.quantity,
          reference_id: pSpec.id,
          reference_type: "purchase",
          note: `Purchase Invoice ${pSpec.invoice_number}`,
          user_id: OWNER_ID,
          created_at: ts,
        });
      });

      const totalAmount = Number((subtotal + taxAmount).toFixed(2));
      const amountPaid =
        pSpec.payment_status === "paid"
          ? totalAmount
          : pSpec.payment_status === "partial"
            ? Number((totalAmount * 0.5).toFixed(2))
            : 0;
      const dueAmount = Number(Math.max(totalAmount - amountPaid, 0).toFixed(2));

      purchases.push({
        id: pSpec.id,
        business_id: DEMO_BUSINESS_ID,
        supplier_id: pSpec.supplier_id,
        user_id: OWNER_ID,
        invoice_number: pSpec.invoice_number,
        purchase_date: purchaseDate,
        subtotal: Number(subtotal.toFixed(2)),
        discount_amount: 0,
        tax_amount: Number(taxAmount.toFixed(2)),
        total_amount: totalAmount,
        payment_status: pSpec.payment_status,
        amount_paid: amountPaid,
        due_amount: dueAmount,
        notes: pSpec.notes,
        is_cancelled: false,
        cancelled_at: null,
        cancellation_reason: null,
        created_at: ts,
      });
    } else {
      const sSpec = ev.spec;
      const saleId = `sale-demo-${String(sSpec.index).padStart(2, "0")}`;
      const invoiceNumber = `INV-${String(sSpec.index).padStart(6, "0")}`;
      const ts = isoIstDaysAgo(
        baseNow,
        sSpec.daysAgo,
        sSpec.hour,
        sSpec.minute,
        true
      );
      const cust = customers.find((c) => c.id === sSpec.customer_id);

      let subtotal = 0;
      let taxTotal = 0;
      const createdLines: SaleItemRow[] = [];

      sSpec.items.forEach((line, idx) => {
        const prod = productsMap.get(line.product_id)!;
        const lineSub = Number((line.quantity * prod.selling_price).toFixed(2));
        const lineTax = Number((lineSub * (prod.tax_rate / 100)).toFixed(2));
        const lineTotal = Number((lineSub + lineTax).toFixed(2));

        subtotal += lineSub;
        taxTotal += lineTax;

        const saleItemRow: SaleItemRow = {
          id: `si-${saleId}-${idx + 1}`,
          sale_id: saleId,
          product_id: prod.id,
          product_name: prod.name,
          hsn_code: prod.hsn_code ?? null,
          quantity: line.quantity,
          unit_price: prod.selling_price,
          cost_price: prod.purchase_price,
          discount_amount: 0,
          tax_rate: prod.tax_rate,
          line_total: lineTotal,
        };
        createdLines.push(saleItemRow);
        saleItems.push(saleItemRow);

        prod.current_stock -= line.quantity;
        prod.updated_at = ts;

        stockMovements.push({
          id: `mov-${saleId}-${idx + 1}`,
          business_id: DEMO_BUSINESS_ID,
          product_id: prod.id,
          movement_type: "sale",
          quantity_change: -line.quantity,
          reference_id: saleId,
          reference_type: "sale",
          note: `POS Sale ${invoiceNumber}`,
          user_id: sSpec.cashierId,
          created_at: ts,
        });
      });

      const totalAmount = Number((subtotal + taxTotal).toFixed(2));
      const gstSplit = computeGstSplit(taxTotal, "Karnataka", "Karnataka");

      const amountPaid =
        sSpec.payment_status === "paid"
          ? totalAmount
          : sSpec.payment_status === "partial"
            ? Number((totalAmount * (sSpec.partialRatio ?? 0.5)).toFixed(2))
            : 0;
      let dueAmount = Number(Math.max(totalAmount - amountPaid, 0).toFixed(2));

      let isCancelled = false;
      let cancelledAt: string | null = null;
      let cancellationReason: string | null = null;

      if (sSpec.cancelledReason) {
        const cancelTs = isoIstDaysAgo(
          baseNow,
          Math.max(sSpec.daysAgo - 1, 0),
          17,
          0,
          true
        );
        isCancelled = true;
        cancelledAt = cancelTs;
        cancellationReason = sSpec.cancelledReason;
        dueAmount = 0;

        createdLines.forEach((line, idx) => {
          const prod = productsMap.get(line.product_id)!;
          prod.current_stock += line.quantity;
          prod.updated_at = cancelTs;

          stockMovements.push({
            id: `mov-cancel-${saleId}-${idx + 1}`,
            business_id: DEMO_BUSINESS_ID,
            product_id: prod.id,
            movement_type: "return",
            quantity_change: line.quantity,
            reference_id: saleId,
            reference_type: "sale_cancellation",
            note: `${sSpec.cancelledReason} (${invoiceNumber})`,
            user_id: MANAGER_ID,
            created_at: cancelTs,
          });
        });

        notifications.push({
          id: `notif-cancel-${saleId}`,
          business_id: DEMO_BUSINESS_ID,
          user_id: null,
          title: `Sale cancelled · ${invoiceNumber}`,
          message: `Invoice cancelled and billed stock restored (${sSpec.cancelledReason}).`,
          type: "sale",
          is_read: true,
          created_at: cancelTs,
        });
      }

      if (sSpec.partialReturn && !isCancelled) {
        const retSpec = sSpec.partialReturn;
        const retLine = createdLines.find(
          (l) => l.product_id === retSpec.product_id
        )!;
        const returnTs = isoIstDaysAgo(
          baseNow,
          Math.max(sSpec.daysAgo - 1, 0),
          16,
          45,
          true
        );
        const perUnit = retLine.line_total / retLine.quantity;
        const refundAmount = Number((perUnit * retSpec.quantity).toFixed(2));

        const prod = productsMap.get(retSpec.product_id)!;
        prod.current_stock += retSpec.quantity;
        prod.updated_at = returnTs;

        stockMovements.push({
          id: `mov-ret-${saleId}`,
          business_id: DEMO_BUSINESS_ID,
          product_id: prod.id,
          movement_type: "return",
          quantity_change: retSpec.quantity,
          reference_id: saleId,
          reference_type: "sale_return",
          note: `Partial return (${invoiceNumber}): ${retSpec.reason}`,
          user_id: MANAGER_ID,
          created_at: returnTs,
        });

        saleReturns.push({
          id: `ret-demo-${saleId}`,
          sale_id: saleId,
          items: [
            {
              sale_item_id: retLine.id,
              product_id: prod.id,
              product_name: prod.name,
              quantity: retSpec.quantity,
              refund_amount: refundAmount,
            },
          ],
          total_refund: refundAmount,
          reason: retSpec.reason,
          user_id: MANAGER_ID,
          created_at: returnTs,
        });

        notifications.push({
          id: `notif-ret-${saleId}`,
          business_id: DEMO_BUSINESS_ID,
          user_id: null,
          title: `Items returned · ${invoiceNumber}`,
          message: `Restored ${retSpec.quantity} ${prod.unit} of ${prod.name} and recorded refund of ₹${refundAmount.toFixed(2)}.`,
          type: "sale",
          is_read: true,
          created_at: returnTs,
        });
      }

      const saleRow: SaleRow = {
        id: saleId,
        business_id: DEMO_BUSINESS_ID,
        customer_id: sSpec.customer_id,
        user_id: sSpec.cashierId,
        invoice_number: invoiceNumber,
        sale_date: ts,
        subtotal: Number(subtotal.toFixed(2)),
        discount_amount: 0,
        tax_amount: Number(taxTotal.toFixed(2)),
        total_amount: totalAmount,
        payment_method: sSpec.payment_method,
        payment_status: sSpec.payment_status,
        amount_paid: amountPaid,
        due_amount: dueAmount,
        customer_state: "Karnataka",
        customer_gstin: cust?.gstin ?? null,
        vehicle_number: cust?.vehicle_number ?? null,
        tax_type: gstSplit.taxType,
        cgst_amount: gstSplit.cgst,
        sgst_amount: gstSplit.sgst,
        igst_amount: gstSplit.igst,
        notes: sSpec.notes,
        is_cancelled: isCancelled,
        cancelled_at: cancelledAt,
        cancellation_reason: cancellationReason,
        created_at: ts,
      };
      sales.push(saleRow);

      if (!isCancelled && dueAmount > 0 && cust) {
        notifications.push({
          id: `notif-due-${saleId}`,
          business_id: DEMO_BUSINESS_ID,
          user_id: null,
          title: `Pending payment reminder · ${invoiceNumber}`,
          message: `${cust.name} (${cust.vehicle_number}) has ₹${dueAmount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} pending against ${invoiceNumber}.`,
          type: "sale",
          is_read: false,
          created_at: ts,
        });
      }
    }
  }

  const products = Array.from(productsMap.values());
  const activeLowStockAlerts: Record<string, ActiveAlertEntry> = {};

  for (const product of products) {
    if (product.is_active && product.current_stock <= product.reorder_level) {
      const level: "low_stock" | "out_of_stock" =
        product.current_stock <= 0 ? "out_of_stock" : "low_stock";
      const notifId = `notif-low-${product.id}`;
      notifications.push({
        id: notifId,
        business_id: DEMO_BUSINESS_ID,
        user_id: null,
        title:
          level === "out_of_stock"
            ? `Out of stock: ${product.name}`
            : `Low stock alert: ${product.name}`,
        message: `SKU ${product.sku}: ${product.current_stock} ${product.unit} left (reorder level: ${product.reorder_level} ${product.unit}).`,
        type: "low_stock",
        is_read: false,
        created_at: isoIstDaysAgo(baseNow, 0, 9, 45),
      });
      activeLowStockAlerts[product.id] = {
        notificationId: notifId,
        status: level,
      };
    }
  }

  notifications.sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
  purchases.sort(
    (a, b) =>
      new Date(b.purchase_date).getTime() - new Date(a.purchase_date).getTime()
  );
  sales.sort(
    (a, b) =>
      new Date(b.sale_date).getTime() - new Date(a.sale_date).getTime()
  );
  stockMovements.sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  return {
    business: structuredClone(DEMO_BUSINESS),
    users: structuredClone(SAMPLE_STAFF_MEMBERS),
    activeUserId: OWNER_ID,
    categories: structuredClone(DEMO_CATEGORIES),
    suppliers,
    products,
    customers,
    purchases,
    purchaseItems,
    sales,
    saleItems,
    stockMovements,
    notifications,
    heldBills: [],
    saleReturns,
    settings: structuredClone(DEFAULT_WORKSPACE_SETTINGS),
    activeLowStockAlerts,
  };
}

const INITIAL_SNAPSHOT = buildPresentationDemoState();

export const DEMO_SUPPLIERS: SupplierRow[] = INITIAL_SNAPSHOT.suppliers;
export const DEMO_PRODUCTS: ProductRow[] = INITIAL_SNAPSHOT.products;
export const DEMO_CUSTOMERS: CustomerRow[] = INITIAL_SNAPSHOT.customers;
export const DEMO_PURCHASES: PurchaseRow[] = INITIAL_SNAPSHOT.purchases;
export const DEMO_PURCHASE_ITEMS: PurchaseItemRow[] =
  INITIAL_SNAPSHOT.purchaseItems;
export const DEMO_SALES: SaleRow[] = INITIAL_SNAPSHOT.sales;
export const DEMO_SALE_ITEMS: SaleItemRow[] = INITIAL_SNAPSHOT.saleItems;
export const DEMO_STOCK_MOVEMENTS: StockMovementRow[] =
  INITIAL_SNAPSHOT.stockMovements;
export const DEMO_NOTIFICATIONS: NotificationRow[] =
  INITIAL_SNAPSHOT.notifications;
export const DEMO_MONTHLY_BASELINE: Array<{
  month: string;
  sales: number;
  target: number;
  bills: number;
}> = [];
export const INITIAL_ACTIVE_LOW_STOCK_ALERTS: Record<
  string,
  ActiveAlertEntry
> = INITIAL_SNAPSHOT.activeLowStockAlerts;

export function createInitialDemoState(): DemoStoreState {
  return buildPresentationDemoState(new Date());
}

export function createBlankDemoState(): DemoStoreState {
  return structuredClone({
    business: DEMO_BUSINESS,
    users: SAMPLE_STAFF_MEMBERS,
    activeUserId: SAMPLE_STAFF_MEMBERS[0].id,
    categories: DEMO_CATEGORIES,
    suppliers: [],
    products: [],
    customers: [],
    purchases: [],
    purchaseItems: [],
    sales: [],
    saleItems: [],
    stockMovements: [],
    notifications: [],
    heldBills: [],
    saleReturns: [],
    settings: DEFAULT_WORKSPACE_SETTINGS,
    activeLowStockAlerts: {},
  });
}
