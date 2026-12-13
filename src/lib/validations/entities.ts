import { z } from "zod";

export const productSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Part name is required (min 2 characters).")
    .max(120, "Part name must be under 120 characters."),
  sku: z
    .string()
    .trim()
    .min(2, "SKU is required (min 2 characters).")
    .max(60, "SKU must be under 60 characters."),
  barcode: z.string().trim().max(64).optional(),
  brand: z.string().trim().max(80).optional(),
  compatible_model: z.string().trim().max(120).optional(),
  part_number: z.string().trim().max(80).optional(),
  hsn_code: z.string().trim().max(20).optional(),
  warranty_months: z.coerce
    .number()
    .int("Warranty must be a whole number of months.")
    .min(0, "Warranty cannot be negative.")
    .max(240)
    .optional(),
  category_id: z.string().optional(),
  supplier_id: z.string().optional(),
  unit: z.string().trim().min(1, "Unit is required.").max(20),
  purchase_price: z.coerce
    .number()
    .min(0, "Purchase price cannot be negative."),
  selling_price: z.coerce
    .number()
    .min(0, "Selling price cannot be negative."),
  tax_rate: z.coerce
    .number()
    .min(0, "Tax rate cannot be negative.")
    .max(100, "Tax rate cannot exceed 100%."),
  current_stock: z.coerce
    .number()
    .min(0, "Opening stock cannot be negative."),
  reorder_level: z.coerce
    .number()
    .min(0, "Reorder level cannot be negative."),
  description: z.string().trim().max(1000).optional(),
  image_url: z
    .string()
    .trim()
    .url("Enter a valid image URL (https://...).")
    .or(z.literal(""))
    .optional(),
  is_active: z.boolean(),
});

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Category name must be at least 2 characters.")
    .max(60),
  description: z.string().trim().max(250).optional(),
});

export const supplierSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Supplier name must be at least 2 characters.")
    .max(120),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().email("Enter a valid email.").or(z.literal("")).optional(),
  address: z.string().trim().max(300).optional(),
  gst_number: z.string().trim().max(30).optional(),
});

export const customerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Customer name must be at least 2 characters.")
    .max(120),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().email("Enter a valid email.").or(z.literal("")).optional(),
  address: z.string().trim().max(300).optional(),
  state: z.string().trim().max(60).optional(),
  gstin: z
    .string()
    .trim()
    .max(20, "GSTIN must be 15 characters.")
    .optional(),
  vehicle_number: z.string().trim().max(30).optional(),
});

export const stockAdjustmentSchema = z.object({
  productId: z.string().min(1, "Select a spare part."),
  direction: z.enum(["increase", "decrease"]),
  quantity: z.coerce.number().positive("Quantity must be greater than zero."),
  reason: z.enum(["correction", "damage", "return", "other"]),
  note: z.string().trim().max(300).optional(),
});

export const businessProfileSchema = z.object({
  name: z.string().trim().max(120),
  owner_name: z.string().trim().max(100).optional(),
  phone: z.string().trim().max(30).optional(),
  email: z
    .string()
    .trim()
    .email("Enter a valid business email.")
    .or(z.literal("")),
  address: z.string().trim().max(300).optional(),
  city: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
  state_code: z.string().trim().max(5).optional(),
  pincode: z.string().trim().max(12).optional(),
  gst_number: z.string().trim().max(20).optional(),
  logo_url: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || /^https?:\/\/.+|^data:image\/.+/.test(v),
      "Enter a valid http(s) or image data URL."
    ),
  currency: z.string().min(1).max(10),
});

export const invoiceAlertSettingsSchema = z.object({
  invoicePrefix: z
    .string()
    .trim()
    .min(1, "Invoice prefix is required.")
    .max(10),
  invoiceFooter: z.string().trim().max(300),
  defaultTaxRate: z.coerce.number().min(0).max(50),
  defaultReceiptSize: z.enum(["a4", "thermal"]),
  lowStockAlertsEnabled: z.boolean(),
  defaultReorderLevel: z.coerce.number().int().min(0).max(10000),
  alertEmailRecipients: z.string().trim().max(200),
});
