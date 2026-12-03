"use client";

// One demo call, at /demo-calls/:id: pharmacy info, location, demo interest & sent toggle, Edit & Delete.

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, CheckCircle2, Mail, MapPin, MessageCircle, Pencil, Phone, PhoneForwarded, RotateCcw, SearchX, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";

import { CallAgainBadge, DemoStatusBadge } from "@/components/demo-calls/DemoCallLog";
import { Avatar, ConfirmDialog, EmptyState, PageHeader } from "@/components/shared/common";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useDeleteDemoCall, useDemoCall, useToggleCallAgain, useToggleDemoSent } from "@/lib/api";
import { formatDate, formatPhone, relativeDay, timeAgo, whatsappNumber } from "@/lib/format";

const subscribe = () => () => {};
const getSavedDemoLogHref = () => {
  const savedQuery = sessionStorage.getItem("pz-demo-log-query");
  return savedQuery ? `/demo-calls?${savedQuery}` : "/demo-calls";
};
const getServerDemoLogHref = () => "/demo-calls";

export function DemoCallDetails({ id }) {
  const { data: call, isPending, isError } = useDemoCall(id);
  const backHref = useSyncExternalStore(subscribe, getSavedDemoLogHref, getServerDemoLogHref);

  if (isPending) return <DetailsSkeleton />;
  if (isError || !call) {
    return <EmptyState icon={SearchX} title="We couldn't find this demo call" description="It may have been deleted, or the link is wrong." />;
  }

  const displayName = call.pharmacyName || "Unnamed Pharmacy";

  return (
    <div className="space-y-6">
      <PageHeader back={{ href: backHref, label: "Demo log" }} title={displayName} actions={<PageActions call={call} backHref={backHref} />} />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <PharmacyCard call={call} />
        <AboutCard call={call} />
      </div>
    </div>
  );
}

