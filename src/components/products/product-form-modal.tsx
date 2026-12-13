"use client";

import * as React from "react";
import { toast } from "react-hot-toast";
import { AlertTriangle } from "lucide-react";
import { Button, Input, ModalDialog, Select } from "@/components/ui";
import { AUTO_PART_UNITS } from "@/lib/constants";
import { demoStore } from "@/lib/demo-store";
import { productSchema } from "@/lib/validations/entities";
import {
  createProduct,
  updateProduct,
  type ProductWithRelations,
} from "@/lib/services/products";
import type { CategoryRow } from "@/types/database";
import type { SupplierWithStats } from "@/lib/services/suppliers";

interface ProductFormState {
  name: string;
  sku: string;
  barcode: string;
  brand: string;
  compatible_model: string;
  part_number: string;
  hsn_code: string;
  warranty_months: string;
  category_id: string;
  supplier_id: string;
  unit: string;
  purchase_price: string;
  selling_price: string;
  tax_rate: string;
  current_stock: string;
  reorder_level: string;
  description: string;
  image_url: string;
  is_active: boolean;
}

function buildInitialForm(
  editingProduct: ProductWithRelations | null,
  categories: CategoryRow[],
  suppliers: SupplierWithStats[]
): ProductFormState {
  if (editingProduct) {
    return {
      name: editingProduct.name,
      sku: editingProduct.sku,
      barcode: editingProduct.barcode ?? "",
      brand: editingProduct.brand ?? "",
      compatible_model: editingProduct.compatible_model ?? "",
      part_number: editingProduct.part_number ?? "",
      hsn_code: editingProduct.hsn_code ?? "",
      warranty_months:
        editingProduct.warranty_months !== undefined &&
        editingProduct.warranty_months !== null
          ? String(editingProduct.warranty_months)
          : "",
      category_id: editingProduct.category_id ?? "",
      supplier_id: editingProduct.supplier_id ?? "",
      unit: editingProduct.unit || "Piece",
      purchase_price: String(editingProduct.purchase_price),
      selling_price: String(editingProduct.selling_price),
      tax_rate: String(editingProduct.tax_rate),
      current_stock: String(editingProduct.current_stock),
      reorder_level: String(editingProduct.reorder_level),
      description: editingProduct.description ?? "",
      image_url: editingProduct.image_url ?? "",
      is_active: editingProduct.is_active,
    };
  }

  const { settings } = demoStore.getState();

  return {
    name: "",
    sku: "",
    barcode: "",
    brand: "",
    compatible_model: "",
    part_number: "",
    hsn_code: "",
    warranty_months: "",
    category_id: categories[0]?.id ?? "",
    supplier_id: suppliers[0]?.id ?? "",
    unit: "Piece",
    purchase_price: "0",
    selling_price: "0",
    tax_rate: String(settings.defaultTaxRate ?? 18),
    current_stock: "0",
    reorder_level: String(settings.defaultReorderLevel ?? 5),
    description: "",
    image_url: "",
    is_active: true,
  };
}

interface ProductFormModalProps {
  open: boolean;
  onClose: () => void;
  editingProduct: ProductWithRelations | null;
  categories: CategoryRow[];
  suppliers: SupplierWithStats[];
  existingSkus: Array<{ id: string; sku: string }>;
}

