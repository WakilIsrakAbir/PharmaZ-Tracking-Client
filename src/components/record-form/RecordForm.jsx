"use client";

// The doctor and pharmacy onboarding forms and the demo form, used for both new and edit:
//   /doctors/new, /pharmacies/new, /demo-pharmacies/new    (?date=2026-10-21 pre-fills the visit date)
//   /doctors/:id/edit, /pharmacies/:id/edit, /demo-pharmacies/:id/edit
//   /pharmacies/new?demo=…   "Start onboarding" on a demo: filled in with what the demo knows
// The top part looks like the paper form (numbered fields); under it the visit date,
// time and status decide where the form shows on the dashboard calendar.
//
// To add a field: add it to the model on the server (server/src/models), add its
// number and label to FIELDS in lib/constants.js, then add it to DoctorFields or
// PharmacyFields in FormFields.jsx.

import { use, useState } from "react";
import Link from "next/link";
import { io } from "next/cache";
import { useRouter, useSearchParams } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { LoaderCircle, SearchX, Users } from "lucide-react";
import { toast } from "sonner";

import { useUser } from "@/components/app-shell/useUser";
import { DemoFields, DoctorFields, PharmacyFields, RequiredLabel, StatusChoice } from "@/components/record-form/FormFields";
import { AssignDialog } from "@/components/record-details/AssignDialog";
import { EmptyState, FormField, PageHeader, PageSkeleton } from "@/components/shared/common";
import { TimeSelect, movedEndTime } from "@/components/shared/TimeSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAssignVisit, useRecord, useSaveRecord } from "@/lib/api";
import { FIELDS, TYPES } from "@/lib/constants";
import { dashboardLink, dayKey, dhakaDateTime, emailSummary, formatDate, formatPhone, formatTimeRange, toDateInput, toTimeInput } from "@/lib/format";

// ---------------------------------------------------------------------------
// The two pages
// ---------------------------------------------------------------------------

// New form. Next.js keeps visited pages alive in the background,
// so a different ?date= gets a fresh form (the `key`).
export function NewRecordForm({ type }) {
  const params = useSearchParams();
  const date = params.get("date") ?? "";
  const demoId = type === "pharmacy" ? params.get("demo") : null;
  if (demoId) return <OnboardingFromDemo key={demoId} id={demoId} />;
  return <RecordForm key={date} type={type} visitDay={date} />;
}

// "Start onboarding" on a demo: the pharmacy form, starting with the demo's details.
function OnboardingFromDemo({ id }) {
  const { data: demo, isPending, isError } = useRecord("demo", id);
  if (isPending) return <PageSkeleton />;
  if (isError) return <EmptyState icon={SearchX} title="We couldn't find this demo" description="It may have been deleted." />;
  if (demo.pharmacy) {
    return (
      <EmptyState
        icon={SearchX}
        title="This onboarding has already been started"
        action={
          <Button asChild>
            <Link href={`/pharmacies/${demo.pharmacy}`}>Open the pharmacy</Link>
          </Button>
        }
      />
    );
  }
  return <RecordForm type="pharmacy" demo={demo} />;
}

// Edit a submitted form: load it first.
export function EditRecordForm({ type, id }) {
  const { data: record, isPending, isError } = useRecord(type, id);
  if (isPending) return <PageSkeleton />;
  if (isError) return <EmptyState icon={SearchX} title="We couldn't find this form" description="It may have been deleted." />;
  return <RecordForm type={type} record={record} />;
}

