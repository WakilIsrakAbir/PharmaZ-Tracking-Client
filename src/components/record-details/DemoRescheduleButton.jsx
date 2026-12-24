"use client";

// "Reschedule" for a demo that was missed, or can't be shown on its day because someone is busy: a new
// day and time, and why. The demo moves on the calendar and keeps who shows it; the people assigned are
// emailed the new date, and the history keeps the old one. No button once it is done, lost or onboarded.

import { useState } from "react";
import { addDays } from "date-fns";
import { CalendarClock, LoaderCircle } from "lucide-react";
import { toast } from "sonner";

import { TimeSelect, movedEndTime } from "@/components/shared/TimeSelect";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useUpdateStatus } from "@/lib/api";
import { dayKey, dhakaDateTime, emailSummary, formatDate, toTimeInput } from "@/lib/format";
import { cn } from "@/lib/utils";

const REASONS = ["Pharmacy was busy", "Our person was busy"];

export function DemoRescheduleButton({ record, className }) {
  const [open, setOpen] = useState(false);
  if (record.pharmacy || record.lostAt || record.demoDoneAt) return null;
  return (
    <>
      <Button variant="outline" size="sm" className={className} aria-label={`Reschedule the demo of ${record.name || "the pharmacy"}`} onClick={() => setOpen(true)}>
        Reschedule
      </Button>
      {open && <RescheduleDialog record={record} onClose={() => setOpen(false)} />}
    </>
  );
}

function RescheduleDialog({ record, onClose }) {
  const updateStatus = useUpdateStatus("demo");
  const today = dayKey(new Date());
  const oldTime = toTimeInput(record.visitDate);
  const [day, setDay] = useState(dayKey(addDays(new Date(), 1)));
  const [time, setTime] = useState(oldTime);
  const [reason, setReason] = useState("");
  const name = record.name || "The pharmacy";
  const visitDate = day && time ? dhakaDateTime(day, time) : null;
  const canSave = visitDate && day >= today && new Date(visitDate).getTime() !== new Date(record.visitDate).getTime();

  async function save(event) {
    event.preventDefault();
    const end = record.visitEndDate ? movedEndTime(oldTime, toTimeInput(record.visitEndDate), time) : "";
    try {
      const { meta } = await updateStatus.mutateAsync({ id: record.id, rescheduled: true, visitDate, visitEndDate: end ? dhakaDateTime(day, end) : null, note: reason.trim() });
      const email = emailSummary(`${name}: the demo is now on ${formatDate(visitDate, "EEE d MMM, h:mm a")}.`, meta?.email);
      if (email.problem) toast.error(email.text, { duration: 10_000 });
      else toast.success(email.text);
      onClose();
    } catch (error) {
      toast.error(Object.values(error.fields ?? {})[0] ?? error.message);
    }
  }

  return (
    <Dialog open onOpenChange={(next) => !next && !updateStatus.isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={save} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Reschedule the demo</DialogTitle>
            <DialogDescription>
              {name} was planned for {formatDate(record.visitDate, "EEE d MMM, h:mm a")}. Whoever shows it stays the same and is emailed the new date.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="reschedule-day">New date</Label>
              <Input id="reschedule-day" type="date" min={today} value={day} onChange={(event) => setDay(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="reschedule-time">Start time</Label>
              <TimeSelect id="reschedule-time" value={time} onChange={setTime} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="reschedule-reason">Why (optional)</Label>
            <div className="flex flex-wrap gap-2">
              {REASONS.map((choice) => (
                <button
                  key={choice}
                  type="button"
                  aria-pressed={reason === choice}
                  onClick={() => setReason(reason === choice ? "" : choice)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    reason === choice ? "border-primary bg-primary text-primary-foreground" : "border-input bg-background text-muted-foreground hover:text-foreground",
                  )}
                >
                  {choice}
                </button>
              ))}
            </div>
            <Input id="reschedule-reason" value={reason} maxLength={500} placeholder="Or write it here" onChange={(event) => setReason(event.target.value)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={updateStatus.isPending} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!canSave || updateStatus.isPending}>
              {updateStatus.isPending ? <LoaderCircle className="animate-spin" /> : <CalendarClock />}
              Reschedule
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
