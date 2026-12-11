"use client";

// /demo-calls: the demo call log with Demo Sent / Not Sent tabs, search, filters, and inline edit/delete.

import { useDeferredValue, useEffect, useState } from "react";
import Link from "next/link";
import { addDays } from "date-fns";
import { CheckCircle2, ChevronRight, ClipboardList, Clock, FilterX, MapPin, Pencil, PhoneForwarded, PhoneOutgoing, Search, Trash2, TriangleAlert, XCircle } from "lucide-react";
import { toast } from "sonner";

import { useUser } from "@/components/app-shell/useUser";
import { Avatar, ConfirmDialog, EmptyState, PageHeader, Pagination, Select } from "@/components/shared/common";
import { usePageSize } from "@/components/shared/usePageSize";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useDeleteDemoCall, useDemoCalls, useUsers } from "@/lib/api";
import { dayKey, dhakaDateTime, formatDate, formatPhone, relativeDay } from "@/lib/format";
import { useUrlParams } from "@/lib/useUrlParams";
import { cn } from "@/lib/utils";

const SORTS = [
  { value: "", label: "Latest call first" },
  { value: "called_asc", label: "Oldest call first" },
  { value: "name", label: "Pharmacy, A to Z" },
  { value: "updated", label: "Last updated first" },
];

const WHEN = [
  { value: "", label: "Any time" },
  { value: "today", label: "Today" },
  { value: "week", label: "Last 7 days" },
  { value: "month", label: "Last 30 days" },
  { value: "custom", label: "Custom range" },
];

