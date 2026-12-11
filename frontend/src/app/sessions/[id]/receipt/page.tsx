import type { Metadata } from "next";
import { Suspense } from "react";
import { ReceiptView } from "@/components/receipt-view";

export const metadata: Metadata = { title: "Receipt" };

export default function ReceiptPage() {
  return (
    <div className="px-5 py-10">
      <Suspense fallback={<p className="text-center text-muted">Loading receipt…</p>}>
        <ReceiptView />
      </Suspense>
    </div>
  );
}
