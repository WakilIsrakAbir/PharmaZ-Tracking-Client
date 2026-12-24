"use client";

// Everything about one submitted doctor or pharmacy form. Two layouts:
//   layout="panel"  beside the calendar on the dashboard: Details, then Status
//   layout="page"   the full page at /doctors/:id or /pharmacies/:id, which also lists every form field
//
// The sections:
//   DetailsCard  read only: name and status, visit and place, phone and notes (below)
//   StatusCard   the part you can change (status, next visit, note, implementation steps),
//                then the history, then who submitted the form (StatusCard.jsx)
//   DemoCard     a pharmacy's demo, a record of its own: read only, with a link to it (below)
//   FormCard     all the numbered fields of the paper form (full page only, below)
// No separate list of visits or support calls: the history (StatusCard) already has every visit and
// the support given at it, and the support box there can be edited. Who goes on an earlier visit is
// changed from the calendar (Show on calendar).

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CalendarDays, ExternalLink, LoaderCircle, Mail, MapPin, MessageCircle, Pencil, Phone, Presentation, SearchX, StickyNote, Trash2, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";

import { useUser } from "@/components/app-shell/useUser";
import { AssignDialog } from "@/components/record-details/AssignDialog";
import { DemoDayBadge, DemoMode, DemoRescheduled } from "@/components/record-details/DemoBadges";
import { DemoRescheduleButton } from "@/components/record-details/DemoRescheduleButton";
import { DemoLostButton } from "@/components/record-details/DemoLostButton";
import { DemoDoneButton } from "@/components/record-details/DemoDoneButton";
import { Card, StatusCard } from "@/components/record-details/StatusCard";
import { Avatar, ConfirmDialog, EmptyState, PageHeader, StatusBadge, TypeBadge } from "@/components/shared/common";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useDeleteRecord, useRecord } from "@/lib/api";
import { CONSULTATION_TYPES, DEMO_MODES, FIELDS, PAYMENT_METHODS, STATUSES, TYPES } from "@/lib/constants";
import { countSteps, dashboardLink, daysAway, formatAvailability, formatDate, formatDuration, formatPhone, formatTaka, formatTimeRange, whatsappNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

// Panel only: `visitDay` is the day of the visit opened from the calendar (its "Who goes" shows at the
// top); `highlightDay` is that day when it is an earlier visit, whose lines the history marks.
export function RecordDetails({ type, id, layout = "page", highlightDay = null, visitDay = null }) {
  const { data: record, isPending, isError } = useRecord(type, id);

  if (isPending) return <DetailsSkeleton />;
  if (isError || !record) {
    return <EmptyState icon={SearchX} title="We couldn't find this form" description="It may have been deleted, or the link is wrong." />;
  }

  if (layout === "panel") {
    return (
      <div className="space-y-3">
        <DetailsCard record={record} visitDay={visitDay} />
        {record.demo && <DemoCard id={record.demo} />}
        <StatusCard record={record} editHref={`${TYPES[type].path}/${record.id}/edit`} highlightDay={highlightDay} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader back={{ href: TYPES[type].path, label: TYPES[type].plural }} title={record.name || `Unnamed ${TYPES[type].label}`} actions={<PageActions record={record} />} />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <DetailsCard record={record} />
          {record.demo && <DemoCard id={record.demo} />}
          <FormCard record={record} />
        </div>
        {/* Below the fixed header (back link, title and buttons) at the top of the screen. */}
        <div className="lg:sticky lg:top-36">
          <StatusCard record={record} />
        </div>
      </div>
    </div>
  );
}

// The buttons at the top of the full page. Only admins can delete.
function PageActions({ record }) {
  const user = useUser();
  const router = useRouter();
  const deleteRecord = useDeleteRecord(record.type);
  const [confirming, setConfirming] = useState(false);
  const { path, label } = TYPES[record.type];

  async function confirmDelete() {
    try {
      await deleteRecord.mutateAsync(record.id);
      toast.success(`${record.name || label} was deleted.`);
      router.push(path);
    } catch (error) {
      toast.error(error.message);
    }
  }

  return (
    <>
      <Button variant="outline" asChild>
        <Link href={dashboardLink(record)}>
          <CalendarDays /> Show on calendar
        </Link>
      </Button>
      <Button asChild>
        <Link href={`${path}/${record.id}/edit`}>
          <Pencil /> Edit form
        </Link>
      </Button>
      {user?.role === "admin" && (
        <>
          <Button variant="outline" onClick={() => setConfirming(true)} aria-label={`Delete ${record.name || label}`} className="text-destructive">
            <Trash2 />
          </Button>
          <ConfirmDialog
            open={confirming}
            onOpenChange={setConfirming}
            title={`Delete ${record.name || label}?`}
            description={`This removes the ${label.toLowerCase()} form and its history for everyone. It can't be undone.`}
            confirmLabel="Delete"
            destructive
            pending={deleteRecord.isPending}
            onConfirm={confirmDelete}
          />
        </>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Section 1, read only: who and where, and how to reach them
// ---------------------------------------------------------------------------
function DetailsCard({ record, visitDay }) {
  const subtitle = subtitleOf(record);
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(record.address)}`;
  const isAdmin = useUser()?.role === "admin";
  const [assigning, setAssigning] = useState(false);
  const isDemo = record.type === "demo";
  // A demo always says who shows it, also on its own page.
  const visit = record.visits?.find((item) => (visitDay ? item.day === visitDay : isDemo && item.current)) ?? null;

  return (
    <section aria-label="Details" className="@container divide-y overflow-hidden rounded-xl border bg-card">
      {/* The badges on the top line (with the Assign button at its right end), then the name. The badges
          have their own row, so the name never has to share space with the button. */}
      <div className="p-4 sm:p-5">
        <div className="flex items-start gap-4">
          <Avatar name={record.name || "?"} className="size-14 rounded-xl text-base" />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <TypeBadge type={record.type} />
                {isDemo ? <DemoDayBadge demo={record} /> : <StatusBadge status={record.status} steps={countSteps(record.implementationSteps)} />}
              </div>
              {/* Only admins choose the onboarding team (AssignDialog.jsx); who goes on a visit is chosen
                  in Who goes. Filled in the brand color, so it reads as the main action on this card. */}
              {isAdmin && (
                <Button size="sm" className="shrink-0" onClick={() => setAssigning(true)}>
                  <Users /> Onboarding team
                </Button>
              )}
            </div>
            <h2 className="mt-2 text-lg leading-snug font-semibold text-balance">{record.name || `Unnamed ${TYPES[record.type].label}`}</h2>
            {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
          </div>
        </div>

        {/* The visit opened from the calendar: who goes on it, first. */}
        {visit && <WhoGoes record={record} visit={visit} isAdmin={isAdmin} />}

        {/* The onboarding team. Two columns of people when the card is wide enough (the full page), one
            under the other in the dashboard panel. Who submitted the form is in the history's first line. */}
        <div className="mt-4 border-t pt-4">
          <h4 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Onboarding team</h4>
          {record.assignedTo.length === 0 ? (
            <p className="text-sm text-muted-foreground">{isAdmin ? "No one yet. Use Onboarding team to add a teammate or anyone by email." : "No one yet."}</p>
          ) : (
            <ul className="grid gap-2.5 @md:grid-cols-2">
              {record.assignedTo.map((person) => (
                <li key={person.email}>
                  <PersonRow person={person} />
                </li>
              ))}
            </ul>
          )}
        </div>
        {isAdmin && <AssignDialog open={assigning} onOpenChange={setAssigning} record={record} />}
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        {/* When the visit is, and where (for a doctor, the chamber and its address). */}
        {/* "Tuesday, 17 November 2026 · Tomorrow", then "12:30 – 2:00 PM · 1 hr 30 min". */}
        <Row icon={CalendarDays} label="Date and time">
          <span className="block">
            {formatDate(record.visitDate, "EEEE, d MMMM yyyy")}
            {daysAway(record.visitDate, new Date()) && (
              <span className="font-normal text-muted-foreground"> · {daysAway(record.visitDate, new Date())}</span>
            )}
          </span>
          <span className="block tabular-nums">
            {formatTimeRange(record.visitDate, record.visitEndDate)}
            {record.visitEndDate && (
              <span className="font-normal text-muted-foreground"> · {formatDuration(record.visitDate, record.visitEndDate)}</span>
            )}
          </span>
        </Row>
        {/* Onsite or online, whether it was shown, and the next step: the pharmacy's onboarding. */}
        {isDemo && (
          <Row icon={Presentation} label="Demo">
            <p>{labelOf(DEMO_MODES, record.mode) || <span className="font-normal text-muted-foreground">Onsite or online: not known</span>}</p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              {record.demoDoneAt ? (
                <span>
                  Done {formatDate(record.demoDoneAt, "d MMM yyyy")}
                  {record.demoDoneBy && <span className="font-normal text-muted-foreground"> · marked by {record.demoDoneBy.name}</span>}
                </span>
              ) : (
                <span className="font-normal text-muted-foreground">Not shown yet</span>
              )}
              <span className="flex flex-wrap gap-2">
                <DemoDoneButton record={record} />
                <DemoRescheduleButton record={record} />
              </span>
            </div>
            <DemoRescheduled demo={record} />
            {record.lostAt && !record.pharmacy && (
              <p>
                Lost {formatDate(record.lostAt, "d MMM yyyy")}
                <span className="font-normal text-muted-foreground">
                  {record.lostBy && ` · marked by ${record.lostBy.name}`}
                  {record.lostReason && ` · ${record.lostReason}`}
                </span>
              </p>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
              {record.pharmacy ? (
                <Button size="sm" variant="outline" asChild>
                  <Link href={`/pharmacies/${record.pharmacy}`}>
                    Open the pharmacy <ArrowRight />
                  </Link>
                </Button>
              ) : (
                !record.lostAt && (
                  <Button size="sm" asChild>
                    <Link href={`/pharmacies/new?demo=${record.id}`}>
                      Onboard <ArrowRight />
                    </Link>
                  </Button>
                )
              )}
              <DemoLostButton record={record} />
            </div>
          </Row>
        )}
        <Row icon={MapPin} label="Location">
          {record.chamberName && (
            <span className="block">
              {record.chamberName}
              {record.chamberNo && ` · ${record.chamberNo}`}
            </span>
          )}
          {record.address ? (
            <>
              <span className={cn("block", record.chamberName && "font-normal text-muted-foreground")}>{record.address}</span>
              <a href={mapsUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                Open in Google Maps <ExternalLink className="size-3.5" />
              </a>
            </>
          ) : !record.chamberName ? (
            <span className="font-normal text-muted-foreground/70">Not given</span>
          ) : null}
        </Row>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        {record.phone ? (
          <>
            <Row icon={Phone} label="Phone">
              <span className="tabular-nums">{formatPhone(record.phone)}</span>
            </Row>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" size="sm" asChild>
                <a href={`tel:${record.phone}`}>
                  <Phone /> Call
                </a>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <a href={`https://wa.me/${whatsappNumber(record.phone)}`} target="_blank" rel="noreferrer">
                  <MessageCircle /> WhatsApp
                </a>
              </Button>
            </div>
          </>
        ) : (
          <Row icon={Phone} label="Phone">
            <span className="font-normal text-muted-foreground/70">Not given</span>
          </Row>
        )}
        {record.email && (
          <Row icon={Mail} label="Email">
            <a href={`mailto:${record.email}`} className="hover:underline">
              {record.email}
            </a>
          </Row>
        )}
        {/* Notes get a soft green box, so they catch the eye among the grey rows. */}
        {record.notes && (
          <div className="rounded-lg border border-status-implementation/40 bg-status-implementation-soft p-3">
            <Row icon={StickyNote} label="Notes">
              <p className="font-normal whitespace-pre-line">{record.notes}</p>
            </Row>
          </div>
        )}
      </div>
    </section>
  );
}

// A pharmacy's demo, apart from its onboarding: when it was, onsite or online, who showed it and
// whether it is done. Its history and changes are on the demo's own page. Nothing when this person
// may not see the demo.
function DemoCard({ id }) {
  const { data: demo } = useRecord("demo", id);
  if (!demo) return null;
  const shownBy = demo.visits.find((visit) => visit.current)?.assignedTo ?? [];
  return (
    <Card
      title="Demo"
      action={
        <Button variant="outline" size="sm" asChild>
          <Link href={`${TYPES.demo.path}/${demo.id}`}>
            Open the demo <ArrowRight />
          </Link>
        </Button>
      }
    >
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="font-medium tabular-nums">
          {formatDate(demo.visitDate, "EEE d MMM yyyy")}, {formatTimeRange(demo.visitDate, demo.visitEndDate)}
        </span>
        <DemoMode mode={demo.mode} />
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        {shownBy.length ? `Shown by ${shownBy.map((person) => person.name).join(", ")}` : "No one was chosen to show it"}
        {demo.demoDoneAt ? ` · Done ${formatDate(demo.demoDoneAt, "d MMM")}` : " · Not marked done"}
      </p>
    </Card>
  );
}

// Who goes on one visit, in a tinted box at the top of the details:
//   WHO GOES · TUE 17 NOV, 10:00 AM              [Assign for this visit]
//   (RK) Rafi Karim   01711-234567
// Only the people an admin chose for this visit; the onboarding team doesn't go by itself.
function WhoGoes({ record, visit, isAdmin }) {
  const [assigning, setAssigning] = useState(false);
  const chosen = visit.assignedTo.length > 0;
  const isDemo = record.type === "demo";
  return (
    <section aria-label={isDemo ? "Who shows the demo" : "Who goes on this visit"} className="mt-4 rounded-lg border border-ring/30 bg-secondary/50 p-3">
      <div className="flex items-start justify-between gap-2">
        <h4 className="pt-1.5 text-xs font-semibold tracking-wide text-primary uppercase">
          {isDemo ? "Who shows the demo" : "Who goes"} · <span className="tabular-nums">{formatDate(visit.visitDate, "EEE d MMM")}, {formatTimeRange(visit.visitDate, visit.visitEndDate)}</span>
        </h4>
        {isAdmin && (
          <Button size="sm" variant="outline" className="shrink-0 bg-background" onClick={() => setAssigning(true)}>
            <UserPlus /> {chosen ? "Change" : isDemo ? "Assign" : "Assign for this visit"}
          </Button>
        )}
      </div>
      {chosen ? (
        <ul className="mt-2 space-y-2.5">
          {visit.assignedTo.map((person) => (
            <li key={person.email}>
              <PersonRow person={person} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">{isAdmin ? "No one chosen yet." : `No one chosen yet. An admin chooses who ${isDemo ? "shows it" : "goes"}.`}</p>
      )}
      {isAdmin && <AssignDialog open={assigning} onOpenChange={setAssigning} record={record} visit={visit} />}
    </section>
  );
}

// One person: avatar, name (with a small note such as the date on the right), and under it the phone
// number (tap to call). Someone outside the team (`teammate: false`) has no account, so the second
// line is their email address and a reminder that they only get the emails.
function PersonRow({ person, note }) {
  const outside = person.teammate === false;
  return (
    <div className="flex items-start gap-2.5">
      <Avatar name={outside ? "@" : person.name} className={cn("size-8 text-xs", outside && "bg-muted text-muted-foreground")} />
      <div className="min-w-0 flex-1 text-sm">
        <p className="flex items-baseline justify-between gap-2">
          <span className="truncate font-medium">{person.name}</span>
          {note && <span className="shrink-0 text-xs text-muted-foreground">{note}</span>}
        </p>
        {person.phone ? (
          <a href={`tel:${person.phone}`} className="text-xs font-medium text-primary tabular-nums hover:underline">
            {formatPhone(person.phone)}
          </a>
        ) : (
          <p className="truncate text-xs text-muted-foreground">{outside ? `${person.email} · outside the team` : "No phone number"}</p>
        )}
      </div>
    </div>
  );
}

// An icon, a small grey label, and the value under it.
function Row({ icon: Icon, label, children }) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div className="min-w-0 flex-1 text-sm">
        <p className="text-muted-foreground">{label}</p>
        <div className="font-medium wrap-break-word">{children}</div>
      </div>
    </div>
  );
}

// Doctors show their BMDC number under the name; pharmacies show the type and owner.
function subtitleOf(record) {
  if (record.type === "doctor" && record.bmdcRegNo) return `BMDC ${record.bmdcRegNo}`;
  if (record.type === "pharmacy") {
    const parts = [record.pharmacyType === "chain" ? "Chain Pharmacy" : "Single Pharmacy"];
    if (record.ownerName) parts.push(`Owner: ${record.ownerName}`);
    return parts.join(" · ");
  }
  return record.type === "demo" && record.ownerName ? `Owner: ${record.ownerName}` : "";
}

// ---------------------------------------------------------------------------
// Full page only: every numbered field, as on the paper form
// ---------------------------------------------------------------------------
function FormCard({ record }) {
  const rows = { doctor: doctorRows, pharmacy: pharmacyRows, demo: demoRows }[record.type](record);
  return (
    <Card title={TYPES[record.type].formTitle}>
      <dl className="divide-y">
        {rows.map(([no, label, value]) => (
          <div key={`${no}-${label}`} className="flex gap-3 py-2.5">
            <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
              {no}
            </span>
            <dt className="w-32 shrink-0 text-sm text-muted-foreground sm:w-40">{label}</dt>
            <dd className="min-w-0 flex-1 text-sm font-medium wrap-break-word">
              {value || <span className="font-normal text-muted-foreground/70">Not given</span>}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

// The rows of each form: [number, label, value shown]
const labelOf = (options, value) => options.find((option) => option.value === value)?.label ?? value;
const row = ([no, label], value) => [no, label, value];

function yesOrNo(value) {
  if (value === true) return "Yes";
  if (value === false) return "No";
  return "";
}

function doctorRows(record) {
  const f = FIELDS.doctor;
  return [
    row(f.name, record.name),
    row(f.bmdcRegNo, record.bmdcRegNo),
    row(f.phone, formatPhone(record.phone)),
    row(f.email, record.email),
    row(f.chamberName, record.chamberName),
    row(f.address, record.address),
    row(f.consultationTypes, record.consultationTypes.map((value) => labelOf(CONSULTATION_TYPES, value)).join(", ")),
    row(f.chamberNo, record.chamberNo),
    row(f.slotDuration, record.slotDuration ? `${record.slotDuration} mins` : ""),
    row(f.available, formatAvailability(record)),
    row(f.firstVisit, formatTaka(record.fees?.firstVisit)),
    row(f.reportView, formatTaka(record.fees?.reportView)),
    row(f.secondVisit, formatTaka(record.fees?.secondVisit)),
    row(f.afterOneMonth, formatTaka(record.fees?.afterOneMonth)),
  ];
}

function demoRows(record) {
  const f = FIELDS.demo;
  return [
    row(f.name, record.name),
    row(f.ownerName, record.ownerName),
    row(f.phone, formatPhone(record.phone)),
    row(f.email, record.email),
    row(f.address, record.address),
    row(f.area, record.area),
    row(f.district, record.district),
    row(f.mode, labelOf(DEMO_MODES, record.mode)),
  ];
}

function pharmacyRows(record) {
  const f = FIELDS.pharmacy;
  return [
    row(f.name, record.name),
    row(f.pharmacyType, record.pharmacyType === "chain" ? "Chain" : "Single"),
    row(f.ownerName, record.ownerName),
    row(f.phone, formatPhone(record.phone)),
    row(f.email, record.email),
    row(f.drugLicenseNo, record.drugLicenseNo),
    row(f.drugLicenseIssueDate, record.drugLicenseIssueDate ? formatDate(record.drugLicenseIssueDate) : ""),
    row(f.drugLicenseExpireDate, record.drugLicenseExpireDate ? formatDate(record.drugLicenseExpireDate) : ""),
    row(f.tradeLicenseNo, record.tradeLicenseNo),
    row(f.address, record.address),
    row(f.area, record.area),
    row(f.district, record.district),
    row(f.available, formatAvailability(record)),
    row(f.homeDelivery, yesOrNo(record.homeDelivery)),
    row(f.paymentMethods, record.paymentMethods.map((value) => labelOf(PAYMENT_METHODS, value)).join(", ")),
  ];
}

// While the form loads: the same two white cards as the real thing, with grey lines where the text
// will be, and a "Loading…" line on top, so it's clear something is on its way (two flat grey
// blocks looked like an empty panel).
function DetailsSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> Loading the form…
      </p>
      <div className="divide-y rounded-xl border bg-card">
        <div className="flex items-start gap-4 p-4 sm:p-5">
          <Skeleton className="size-16 rounded-xl" />
          <div className="flex-1 space-y-2 pt-1">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-5 w-48" />
          </div>
        </div>
        <div className="space-y-4 p-4 sm:p-5">
          <SkeletonRow />
          <SkeletonRow />
        </div>
        <div className="space-y-4 p-4 sm:p-5">
          <SkeletonRow />
          <div className="grid grid-cols-2 gap-2">
            <Skeleton className="h-8" />
            <Skeleton className="h-8" />
          </div>
        </div>
      </div>
      <div className="rounded-xl border bg-card p-4 sm:p-5">
        <Skeleton className="mb-4 h-4 w-16" />
        <Skeleton className="h-40 w-full rounded-lg" />
      </div>
    </div>
  );
}

// An icon, a label and a value, as grey lines.
function SkeletonRow() {
  return (
    <div className="flex gap-3">
      <Skeleton className="mt-0.5 size-4 rounded-full" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-4 w-3/4" />
      </div>
    </div>
  );
}