function PageActions({ call, backHref }) {
  const router = useRouter();
  const toggleSent = useToggleDemoSent();
  const toggleCallAgain = useToggleCallAgain();
  const deleteCall = useDeleteDemoCall();
  const [confirming, setConfirming] = useState(false);

  async function onToggleDemoSent() {
    try {
      const next = !call.demoSent;
      await toggleSent.mutateAsync({ id: call.id, demoSent: next });
      toast.success(next ? `Marked demo sent to ${call.pharmacyName || "pharmacy"}.` : `Marked demo not sent for ${call.pharmacyName || "pharmacy"}.`);
    } catch (error) {
      toast.error(error.message);
    }
  }

  async function onToggleCallAgain() {
    try {
      const next = !call.callAgain;
      await toggleCallAgain.mutateAsync({ id: call.id, callAgain: next });
      toast.success(next ? "Marked for callback (Call Again)." : "Callback cleared.");
    } catch (error) {
      toast.error(error.message);
    }
  }

  async function confirmDelete() {
    try {
      await deleteCall.mutateAsync(call.id);
      toast.success(`${call.pharmacyName || "Demo call"} was deleted from the demo log.`);
      router.push(backHref);
    } catch (error) {
      toast.error(error.message);
    }
  }

  return (
    <>
      <Button variant={call.demoSent ? "outline" : "default"} onClick={onToggleDemoSent} disabled={toggleSent.isPending}>
        {call.demoSent ? <RotateCcw /> : <CheckCircle2 />}
        {call.demoSent ? "Mark not sent" : "Mark demo sent"}
      </Button>
      <Button variant="outline" onClick={onToggleCallAgain} disabled={toggleCallAgain.isPending}>
        <PhoneForwarded />
        {call.callAgain ? "Clear callback" : "Call again"}
      </Button>
      <Button variant="outline" asChild>
        <Link href={`/demo-calls/${call.id}/edit`}>
          <Pencil /> Edit
        </Link>
      </Button>
      <Button variant="outline" onClick={() => setConfirming(true)} aria-label={`Delete ${call.pharmacyName}`} className="text-destructive">
        <Trash2 />
      </Button>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Delete ${call.pharmacyName}?`}
        description="This removes the demo call from the log for everyone. It can't be undone."
        confirmLabel="Delete"
        destructive
        pending={deleteCall.isPending}
        onConfirm={confirmDelete}
      />
    </>
  );
}

function PharmacyCard({ call }) {
  const displayName = call.pharmacyName || "Unnamed Pharmacy";
  return (
    <section aria-label="Pharmacy details" className="divide-y overflow-hidden rounded-xl border bg-card">
      <div className="p-4 sm:p-5">
        <div className="flex items-start gap-4">
          <Avatar name={displayName} className="size-14 rounded-xl text-base" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {call.callAgain ? (
                <CallAgainBadge />
              ) : (
                <>
                  <DemoStatusBadge wantsDemo={call.wantsDemo} demoSent={call.demoSent} />
                  <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                    {call.wantsDemo ? "Wants demo" : "Not interested"}
                  </span>
                </>
              )}
            </div>
            <h2 className="mt-2 text-lg leading-snug font-semibold text-balance">{displayName}</h2>
            {call.personName && (
              <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
                <UserRound className="size-3.5 shrink-0" aria-hidden="true" />
                {call.personName}
              </p>
            )}
            <p className="text-sm text-muted-foreground tabular-nums">{call.phone ? formatPhone(call.phone) : "No phone number"}</p>
            {call.email && (
              <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
                <Mail className="size-3.5 shrink-0" aria-hidden="true" />
                <a href={`mailto:${call.email}`} className="hover:underline">
                  {call.email}
                </a>
              </p>
            )}
          </div>
        </div>
        {call.phone && (
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button variant="outline" size="sm" asChild>
              <a href={`tel:${call.phone}`}>
                <Phone /> Call
              </a>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <a href={`https://wa.me/${whatsappNumber(call.phone)}`} target="_blank" rel="noreferrer">
                <MessageCircle /> WhatsApp
              </a>
            </Button>
          </div>
        )}
      </div>

      <div className="p-4 sm:p-5">
        <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Location</h3>
        <p className="mt-1.5 flex items-center gap-2 font-medium">
          <MapPin className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          {call.location || <span className="text-muted-foreground">No location provided.</span>}
        </p>
      </div>

      <div className="p-4 sm:p-5">
        <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Notes</h3>
        {call.notes ? (
          <p className="mt-2 text-sm whitespace-pre-line">{call.notes}</p>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">No notes were written.</p>
        )}
      </div>
    </section>
  );
}

function AboutCard({ call }) {
  const by = call.createdBy;
  return (
    <section aria-label="About this demo call" className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
      <Row icon={CalendarClock} label="Called">
        {relativeDay(call.calledAt, new Date())}, {formatDate(call.calledAt, "d MMM yyyy · h:mm a")}
      </Row>
      {call.demoSent && call.demoSentAt && (
        <Row icon={CheckCircle2} label="Demo sent">
          {relativeDay(call.demoSentAt, new Date())}, {formatDate(call.demoSentAt, "d MMM yyyy · h:mm a")}
        </Row>
      )}
      <Row icon={UserRound} label="Logged by">
        {by ? (
          <span className="flex items-center gap-2.5">
            <Avatar name={by.name} className="size-8 text-xs" />
            <span className="min-w-0">
              <span className="block truncate">{by.name}</span>
              {by.phone && (
                <a href={`tel:${by.phone}`} className="text-xs font-medium text-primary tabular-nums hover:underline">
                  {formatPhone(by.phone)}
                </a>
              )}
            </span>
          </span>
        ) : (
          <span className="text-muted-foreground">Unknown</span>
        )}
      </Row>
      <p className="border-t pt-3 text-xs text-muted-foreground">Updated {timeAgo(call.updatedAt)}</p>
    </section>
  );
}

function Row({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <div className="mt-0.5 text-sm font-medium">{children}</div>
      </div>
    </div>
  );
}

function DetailsSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading">
      <div className="space-y-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-64" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-44 rounded-xl" />
      </div>
    </div>
  );
}
