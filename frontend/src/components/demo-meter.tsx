"use client";

import { useEffect, useState } from "react";
import { MeterDisplay } from "@/components/meter-display";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { multiplyCkb } from "@/lib/utils";

const RATE = "1.5";
const DEMO_TICK = 4; // real seconds per demo "minute", so visitors see a charge land

/** Landing-page meter that runs a sped-up sample session. Holds still for reduced motion. */
export function DemoMeter() {
  const reduced = useReducedMotion();
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (reduced) return;
    const id = setInterval(() => setElapsed((s) => (s + 1) % (DEMO_TICK * 40)), 1000);
    return () => clearInterval(id);
  }, [reduced]);

  const minutes = reduced ? 12 : Math.floor(elapsed / DEMO_TICK) + 1;
  const secondsToNext = reduced ? 42 : (DEMO_TICK - (elapsed % DEMO_TICK)) * 15;

  return (
    <MeterDisplay
      reading={{
        minutesPaid: minutes,
        ckbPaid: multiplyCkb(RATE, minutes),
        secondsToNext,
        rateCkbPerMinute: RATE,
        running: true,
      }}
    />
  );
}
