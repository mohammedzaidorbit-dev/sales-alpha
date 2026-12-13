"use client";
import { adminPath } from "@/lib/constants";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Eye, Search } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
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
import { BillStatusBadge } from "@/components/sales/bill-status-badge";
import { formatCurrency, formatShortDate } from "@/lib/utils";
import type { BillStatus, RecentBill } from "@/types";

const PAGE_SIZE = 4;

export function RecentBillsTable({ bills }: { bills: RecentBill[] }) {
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"all" | BillStatus>("all");
  const [currentPage, setCurrentPage] = React.useState(1);
  const [selectedBill, setSelectedBill] = React.useState<RecentBill | null>(
    null
  );

  const filteredBills = React.useMemo(() => {
    const query = search.trim().toLowerCase();
    return bills.filter((bill) => {
      const matchesStatus =
        statusFilter === "all" || bill.status === statusFilter;
      const matchesQuery =
        !query ||
        bill.invoiceNumber.toLowerCase().includes(query) ||
        bill.customerName.toLowerCase().includes(query) ||
        bill.paymentMethod.toLowerCase().includes(query);
      return matchesStatus && matchesQuery;
    });
  }, [bills, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredBills.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedBills = React.useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredBills.slice(start, start + PAGE_SIZE);
  }, [filteredBills, safePage]);

  return (
    <>
      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Recent Bills &amp; Invoices</CardTitle>
            <CardDescription>
              Latest point-of-sale transactions processed today
            </CardDescription>
          </div>
          <Link
            href={adminPath("/sales")}
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
          >
            All sales history
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="w-full sm:max-w-xs">
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Filter invoice or customer..."
                leftIcon={<Search className="h-4 w-4" />}
                aria-label="Filter recent bills"
              />
            </div>
            <div className="w-full sm:w-44">
              <Select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as "all" | BillStatus);
                  setCurrentPage(1);
                }}
                aria-label="Filter bills by status"
                options={[
                  { label: "All Statuses", value: "all" },
                  { label: "Paid", value: "paid" },
                  { label: "Pending", value: "pending" },
                  { label: "Cancelled", value: "cancelled" },
                ]}
              />
            </div>
          </div>

          {paginatedBills.length === 0 ? (
            bills.length === 0 ? (
              <EmptyState
                title="No bills yet"
                description="Create your first bill in POS to see recent invoices here."
                action={
                  <Link
                    href={adminPath("/pos")}
                    className="inline-flex h-9 items-center rounded-lg bg-indigo-600 px-3.5 text-xs font-medium text-white hover:bg-indigo-700"
                  >
                    New POS Bill
                  </Link>
                }
              />
            ) : (
              <EmptyState
                title="No matching bills found"
                description="Try clearing the search term or switching the status filter."
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSearch("");
                      setStatusFilter("all");
                    }}
                  >
                    Reset filters
                  </Button>
                }
              />
            )
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead>Date &amp; Time</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedBills.map((bill) => (
                  <TableRow key={bill.id}>
                    <TableCell>
                      <Link
                        href={adminPath(`/sales/${bill.id}`)}
                        className="font-mono text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                      >
                        {bill.invoiceNumber}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="font-medium text-slate-900 dark:text-white">
                          {bill.customerName}
                        </p>
                        <p className="text-xs text-slate-400">
                          {bill.customerPhone}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge>{bill.itemsCount} items</Badge>
                    </TableCell>
                    <TableCell className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      {bill.paymentMethod}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatShortDate(bill.issuedAt)}
                    </TableCell>
                    <TableCell className="text-right font-semibold text-slate-900 dark:text-white">
                      {formatCurrency(bill.totalAmount)}
                    </TableCell>
                    <TableCell>
                      <BillStatusBadge status={bill.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedBill(bill)}
                        leftIcon={<Eye className="h-3.5 w-3.5" />}
                      >
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>

        {filteredBills.length > 0 && (
          <CardFooter className="block">
            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
              totalItems={filteredBills.length}
              pageSize={PAGE_SIZE}
            />
          </CardFooter>
        )}
      </Card>

      <ModalDialog
        open={Boolean(selectedBill)}
        onClose={() => setSelectedBill(null)}
        title={selectedBill ? `Invoice ${selectedBill.invoiceNumber}` : "Invoice"}
        description="Sample invoice summary preview"
        footer={
          <div className="flex items-center gap-2">
            {selectedBill && (
              <Link
                href={adminPath(`/sales/${selectedBill.id}`)}
                className="inline-flex h-9 items-center rounded-lg bg-indigo-600 px-3.5 text-sm font-medium text-white hover:bg-indigo-700"
              >
                Open Full Invoice
              </Link>
            )}
            <Button variant="outline" onClick={() => setSelectedBill(null)}>
              Close
            </Button>
          </div>
        }
      >
        {selectedBill && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
              <div>
                <p className="text-xs text-slate-500">Customer</p>
                <p className="font-semibold text-slate-900 dark:text-white">
                  {selectedBill.customerName}
                </p>
                <p className="text-xs text-slate-500">
                  {selectedBill.customerPhone}
                </p>
              </div>
              <BillStatusBadge status={selectedBill.status} />
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <div>
                <p className="text-xs text-slate-500">Payment Mode</p>
                <p className="font-medium text-slate-900 dark:text-white">
                  {selectedBill.paymentMethod}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Items Count</p>
                <p className="font-medium text-slate-900 dark:text-white">
                  {selectedBill.itemsCount} items
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Issued At</p>
                <p className="font-medium text-slate-900 dark:text-white">
                  {formatShortDate(selectedBill.issuedAt)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Total Amount</p>
                <p className="text-base font-bold text-indigo-600 dark:text-indigo-400">
                  {formatCurrency(selectedBill.totalAmount)}
                </p>
              </div>
            </div>
          </div>
        )}
      </ModalDialog>
    </>
  );
}
