"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { api, queryKeys } from "@/lib/api";
import { cn } from "@/lib/utils";

function NodeStatus() {
  const { data, isError, isPending } = useQuery({
    queryKey: queryKeys.health,
    queryFn: api.health,
    refetchInterval: 15_000,
  });

  let text = "Checking nodes";
  let tone = "bg-muted/40";
  if (isError) {
    text = "API offline";
    tone = "bg-margin";
  } else if (data) {
    const down = [!data.tutor.ok && "tutor", !data.student.ok && "student"].filter(Boolean);
    text = down.length === 0 ? "Nodes online" : `${down.join(" and ")} node offline`;
    tone = down.length === 0 ? "bg-ok" : "bg-margin";
  }

  return (
    <span
      className="flex items-center gap-2 text-sm text-muted first-letter:uppercase"
      title={data?.tutor.pubkey ? `Tutor node ${data.tutor.pubkey}` : undefined}
    >
      <span aria-hidden className={cn("size-2 rounded-full", tone, isPending && "animate-pulse")} />
      <span className="first-letter:uppercase">{text}</span>
    </span>
  );
}

const links = [
  { href: "/sessions", label: "Sessions" },
  { href: "/sessions/new", label: "New session" },
];

export function SiteHeader() {
  const pathname = usePathname();
  return (
    <header className="no-print border-b border-rule bg-paper/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-3 sm:gap-x-8 px-5 py-3 sm:py-4">
        <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
          <span aria-hidden className="grid size-7 place-items-center rounded-md bg-bezel">
            <span className="h-3 w-4 rounded-[2px] bg-lcd" />
          </span>
          LessonMeter
        </Link>
        <nav aria-label="Main" className="order-last flex w-full gap-6 text-[15px] sm:order-none sm:w-auto">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={pathname === l.href ? "page" : undefined}
              className={cn(
                "py-1 text-muted hover:text-graphite",
                pathname === l.href && "font-semibold text-graphite underline decoration-biro decoration-2 underline-offset-[6px]",
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto">
          <NodeStatus />
        </div>
      </div>
    </header>
  );
}
