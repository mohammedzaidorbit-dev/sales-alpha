"use client";

import * as React from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { Eye, Pencil, Search, Trash2, UserPlus, Users } from "lucide-react";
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
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { PageHeader } from "@/components/shared/page-header";
import { adminPath,  INDIAN_STATES   } from "@/lib/constants";
import { useDemoStoreVersion } from "@/lib/demo-store";
import { customerSchema } from "@/lib/validations/entities";
import {
  createCustomer,
  deleteCustomer,
  listCustomers,
  updateCustomer,
  type CustomerWithStats,
} from "@/lib/services/customers";
import { formatCurrency, formatShortDate } from "@/lib/utils";

const PAGE_SIZE = 10;

interface CustomerFormState {
  name: string;
  phone: string;
  email: string;
  address: string;
  state: string;
  gstin: string;
  vehicle_number: string;
}

const EMPTY_FORM: CustomerFormState = {
  name: "",
  phone: "",
  email: "",
  address: "",
  state: "Karnataka",
  gstin: "",
  vehicle_number: "",
};

export function CustomersWorkspace() {
  const storeVersion = useDemoStoreVersion();
  const [customers, setCustomers] = React.useState<CustomerWithStats[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<CustomerWithStats | null>(null);
  const [form, setForm] = React.useState<CustomerFormState>(EMPTY_FORM);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const [deleting, setDeleting] = React.useState<CustomerWithStats | null>(null);

  React.useEffect(() => {
    let active = true;
    listCustomers().then((rows) => {
      if (!active) return;
      setCustomers(rows);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [storeVersion]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        (c.phone ?? "").toLowerCase().includes(q) ||
        (c.email ?? "").toLowerCase().includes(q) ||
        (c.vehicle_number ?? "").toLowerCase().includes(q) ||
        (c.gstin ?? "").toLowerCase().includes(q)
    );
  }, [customers, search]);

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

  const openEdit = (customer: CustomerWithStats) => {
    setEditing(customer);
    setForm({
      name: customer.name,
      phone: customer.phone ?? "",
      email: customer.email ?? "",
      address: customer.address ?? "",
      state: customer.state ?? "Karnataka",
      gstin: customer.gstin ?? "",
      vehicle_number: customer.vehicle_number ?? "",
    });
    setErrors({});
    setModalOpen(true);
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrors({});
    const parsed = customerSchema.safeParse(form);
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
        await updateCustomer(editing.id, parsed.data);
        toast.success(`Updated ${parsed.data.name}`);
      } else {
        await createCustomer(parsed.data);
        toast.success(`Added ${parsed.data.name}`);
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    await deleteCustomer(deleting.id);
    toast.success(`Removed ${deleting.name}`);
    setDeleting(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers Directory"
        description="Manage customer profiles, purchase totals, last visit dates, and outstanding dues."
        badge={<Badge variant="primary">{customers.length} customers</Badge>}
        actions={
          <Button
            onClick={openAdd}
            leftIcon={<UserPlus className="h-4 w-4" />}
          >
            Add Customer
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
              placeholder="Search customers by name, phone, email..."
              leftIcon={<Search className="h-4 w-4" />}
            />
          </div>

          {loading ? (
            <LoadingSkeleton className="h-56 w-full" />
          ) : paged.length === 0 ? (
            <EmptyState
              icon={<Users className="h-6 w-6" />}
              title={customers.length === 0 ? "No customers yet" : "No matching customers"}
              description="Add a customer record to link bills and track lifetime orders."
              action={<Button onClick={openAdd}>Add Customer</Button>}
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead className="text-right">Total Purchases</TableHead>
                  <TableHead>Last Purchase</TableHead>
                  <TableHead className="text-right">Outstanding Due</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paged.map((cust) => (
                  <TableRow key={cust.id}>
                    <TableCell>
                      <div>
                        <Link
                          href={adminPath(`/customers/${cust.id}`)}
                          className="font-semibold text-slate-900 hover:text-indigo-600 dark:text-white dark:hover:text-indigo-400"
                        >
                          {cust.name}
                        </Link>
                        <p className="max-w-xs truncate text-xs text-slate-400">
                          {[
                            cust.vehicle_number ? `Vehicle: ${cust.vehicle_number}` : "",
                            cust.state || "Karnataka",
                            cust.gstin ? `GSTIN: ${cust.gstin}` : "",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-xs">
                        <p className="text-slate-700 dark:text-slate-200">
                          {cust.phone ?? "—"}
                        </p>
                        <p className="text-slate-400">{cust.email ?? "—"}</p>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {formatCurrency(cust.totalSpent)}
                        </p>
                        <p className="text-xs text-slate-400">
                          {cust.totalOrders} bills
                        </p>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                      {cust.lastPurchaseDate
                        ? formatShortDate(cust.lastPurchaseDate)
                        : "Never"}
                    </TableCell>
                    <TableCell className="text-right">
                      {cust.outstandingDue > 0 ? (
                        <Badge variant="warning" dot>
                          {formatCurrency(cust.outstandingDue)}
                        </Badge>
                      ) : (
                        <Badge variant="success">Settled</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Link
                          href={adminPath(`/customers/${cust.id}`)}
                          title="View customer history"
                          aria-label={`View ${cust.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Link>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEdit(cust)}
                          aria-label={`Edit ${cust.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeleting(cust)}
                          aria-label={`Delete ${cust.name}`}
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
        title={editing ? "Edit Customer" : "Add Customer"}
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="customer-form" isLoading={saving}>
              {editing ? "Save Changes" : "Add Customer"}
            </Button>
          </>
        }
      >
        <form id="customer-form" onSubmit={handleSave} className="space-y-4">
          <Input
            label="Customer Name"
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
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Vehicle Number (Optional)"
              value={form.vehicle_number}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  vehicle_number: e.target.value.toUpperCase(),
                }))
              }
              placeholder="e.g. KA-25-XX-0000"
            />
            <Select
              label="State (Place of Supply)"
              value={form.state}
              onChange={(e) =>
                setForm((p) => ({ ...p, state: e.target.value }))
              }
              options={INDIAN_STATES.map((s) => ({
                label: `${s.name} (${s.code})`,
                value: s.name,
              }))}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Customer GSTIN (Optional)"
              value={form.gstin}
              onChange={(e) =>
                setForm((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))
              }
              placeholder="e.g. 29ABCDE1234F1Z5"
            />
            <Input
              label="Address"
              value={form.address}
              onChange={(e) =>
                setForm((p) => ({ ...p, address: e.target.value }))
              }
            />
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Delete Customer?"
        description={`Remove "${deleting?.name}" from your demo customers list?`}
        confirmLabel="Delete Customer"
      />
    </div>
  );
}
