import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Virtual Fitting Room — AI Virtual Try-On",
  description:
    "Upload your photo, pick an outfit, and see yourself wearing it in under 30 seconds. Powered by the Clothsy AI try-on API. HackTheFashion Global'26 entry, Try-On Commerce track.",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