// ---------------------------------------------------------------------------
// The form
// ---------------------------------------------------------------------------
// `demo`: the demo a new pharmacy form starts from.
function RecordForm({ type, record, visitDay, demo }) {
  use(io()); // the default visit date is "today", worked out on every visit
  const router = useRouter();
  const save = useSaveRecord(type);
  // A new demo: an admin can choose who shows it right here. It is saved like "Who goes" on any visit
  // (so they are emailed), right after the demo itself.
  const isDemo = type === "demo";
  const assignVisit = useAssignVisit(type);
  const [team, setTeam] = useState(null);
  const [pickingTeam, setPickingTeam] = useState(false);
  // The form is saved under this person's name and phone (from their account), so there's nothing to type.
  const signedInUser = useUser();
  // Marketing people plan visits for today or later; an admin may also enter a visit that already happened.
  const isAdmin = signedInUser?.role === "admin";
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: startingValues(type, record, visitDay, isAdmin, demo) });
  const visitTime = useWatch({ control, name: "visitTime" }); // the end time is picked after it
  const chosenDay = useWatch({ control, name: "visitDay" });

  const { path, formTitle, label } = TYPES[type];
  const isEditing = Boolean(record);
  const earliestDay = isAdmin ? undefined : dayKey(new Date()); // the date picker starts at today for marketing people
  const backHref = isEditing ? `${path}/${record.id}` : demo ? `${TYPES.demo.path}/${demo.id}` : path;
  const marketingPerson = isEditing ? record.createdBy : signedInUser;

  async function onSubmit(formValues) {
    const values = toApiValues(type, formValues);
    if (demo) values.demo = demo.id;
    try {
      const { data: saved, meta } = await save.mutateAsync({ id: record?.id, values });
      if (isEditing) {
        // Everyone assigned to the form gets the new version by email; in red, with the reason, if someone didn't.
        const email = emailSummary("Changes saved.", meta?.email);
        if (email.problem) toast.error(email.text, { duration: 10_000 });
        else toast.success(email.text);
        router.push(`${path}/${saved.id}`);
        return;
      }
      if (isDemo && team) await saveTeam(saved);
      setTeam(null);
      toast.success(`${saved.name || label} is on the calendar for ${formatDate(saved.visitDate, "EEE d MMM")}, ${formatTimeRange(saved.visitDate, saved.visitEndDate)}.`);
      // This page stays alive in the background; empty it so the next new form starts blank.
      reset(startingValues(type));
      router.push(dashboardLink(saved));
    } catch (error) {
      showApiErrors(error, setError);
    }
  }

  // The demo itself is already saved, so a problem here is only told; who shows it can be chosen again on its page.
  async function saveTeam(saved) {
    const assignees = team.map(({ email, name, teammate }) => (teammate ? { email } : { email, name }));
    try {
      const { meta } = await assignVisit.mutateAsync({ id: saved.id, day: dayKey(saved.visitDate), assignees });
      const email = emailSummary(`Shown by ${team.map((person) => person.name).join(", ")}.`, meta?.email);
      if (email.problem) toast.error(email.text, { duration: 10_000 });
      else toast.success(email.text);
    } catch (error) {
      toast.error(`The demo is saved, but not who shows it: ${error.message}`, { duration: 10_000 });
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        back={{ href: backHref, label: isEditing ? "Back to the form" : demo ? "Back to the demo" : TYPES[type].plural }}
        title={isEditing ? `Edit: ${record.name || label}` : `New ${label.toLowerCase()} form`}
        description={
          isEditing
            ? "Change anything below, then save."
            : isDemo
              ? "Plan a demo for a new pharmacy: when, onsite or online, and who shows it."
              : demo
                ? "Filled in from the demo. Complete the rest and choose the first step."
                : "Fill this in during or after your visit."
        }
      />

      {/* Part 1: looks like the paper form, a title over a navy line, then the numbered fields. */}
      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1 border-b-[3px] border-primary px-5 py-4 sm:px-6">
          <h2 className="text-xl font-bold tracking-tight text-primary">{formTitle}</h2>
          {marketingPerson && (
            <p className="text-sm text-muted-foreground">
              {marketingPerson.role === "admin" || (signedInUser?.id === marketingPerson?.id && isAdmin)
                ? "Admin"
                : marketingPerson.role === "support"
                  ? "Support"
                  : "Marketing person"}
              : <span className="font-medium text-foreground">{marketingPerson.name}</span>
              {marketingPerson.phone && <span className="tabular-nums"> · {formatPhone(marketingPerson.phone)}</span>}
            </p>
          )}
        </div>
        <div className="space-y-7 p-5 sm:p-6">
          <div className="grid grid-cols-1 gap-x-8 gap-y-5 md:grid-cols-2">
            {type === "doctor" ? (
              <DoctorFields register={register} control={control} errors={errors} />
            ) : isDemo ? (
              <DemoFields register={register} errors={errors} />
            ) : (
              <PharmacyFields register={register} control={control} errors={errors} />
            )}
          </div>
        </div>
      </section>

      {/* Part 2: when the visit is and how far along it is. This is what the calendar shows. */}
      <section className="rounded-xl border bg-card p-5 sm:p-6">
        <h2 className="font-semibold">{isDemo ? "Demo date" : "Visit and status"}</h2>
        <p className="mt-1 text-sm text-muted-foreground">This is what shows on the calendar.</p>
        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
          <FormField id="visitDay" label={isDemo ? "Demo date" : "Visit date"} error={errors.visitDay}>
            <Input id="visitDay" type="date" min={earliestDay} {...register("visitDay")} />
          </FormField>
          {/* The start, and when the visit ends (optional): only later times, with how long it takes. */}
          <div className="grid grid-cols-2 gap-3">
            <FormField id="visitTime" label="Start time" error={errors.visitTime}>
              <Controller
                name="visitTime"
                control={control}
                render={({ field }) => (
                  <TimeSelect
                    id="visitTime"
                    value={field.value}
                    onChange={(next) => {
                      // the end time moves along, so the visit keeps its length
                      setValue("visitEndTime", movedEndTime(field.value, getValues("visitEndTime"), next));
                      field.onChange(next);
                    }}
                  />
                )}
              />
            </FormField>
            <FormField
              id="visitEndTime"
              label={
                <>
                  End time <span className="font-normal text-muted-foreground">(optional)</span>
                </>
              }
              error={errors.visitEndTime}
            >
              <Controller
                name="visitEndTime"
                control={control}
                render={({ field }) => (
                  <TimeSelect
                    id="visitEndTime"
                    value={field.value}
                    onChange={field.onChange}
                    after={visitTime}
                    optional
                    placeholder="No end time"
                    invalid={Boolean(errors.visitEndTime)}
                  />
                )}
              />
            </FormField>
          </div>
          {!isDemo && <StatusChoice type={type} register={register} />}
          {isDemo && !isEditing && isAdmin && (
            <div className="space-y-2 sm:col-span-2">
              <p className="text-sm font-medium">
                Who shows the demo <span className="font-normal text-muted-foreground">(optional)</span>
              </p>
              <button
                type="button"
                onClick={() => setPickingTeam(true)}
                className="flex h-10 w-full items-center gap-2 rounded-lg border border-input bg-background px-3 text-left text-sm transition-colors outline-none hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <Users className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{team ? team.map((person) => person.name).join(", ") : "No one chosen yet"}</span>
                <span className="shrink-0 text-xs font-semibold text-primary">{team ? "Change" : "Choose"}</span>
              </button>
            </div>
          )}
          <FormField id="notes" label="Notes" hint="Anything the team should know, e.g. what was agreed." className="sm:col-span-2">
            <Textarea id="notes" rows={3} {...register("notes")} />
          </FormField>
        </div>
      </section>

      {/* On phones the buttons stay at the bottom of the screen. */}
      <div className="sticky bottom-0 z-10 -mx-4 flex justify-end gap-2 border-t bg-canvas/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
        <Button variant="outline" size="lg" asChild>
          <Link href={backHref}>Cancel</Link>
        </Button>
        <Button type="submit" size="lg" disabled={isSubmitting}>
          {isSubmitting && <LoaderCircle className="animate-spin" />}
          {isEditing ? "Save changes" : isDemo ? "Save demo" : "Submit form"}
        </Button>
      </div>
      {pickingTeam && (
        <AssignDialog
          open
          onOpenChange={setPickingTeam}
          record={{ type, assignedTo: [] }}
          pick={{ day: chosenDay || dayKey(new Date()), people: team, onPick: setTeam }}
        />
      )}
    </form>
  );
}

