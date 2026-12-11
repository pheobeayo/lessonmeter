import type { Metadata } from "next";
import { Suspense } from "react";
import "@fontsource-variable/schibsted-grotesk";
import "./globals.css";
import { Providers } from "@/components/providers";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: {
    default: "LessonMeter: pay for the minutes you learn",
    template: "%s | LessonMeter",
  },
  description: "Pay-per-minute tutoring. Every minute of a lesson is paid as it starts, over Fiber Network on CKB.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <Providers>
          <Suspense fallback={<div className="h-[61px] border-b border-rule" />}>
            <SiteHeader />
          </Suspense>
          <main className="flex-1">{children}</main>
          <footer className="no-print border-t border-rule">
            <div className="mx-auto max-w-6xl px-5 py-6 text-sm text-muted">
              Testnet demo. Payments are made in testnet CKB over Fiber Network and have no real value.
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
