import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ALPHACARS_MODELS,
  ALPHACARS_PARTS,
  ALPHACARS_SERVICES,
  calculateAlphaCarsEmi,
} from "@/lib/alphacars/data";
import { saveConciergeLead } from "@/lib/alphacars/leads";
import { alphaCarsConfig } from "@/lib/alphacars/site-config";

describe("AlphaCars Flagship Showroom & Leads", () => {
  it("provides local studio images for every model, part, and service", () => {
    expect(alphaCarsConfig.name).toBe("AlphaCars");
    expect(alphaCarsConfig.adminLoginHref).toBe("/admin/login");
    expect(ALPHACARS_MODELS.length).toBeGreaterThanOrEqual(8);
    expect(ALPHACARS_PARTS.length).toBeGreaterThanOrEqual(8);
    expect(ALPHACARS_SERVICES.length).toBeGreaterThanOrEqual(4);

    for (const car of ALPHACARS_MODELS) {
      const absImg = path.join(process.cwd(), "public", car.image);
      expect(fs.existsSync(absImg)).toBe(true);
    }
    const uniqueCarImages = new Set(ALPHACARS_MODELS.map((c) => c.image));
    expect(uniqueCarImages.size).toBe(ALPHACARS_MODELS.length);
    for (const part of ALPHACARS_PARTS) {
      const absImg = path.join(process.cwd(), "public", part.image);
      expect(fs.existsSync(absImg)).toBe(true);
    }
    const uniquePartImages = new Set(ALPHACARS_PARTS.map((p) => p.image));
    expect(uniquePartImages.size).toBe(ALPHACARS_PARTS.length);
    for (const srv of ALPHACARS_SERVICES) {
      const absImg = path.join(process.cwd(), "public", srv.image);
      expect(fs.existsSync(absImg)).toBe(true);
    }
    const uniqueServiceImages = new Set(ALPHACARS_SERVICES.map((s) => s.image));
    expect(uniqueServiceImages.size).toBe(ALPHACARS_SERVICES.length);
  });

  it("computes EMI and saves validated concierge leads cleanly", () => {
    const emi = calculateAlphaCarsEmi(1200000, 200000, 12, 12);
    expect(emi.principal).toBe(1000000);
    expect(emi.monthlyEmi).toBe(88849);

    const lead = saveConciergeLead({
      kind: "test_drive",
      name: "Karthik Desai",
      phone: "9845012345",
      subject: "BMW 3 Series 320d",
      preferredDate: "2026-12-21",
    });
    expect(lead.id).toMatch(/^AC-/);

    expect(() =>
      saveConciergeLead({
        kind: "contact_message",
        name: "Spam",
        phone: "9845012345",
        subject: "Test",
        website: "https://spam.example",
      })
    ).toThrow("Submission rejected.");
  });
});