// ---------------------------------------------------------------------------
// Values: between the form and the API
// ---------------------------------------------------------------------------

// What the form starts with: the saved record when editing, otherwise empty boxes,
// with the visit on `visitDay` (from ?date=) or today, at 10:00. A past `visitDay` only counts
// when the person may plan in the past (`canPlanPast`: admins). `demo`: a new pharmacy form takes its
// details over from the demo (but not its date and notes).
function startingValues(type, record, visitDay, canPlanPast = false, demo = null) {
  const known = record ?? demo;
  const text = (key) => known?.[key] ?? "";

  const today = dayKey(new Date());
  let visitDate = today;
  if (/^\d{4}-\d{2}-\d{2}$/.test(visitDay ?? "") && (visitDay >= today || canPlanPast)) visitDate = visitDay;
  if (record) visitDate = toDateInput(record.visitDate);

  const shared = {
    name: text("name"),
    phone: known ? formatPhone(known.phone) : "",
    email: text("email"),
    address: text("address"),
    availableDays: known?.availableDays ?? [],
    availableFrom: text("availableFrom"),
    availableTo: text("availableTo"),
    visitDay: visitDate,
    visitTime: record ? toTimeInput(record.visitDate) : "10:00",
    visitEndTime: record?.visitEndDate ? toTimeInput(record.visitEndDate) : "", // "" = no end time
    status: record?.status ?? "account_creation", // a new onboarding starts with account creation
    notes: record?.notes ?? "",
  };

  if (type === "demo") {
    const { availableDays, availableFrom, availableTo, status, ...demoValues } = shared;
    return { ...demoValues, ownerName: text("ownerName"), area: text("area"), district: text("district"), mode: record?.mode ?? "" };
  }

  if (type === "doctor") {
    const fee = (key) => record?.fees?.[key] ?? "";
    return {
      ...shared,
      bmdcRegNo: text("bmdcRegNo"),
      chamberName: text("chamberName"),
      consultationTypes: record?.consultationTypes ?? [],
      chamberNo: text("chamberNo"),
      slotDuration: record?.slotDuration ? String(record.slotDuration) : "",
      fees: { firstVisit: fee("firstVisit"), reportView: fee("reportView"), secondVisit: fee("secondVisit"), afterOneMonth: fee("afterOneMonth") },
    };
  }

  return {
    ...shared,
    pharmacyType: known?.pharmacyType ?? "single",
    ownerName: text("ownerName"),
    drugLicenseNo: text("drugLicenseNo"),
    drugLicenseIssueDate: known?.drugLicenseIssueDate ? toDateInput(known.drugLicenseIssueDate) : "",
    drugLicenseExpireDate: known?.drugLicenseExpireDate ? toDateInput(known.drugLicenseExpireDate) : "",
    tradeLicenseNo: text("tradeLicenseNo"),
    area: text("area"),
    district: text("district"),
    homeDelivery: yesNoFromBoolean(known?.homeDelivery),
    paymentMethods: known?.paymentMethods ?? [],
  };
}

