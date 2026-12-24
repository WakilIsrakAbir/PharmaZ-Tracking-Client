import { differenceInCalendarDays, parseISO } from "date-fns";
import { CalendarClock, MapPin, Video } from "lucide-react";

import { timesRescheduled } from "@/components/record-details/updates";
import { DEMO_MODES, DEMO_WHEN } from "@/lib/constants";
import { dayKey, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

// Where a demo stands:
//   "● Late · 3 days", "● Today", "● Future · 5 days"   how late, or how far away
//   "● Done · 24 Dec"                                   the day it was marked
//   "● Onboarded"                                       the pharmacy's onboarding was started
//   "● Lost · 24 Dec"                                   it isn't joining
export function DemoDayBadge({ demo: { visitDate, demoDoneAt, lostAt, pharmacy } }) {
  const days = differenceInCalendarDays(parseISO(dayKey(visitDate)), parseISO(dayKey(new Date())));
  const when = pharmacy ? "onboarded" : lostAt ? "lost" : demoDoneAt ? "done" : days < 0 ? "late" : days === 0 ? "today" : "future";
  const { label, badge, dot } = DEMO_WHEN[when];
  const distance = Math.abs(days);
  const detail = { done: demoDoneAt && formatDate(demoDoneAt, "d MMM"), lost: lostAt && formatDate(lostAt, "d MMM"), late: `${distance} ${distance === 1 ? "day" : "days"}` };
  detail.future = detail.late;
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", badge)}>
      <span className={cn("size-1.5 shrink-0 rounded-full", dot)} aria-hidden="true" />
      {label}
      {detail[when] && <span className="font-medium tabular-nums">· {detail[when]}</span>}
    </span>
  );
}

// "Rescheduled 2×": how often this demo was missed and got a new date; nothing when it never was.
export function DemoRescheduled({ demo }) {
  const times = timesRescheduled(demo);
  if (times === 0) return null;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap text-status-setup-ink">
      <CalendarClock className="size-3.5 shrink-0" aria-hidden="true" />
      Rescheduled {times}×
    </span>
  );
}

// "Onsite" or "Online"; nothing for an old demo where it isn't known.
export function DemoMode({ mode, className }) {
  const label = DEMO_MODES.find((option) => option.value === mode)?.label;
  if (!label) return null;
  const Icon = mode === "online" ? Video : MapPin;
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap text-muted-foreground", className)}>
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      {label}
    </span>
  );
}
