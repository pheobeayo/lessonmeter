"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Video } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { api, queryKeys, type SessionView, type TickView } from "@/lib/api";
import { useNow, useSessionStream } from "@/hooks/use-session-stream";
import { MeterDisplay } from "@/components/meter-display";
import { Button, ButtonLink, Panel, StatusBadge } from "@/components/ui";
import { cn, formatTime, shortHash } from "@/lib/utils";

type Action = "start" | "pause" | "resume" | "end";

const actionDone: Record<Action, string> = {
  start: "Session started",
  pause: "Session paused",
  resume: "Session resumed",
  end: "Session ended",
};

function useSessionAction(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (action: Action) => api[action](id),
    onSuccess: (session, action) => {
      queryClient.setQueryData(queryKeys.session(id), session);
      queryClient.invalidateQueries({ queryKey: queryKeys.channel });
      const lastTick = session.ticks.at(-1);
      if (session.pauseReason === "payment_failed" && lastTick?.status === "failed") {
        toast.error(`Payment for minute ${lastTick.minute} failed. The session is paused.`);
      } else {
        toast.success(actionDone[action]);
      }
    },
    onError: (err) => toast.error(err.message),
  });
}

function CopyHash({ value }: { value?: string }) {
  const [copied, setCopied] = useState(false);
  if (!value) return <span className="text-muted">—</span>;
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="-my-1 inline-flex min-h-9 items-center gap-1.5 rounded px-1.5 text-left hover:bg-paper"
      aria-label={`Copy payment hash ${value}`}
      title={value}
    >
      <span className="font-mono text-[13px] whitespace-nowrap">{shortHash(value, 4)}</span>
      {copied ? <Check className="size-3.5 text-ok" aria-hidden /> : <Copy className="size-3.5 text-muted" aria-hidden />}
    </button>
  );
}

const tickTone: Record<TickView["status"], string> = {
  paid: "text-ok",
  pending: "text-muted",
  failed: "text-margin",
};

const tickText: Record<TickView["status"], string> = {
  paid: "Paid",
  pending: "Paying…",
  failed: "Failed",
};