export function DemoCallLog() {
  const user = useUser();
  const isAdmin = user?.role === "admin";
  const [params, setParams] = useUrlParams();
  const deleteCall = useDeleteDemoCall();
  const [deleteTarget, setDeleteTarget] = useState(null);

  const demoSent = params.get("demoSent") ?? "";
  const wantsDemo = params.get("wantsDemo") ?? "";
  const createdBy = params.get("by") ?? "";
  const when = params.get("when") ?? "";
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  const sort = params.get("sort") ?? "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const { rowsRef, fit, auto, limit } = usePageSize(params);

  const [search, setSearch] = useState(params.get("q") ?? "");
  const query = useDeferredValue(search.trim());
  const filtering = Boolean(query || wantsDemo || createdBy || when || from || to);

  function change(changes) {
    setParams({ ...changes, page: null });
  }

  function clearFilters() {
    setSearch("");
    change({ q: null, demoSent: null, wantsDemo: null, by: null, when: null, from: null, to: null });
  }

  function goToPage(next) {
    setParams({ page: next > 1 ? next : null });
    window.scrollTo({ top: 0, behavior: "smooth" });
    rowsRef.current?.scrollTo({ top: 0 });
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await deleteCall.mutateAsync(deleteTarget.id);
      toast.success(`${deleteTarget.pharmacyName} removed from the demo log.`);
      setDeleteTarget(null);
    } catch (error) {
      toast.error(error.message);
    }
  }

  const { data, isPending, isError, isFetching, refetch } = useDemoCalls(
    {
      search: query,
      demoSent,
      wantsDemo,
      createdBy: createdBy === "me" ? user?.id : createdBy,
      ...calledRange(when, from, to),
      sort,
      page,
      limit,
    },
    { enabled: limit !== null },
  );

  const calls = data?.data ?? [];
  const meta = data?.meta;
  const counts = meta?.counts;

  const { data: team } = useUsers({ limit: 100 }, { enabled: isAdmin });
  const teammates = (team?.data ?? []).filter((person) => person.id !== user?.id && person.role !== "marketing");

  useEffect(() => {
    sessionStorage.setItem("pz-demo-log-query", params.toString());
  }, [params]);

  useEffect(() => {
    if (meta && meta.pages > 0 && page > meta.pages) setParams({ page: meta.pages > 1 ? meta.pages : null });
  }, [meta, page, setParams]);

  const tabs = [
    { value: "", label: "All", count: counts?.all },
    { value: "sent", label: "Demo Sent", count: counts?.sent, dot: "bg-status-implementation" },
    { value: "not_sent", label: "Not Sent", count: counts?.not_sent, dot: "bg-status-setup" },
    { value: "call_again", label: "Busy", count: counts?.call_again, dot: "bg-red-500" },
    { value: "not_interested", label: "Not Interested", count: counts?.not_interested, dot: "bg-muted-foreground/50" },
  ];

  const columns = isAdmin ? ADMIN_COLUMNS : COLUMNS;

  return (
    <div className="-mb-6 flex min-h-[calc(100dvh-5rem)] flex-col gap-6 lg:-mb-8 lg:h-[calc(100dvh-2rem)] lg:min-h-0">
      <PageHeader
        title="Demo log"
        description={
          isAdmin
            ? "Every pharmacy demo call logged by the team, and whether the demo was sent."
            : "The pharmacy demo calls you logged, and whether each demo was sent."
        }
        actions={
          <Button asChild>
            <Link href="/demo-calls/new">
              <PhoneOutgoing /> New demo call
            </Link>
          </Button>
        }
      />

      <section className="flex flex-1 flex-col overflow-clip rounded-t-xl border border-b-0 bg-card lg:min-h-0">
        {/* Tabs and search */}
        <div className="flex flex-col gap-3 border-b p-3 lg:flex-row lg:items-center lg:justify-between">
          <div role="tablist" aria-label="Demo status" className="flex flex-wrap gap-1">
            {tabs.map((tab) => (
              <button
                key={tab.value || "all"}
                type="button"
                role="tab"
                aria-selected={demoSent === tab.value}
                onClick={() => change({ demoSent: tab.value })}
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  demoSent === tab.value ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {tab.dot && <span className={cn("size-2 rounded-full", tab.dot)} />}
                {tab.label}
                <span className="rounded-full bg-background px-1.5 text-xs tabular-nums">{tab.count ?? "–"}</span>
              </button>
            ))}
          </div>
          <div className="relative lg:w-80">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              type="search"
              inputMode="tel"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                change({ q: event.target.value.trim() });
              }}
              placeholder="Search by phone number"
              aria-label="Search by phone number"
              className="pl-9"
            />
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b bg-muted/30 px-3 py-2">
          <FilterSelect label="Interest" value={wantsDemo} onChange={(value) => change({ wantsDemo: value })}>
            <option value="">All responses</option>
            <option value="yes">Wants demo</option>
            <option value="no">Not interested</option>
          </FilterSelect>
          {isAdmin && (
            <FilterSelect label="Logged by" value={createdBy} onChange={(value) => change({ by: value })}>
              <option value="">Anyone</option>
              <option value="me">Me</option>
              {teammates.length > 0 && (
                <optgroup label="Team">
                  {teammates.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                      {!person.isActive && " (deactivated)"}
                    </option>
                  ))}
                </optgroup>
              )}
            </FilterSelect>
          )}
          <FilterSelect
            label="Called"
            value={when}
            onChange={(value) => change(value === "custom" ? { when: "custom" } : { when: value, from: null, to: null })}
          >
            {WHEN.map((choice) => (
              <option key={choice.value} value={choice.value}>
                {choice.label}
              </option>
            ))}
          </FilterSelect>
          {when === "custom" && (
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
                From
                <input
                  type="date"
                  value={from}
                  max={to || dayKey(new Date())}
                  onChange={(event) => change({ from: event.target.value || null })}
                  aria-label="From date"
                  className={cn(
                    "h-8 rounded-full border bg-background px-3 text-sm text-foreground transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    from && "border-primary bg-secondary text-secondary-foreground",
                  )}
                />
              </label>
              <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
                To
                <input
                  type="date"
                  value={to}
                  min={from || undefined}
                  max={dayKey(new Date())}
                  onChange={(event) => change({ to: event.target.value || null })}
                  aria-label="To date"
                  className={cn(
                    "h-8 rounded-full border bg-background px-3 text-sm text-foreground transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    to && "border-primary bg-secondary text-secondary-foreground",
                  )}
                />
              </label>
            </div>
          )}
          <FilterSelect label="Sort" value={sort} onChange={(value) => change({ sort: value })} neutral className="sm:ml-auto">
            {SORTS.map((choice) => (
              <option key={choice.value} value={choice.value}>
                {choice.label}
              </option>
            ))}
          </FilterSelect>
          {(filtering || demoSent) && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <FilterX /> Clear
            </Button>
          )}
        </div>

        {/* Rows */}
        <div ref={rowsRef} className="flex-1 lg:min-h-0 lg:overflow-y-auto">
          {isPending ? (
            <RowsSkeleton />
          ) : isError ? (
            <EmptyState
              className="m-3 border-none"
              icon={TriangleAlert}
              title="We couldn't load the demo log"
              description="Check your connection and try again."
              action={
                <Button variant="outline" onClick={() => refetch()}>
                  Try again
                </Button>
              }
            />
          ) : calls.length === 0 ? (
            <EmptyState
              className="m-3 border-none"
              icon={filtering || demoSent ? Search : ClipboardList}
              title={filtering || demoSent ? "Nothing matches" : "No demo calls logged yet"}
              description={
                filtering || demoSent
                  ? "Try a different search, tab or filters."
                  : "Call a pharmacy, ask if they want a demo, and save it here so the team can track it."
              }
              action={
                filtering || demoSent ? (
                  <Button variant="outline" onClick={clearFilters}>
                    <FilterX /> Clear filters
                  </Button>
                ) : (
                  <Button asChild>
                    <Link href="/demo-calls/new">
                      <PhoneOutgoing /> Log the first demo call
                    </Link>
                  </Button>
                )
              }
            />
          ) : (
            <ul className={cn("divide-y transition-opacity", isFetching && "opacity-60")} aria-busy={isFetching}>
              <li className={cn("hidden gap-4 bg-card px-4 py-2 text-xs font-semibold text-muted-foreground md:grid lg:sticky lg:top-0 lg:z-10", columns)}>
                <span>Pharmacy</span>
                <span>Location</span>
                {isAdmin && <span>Logged by</span>}
                <span>Called</span>
                <span>Demo Status</span>
                <span className="text-right">Actions</span>
              </li>
              {calls.map((call) => (
                <DemoCallRow
                  key={call.id}
                  call={call}
                  columns={columns}
                  showLoggedBy={isAdmin}
                  onDelete={() => setDeleteTarget(call)}
                />
              ))}
            </ul>
          )}
        </div>
        {!isError && <Pagination meta={meta} onPage={goToPage} onLimit={(next) => change({ limit: next })} fit={fit} auto={auto} />}
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={deleteTarget ? `Delete ${deleteTarget.pharmacyName}?` : "Delete demo call?"}
        description="This removes the demo call from the log permanently. It can't be undone."
        confirmLabel="Delete"
        destructive
        pending={deleteCall.isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

const COLUMNS = "md:grid-cols-[minmax(0,1.5fr)_minmax(0,1.5fr)_10rem_8rem_5.5rem]";
const ADMIN_COLUMNS = "md:grid-cols-[minmax(0,1.4fr)_minmax(0,1.4fr)_minmax(0,0.9fr)_10rem_8rem_5.5rem]";

// On phones, one under the other: the pharmacy (its whole name, on as many lines as it needs), then
// the badge with Edit / Delete on its right, the location, when, and who logged it. On large screens,
// one row of columns (COLUMNS).
function DemoCallRow({ call, columns, showLoggedBy, onDelete }) {
  const hasPlace = Boolean(call.location || call.notes);
  return (
    <li className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 px-4 py-3 transition-colors hover:bg-muted/40", columns)}>
      <Link href={`/demo-calls/${call.id}`} className="col-span-2 flex min-w-0 items-center gap-3 outline-none focus-visible:underline md:col-span-1">
        <Avatar name={call.pharmacyName || "Pharmacy"} className="size-10 shrink-0" />
        <div className="min-w-0">
          <p className="leading-snug font-semibold wrap-break-word">{call.pharmacyName || "Unnamed Pharmacy"}</p>
          {call.personName && <p className="text-xs text-muted-foreground wrap-break-word">{call.personName}</p>}
          <p className="text-sm whitespace-nowrap text-muted-foreground tabular-nums">{call.phone ? formatPhone(call.phone) : "No phone"}</p>
          {call.email && <p className="truncate text-xs text-muted-foreground">{call.email}</p>}
        </div>
      </Link>

      <Link
        href={`/demo-calls/${call.id}`}
        className={cn("col-span-2 row-start-3 min-w-0 outline-none md:col-span-1 md:row-start-auto", !hasPlace && "hidden md:block")}
      >
        <p className="flex items-center gap-1.5 truncate text-sm font-medium">
          <MapPin className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="truncate">{call.location || "—"}</span>
        </p>
        {call.notes && <p className="truncate text-xs text-muted-foreground">{call.notes}</p>}
      </Link>

      {showLoggedBy && (
        <p className="col-span-2 row-start-5 truncate text-xs text-muted-foreground md:col-span-1 md:row-start-auto md:text-sm">
          <span className="md:hidden">Logged by </span>
          {call.createdBy?.name ?? "—"}
        </p>
      )}

      <p className="col-span-2 row-start-4 text-sm md:col-span-1 md:row-start-auto">
        <span className="font-medium">{relativeDay(call.calledAt, new Date())}</span>
        <span className="text-muted-foreground"> · {formatDate(call.calledAt, "h:mm a")}</span>
      </p>

      <div className="col-start-1 row-start-2 flex flex-wrap items-center gap-1.5 md:col-start-auto md:row-start-auto">
        {call.callAgain ? <CallAgainBadge /> : <DemoStatusBadge wantsDemo={call.wantsDemo} demoSent={call.demoSent} />}
      </div>

      <div className="col-start-2 row-start-2 flex items-center justify-end gap-1 md:col-start-auto md:row-start-auto">
        <Button variant="ghost" size="icon" asChild aria-label={`Edit ${call.pharmacyName}`} title="Edit">
          <Link href={`/demo-calls/${call.id}/edit`}>
            <Pencil className="size-4" />
          </Link>
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={onDelete}
          aria-label={`Delete ${call.pharmacyName}`}
          title="Delete"
          className="text-destructive hover:text-destructive"
        >
          <Trash2 className="size-4" />
        </Button>
        <Link href={`/demo-calls/${call.id}`} aria-label={`View ${call.pharmacyName}`} className="hidden p-1 text-muted-foreground hover:text-foreground md:inline-flex">
          <ChevronRight className="size-4" />
        </Link>
      </div>
    </li>
  );
}

export function DemoStatusBadge({ wantsDemo, demoSent }) {
  if (demoSent) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-status-implementation-soft px-2.5 py-0.5 text-xs font-medium text-status-implementation-ink">
        <CheckCircle2 className="size-3.5" aria-hidden="true" />
        Demo Sent
      </span>
    );
  }
  if (wantsDemo) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-status-setup-soft px-2.5 py-0.5 text-xs font-medium text-status-setup-ink">
        <Clock className="size-3.5" aria-hidden="true" />
        Not Sent
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
      <XCircle className="size-3.5" aria-hidden="true" />
      No Demo
    </span>
  );
}

