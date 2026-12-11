import type { Metadata } from "next";
import { NewSessionForm } from "@/components/new-session-form";

export const metadata: Metadata = { title: "New session" };

export default function NewSessionPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <h1 className="text-3xl font-bold tracking-tight">New session</h1>
      <p className="mt-2 max-w-prose text-muted">Set the subject and the price per minute. You&apos;ll start the meter on the next screen.</p>
      <div className="mt-8">
        <NewSessionForm />
      </div>
    </div>
  );
}