function ProductFormModalInner({
  onClose,
  editingProduct,
  categories,
  suppliers,
  existingSkus,
}: Omit<ProductFormModalProps, "open">) {
  const [form, setForm] = React.useState<ProductFormState>(() =>
    buildInitialForm(editingProduct, categories, suppliers)
  );
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);

  const purchaseVal = Number(form.purchase_price);
  const sellingVal = Number(form.selling_price);
  const belowCostWarning =
    Number.isFinite(purchaseVal) &&
    Number.isFinite(sellingVal) &&
    sellingVal > 0 &&
    sellingVal < purchaseVal;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrors({});

    const parsed = productSchema.safeParse({
      ...form,
      warranty_months:
        form.warranty_months.trim() === ""
          ? undefined
          : Number(form.warranty_months),
    });
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "name");
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    const normalizedSku = parsed.data.sku.trim().toLowerCase();
    const skuCollision = existingSkus.some(
      (item) =>
        item.id !== editingProduct?.id &&
        item.sku.trim().toLowerCase() === normalizedSku
    );
    if (skuCollision) {
      setErrors({
        sku: `SKU "${parsed.data.sku.trim().toUpperCase()}" already exists.`,
      });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...parsed.data,
        category_id: parsed.data.category_id || null,
        supplier_id: parsed.data.supplier_id || null,
        barcode: parsed.data.barcode || null,
        brand: parsed.data.brand || null,
        compatible_model: parsed.data.compatible_model || null,
        part_number: parsed.data.part_number || null,
        hsn_code: parsed.data.hsn_code || null,
        warranty_months: parsed.data.warranty_months ?? null,
        description: parsed.data.description || null,
        image_url: parsed.data.image_url || null,
      };
      if (editingProduct) {
        await updateProduct(editingProduct.id, payload);
        toast.success(`Updated ${payload.name}`);
      } else {
        await createProduct(payload);
        toast.success(`Added ${payload.name}`);
      }
      onClose();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save car part."
      );
    } finally {
      setSaving(false);
    }
  };

  const unitOptions = Array.from(
    new Set([
      ...AUTO_PART_UNITS,
      ...(form.unit && !AUTO_PART_UNITS.includes(form.unit as never)
        ? [form.unit]
        : []),
    ])
  ).map((u) => ({ label: u, value: u }));

  return (
    <ModalDialog
      open
      onClose={onClose}
      title={editingProduct ? "Edit Spare Part / Product" : "Add Car Part / Product"}
      description="Enter spare part details, vehicle compatibility, HSN/GST tax rate, and opening stock."
      size="xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="product-form" isLoading={saving}>
            {editingProduct ? "Save Changes" : "Create Product"}
          </Button>
        </>
      }
    >
      <form id="product-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <Input
              label="Part / Product Name"
              value={form.name}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, name: e.target.value }))
              }
              error={errors.name}
              placeholder="e.g. Bosch Front Brake Pad Set"
              required
            />
          </div>
          <Input
            label="SKU"
            value={form.sku}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, sku: e.target.value }))
            }
            error={errors.sku}
            hint="Format: TYPE-BRAND-MODEL-SIZE"
            placeholder="BRK-BOSCH-SWIFT-F"
            required
          />
        </div>

        {/* Auto-part specific fields */}
        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label="Brand (Optional)"
            value={form.brand}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, brand: e.target.value }))
            }
            placeholder="e.g. Bosch, Castrol, Exide"
          />
          <Input
            label="Part Number (Optional)"
            value={form.part_number}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, part_number: e.target.value }))
            }
            placeholder="OEM / Manufacturer Code"
          />
          <Input
            label="Compatible Car Make/Model"
            value={form.compatible_model}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, compatible_model: e.target.value }))
            }
            placeholder="e.g. Maruti Swift, Hyundai i20"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Select
            label="Category"
            value={form.category_id}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, category_id: e.target.value }))
            }
            options={[
              { label: "Uncategorized", value: "" },
              ...categories.map((c) => ({ label: c.name, value: c.id })),
            ]}
          />
          <Select
            label="Supplier"
            value={form.supplier_id}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, supplier_id: e.target.value }))
            }
            options={[
              { label: "Unassigned", value: "" },
              ...suppliers.map((s) => ({ label: s.name, value: s.id })),
            ]}
          />
          <Select
            label="Unit"
            value={form.unit}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, unit: e.target.value }))
            }
            error={errors.unit}
            options={unitOptions}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label="Purchase Price (₹)"
            type="number"
            min="0"
            step="0.01"
            value={form.purchase_price}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, purchase_price: e.target.value }))
            }
            error={errors.purchase_price}
          />
          <Input
            label="Selling Price (₹)"
            type="number"
            min="0"
            step="0.01"
            value={form.selling_price}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, selling_price: e.target.value }))
            }
            error={errors.selling_price}
          />
          <Input
            label="GST Tax Rate (%)"
            type="number"
            min="0"
            max="100"
            step="0.01"
            value={form.tax_rate}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, tax_rate: e.target.value }))
            }
            error={errors.tax_rate}
          />
        </div>

        {belowCostWarning && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              Warning: Selling price is below purchase price. Saving is allowed,
              but this part will sell below cost.
            </span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-4">
          <Input
            label={editingProduct ? "Current Stock" : "Opening Stock"}
            type="number"
            min="0"
            step="1"
            value={form.current_stock}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, current_stock: e.target.value }))
            }
            error={errors.current_stock}
          />
          <Input
            label="Reorder Level"
            type="number"
            min="0"
            step="1"
            value={form.reorder_level}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, reorder_level: e.target.value }))
            }
            error={errors.reorder_level}
          />
          <Input
            label="HSN Code (Optional)"
            value={form.hsn_code}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, hsn_code: e.target.value }))
            }
            placeholder="e.g. 8708"
          />
          <Input
            label="Warranty (Months)"
            type="number"
            min="0"
            step="1"
            value={form.warranty_months}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, warranty_months: e.target.value }))
            }
            error={errors.warranty_months}
            placeholder="e.g. 12"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label="Barcode (Optional)"
            value={form.barcode}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, barcode: e.target.value }))
            }
          />
          <Input
            label="Image URL (Optional)"
            value={form.image_url}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, image_url: e.target.value }))
            }
            error={errors.image_url}
            placeholder="https://example.com/part.png"
          />
          <Input
            label="Description (Optional)"
            value={form.description}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, description: e.target.value }))
            }
            placeholder="Specification, fitment notes..."
          />
        </div>

        <label className="inline-flex items-center gap-2.5 pt-1 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={form.is_active}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, is_active: e.target.checked }))
            }
            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span>Part is Active (available for POS billing)</span>
        </label>
      </form>
    </ModalDialog>
  );
}

export function ProductFormModal({
  open,
  ...props
}: ProductFormModalProps) {
  if (!open) return null;
  return (
    <ProductFormModalInner
      key={props.editingProduct?.id ?? "new"}
      {...props}
    />
  );
}
