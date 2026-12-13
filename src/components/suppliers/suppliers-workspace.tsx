"use client";
import { adminPath } from "@/lib/constants";

import * as React from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { z } from "zod";
import { Eye, Pencil, Plus, Search, Trash2, Truck } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  ConfirmDialog,
  EmptyState,
  Input,
  LoadingSkeleton,
  ModalDialog,
  Pagination,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { PageHeader } from "@/components/shared/page-header";
import { useDemoStoreVersion } from "@/lib/demo-store";
import {
  createSupplier,
  deleteSupplier,
  listSuppliers,
  updateSupplier,
  type SupplierWithStats,
} from "@/lib/services/suppliers";
import { formatCurrency } from "@/lib/utils";

const PAGE_SIZE = 10;

const supplierSchema = z.object({
  name: z.string().trim().min(2, "Supplier name is required."),
  phone: z.string().optional(),
  email: z
    .string()
    .trim()
    .email("Enter a valid email.")
    .or(z.literal(""))
    .optional(),
  address: z.string().optional(),
  gst_number: z.string().optional(),
});

interface SupplierFormState {
  name: string;
  phone: string;
  email: string;
  address: string;
  gst_number: string;
}

const EMPTY_FORM: SupplierFormState = {
  name: "",
  phone: "",
  email: "",
  address: "",
  gst_number: "",
};

export function SuppliersWorkspace() {
  const storeVersion = useDemoStoreVersion();
  const [suppliers, setSuppliers] = React.useState<SupplierWithStats[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<SupplierWithStats | null>(null);
  const [form, setForm] = React.useState<SupplierFormState>(EMPTY_FORM);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const [deleting, setDeleting] = React.useState<SupplierWithStats | null>(null);

  React.useEffect(() => {
    let active = true;
    listSuppliers().then((rows) => {
      if (!active) return;
      setSuppliers(rows);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [storeVersion]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers.filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        (s.phone ?? "").toLowerCase().includes(q) ||
        (s.email ?? "").toLowerCase().includes(q) ||
        (s.gst_number ?? "").toLowerCase().includes(q)
    );
  }, [suppliers, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = React.useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (supplier: SupplierWithStats) => {
    setEditing(supplier);
    setForm({
      name: supplier.name,
      phone: supplier.phone ?? "",
      email: supplier.email ?? "",
      address: supplier.address ?? "",
      gst_number: supplier.gst_number ?? "",
    });
    setErrors({});
    setModalOpen(true);
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrors({});
    const parsed = supplierSchema.safeParse(form);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const k = String(issue.path[0] ?? "name");
        if (!next[k]) next[k] = issue.message;
      }
      setErrors(next);
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await updateSupplier(editing.id, parsed.data);
        toast.success(`Updated ${parsed.data.name}`);
      } else {
        await createSupplier(parsed.data);
        toast.success(`Added ${parsed.data.name}`);
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    await deleteSupplier(deleting.id);
    toast.success(`Deleted ${deleting.name}`);
    setDeleting(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Suppliers Directory"
        description="Manage product vendors, tax numbers, supplied SKUs, and purchase volume."
        badge={<Badge variant="primary">{suppliers.length} vendors</Badge>}
        actions={
          <Button onClick={openAdd} leftIcon={<Plus className="h-4 w-4" />}>
            Add Supplier
          </Button>
        }
      />

      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="max-w-sm">
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search suppliers by name, phone, email, GST..."
              leftIcon={<Search className="h-4 w-4" />}
            />
          </div>

          {loading ? (
            <LoadingSkeleton className="h-56 w-full" />
          ) : paged.length === 0 ? (
            <EmptyState
              icon={<Truck className="h-6 w-6" />}
              title={suppliers.length === 0 ? "No suppliers yet" : "No matching suppliers"}
              description="Add a vendor to record purchase orders and track restocking."
              action={<Button onClick={openAdd}>Add Supplier</Button>}
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Supplier</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>GST Number</TableHead>
                  <TableHead className="text-right">Products</TableHead>
                  <TableHead className="text-right">Total Purchases</TableHead>
                  <TableHead className="text-right">Pending Dues</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paged.map((sup) => (
                  <TableRow key={sup.id}>
                    <TableCell>
                      <div>
                        <Link
                          href={adminPath(`/suppliers/${sup.id}`)}
                          className="font-semibold text-slate-900 hover:text-indigo-600 dark:text-white dark:hover:text-indigo-400"
                        >
                          {sup.name}
                        </Link>
                        <p className="max-w-xs truncate text-xs text-slate-400">
                          {sup.address ?? "No address"}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-xs">
                        <p className="text-slate-700 dark:text-slate-200">
                          {sup.phone ?? "—"}
                        </p>
                        <p className="text-slate-400">{sup.email ?? "—"}</p>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {sup.gst_number ?? "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant="primary">{sup.productCount} SKUs</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {formatCurrency(sup.totalPurchasesAmount)}
                        </p>
                        <p className="text-xs text-slate-400">
                          {sup.totalPurchasesCount} orders
                        </p>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      {sup.totalPurchasesDue > 0 ? (
                        <Badge variant="warning" dot>
                          {formatCurrency(sup.totalPurchasesDue)}
                        </Badge>
                      ) : (
                        <Badge variant="success">Settled</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Link
                          href={adminPath(`/suppliers/${sup.id}`)}
                          title="View supplier details"
                          aria-label={`View ${sup.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Link>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEdit(sup)}
                          aria-label={`Edit ${sup.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeleting(sup)}
                          aria-label={`Delete ${sup.name}`}
                          className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>

        {filtered.length > 0 && (
          <CardFooter className="block">
            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              onPageChange={setPage}
              totalItems={filtered.length}
              pageSize={PAGE_SIZE}
            />
          </CardFooter>
        )}
      </Card>

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Supplier" : "Add Supplier"}
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="supplier-form" isLoading={saving}>
              {editing ? "Save Changes" : "Add Supplier"}
            </Button>
          </>
        }
      >
        <form id="supplier-form" onSubmit={handleSave} className="space-y-4">
          <Input
            label="Supplier Name"
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            error={errors.name}
            required
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Phone"
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
            />
            <Input
              label="Email"
              type="email"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              error={errors.email}
            />
          </div>
          <Input
            label="GST / Tax ID"
            value={form.gst_number}
            onChange={(e) =>
              setForm((p) => ({ ...p, gst_number: e.target.value }))
            }
          />
          <Input
            label="Address"
            value={form.address}
            onChange={(e) =>
              setForm((p) => ({ ...p, address: e.target.value }))
            }
          />
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Delete Supplier?"
        description={`Remove "${deleting?.name}" from your suppliers directory?`}
        confirmLabel="Delete Supplier"
      />
    </div>
  );
}
