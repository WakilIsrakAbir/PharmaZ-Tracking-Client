"use client";

// The left side of the dashboard: the month grid, a chip for every visit.
//   MonthCalendar  the header (month, Today, the Doctors / Pharmacies filter) and the grid
//   DayCell        one day in the grid
//   VisitChip      one visit in a day

import { format } from "date-fns";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";

import { isEarlierVisit, monthStart, visitKey } from "@/components/dashboard/calendar";
import { TypeIcon } from "@/components/shared/common";
import { Button } from "@/components/ui/button";
import { DEMO_MODES, STATUSES } from "@/lib/constants";
import { formatDate, formatTimeRange } from "@/lib/format";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"]; // the week starts on Saturday in Bangladesh
const FILTERS = [
  { value: "all", label: "All" },
  { value: "doctor", label: "Doctors" },
  { value: "pharmacy", label: "Pharmacies" },
  { value: "demo", label: "Demos" },
];
const CHIPS_PER_DAY = 3; // more than this shows "+N more"
const CHIPS_PER_DAY_XL = 1; // on large screens the calendar fits the screen, so the cells are short: one one-line chip per day, the rest as "+N more"

export function MonthCalendar({ month, days, visitsByDay, today, pickedDay, pickedVisitId, filter, loading, monthTotal, canPlanPast, onOpenOverview, onChangeMonth, onToday, onFilter, onPickDay, onPickVisit }) {
  return (
    <section aria-label="Calendar" className="flex h-full flex-col overflow-hidden rounded-xl border bg-card">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold" aria-live="polite">
            {format(monthStart(month), "MMMM yyyy")}
          </h2>
          {/* How many were onboarded this month (their account was created). Opens the year overview (YearOverview.jsx). */}
          <button
            type="button"
            onClick={onOpenOverview}
            title="See every month of the year"
            className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary tabular-nums outline-none hover:bg-primary/20 focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            {monthTotal} onboarded
            <ChevronDown className="size-3.5" aria-hidden="true" />
          </button>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon-sm" aria-label="Previous month" onClick={() => onChangeMonth(-1)}>
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="sm" onClick={onToday}>
            Today
          </Button>
          <Button variant="outline" size="icon-sm" aria-label="Next month" onClick={() => onChangeMonth(1)}>
            <ChevronRight />
          </Button>
        </div>
        <div role="radiogroup" aria-label="Show" className="inline-flex rounded-lg bg-muted p-1 sm:ml-auto">
          {FILTERS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={filter === value}
              onClick={() => onFilter(value)}
              className={cn(
                "rounded-md px-3 py-1 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                filter === value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <div className="grid grid-cols-7 border-b bg-muted/40 text-center text-xs font-semibold text-muted-foreground">
        {WEEKDAYS.map((name) => (
          <div key={name} className="py-2">
            {name}
          </div>
        ))}
      </div>

      {/* On large screens the rows share the height that is left, so the whole month fits on the screen. */}
      <div className={cn("grid min-h-0 flex-1 auto-rows-fr grid-cols-7 transition-opacity", loading && "opacity-60")}>
        {days.map((date) => {
          const day = format(date, "yyyy-MM-dd");
          return (
            <DayCell
              key={day}
              date={date}
              day={day}
              visits={visitsByDay[day] ?? []}
              inMonth={day.startsWith(month)}
              isToday={day === today}
              isPast={day < today}
              canPlanPast={canPlanPast}
              isPicked={day === pickedDay}
              pickedVisitId={pickedVisitId}
              onPickDay={onPickDay}
              onPickVisit={onPickVisit}
            />
          );
        })}
      </div>
    </section>
  );
}

// One day in the grid. Larger screens show a chip per visit (one line each, at most two, on screens
// where the calendar fits the screen height); phones show colored dots. An onboarding can be on
// several days, one per stage (the API reads them from its history): each has its own `key`.
// The last column and the last row have no line of their own: the card's border is already there.
// A past day is greyed: its visits can still be opened and updated, but marketing people can't plan
// anything new there (`canPlanPast` is true for admins, who may enter a visit that already happened).
function DayCell({ date, day, visits, inMonth, isToday, isPast, canPlanPast, isPicked, pickedVisitId, onPickDay, onPickVisit }) {
  if (!inMonth) {
    return (
      <div
        aria-hidden="true"
        className="min-h-16 border-r border-b bg-muted/30 select-none pointer-events-none nth-[7n]:border-r-0 nth-last-[-n+7]:border-b-0 sm:min-h-28 xl:min-h-0"
      />
    );
  }

  const isFriday = date.getDay() === 5; // the weekend in Bangladesh
  const hiddenCount = visits.length - CHIPS_PER_DAY;
  const hiddenCountXl = visits.length - CHIPS_PER_DAY_XL;
  const visitCount = visits.length ? `, ${visits.length} visit${visits.length === 1 ? "" : "s"}` : "";

  return (
    <div
      onClick={() => onPickDay(day)}
      className={cn(
        "relative min-h-16 cursor-pointer overflow-hidden border-r border-b p-1.5 transition-colors nth-[7n]:border-r-0 nth-last-[-n+7]:border-b-0 hover:bg-muted/40 sm:min-h-28 xl:flex xl:min-h-0 xl:flex-col xl:p-1",
        isFriday && "bg-muted/25",
        isPast && "bg-muted/50 hover:bg-muted/60",
        isPicked && "bg-secondary/70 hover:bg-secondary/70",
        isToday && "bg-status-implementation-soft/70 hover:bg-status-implementation-soft", // today is green, never greyed like the past
      )}
      title={isPast && !canPlanPast ? "This day has passed: nothing new can be planned here" : undefined}
    >
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onPickDay(day);
        }}
        aria-label={`${format(date, "EEEE d MMMM")}${visitCount}`}
        aria-pressed={isPicked}
        className={cn(
          "flex size-7 items-center justify-center rounded-full text-sm tabular-nums outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          isPast && "text-muted-foreground/60",
          isToday && "bg-status-implementation font-semibold text-white",
          isPicked && !isToday && "font-semibold ring-2 ring-primary",
          isPicked && isToday && "ring-2 ring-status-implementation-ink ring-offset-1",
        )}
      >
        {date.getDate()}
      </button>
      {/* On large screens only one chip fits; the rest are counted beside the date, as a small pill in the
          top-right corner. It opens the day on the right, where every visit is listed. */}
      {hiddenCountXl > 0 && (
        <MoreVisits
          count={hiddenCountXl}
          total={visits.length}
          onClick={() => onPickDay(day)}
          className="absolute top-1.5 right-1.5 hidden rounded-full bg-primary/10 px-2 py-0.5 text-[10px] hover:bg-primary/20 xl:inline-flex"
        />
      )}
      {/* The chips. On large screens the one chip sits in the middle of the space under the date. */}
      <div className="mt-1 hidden space-y-1 sm:block xl:flex xl:min-h-0 xl:flex-1 xl:flex-col xl:justify-center">
        {visits.slice(0, CHIPS_PER_DAY).map((visit, index) => (
          <VisitChip
            key={visitKey(visit)}
            visit={visit}
            isPicked={isPicked && visit.id === pickedVisitId} // a record can be on several days: only the picked day's chip is marked
            className={index >= CHIPS_PER_DAY_XL ? "xl:hidden" : undefined}
            onClick={(event) => {
              event.stopPropagation();
              onPickVisit(visit, day);
            }}
          />
        ))}
        {/* Smaller screens fit three chips; the rest are a row under them. */}
        {hiddenCount > 0 && <MoreVisits count={hiddenCount} total={visits.length} onClick={() => onPickDay(day)} className="flex w-full rounded-md px-1.5 py-0.5 text-[11px] hover:bg-primary/10 xl:hidden" />}
      </div>

      {visits.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-0.5 px-1 sm:hidden" aria-hidden="true">
          {visits.slice(0, 4).map((visit) => (
            <span key={visitKey(visit)} className={cn("size-1.5 rounded-full", STATUSES[visit.status]?.dot, isEarlierVisit(visit) && "opacity-50")} />
          ))}
        </div>
      )}
    </div>
  );
}

