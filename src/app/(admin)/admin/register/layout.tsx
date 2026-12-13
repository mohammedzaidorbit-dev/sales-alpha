import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create Business Account",
};

export default function RegisterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
