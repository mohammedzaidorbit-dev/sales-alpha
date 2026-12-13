import { adminPath } from "@/lib/constants";

export const alphaCarsConfig = {
  name: "AlphaCars",
  tagline: "Precision Mobility. Effortless Ownership.",
  location: "Hubli, Karnataka",
  address: "Plot 14, Gokul Road Auto Enclave, Hubli, Karnataka 580030, India",
  phoneDisplay: "+91 98450 00000",
  phoneHref: "tel:+919845000000",
  whatsappNumber: "919845000000",
  whatsappHref: "https://wa.me/919845000000",
  email: "concierge@alphacars-hubli.example",
  openingHours: "Mon – Sat: 9:30 AM – 8:00 PM · Sun: By Appointment",
  directionsHref: "https://maps.google.com/?q=Gokul+Road+Hubli+Karnataka+580030",
  adminLoginHref: adminPath("/login"),
  adminLabel: "Admin Panel",
  navLinks: [
    { label: "Models", href: "/cars" },
    { label: "Parts & Care", href: "/parts" },
    { label: "Services", href: "/services" },
    { label: "About", href: "/about" },
    { label: "Contact", href: "/contact" },
  ],
} as const;

export function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}
