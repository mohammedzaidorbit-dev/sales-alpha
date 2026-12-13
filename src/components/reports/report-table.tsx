"use client";

import * as React from "react";
import { BarChart3, Search } from "lucide-react";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Pagination,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { cn } from "@/lib/utils";
import { escapeCsvCell } from "@/lib/utils/security";

export interface ReportColumn<T> {
  key: string;
  header: string;
  align?: "left" | "right";
  csvValue: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
}

interface ReportTableProps<T> {
  title: string;
  rows: T[];
  columns: ReportColumn<T>[];
  searchPlaceholder?: string;
  searchFilter?: (row: T, query: string) => boolean;
  searchQuery?: string;
  onSearchQueryChange?: (q: string) => void;
  rowKey: (row: T, index: number) => string;
  emptyTitle?: string;
  emptyDescription?: string;
}

export function exportRowsToCsv<T>(
  filename: string,
  rows: T[],
  columns: ReportColumn<T>[]
): void {
  const headers = columns.map((c) => escapeCsvCell(c.header)).join(",");
  const body = rows.map((row) =>
    columns.map((col) => escapeCsvCell(col.csvValue(row))).join(",")
  );
  const csv = [headers, ...body].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function ReportTable<T>({
  title,
  rows,
  columns,
  searchPlaceholder = "Filter rows...",
  searchFilter,
  searchQuery,
  onSearchQueryChange,
  rowKey,
  emptyTitle = "No records found",
  emptyDescription = "Adjust the date range or filters to inspect matching records.",
}: ReportTableProps<T>) {
  const [internalSearch, setInternalSearch] = React.useState("");
  const activeSearch = searchQuery !== undefined ? searchQuery : internalSearch;
  const setActiveSearch = (q: string) => {
    if (onSearchQueryChange) onSearchQueryChange(q);
    else setInternalSearch(q);
  };
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(15);

  const filtered = React.useMemo(() => {
    const q = activeSearch.trim().toLowerCase();
    if (!q || !searchFilter) return rows;
    return rows.filter((r) => searchFilter(r, q));
  }, [rows, activeSearch, searchFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle>{title}</CardTitle>
        {searchFilter && (
          <div className="print:hidden w-full sm:w-64">
            <Input
              value={activeSearch}
              onChange={(e) => {
                setActiveSearch(e.target.value);
                setPage(1);
              }}
              placeholder={searchPlaceholder}
              leftIcon={<Search className="h-4 w-4" />}
              aria-label={`Search ${title}`}
            />
          </div>
        )}
      </CardHeader>

      <CardContent>
        {paged.length === 0 ? (
          <EmptyState
            icon={<BarChart3 className="h-6 w-6" />}
            title={emptyTitle}
            description={emptyDescription}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                {columns.map((col) => (
                  <TableHead
                    key={col.key}
                    className={cn(col.align === "right" && "text-right")}
                  >
                    {col.header}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {paged.map((row, idx) => (
                <TableRow key={rowKey(row, idx)}>
                  {columns.map((col) => (
                    <TableCell
                      key={col.key}
                      className={cn(col.align === "right" && "text-right")}
                    >
                      {col.render(row)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>

      {filtered.length > pageSize && (
        <CardFooter className="print:hidden block">
          <Pagination
            currentPage={safePage}
            totalPages={totalPages}
            onPageChange={setPage}
            totalItems={filtered.length}
            pageSize={pageSize}
            pageSizeOptions={[15, 30, 50]}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </CardFooter>
      )}
    </Card>
  );
}
