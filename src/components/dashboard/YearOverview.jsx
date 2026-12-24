"use client";

// A year at a glance: how many were onboarded each month (their account was created that month), and
// the demos, setup, implementation and support of that month. Opened from the count beside the month
// name on the calendar. Clicking a month opens it on the calendar; ‹ › move to other years.

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useMonthCounts } from "@/lib/api";
import { STATUSES } from "@/lib/constants";
import { cn } from "@/lib/utils";

// The work of a month beside the onboardings: the count's name in the API, its label and its color.
const WORK = [
  { key: "demos", label: "Demos", dot: STATUSES.demo.dot },
  { key: "setup", label: "Setup", dot: STATUSES.setup.dot },
  { key: "implementation", label: "Implementation", dot: STATUSES.implementation.dot },
  { key: "support", label: "Support visits", dot: STATUSES.support.dot },
];

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function YearOverview({ open, onOpenChange, year, currentMonth, pickedMonth, onPickMonth }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-5xl">
        {/* A dialog only shows its content while open, so it always starts on the calendar's year. */}
        <Overview startYear={year} currentMonth={currentMonth} pickedMonth={pickedMonth} onPickMonth={onPickMonth} />
      </DialogContent>
    </Dialog>
  );
}

function Overview({ startYear, currentMonth, pickedMonth, onPickMonth }) {
  const [year, setYear] = useState(startYear);
  const { data: months = [], isPending } = useMonthCounts(year);
  const sum = (key) => months.reduce((all, month) => all + (month[key] ?? 0), 0);

  return (
    <div className="grid gap-5">
      <DialogHeader>
        <DialogTitle>Onboarded by month</DialogTitle>
        <DialogDescription>{isPending ? "Counting…" : "Counted in the month their account was created. Click a month to open it on the calendar."}</DialogDescription>
      </DialogHeader>

      <div className="flex items-center justify-center gap-2">
        <Button variant="outline" size="icon-sm" aria-label="Previous year" onClick={() => setYear(year - 1)}>
          <ChevronLeft />
        </Button>
        <span className="min-w-16 text-center text-lg font-semibold tabular-nums">{year}</span>
        <Button variant="outline" size="icon-sm" aria-label="Next year" onClick={() => setYear(year + 1)}>
          <ChevronRight />
        </Button>
      </div>

      <dl className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 rounded-lg bg-muted/50 px-4 py-3 text-sm" aria-label={`All of ${year}`}>
        {[{ key: "total", label: "Onboarded", dot: "bg-primary" }, ...WORK].map(({ key, label, dot }) => (
          <div key={key} className="flex items-center gap-2">
            <span className={cn("size-2 rounded-full", dot)} aria-hidden="true" />
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-semibold tabular-nums">{sum(key)}</dd>
          </div>
        ))}
      </dl>

      <ul className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4" aria-label={`Months of ${year}`}>
        {isPending && months.length === 0
          ? MONTH_NAMES.map((name) => (
              <li key={name}>
                <Skeleton className="h-44 rounded-lg" />
              </li>
            ))
          : months.map((entry, index) => (
              <li key={entry.month}>
                <MonthTile
                  name={MONTH_NAMES[index]}
                  entry={entry}
                  isCurrent={entry.month === currentMonth}
                  isPicked={entry.month === pickedMonth}
                  onClick={() => onPickMonth(entry.month)}
                />
              </li>
            ))}
      </ul>
    </div>
  );
}

// One month: how many were onboarded, big, with doctors · pharmacies; then the month's work, a line each.
// This month has a ring; the month the calendar is on is filled in; an empty month is greyed.
function MonthTile({ name, entry, isCurrent, isPicked, onClick }) {
  const empty = entry.total === 0 && WORK.every(({ key }) => !entry[key]);
  const soft = isPicked ? "text-primary-foreground/80" : "text-muted-foreground";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={isPicked ? "true" : undefined}
      className={cn(
        "flex h-full w-full flex-col gap-2 rounded-lg border p-3 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        isPicked ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted/50",
        isCurrent && !isPicked && "border-primary ring-1 ring-primary",
        empty && !isPicked && "text-muted-foreground",
      )}
    >
      <span className="text-sm font-semibold">{name}</span>
      <span>
        <span className="flex items-baseline gap-1.5">
          <span className="text-2xl leading-none font-semibold tabular-nums">{entry.total}</span>
          <span className="text-sm font-medium">onboarded</span>
        </span>
        <span className={cn("mt-1 block text-xs tabular-nums", soft)}>
          {plural(entry.doctors, "doctor", "doctors")} · {plural(entry.pharmacies, "pharmacy", "pharmacies")}
        </span>
      </span>
      <span className={cn("w-full space-y-0.5 border-t pt-2 text-xs", isPicked && "border-primary-foreground/25")}>
        {WORK.map(({ key, label, dot }) => (
          <span key={key} className={cn("flex items-center gap-1.5", !entry[key] && soft)}>
            <span className={cn("size-1.5 shrink-0 rounded-full", dot, isPicked && "ring-1 ring-primary-foreground/60")} aria-hidden="true" />
            <span className="flex-1">{label}</span>
            <span className="font-semibold tabular-nums">{entry[key] ?? 0}</span>
          </span>
        ))}
      </span>
    </button>
  );
}

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
