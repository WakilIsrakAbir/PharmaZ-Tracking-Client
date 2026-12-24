"use client";

// "Lost" for a demo: the pharmacy isn't joining. Asks why (optional) first. A lost demo has "Open again"
// instead; one whose onboarding was started has neither.

import { useState } from "react";
import { LoaderCircle, RotateCcw, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useMarkDemoLost } from "@/lib/api";

export function DemoLostButton({ record, className }) {
  const markLost = useMarkDemoLost();
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  if (record.pharmacy) return null;
  const name = record.name || "The pharmacy";
  const isLost = Boolean(record.lostAt);

  async function save(change, message) {
    try {
      await markLost.mutateAsync({ id: record.id, ...change });
      toast.success(message);
      setAsking(false);
      setReason("");
    } catch (error) {
      toast.error(error.message);
    }
  }

  if (isLost) {
    return (
      <Button variant="outline" size="sm" className={className} disabled={markLost.isPending} aria-label={`Open the demo of ${name} again`} onClick={() => save({ lost: false }, `${name} is open again.`)}>
        {markLost.isPending ? <LoaderCircle className="animate-spin" /> : <RotateCcw />}
        Open again
      </Button>
    );
  }
  return (
    <>
      <Button variant="outline" size="sm" className={className} aria-label={`Mark ${name} lost`} onClick={() => setAsking(true)}>
        <X /> Lost
      </Button>
      <Dialog open={asking} onOpenChange={(open) => !markLost.isPending && setAsking(open)}>
        <DialogContent className="sm:max-w-md">
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              save({ lost: true, reason: reason.trim() }, `${name} is in Lost.`);
            }}
          >
            <DialogHeader>
              <DialogTitle>Mark {name} lost?</DialogTitle>
              <DialogDescription>It moves to the Lost tab and keeps its history. You can open it again later.</DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor={`lost-reason-${record.id}`}>Why (optional)</Label>
              <Textarea id={`lost-reason-${record.id}`} rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="e.g. Uses another software" />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" disabled={markLost.isPending} onClick={() => setAsking(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={markLost.isPending}>
                {markLost.isPending && <LoaderCircle className="animate-spin" />}
                Mark lost
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
