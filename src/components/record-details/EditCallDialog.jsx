"use client";

// Edit the support call written by a Support update: its problem, description and status (resolve or
// reopen it). It is the same call as in the support log, so a change shows there too. Opened from the
// support box of a history line (StatusCard.jsx).

import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useUpdateRecordSupportCall } from "@/lib/api";
import { CALL_STATUSES } from "@/lib/constants";
import { cn } from "@/lib/utils";

// Edit one call's problem, description and status. Saving changes it everywhere it shows.
export function EditCallDialog({ record, call, onClose }) {
  const update = useUpdateRecordSupportCall(record.type, record.id);
  const [problemTitle, setProblemTitle] = useState(call.problemTitle ?? "");
  const [description, setDescription] = useState(call.description ?? "");
  const [status, setStatus] = useState(call.status);

  async function save(event) {
    event.preventDefault();
    try {
      await update.mutateAsync({ callId: call.id, problemTitle: problemTitle.trim(), description: description.trim(), status });
      toast.success("Support call saved.");
      onClose();
    } catch (error) {
      toast.error(Object.values(error.fields ?? {})[0] ?? error.message);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !update.isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={save} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Edit support call</DialogTitle>
            <DialogDescription>The support log shows the change too.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor={`call-problem-${call.id}`}>Problem</Label>
            <Input id={`call-problem-${call.id}`} value={problemTitle} maxLength={120} onChange={(event) => setProblemTitle(event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`call-description-${call.id}`}>Description</Label>
            <Textarea id={`call-description-${call.id}`} rows={4} value={description} maxLength={2000} onChange={(event) => setDescription(event.target.value)} />
          </div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Status</legend>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(CALL_STATUSES).map(([value, { label, dot }]) => (
                <label
                  key={value}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg border p-2.5 text-sm font-medium transition-colors hover:bg-muted/50 has-checked:border-primary has-checked:bg-secondary"
                >
                  <input type="radio" name={`call-status-${call.id}`} value={value} checked={status === value} onChange={() => setStatus(value)} className="size-4 accent-primary" />
                  <span className={cn("size-2 rounded-full", dot)} aria-hidden="true" />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={update.isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={update.isPending}>
              {update.isPending && <LoaderCircle className="animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
