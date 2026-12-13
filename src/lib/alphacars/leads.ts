import { z } from "zod";

const LEADS_STORAGE_KEY = "alphacars_concierge_leads_v1";

export type ConciergeLeadKind =
  | "test_drive"
  | "car_enquiry"
  | "parts_enquiry"
  | "service_booking"
  | "contact_message";

export interface ConciergeLeadRecord {
  id: string;
  kind: ConciergeLeadKind;
  createdAt: string;
  name: string;
  phone: string;
  email?: string;
  subject: string;
  preferredDate?: string;
  preferredTime?: string;
  notes?: string;
}

const phoneSchema = z
  .string()
  .trim()
  .regex(/^(\+91[\-\s]?)?[6-9]\d{9}$/, "Enter a valid 10-digit +91 mobile number.");

export const conciergeLeadSchema = z.object({
  kind: z.enum([
    "test_drive",
    "car_enquiry",
    "parts_enquiry",
    "service_booking",
    "contact_message",
  ]),
  name: z.string().trim().min(2, "Please enter your full name."),
  phone: phoneSchema,
  email: z
    .string()
    .trim()
    .email("Enter a valid email address.")
    .or(z.literal(""))
    .optional(),
  subject: z.string().trim().min(2, "Please select a vehicle, part, or topic."),
  preferredDate: z.string().trim().optional(),
  preferredTime: z.string().trim().optional(),
  notes: z.string().trim().max(600).optional(),
  website: z.string().optional(),
});

let memoryFallback: ConciergeLeadRecord[] = [];

function readStoredLeads(): ConciergeLeadRecord[] {
  if (typeof window === "undefined") return [...memoryFallback];
  try {
    const raw = window.localStorage.getItem(LEADS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveConciergeLead(
  input: z.input<typeof conciergeLeadSchema>
): ConciergeLeadRecord {
  if (input.website && input.website.trim().length > 0) {
    throw new Error("Submission rejected.");
  }

  const parsed = conciergeLeadSchema.parse(input);
  const id =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? `AC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
      : `AC-${Date.now().toString(36).toUpperCase()}`;

  const record: ConciergeLeadRecord = {
    id,
    kind: parsed.kind,
    createdAt: new Date().toISOString(),
    name: parsed.name,
    phone: parsed.phone,
    email: parsed.email || undefined,
    subject: parsed.subject,
    preferredDate: parsed.preferredDate || undefined,
    preferredTime: parsed.preferredTime || undefined,
    notes: parsed.notes || undefined,
  };

  const next = [record, ...readStoredLeads()];
  if (typeof window === "undefined") {
    memoryFallback = next;
  } else {
    try {
      window.localStorage.setItem(LEADS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota issues cleanly
    }
  }

  return record;
}
