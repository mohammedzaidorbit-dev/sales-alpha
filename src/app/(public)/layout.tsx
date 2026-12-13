import type { Metadata } from "next";
import { AlphaCarsFooter } from "@/components/alphacars/footer";
import { AlphaCarsNavbar } from "@/components/alphacars/navbar";
import { alphaCarsConfig } from "@/lib/alphacars/site-config";
import "./alphacars.css";

export const metadata: Metadata = {
  title: {
    default: `${alphaCarsConfig.name} — ${alphaCarsConfig.tagline}`,
    template: `%s | ${alphaCarsConfig.name}`,
  },
  description: `Discover inspected new & certified luxury vehicles, genuine OEM parts, and atelier workshop services in ${alphaCarsConfig.location}.`,
};

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="alphacars-root min-h-screen flex flex-col">
      <AlphaCarsNavbar />
      <main className="flex-1">{children}</main>
      <AlphaCarsFooter />
    </div>
  );
}
