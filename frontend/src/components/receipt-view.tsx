"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import { api, queryKeys } from "@/lib/api";
import { Button } from "@/components/ui";
import { formatDateTime, formatTime, statusLabel } from "@/lib/utils";

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1.5">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}

export function ReceiptView() {
  const { id } = useParams<{ id: string }>();
  const { data, isPending, isError, error } = useQuery({ queryKey: queryKeys.receipt(id), queryFn: () => api.receipt(id) });

  if (isPending) return <p className="text-muted">Loading receipt…</p>;
  if (isError) return <p className="text-margin">{error.message}</p>;

  return (
    <div className="mx-auto max-w-md">
      <article className="rounded-[var(--radius-panel)] bg-sheet p-6 ring-1 ring-rule print:ring-0">
        <header className="border-b border-dashed border-rule pb-4 text-center">
          <p className="text-lg font-bold">LessonMeter receipt</p>
          <p className="mt-1 text-sm text-muted">{data.status === "ended" ? formatDateTime(data.endedAt) : statusLabel[data.status]}</p>
        </header>

        <dl className="border-b border-dashed border-rule py-3">
          <Row label="Subject" value={data.subject} />
          <Row label="Tutor" value={data.tutorName} />
          <Row label="Student" value={data.studentName} />
          <Row label="Started" value={formatDateTime(data.startedAt)} />
          <Row label="Ended" value={formatDateTime(data.endedAt)} />
        </dl>

        <dl className="border-b border-dashed border-rule py-3">
          <Row label="Rate" value={`${data.rateCkbPerMinute} CKB per minute`} />
          <Row label="Minutes paid" value={data.minutesPaid} />
          <Row label="Network fees" value={`${data.feesCkb} CKB`} />
        </dl>

        <div className="flex items-baseline justify-between py-4">
          <span className="font-semibold">Total paid</span>
          <span className="text-3xl font-bold tracking-tight">{data.totalCkb} CKB</span>
        </div>

        {data.payments.length > 0 && (
          <section className="border-t border-dashed border-rule pt-3">
            <h2 className="text-sm font-semibold">Payments on Fiber Network</h2>
            <ol className="mt-2 space-y-1.5 text-sm">
              {data.payments.map((p) => (
                <li key={p.minute} className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-3">
                  <span className="whitespace-nowrap text-muted">
                    Minute {p.minute}, {formatTime(p.at)}
                  </span>
                  <span className="truncate text-right font-mono text-[12px]" title={p.paymentHash}>
                    {p.paymentHash}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}

        <p className="mt-5 text-center text-xs text-muted">Session {data.sessionId}</p>
      </article>

      <div className="no-print mt-5 flex justify-between">
        <Link href={`/sessions/${id}`} className="py-2.5 font-semibold text-biro hover:underline">
          Back to session
        </Link>
        <Button variant="secondary" onClick={() => window.print()}>
          <Printer className="size-4" aria-hidden />
          Print receipt
        </Button>
      </div>
    </div>
  );
}