// The form keeps the visit as a day, a start time and an end time; the API wants moments
// (visitDate, and visitEndDate or null).
function toApiValues(type, { visitDay, visitTime, visitEndTime, homeDelivery, drugLicenseIssueDate, drugLicenseExpireDate, ...fields }) {
  const day = visitDay || dayKey(new Date());
  const values = { ...fields, visitDate: dhakaDateTime(day, visitTime || "10:00"), visitEndDate: visitEndTime ? dhakaDateTime(day, visitEndTime) : null };
  if (type === "pharmacy") {
    values.homeDelivery = booleanFromYesNo(homeDelivery);
    values.drugLicenseIssueDate = drugLicenseIssueDate ? new Date(drugLicenseIssueDate).toISOString() : null;
    values.drugLicenseExpireDate = drugLicenseExpireDate ? new Date(drugLicenseExpireDate).toISOString() : null;
  }
  return values;
}

function yesNoFromBoolean(value) {
  if (value === true) return "yes";
  if (value === false) return "no";
  return "";
}

function booleanFromYesNo(value) {
  if (value === "yes") return true;
  if (value === "no") return false;
  return null;
}

// Puts the API's messages next to the right boxes. The API calls the visit "visitDate" and its end
// "visitEndDate"; the form shows them as the "visitDay" and "visitEndTime" boxes. Anything else becomes a toast.
const FORM_FIELD_FOR = { visitDate: "visitDay", visitEndDate: "visitEndTime" };

function showApiErrors(error, setError) {
  const fields = Object.entries(error.fields ?? {});
  fields.forEach(([field, message], index) => {
    const formField = FORM_FIELD_FOR[field] ?? field;
    setError(formField, { type: "server", message }, { shouldFocus: index === 0 });
  });
  if (fields.length === 0) toast.error(error.message);
}