// "+2 more" for a busy day, in the brand color. The caller decides the shape (a pill beside the date, or a row under the chips).
function MoreVisits({ count, total, onClick, className }) {
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      title={`${total} visits this day. Click to see them all`}
      className={cn("items-center text-left font-semibold text-primary tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring/50", className)}
    >
      +{count} more
    </button>
  );
}

// A visit in the grid: the doctor's or pharmacy's name (the time is in the tooltip and the day list),
// colored by the status of that visit. The name may take two lines; on large screens, where the
// calendar fits the screen, it is one line. An earlier stage of an onboarding that has moved on to a
// later visit (`current` is false) is faded, so where each one stands now is easy to see.
function VisitChip({ visit, isPicked, onClick, className }) {
  const name = visit.name || visit.place || "Unnamed";
  return (
    <button
      type="button"
      onClick={onClick}
      title={chipTitle(visit, name)}
      className={cn(
        "flex w-full items-start gap-1 overflow-hidden rounded-md border-l-[3px] px-1.5 py-1 text-left text-[11px] leading-tight font-semibold transition outline-none hover:brightness-95 focus-visible:ring-2 focus-visible:ring-ring xl:items-center xl:py-0.5",
        STATUSES[visit.status]?.chip,
        isEarlierVisit(visit) && "opacity-60 hover:opacity-100",
        isPicked && "ring-2 ring-primary ring-offset-1",
        className,
      )}
    >
      <TypeIcon type={visit.type} className="mt-px size-3 shrink-0 opacity-70 xl:mt-0" />
      {/* Up to two lines on smaller screens; one line cut with "…" where the calendar fits the screen
          (line-clamp would drop the whole last word, "Rahman…" instead of "Rahman Phar…"). */}
      <span className="line-clamp-2 min-w-0 flex-1 wrap-break-word xl:hidden">{name}</span>
      <span className="hidden min-w-0 flex-1 truncate xl:block">{name}</span>
    </button>
  );
}

// "11:00 AM – 12:30 PM · Dr. Tanvir Ahmed · Square Hospital Chambers", and for an earlier stage where
// the onboarding stands now: "… · Updated later: now Ongoing on 10 Nov".
function chipTitle(visit, name) {
  const going = (visit.assignedTo ?? []).map((person) => person.name).join(", ");
  const demo = visit.type === "demo" && [DEMO_MODES.find((option) => option.value === visit.mode)?.label, "demo", visit.lost ? "(lost)" : visit.done && "(done)"].filter(Boolean).join(" ");
  const parts = [formatTimeRange(visit.visitDate, visit.visitEndDate), name, demo, visit.place !== name && visit.place, going && `${demo ? "Shown by" : "Who goes"}: ${going}`];
  if (isEarlierVisit(visit) && visit.now) {
    parts.push(`Updated later: now ${STATUSES[visit.now.status]?.label} on ${formatDate(visit.now.visitDate, "d MMM")}`);
  }
  return parts.filter(Boolean).join(" · ");
}
