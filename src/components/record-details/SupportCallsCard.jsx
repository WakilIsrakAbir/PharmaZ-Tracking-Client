"use client";

// The support given to one doctor or pharmacy, on its full details page (not in the dashboard panel, whose history already shows the support given at visits): the
// calls the support team logged for it (picked from the database in "Log a call") and the support
// written by "Save update" with the Support status after a visit. It is the same call everywhere
// (the call log, this card, the history line), so a change made here shows there too.
//
//   SUPPORT CALLS (3)
//   ┃ GRN upload issue                          ● Resolved   VISIT
//   ┃ Re-uploaded the file and checked with the owner.
//   ┃ Thu 10 Dec, 3:30 – 4:00 PM · Wakil Israk Abir
//   ┃ [Reopen] [Edit]
//
// Whoever sees the record can mark a call resolved, reopen it, or edit its problem and description.

import { useState } from "react";
import { ChevronDown, ChevronUp, CircleCheck, Headset, LoaderCircle, Pencil, RotateCcw } from "lucide-react";
import { toast } from "sonner";

import { Card } from "@/components/record-details/StatusCard";
import { CallSourceTag, CallStatusBadge } from "@/components/shared/common";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useRecordSupportCalls, useUpdateRecordSupportCall } from "@/lib/api";
import { CALL_STATUSES } from "@/lib/constants";
import { formatDate, formatTimeRange } from "@/lib/format";
import { cn } from "@/lib/utils";

const PREVIEW = 3; // the newest calls shown before "See N more"

export function SupportCallsCard({ record }) {
  const { data: calls, isPending, isError } = useRecordSupportCalls(record.type, record.id);
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(null); // the call in the Edit dialog
  const list = calls ?? [];
  const shown = expanded ? list : list.slice(0, PREVIEW);
  const hidden = list.length - shown.length;
  const open = list.filter((call) => call.status === "open").length;

  const title = (
    <span className="flex items-center gap-2">
      <Headset className="size-4 text-status-support-ink" aria-hidden="true" /> Support calls
      {list.length > 0 && <span className="rounded-full bg-muted px-1.5 text-xs font-medium tabular-nums">{list.length}</span>}
      {open > 0 && <span className="text-xs font-medium text-status-setup-ink">{open} open</span>}
    </span>
  );

  return (
    <Card title={title}>
      {isPending ? (
        <div className="space-y-2" aria-busy="true" aria-label="Loading">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ) : isError ? (
        <p className="text-sm text-muted-foreground">We couldn&apos;t load the support calls. Refresh the page to try again.</p>
      ) : list.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No support yet. Choose <span className="font-medium text-foreground">Support</span> in Update after each visit to write one down; calls the
          support team logs for this {record.type} show here too.
        </p>
      ) : (
        <ul className="-my-1 divide-y">
          {shown.map((call) => (
            <CallRow key={call.id} record={record} call={call} onEdit={() => setEditing(call)} />
          ))}
          {(hidden > 0 || expanded) && (
            <li className="pt-2">
              <button
                type="button"
                onClick={() => setExpanded(!expanded)}
                className="inline-flex items-center gap-1 text-sm font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                {expanded ? (
                  <>
                    <ChevronUp className="size-4" aria-hidden="true" /> Show less
                  </>
                ) : (
                  <>
                    <ChevronDown className="size-4" aria-hidden="true" /> See {hidden} more
                  </>
                )}
              </button>
            </li>
          )}
        </ul>
      )}
      {editing && <EditCallDialog key={editing.id} record={record} call={editing} onClose={() => setEditing(null)} />}
    </Card>
  );
}

// One call: problem, status and where it came from; the description; when and who; Resolve / Reopen and Edit.
function CallRow({ record, call, onEdit }) {
  const update = useUpdateRecordSupportCall(record.type, record.id);
  const isOpen = call.status === "open";

  async function toggle() {
    try {
      await update.mutateAsync({ callId: call.id, status: isOpen ? "resolved" : "open" });
      toast.success(isOpen ? "Marked as resolved." : "Open again.");
    } catch (error) {
      toast.error(error.message);
    }
  }

  return (
    <li className="flex items-stretch gap-3 py-3">
      <span className={cn("w-1 shrink-0 rounded-full", CALL_STATUSES[call.status]?.dot)} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <span className="min-w-0 font-semibold wrap-break-word">{call.problemTitle || <span className="font-normal text-muted-foreground">No problem written</span>}</span>
          <CallStatusBadge status={call.status} className="px-2 text-[11px]" />
          <CallSourceTag call={call} />
        </p>
        {call.description && <p className="mt-0.5 line-clamp-3 text-sm whitespace-pre-line text-muted-foreground">{call.description}</p>}
        <p className="mt-1 text-xs text-muted-foreground tabular-nums">
          {formatDate(call.calledAt, "EEE d MMM yyyy")}, {formatTimeRange(call.calledAt, call.endedAt)}
          {call.createdBy?.name && <> · {call.createdBy.name}</>}
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          <Button variant="outline" size="xs" onClick={toggle} disabled={update.isPending}>
            {update.isPending ? <LoaderCircle className="animate-spin" /> : isOpen ? <CircleCheck /> : <RotateCcw />}
            {isOpen ? "Mark resolved" : "Reopen"}
          </Button>
          <Button variant="ghost" size="xs" onClick={onEdit}>
            <Pencil /> Edit
          </Button>
        </div>
      </div>
    </li>
  );
}

// Edit one call's problem, description and status. Saving changes it everywhere it shows.
function EditCallDialog({ record, call, onClose }) {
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
            <DialogDescription>The call log and the history show the change too.</DialogDescription>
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
