import type { NavItem } from "@/types";

export const ADMIN_BASE = "/admin" as const;

export function adminPath(path = ""): string {
  if (!path || path === "/") return ADMIN_BASE;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (normalized === ADMIN_BASE || normalized.startsWith(`${ADMIN_BASE}/`)) {
    return normalized;
  }
  return `${ADMIN_BASE}${normalized}`;
}

export const APP_BRAND = {
  name: "AlphaStock",
  tagline: "Smart Inventory. Better Business.",
  description:
    "Car Parts & Accessories Inventory, GST Billing, and Sales Analytics System.",
  storeName: "Hubli, Karnataka",
  ownerName: "Owner",
  ownerRole: "Store Owner",
} as const;

export const AUTO_PART_UNITS = [
  "Piece",
  "Set",
  "Pair",
  "Litre",
  "Kg",
  "Box",
] as const;

export const INDIAN_STATES: Array<{ name: string; code: string }> = [
  { name: "Karnataka", code: "29" },
  { name: "Andhra Pradesh", code: "37" },
  { name: "Assam", code: "18" },
  { name: "Bihar", code: "10" },
  { name: "Chhattisgarh", code: "22" },
  { name: "Delhi", code: "07" },
  { name: "Goa", code: "30" },
  { name: "Gujarat", code: "24" },
  { name: "Haryana", code: "06" },
  { name: "Himachal Pradesh", code: "02" },
  { name: "Jharkhand", code: "20" },
  { name: "Kerala", code: "32" },
  { name: "Madhya Pradesh", code: "23" },
  { name: "Maharashtra", code: "27" },
  { name: "Odisha", code: "21" },
  { name: "Punjab", code: "03" },
  { name: "Rajasthan", code: "08" },
  { name: "Tamil Nadu", code: "33" },
  { name: "Telangana", code: "36" },
  { name: "Uttar Pradesh", code: "09" },
  { name: "Uttarakhand", code: "05" },
  { name: "West Bengal", code: "19" },
];

export function getIndianStateCode(stateName?: string | null): string {
  const match = INDIAN_STATES.find(
    (s) => s.name.toLowerCase() === (stateName ?? "").trim().toLowerCase()
  );
  return match?.code ?? "29";
}

export const DEFAULT_AUTO_PART_CATEGORIES: Array<{
  id: string;
  name: string;
  description: string;
}> = [
  {
    id: "cat-engine-oil",
    name: "Engine Oil and Lubricants",
    description: "Engine oils, gear oils, coolants, and grease",
  },
  {
    id: "cat-filters",
    name: "Filters (Oil, Air, Fuel, Cabin)",
    description: "OEM and aftermarket oil, air, fuel, and AC cabin filters",
  },
  {
    id: "cat-brake-parts",
    name: "Brake Parts",
    description: "Brake pads, brake shoes, rotors, calipers, and brake fluids",
  },
  {
    id: "cat-suspension",
    name: "Suspension and Steering",
    description: "Shock absorbers, lower arms, ball joints, and tie-rod ends",
  },
  {
    id: "cat-batteries",
    name: "Batteries",
    description: "Automotive starter batteries, terminals, and distilled water",
  },
  {
    id: "cat-tyres",
    name: "Tyres and Tubes",
    description: "Tubeless car tyres, inner tubes, valves, and repair kits",
  },
  {
    id: "cat-lighting",
    name: "Lighting and Bulbs",
    description: "Halogen/LED headlight bulbs, fog lamps, and tail lamps",
  },
  {
    id: "cat-electrical",
    name: "Electrical Parts",
    description: "Alternators, starter motors, relays, fuses, and sensors",
  },
  {
    id: "cat-wipers",
    name: "Wipers",
    description: "Frameless and conventional wiper blades and washer pumps",
  },
  {
    id: "cat-accessories",
    name: "Car Accessories",
    description: "Seat covers, floor mats, horns, chargers, and mobile mounts",
  },
  {
    id: "cat-car-care",
    name: "Car Care and Cleaning",
    description: "Shampoos, dashboard polishes, wax, and microfiber cloths",
  },
  {
    id: "cat-clutch",
    name: "Clutch and Transmission",
    description: "Clutch plates, pressure plates, release bearings, and cables",
  },
  {
    id: "cat-cooling-ac",
    name: "Cooling and AC Parts",
    description: "Radiators, AC compressors, condensers, hoses, and belts",
  },
  {
    id: "cat-body-mirrors",
    name: "Body Parts and Mirrors",
    description: "Side mirrors, bumpers, door handles, grilles, and mud flaps",
  },
];

export const SIDEBAR_NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    href: adminPath("/dashboard"),
    iconName: "LayoutDashboard",
  },
  {
    label: "Products",
    href: adminPath("/products"),
    iconName: "Package",
  },
  {
    label: "Inventory",
    href: adminPath("/inventory"),
    iconName: "Boxes",
  },
  {
    label: "Purchases",
    href: adminPath("/purchases"),
    iconName: "ShoppingBag",
  },
  {
    label: "POS · New Bill",
    href: adminPath("/pos"),
    iconName: "Receipt",
    badge: "Quick",
  },
  {
    label: "Sales",
    href: adminPath("/sales"),
    iconName: "TrendingUp",
  },
  {
    label: "Customers",
    href: adminPath("/customers"),
    iconName: "Users",
  },
  {
    label: "Suppliers",
    href: adminPath("/suppliers"),
    iconName: "Truck",
  },
  {
    label: "Reports",
    href: adminPath("/reports"),
    iconName: "BarChart3",
  },
  {
    label: "Settings",
    href: adminPath("/settings"),
    iconName: "Settings",
  },
];
