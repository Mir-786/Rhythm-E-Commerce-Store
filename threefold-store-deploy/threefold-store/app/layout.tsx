import type { Metadata, Viewport } from "next";
import "./globals.css";
import { STORE } from "@/lib/config";

export const metadata: Metadata = {
  title: `${STORE.name} — Shop T-Shirts, Phone Covers & Custom Gifts`,
  description: "Shop expressive T-shirts, mobile covers and personalized gifts. Find something that feels like you.",
  applicationName: STORE.name,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f7f6f2",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
