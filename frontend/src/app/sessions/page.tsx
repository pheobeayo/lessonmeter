import type { Metadata } from "next";
import { SessionList } from "@/components/session-list";
import { ButtonLink } from "@/components/ui";

export const metadata: Metadata = { title: "Sessions" };

export default function SessionsPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Sessions</h1>
          <p className="mt-2 text-muted">Every lesson metered on this server.</p>
        </div>
        <ButtonLink href="/sessions/new">New session</ButtonLink>
      </div>
      <div className="mt-8">
        <SessionList />
      </div>
    </div>
  );
}
