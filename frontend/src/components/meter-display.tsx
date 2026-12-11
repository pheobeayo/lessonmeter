import { SevenSegment } from "@/components/seven-segment";
import { cn, meterCkb } from "@/lib/utils";

export interface MeterReading {
  minutesPaid: number;
  ckbPaid: string;
  /** Seconds until the next charge, or null when the meter isn't running. */
  secondsToNext: number | null;
  rateCkbPerMinute: string;
  running: boolean;
  warning?: boolean;
}

function pad(n: number, width: number, fill = " ") {
  return String(n).padStart(width, fill);
}

/**
 * The prepaid-meter housing: a grey bezel around a green LCD with three readouts.
 * Everything else in the interface stays quiet so this can carry the page.
 */
export function MeterDisplay({ reading, size = "lg", className }: { reading: MeterReading; size?: "lg" | "md"; className?: string }) {
  const { minutesPaid, ckbPaid, secondsToNext, rateCkbPerMinute, running, warning } = reading;
  const ckb = meterCkb(ckbPaid).padStart(7, " ");
  const countdown =
    secondsToNext === null ? "--:--" : `${pad(Math.floor(secondsToNext / 60), 2, "0")}:${pad(secondsToNext % 60, 2, "0")}`;

  const big = size === "lg" ? "h-12 min-[400px]:h-14 sm:h-20 lg:h-24" : "h-14";
  const small = size === "lg" ? "h-8 sm:h-10 lg:h-12" : "h-8";

  return (
    <div className={cn("rounded-[22px] bg-bezel p-3 shadow-[inset_0_1px_0_rgb(255_255_255/0.12)] sm:p-4", className)}>
      <div className="flex items-center justify-between px-2 pb-2 text-[13px] text-white/70">
        <span className="font-semibold tracking-wide text-white/90">LessonMeter</span>
        <span className="flex items-center gap-2">
          <span
            aria-hidden
            className={cn(
              "size-2 rounded-full",
              warning ? "bg-margin" : running ? "animate-pulse bg-[#9be37a]" : "bg-white/25",
            )}
          />
          {warning ? "Payment failed" : running ? "Metering" : "Idle"}
        </span>
      </div>

      <div className="rounded-[12px] bg-lcd px-4 py-4 text-lcd-ink shadow-[inset_0_2px_6px_rgb(0_0_0/0.25)] sm:px-6 sm:py-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium">CKB paid</p>
            <SevenSegment value={ckb} label={`${ckbPaid} CKB paid`} className={big} />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4 border-t border-lcd-ink/15 pt-3">
          <div>
            <p className="text-sm font-medium">Minutes paid</p>
            <SevenSegment value={pad(minutesPaid, 3)} label={`${minutesPaid} minutes paid`} className={small} />
          </div>
          <div>
            <p className="text-sm font-medium">Next charge</p>
            <SevenSegment
              value={countdown}
              label={secondsToNext === null ? "No charge scheduled" : `Next charge in ${secondsToNext} seconds`}
              className={small}
            />
          </div>
        </div>

        <p className="mt-3 text-sm">{rateCkbPerMinute} CKB per minute</p>
      </div>
    </div>
  );
}
