import type { Metadata } from "next";
import { Suspense } from "react";
import { SessionRoom } from "@/components/session-room";

export const metadata: Metadata = { title: "Session" };

export default function SessionPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <Suspense fallback={<p className="text-muted">Loading session…</p>}>
        <SessionRoom />
      </Suspense>
    </div>
  );
}
