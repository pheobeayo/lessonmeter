"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";
import { api, queryKeys } from "@/lib/api";
import { Button, Panel } from "@/components/ui";
import { cn, multiplyCkb } from "@/lib/utils";

const schema = z.object({
  subject: z.string().trim().min(3, "Add a subject, e.g. WAEC Mathematics: quadratic equations").max(120),
  tutorName: z.string().trim().min(1, "Add the tutor's name").max(80),
  studentName: z.string().trim().min(1, "Add the student's name").max(80),
  rateCkbPerMinute: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,8})?$/, "Use a number like 1.5 (up to 8 decimal places)")
    .refine((v) => Number(v) > 0, "The rate must be more than 0"),
  maxMinutes: z.coerce.number().int("Use a whole number of minutes").min(1, "At least 1 minute").max(240, "At most 240 minutes"),
});

type Fields = z.input<typeof schema>;
type Errors = Partial<Record<keyof Fields, string>>;

const initial: Fields = {
  subject: "",
  tutorName: "",
  studentName: "",
  rateCkbPerMinute: "1.5",
  maxMinutes: "60",
};

function Field({
  id,
  label,
  hint,
  error,
  className,
  ...input
}: React.ComponentProps<"input"> & { id: keyof Fields; label: string; hint?: string; error?: string }) {
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="block font-semibold">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="mt-0.5 text-sm text-muted">
          {hint}
        </p>
      )}
      <input
        id={id}
        name={id}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={cn(
          "mt-2 w-full rounded-[var(--radius-control)] bg-paper/60 px-3 py-2.5 ring-1 ring-rule outline-none",
          "focus:bg-sheet focus:ring-2 focus:ring-biro",
          error && "ring-margin",
        )}
        {...input}
      />
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-margin">
          {error}
        </p>
      )}
    </div>
  );
}

export function NewSessionForm() {
  const router = useRouter();
  const [values, setValues] = useState<Fields>(initial);
  const [errors, setErrors] = useState<Errors>({});

  const channel = useQuery({ queryKey: queryKeys.channel, queryFn: api.channel, refetchInterval: 15_000 });

  const create = useMutation({
    mutationFn: api.createSession,
    onSuccess: (session) => {
      toast.success("Session created");
      router.push(`/sessions/${session.id}`);
    },
    onError: (err) => toast.error(err.message),
  });

  const set = (key: keyof Fields) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setValues((v) => ({ ...v, [key]: e.target.value }));
    if (errors[key]) setErrors((er) => ({ ...er, [key]: undefined }));
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof Fields;
        next[key] ??= issue.message;
      }
      setErrors(next);
      return;
    }
    create.mutate(parsed.data);
  };

  const ready = channel.data?.channels.find((c) => c.state === "ChannelReady");
  const balance = ready?.studentBalanceCkb ?? null;
  const minutes = Number.parseInt(String(values.maxMinutes), 10);
  const validRate = /^\d+(\.\d{1,8})?$/.test(String(values.rateCkbPerMinute).trim());
  const maxCost = validRate && minutes > 0 ? multiplyCkb(String(values.rateCkbPerMinute).trim(), minutes) : null;
  const short = balance !== null && maxCost !== null && Number(maxCost) > Number(balance);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <Panel>
        <form onSubmit={onSubmit} noValidate className="grid gap-5 sm:grid-cols-2">
          <Field
            id="subject"
            label="Subject"
            hint="What the lesson covers"
            placeholder="WAEC Mathematics: quadratic equations"
            value={values.subject}
            onChange={set("subject")}
            error={errors.subject}
            className="sm:col-span-2"
          />
          <Field id="tutorName" label="Tutor" autoComplete="off" value={values.tutorName} onChange={set("tutorName")} error={errors.tutorName} />
          <Field
            id="studentName"
            label="Student"
            autoComplete="off"
            value={values.studentName}
            onChange={set("studentName")}
            error={errors.studentName}
          />
          <Field
            id="rateCkbPerMinute"
            label="Rate per minute"
            hint="In CKB"
            inputMode="decimal"
            value={values.rateCkbPerMinute}
            onChange={set("rateCkbPerMinute")}
            error={errors.rateCkbPerMinute}
          />
          <Field
            id="maxMinutes"
            label="Longest session"
            hint="In minutes. The meter stops here."
            inputMode="numeric"
            value={String(values.maxMinutes)}
            onChange={set("maxMinutes")}
            error={errors.maxMinutes}
          />
          <div className="flex flex-wrap items-center gap-4 border-t border-rule pt-5 sm:col-span-2">
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? "Creating session…" : "Create session"}
            </Button>
            <p className="text-sm text-muted">Nothing is charged until you start the session.</p>
          </div>
        </form>
      </Panel>

      <aside className="space-y-4">
        <Panel>
          <h2 className="font-semibold">Most this can cost</h2>
          <p className="mt-2 text-3xl font-bold tracking-tight">{maxCost ?? "—"} CKB</p>
          <p className="mt-1 text-sm text-muted">
            {maxCost ? `${values.rateCkbPerMinute} CKB × ${minutes} minutes. Ending early costs less.` : "Enter a rate and a length."}
          </p>
        </Panel>
        <Panel>
          <h2 className="font-semibold">Student&apos;s channel</h2>
          {channel.isPending && <p className="mt-2 text-sm text-muted">Checking the payment channel…</p>}
          {channel.isError && <p className="mt-2 text-sm text-margin">{channel.error.message}</p>}
          {channel.data && !ready && (
            <p className="mt-2 text-sm text-margin">
              No open channel to the tutor yet. Open one from the student&apos;s node before starting a session.
            </p>
          )}
          {ready && (
            <>
              <p className="mt-2 text-3xl font-bold tracking-tight">{balance ?? "—"} CKB</p>
              <p className="mt-1 text-sm text-muted">Available to spend on lessons.</p>
              {short && (
                <p className="mt-3 text-sm text-margin">
                  That&apos;s less than the session could cost. It will pause when the channel runs out.
                </p>
              )}
            </>
          )}
        </Panel>
      </aside>
    </div>
  );
}
