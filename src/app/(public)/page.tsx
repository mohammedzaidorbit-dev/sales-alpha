import type { Metadata } from "next";
import { AlphaCarsHomeClient } from "@/components/alphacars/home-client";
import { alphaCarsConfig } from "@/lib/alphacars/site-config";

export const metadata: Metadata = {
  title: `${alphaCarsConfig.name} — Luxury Cars, Genuine Parts & Atelier Care`,
  description: `Discover inspected new & certified luxury sedans and SUVs, OEM spares, and workshop diagnostics at ${alphaCarsConfig.name} in Hubli, Karnataka.`,
};

export default function AlphaCarsHomePage() {
  return <AlphaCarsHomeClient />;
}
