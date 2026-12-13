import type { Metadata } from "next";
import { ToastProvider } from "@/components/shared/toast-provider";
import "./admin.css";

export const metadata: Metadata = {
  title: {
    default: "AlphaStock — Admin & Inventory",
    template: "%s | AlphaStock",
  },
  description:
    "Smart Inventory. Better Business. Manage auto parts, stock, suppliers, purchases, POS billing, and sales analytics in one workspace.",
};

export default function AdminSectionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="alphastock-root min-h-full bg-background text-foreground flex flex-col flex-1">
      {children}
      <ToastProvider />
    </div>
  );
}

