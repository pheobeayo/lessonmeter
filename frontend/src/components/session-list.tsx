"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api, queryKeys } from "@/lib/api";
import { ButtonLink, Panel, StatusBadge } from "@/components/ui";
import { formatDateTime } from "@/lib/utils";

export function SessionList() {
  const { data, isPending, isError, error } = useQuery({
    queryKey: queryKeys.sessions,
    queryFn: api.sessions,
    refetchInterval: 10_000,
  });

  if (isPending) return <p className="text-muted">Loading sessions…</p>;
  if (isError) return <p className="text-margin">{error.message}</p>;

  if (data.length === 0) {
    return (
      <Panel className="text-center">
        <p className="text-lg font-semibold">No sessions yet</p>
        <p className="mt-1 text-muted">Create a session to start metering a lesson.</p>
        <ButtonLink href="/sessions/new" className="mt-5">
          Create session
        </ButtonLink>
      </Panel>
    );
  }

  const sorted = [...data].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <Panel className="overflow-x-auto p-0 sm:p-0">
      <table className="w-full min-w-[640px] text-left">
        <thead className="border-b border-rule text-sm text-muted">
          <tr>
            <th className="px-5 py-3 font-medium">Subject</th>
            <th className="px-5 py-3 font-medium">Tutor and student</th>
            <th className="px-5 py-3 font-medium">Status</th>
            <th className="px-5 py-3 text-right font-medium">Paid</th>
            <th className="px-5 py-3 font-medium">Created</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((s) => (
            <tr key={s.id} className="border-b border-rule/70 last:border-0 hover:bg-paper/60">
              <td className="px-5 py-3.5">
                <Link href={`/sessions/${s.id}`} className="font-semibold text-biro hover:underline">
                  {s.subject}
                </Link>
              </td>
              <td className="px-5 py-3.5 text-muted">
                {s.tutorName} with {s.studentName}
              </td>
              <td className="px-5 py-3.5">
                <StatusBadge status={s.status} />
              </td>
              <td className="px-5 py-3.5 text-right font-medium">{s.paidCkb} CKB</td>
              <td className="px-5 py-3.5 text-muted">{formatDateTime(s.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}