function Ledger({ ticks }: { ticks: TickView[] }) {
  if (ticks.length === 0) {
    return <p className="mt-3 text-sm text-muted">Payments appear here, one per minute, once the session starts.</p>;
  }
  const rows = [...ticks].reverse();
  return (
    <div className="mt-3 max-h-[26rem] overflow-y-auto">
      <ul className="divide-y divide-rule/70 sm:hidden">
        {rows.map((t, i) => (
          <li key={`${t.minute}-${i}`} className="py-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-medium">Minute {t.minute}</span>
              <span className={cn("font-medium", tickTone[t.status])}>{tickText[t.status]}</span>
            </div>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 text-sm text-muted">
              <span className="whitespace-nowrap">
                {t.amountCkb} CKB at {formatTime(t.at)}
              </span>
              <CopyHash value={t.paymentHash} />
            </div>
            {t.error && <p className="mt-1 text-sm text-margin">{t.error}</p>}
          </li>
        ))}
      </ul>
      <table className="hidden w-full text-left text-[15px] sm:table">
        <thead className="sticky top-0 bg-sheet text-sm text-muted">
          <tr>
            <th className="py-2 pr-3 font-medium">Minute</th>
            <th className="py-2 pr-3 font-medium">Amount</th>
            <th className="py-2 pr-3 font-medium">Status</th>
            <th className="py-2 pr-3 font-medium">Payment hash</th>
            <th className="py-2 font-medium">Time</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((t, i) => (
            <tr key={`${t.minute}-${i}`} className="border-t border-rule/70 align-top">
              <td className="py-2 pr-3 font-medium">{t.minute}</td>
              <td className="py-2 pr-3 whitespace-nowrap">{t.amountCkb} CKB</td>
              <td className={cn("py-2 pr-3 font-medium", tickTone[t.status])}>
                {tickText[t.status]}
                {t.error && <span className="block text-sm font-normal">{t.error}</span>}
              </td>
              <td className="py-2 pr-3 whitespace-nowrap">
                <CopyHash value={t.paymentHash} />
              </td>
              <td className="py-2 whitespace-nowrap text-muted">{formatTime(t.at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Controls({ session }: { session: SessionView }) {
  const action = useSessionAction(session.id);
  const busy = action.isPending;
  const pending = action.variables;

  if (session.status === "ended") {
    return (
      <div className="flex flex-wrap gap-3">
        <ButtonLink href={`/sessions/${session.id}/receipt`}>View receipt</ButtonLink>
        <ButtonLink href="/sessions/new" variant="secondary">
          New session
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-3">
      {session.status === "created" && (
        <Button onClick={() => action.mutate("start")} disabled={busy}>
          {busy && pending === "start" ? "Paying first minute…" : "Start session"}
        </Button>
      )}
      {session.status === "active" && (
        <Button variant="secondary" onClick={() => action.mutate("pause")} disabled={busy}>
          Pause
        </Button>
      )}
      {session.status === "paused" && (
        <Button onClick={() => action.mutate("resume")} disabled={busy}>
          {busy && pending === "resume" ? "Paying next minute…" : "Resume"}
        </Button>
      )}
      {session.status !== "created" && (
        <Button variant="danger" onClick={() => action.mutate("end")} disabled={busy}>
          End session
        </Button>
      )}
    </div>
  );
}

function ChannelBalance() {
  const { data, isError, error } = useQuery({ queryKey: queryKeys.channel, queryFn: api.channel, refetchInterval: 10_000 });
  const ready = data?.channels.find((c) => c.state === "ChannelReady");
  return (
    <Panel>
      <h2 className="font-semibold">Student&apos;s channel</h2>
      {isError && <p className="mt-2 text-sm text-margin">{error.message}</p>}
      {data && !ready && <p className="mt-2 text-sm text-margin">No open channel to the tutor.</p>}
      {ready && (
        <dl className="mt-3 grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
          <div>
            <dt className="text-sm text-muted">Student can spend</dt>
            <dd className="text-xl font-bold">{ready.studentBalanceCkb ?? "—"} CKB</dd>
          </div>
          <div>
            <dt className="text-sm text-muted">Tutor has received</dt>
            <dd className="text-xl font-bold">{ready.tutorBalanceCkb ?? "—"} CKB</dd>
          </div>
        </dl>
      )}
    </Panel>
  );
}

function statusMessage(session: SessionView) {
  if (session.status === "created") return "The first minute is charged as soon as you start.";
  if (session.status === "paused" && session.pauseReason === "payment_failed") {
    const failed = session.ticks.findLast((t) => t.status === "failed");
    return `Payment for minute ${failed?.minute ?? "?"} failed${failed?.error ? `: ${failed.error}` : ""}. Top up the student's channel, then resume.`;
  }
  if (session.status === "paused") return "Paused. No minutes are charged until you resume.";
  if (session.status === "ended" && session.endReason === "limit_reached")
    return `Ended after reaching the ${session.maxMinutes}-minute limit.`;
  if (session.status === "ended") return "Session ended. Nothing more will be charged.";
  return `Each minute is paid as it starts, up to ${session.maxMinutes} minutes.`;
}

export function SessionRoom() {
  const { id } = useParams<{ id: string }>();
  const { data: session, isPending, isError, error, streamOk } = useSessionStream(id);
  const now = useNow();

  if (isPending) return <p className="text-muted">Loading session…</p>;
  if (isError) {
    return (
      <Panel>
        <p className="font-semibold text-margin">{error.message}</p>
        <Link href="/sessions" className="mt-3 inline-block text-biro underline">
          Back to sessions
        </Link>
      </Panel>
    );
  }

  const paid = session.ticks.filter((t) => t.status === "paid").length;
  const secondsToNext =
    session.status === "active" && session.nextChargeAt && now !== null
      ? Math.max(0, Math.ceil((new Date(session.nextChargeAt).getTime() - now) / 1000))
      : null;
  const failed = session.status === "paused" && session.pauseReason === "payment_failed";

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div className="space-y-5">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={session.status} />
            {!streamOk && session.status !== "ended" && <span className="text-sm text-muted">Live updates reconnecting…</span>}
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-balance break-words sm:text-3xl">{session.subject}</h1>
          <p className="mt-1 text-pretty break-words text-muted">
            {session.tutorName} teaching {session.studentName}
          </p>
        </div>

        <MeterDisplay
          reading={{
            minutesPaid: paid,
            ckbPaid: session.paidCkb,
            secondsToNext,
            rateCkbPerMinute: session.rateCkbPerMinute,
            running: session.status === "active",
            warning: failed,
          }}
        />

        <p className={cn("max-w-prose", failed ? "text-margin" : "text-muted")} role={failed ? "alert" : undefined}>
          {statusMessage(session)}
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <Controls session={session} />
          {session.status !== "ended" && (
            <a
              href={`https://meet.jit.si/lessonmeter-${session.id}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-2 py-2.5 text-[15px] font-semibold text-biro hover:underline"
            >
              <Video className="size-4" aria-hidden />
              Open video room
            </a>
          )}
        </div>
      </div>

      <div className="space-y-5">
        <ChannelBalance />
        <Panel>
          <h2 className="font-semibold">Payments</h2>
          <Ledger ticks={session.ticks} />
        </Panel>
      </div>
    </div>
  );
}
