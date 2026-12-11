import { DemoMeter } from "@/components/demo-meter";
import { ButtonLink } from "@/components/ui";

const steps = [
  {
    title: "Agree a rate",
    body: "Tutor and student set a price per minute and a cap on how many minutes the session can run.",
  },
  {
    title: "Start the meter",
    body: "The first minute is paid the moment the lesson starts. Each minute after that is paid as it begins, so the tutor is never owed.",
  },
  {
    title: "Stop when you're done",
    body: "End the session at any time. Nothing more is charged, and the student gets a receipt listing every payment.",
  },
];

export default function Home() {
  return (
    <>
      <section className="ruled border-b border-rule">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-14 lg:grid-cols-[1.05fr_1fr] lg:py-24">
          <div className="max-w-xl">
            <h1 className="text-[2.6rem] leading-[1.05] font-bold tracking-[-0.02em] text-balance sm:text-6xl">
              Pay for the minutes you learn.
            </h1>
            <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-muted">
              LessonMeter is pay-as-you-go tutoring. Students pay a few CKB for each minute of a lesson, settled instantly
              over Fiber Network. When the lesson stops, so does the meter.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/sessions/new">Start a session</ButtonLink>
              <ButtonLink href="/sessions" variant="secondary">
                See past sessions
              </ButtonLink>
            </div>
          </div>
          <div className="mx-auto w-full max-w-md lg:max-w-none">
            <DemoMeter />
            <p className="mt-3 text-center text-sm text-muted">A sample session, sped up so you can watch each minute get paid.</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="text-2xl font-bold tracking-tight">How a session works</h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3">
          {steps.map((step, i) => (
            <li key={step.title} className="border-l-2 border-margin/70 pl-5">
              <p className="text-sm font-semibold text-margin">Step {i + 1}</p>
              <h3 className="mt-1 text-lg font-semibold">{step.title}</h3>
              <p className="mt-2 leading-relaxed text-muted">{step.body}</p>
            </li>
          ))}
        </ol>

        <div className="mt-14 grid gap-8 border-t border-rule pt-10 md:grid-cols-2">
          <div>
            <h2 className="text-xl font-bold tracking-tight">Why per minute</h2>
            <p className="mt-3 max-w-prose leading-relaxed text-muted">
              Exam prep rarely fits a one-hour block. A student stuck on one WAEC past question shouldn&apos;t have to buy a
              whole lesson, and a tutor shouldn&apos;t have to chase payment afterwards. Paying minute by minute fixes both.
            </p>
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight">If a payment fails</h2>
            <p className="mt-3 max-w-prose leading-relaxed text-muted">
              The session pauses straight away and nobody is out of pocket. Top up the payment channel, press resume, and the
              lesson carries on from the next minute.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
