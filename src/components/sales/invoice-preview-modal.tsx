"use client";

import { Button, ModalDialog } from "@/components/ui";
import { InvoiceDocument } from "@/components/sales/invoice-document";
import type { SaleWithDetails } from "@/lib/services/sales";

interface InvoicePreviewModalProps {
  sale: SaleWithDetails | null;
  onClose: () => void;
}

export function InvoicePreviewModal({
  sale,
  onClose,
}: InvoicePreviewModalProps) {
  if (!sale) return null;

  return (
    <ModalDialog
      open={Boolean(sale)}
      onClose={onClose}
      title={`Invoice ${sale.invoice_number}`}
      description="Switch between A4 and 80mm thermal layout, print, or download PDF."
      size="xl"
      footer={
        <div className="print:hidden flex items-center gap-2">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      <InvoiceDocument sale={sale} />
    </ModalDialog>
  );
}
