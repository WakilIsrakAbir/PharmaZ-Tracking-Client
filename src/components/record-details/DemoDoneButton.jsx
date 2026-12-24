"use client";

// "Mark done" for a demo, on the Demo pharmacies page and on its own page. Once done, the same button
// takes it back. A demo on a later day can't be done yet, and one that is over (onboarded or lost) has no button.

import { Check, LoaderCircle, RotateCcw } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useMarkDemoDone } from "@/lib/api";
import { dayKey } from "@/lib/format";

export function DemoDoneButton({ record, className }) {
  const markDone = useMarkDemoDone();
  const isDone = Boolean(record.demoDoneAt);
  if (record.pharmacy || record.lostAt || (!isDone && dayKey(record.visitDate) > dayKey(new Date()))) return null;

  const name = record.name || "The pharmacy";
  async function save() {
    try {
      await markDone.mutateAsync({ id: record.id, done: !isDone });
      toast.success(isDone ? `${name}: the demo is no longer marked done.` : `${name}: demo done. Next: Onboard or Lost.`);
    } catch (error) {
      toast.error(error.message);
    }
  }

  return (
    <Button
      variant={isDone ? "ghost" : "outline"}
      size="sm"
      onClick={save}
      disabled={markDone.isPending}
      aria-label={isDone ? `Undo demo done for ${name}` : `Mark demo done for ${name}`}
      className={className}
    >
      {markDone.isPending ? <LoaderCircle className="animate-spin" /> : isDone ? <RotateCcw /> : <Check />}
      {isDone ? "Undo" : "Mark done"}
    </Button>
  );
}
