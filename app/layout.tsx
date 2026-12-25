import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SOMA WORLD — A Little Universe Made Just for SOMA",
  description: "A little universe made just for SOMA. مساحة خاصة للذكريات والرسائل والمفاجآت.",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
  applicationName: "SOMA WORLD",
};

export const viewport: Viewport = { themeColor: "#180b12", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ar" dir="rtl"><body>{children}</body></html>;
}