export function CallAgainBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-red-500/10 px-2.5 py-0.5 text-xs font-medium text-red-600 dark:text-red-400">
      <PhoneForwarded className="size-3" aria-hidden="true" />
      Busy
    </span>
  );
}

function FilterSelect({ label, value, onChange, neutral = false, className, children }) {
  return (
    <label className={cn("flex items-center gap-1.5 text-sm text-muted-foreground", className)}>
      {label}
      <Select compact active={!neutral && Boolean(value)} value={value} onChange={(event) => onChange(event.target.value)} aria-label={label}>
        {children}
      </Select>
    </label>
  );
}

function calledRange(when, from, to) {
  if (when === "custom") {
    return {
      ...(from && { from }),
      ...(to && { to }),
    };
  }
  const today = dayKey(new Date());
  if (when === "today") return { from: today, to: today };
  const noon = new Date(dhakaDateTime(today, "12:00"));
  if (when === "week") return { from: dayKey(addDays(noon, -6)), to: today };
  if (when === "month") return { from: dayKey(addDays(noon, -29)), to: today };
  return {};
}

function RowsSkeleton() {
  return (
    <div className="divide-y" aria-busy="true" aria-label="Loading">
      {[0, 1, 2, 3].map((row) => (
        <div key={row} className="flex items-center gap-3 p-4">
          <Skeleton className="size-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-3 w-32" />
          </div>
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
      ))}
    </div>
  );
}
