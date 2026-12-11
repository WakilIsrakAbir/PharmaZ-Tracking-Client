"use client";

// Log a support call, or edit one:
//   /support-calls/new        "Log a call" in the menu
//   /support-calls/:id/edit
// Who called (a doctor or a pharmacy: pick it from the database to fill in the name and phone and
// link the call to it, or just type them), the problem, when the call started and finished, and
// whether it is solved. Nothing is required. The call is logged under the signed-in person's name
// and phone (from their account), so there is nothing extra to type.

import { use, useState } from "react";
import Link from "next/link";
import { io } from "next/cache";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { LoaderCircle, SearchX } from "lucide-react";
import { toast } from "sonner";

import { useUser } from "@/components/app-shell/useUser";
import { EmptyState, FormField, PageHeader, PageSkeleton, TypeIcon, fieldProps } from "@/components/shared/common";
import { CallerPicker } from "@/components/support-calls/CallerPicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useSaveSupportCall, useSupportCall } from "@/lib/api";
import { CALL_STATUSES, TYPES } from "@/lib/constants";
import { dhakaDateTime, formatPhone, toDateInput, toTimeInput } from "@/lib/format";
import { cn } from "@/lib/utils";

export function NewCallForm() {
  return <CallForm />;
}

// Edit a logged call: load it first.
export function EditCallForm({ id }) {
  const { data: call, isPending, isError } = useSupportCall(id);
  if (isPending) return <PageSkeleton />;
  if (isError) return <EmptyState icon={SearchX} title="We couldn't find this call" description="It may have been deleted." />;
  return <CallForm call={call} />;
}

function CallForm({ call }) {
  use(io()); // "now", the default moment of the call, is worked out on every visit
  const router = useRouter();
  const save = useSaveSupportCall();
  const user = useUser();
  const isEditing = Boolean(call);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: startingValues(call) });
  // The doctor or pharmacy in the database this call is linked to ({ id, name }), or null.
  const [linked, setLinked] = useState(call?.record ? { id: call.record, name: call.callerName } : null);
  const callerType = useWatch({ control, name: "callerType" });
  const calledTime = useWatch({ control, name: "calledTime" });

  const backHref = isEditing ? `/support-calls/${call.id}` : "/support-calls";
  const loggedBy = isEditing ? call.createdBy : user;
  const latestDay = toDateInput(new Date()); // a call can't have come in later than today

  // Picking from the database fills in the name and phone (still editable) and links the call.
  function pickCaller(caller) {
    setLinked({ id: caller.id, name: caller.name });
    setValue("callerName", caller.name ?? "", { shouldDirty: true });
    setValue("phone", formatPhone(caller.phone ?? ""), { shouldDirty: true });
    clearErrors(["record", "callerName", "phone"]);
  }

  async function onSubmit(formValues) {
    try {
      const saved = await save.mutateAsync({ id: call?.id, values: toApiValues(formValues, linked) });
      if (isEditing) {
        toast.success("Changes saved.");
        router.push(`/support-calls/${saved.id}`);
        return;
      }
      toast.success(saved.callerName ? `${saved.callerName}'s call is in the log.` : "The call is in the log.");
      reset(startingValues()); // this page stays alive in the background: start the next call blank
      setLinked(null);
      router.push("/support-calls");
    } catch (error) {
      showApiErrors(error, setError);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        back={{ href: backHref, label: isEditing ? "Back to the call" : "Call log" }}
        title={isEditing ? `Edit: ${call.callerName || "Support call"}` : "Log a call"}
        description={isEditing ? "Change anything below, then save." : "Write down the call while it is fresh. Every field is optional."}
      />

      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1 border-b-[3px] border-primary px-5 py-4 sm:px-6">
          <h2 className="text-xl font-bold tracking-tight text-primary">Support call</h2>
          {loggedBy && (
            <p className="text-sm text-muted-foreground">
              Logged by: <span className="font-medium text-foreground">{loggedBy.name}</span>
              {loggedBy.phone && <span className="tabular-nums"> · {formatPhone(loggedBy.phone)}</span>}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-x-8 gap-y-5 p-5 sm:grid-cols-2 sm:p-6">
          {/* Who called: two tiles, the pharmacy first because it is the usual (and default) caller.
              Another kind of caller can't be linked to the one picked, so switching unlinks. */}
          <fieldset className="space-y-2 sm:col-span-2">
            <legend className="text-sm font-medium">Who called</legend>
            <div className="grid grid-cols-2 gap-2">
              {["pharmacy", "doctor"].map((type) => (
                <label key={type} className={tileClass}>
                  <input type="radio" value={type} className="size-4 accent-primary" {...register("callerType", { onChange: () => setLinked(null) })} />
                  <TypeIcon type={type} className="size-4 text-muted-foreground" />
                  <span className="text-sm font-medium">{TYPES[type].label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="sm:col-span-2">
            <CallerPicker
              key={callerType}
              type={callerType}
              linked={linked}
              onPick={pickCaller}
              onUnlink={() => setLinked(null)}
              error={errors.record}
            />
          </div>

          <FormField id="callerName" label="Name" error={errors.callerName}>
            <Input placeholder="e.g. Rahman Pharmacy, or Dr. Tanvir Ahmed" {...fieldProps("callerName", errors.callerName)} {...register("callerName")} />
          </FormField>
          <FormField id="phone" label="Phone" error={errors.phone} hint="e.g. 01711-234567">
            <Input type="tel" inputMode="tel" placeholder="01711-234567" {...fieldProps("phone", errors.phone)} {...register("phone")} />
          </FormField>

          <FormField id="problemTitle" label="Problem" error={errors.problemTitle} hint="In a few words, e.g. App not opening" className="sm:col-span-2">
            <Input placeholder="What is the problem?" {...fieldProps("problemTitle", errors.problemTitle)} {...register("problemTitle")} />
          </FormField>
          <FormField id="description" label="Description" error={errors.description} hint="What they said, what you checked, what was agreed." className="sm:col-span-2">
            <Textarea id="description" rows={4} {...register("description")} />
          </FormField>

          {/* When the call came in (now, unless it is logged later) and when it finished. */}
          <div className="grid grid-cols-1 gap-x-4 gap-y-5 sm:col-span-2 sm:grid-cols-3">
            <FormField id="calledDay" label="Call date" error={errors.calledDay}>
              <Input id="calledDay" type="date" max={latestDay} {...register("calledDay")} />
            </FormField>
            <FormField id="calledTime" label="Start time" error={errors.calledTime}>
              <Input id="calledTime" type="time" {...register("calledTime")} />
            </FormField>
            <FormField id="endedTime" label={<>Finish time <span className="font-normal text-muted-foreground">(optional)</span></>} error={errors.endedTime}>
              <Input
                id="endedTime"
                type="time"
                min={calledTime || undefined}
                aria-invalid={errors.endedTime ? true : undefined}
                {...register("endedTime", {
                  validate: (value, values) =>
                    !value || !values.calledTime || value > values.calledTime || "The finish time must be later than the start time.",
                })}
              />
            </FormField>
          </div>

          {/* Open until the problem is solved. */}
          <fieldset className="space-y-2 sm:col-span-2">
            <legend className="text-sm font-medium">Status</legend>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(CALL_STATUSES).map(([status, { label, dot }]) => (
                <label key={status} className={tileClass}>
                  <input type="radio" value={status} className="size-4 accent-primary" {...register("status")} />
                  <span className={cn("size-2 rounded-full", dot)} aria-hidden="true" />
                  <span className="text-sm font-medium">{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </section>

      {/* On phones the buttons stay at the bottom of the screen. */}
      <div className="sticky bottom-0 z-10 -mx-4 flex justify-end gap-2 border-t bg-canvas/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
        <Button variant="outline" size="lg" asChild>
          <Link href={backHref}>Cancel</Link>
        </Button>
        <Button type="submit" size="lg" disabled={isSubmitting}>
          {isSubmitting && <LoaderCircle className="animate-spin" />}
          {isEditing ? "Save changes" : "Log the call"}
        </Button>
      </div>
    </form>
  );
}

// A choice tile: a radio, an icon or dot, and the name. Tinted while chosen.
const tileClass =
  "flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50 has-checked:border-primary has-checked:bg-secondary has-focus-visible:ring-3 has-focus-visible:ring-ring/50";

// ---------------------------------------------------------------------------
// Values: between the form and the API
// ---------------------------------------------------------------------------

// What the form starts with: the saved call when editing, otherwise empty boxes with the call at "now".
function startingValues(call) {
  const now = new Date();
  return {
    callerType: call?.callerType ?? "pharmacy",
    callerName: call?.callerName ?? "",
    phone: call ? formatPhone(call.phone) : "",
    problemTitle: call?.problemTitle ?? "",
    description: call?.description ?? "",
    calledDay: toDateInput(call ? call.calledAt : now),
    calledTime: toTimeInput(call ? call.calledAt : now),
    endedTime: call?.endedAt ? toTimeInput(call.endedAt) : "",
    status: call?.status ?? "open",
  };
}

// The form keeps the call as a day, a start and a finish time; the API wants moments (calledAt,
// endedAt). No day: the API puts now (a new call) or keeps the saved moment (an edit).
function toApiValues({ calledDay, calledTime, endedTime, ...fields }, linked) {
  const day = calledDay || toDateInput(new Date());
  return {
    ...fields,
    record: linked?.id ?? null,
    calledAt: calledDay ? dhakaDateTime(calledDay, calledTime || "00:00") : undefined,
    endedAt: endedTime ? dhakaDateTime(day, endedTime) : null,
  };
}

// Puts the API's messages next to the right boxes. The API calls the moments "calledAt" and
// "endedAt"; the form shows them as the "calledDay" and "endedTime" boxes. Anything else becomes a toast.
const FORM_FIELDS = { calledAt: "calledDay", endedAt: "endedTime" };
function showApiErrors(error, setError) {
  const fields = Object.entries(error.fields ?? {});
  fields.forEach(([field, message], index) => {
    setError(FORM_FIELDS[field] ?? field, { type: "server", message }, { shouldFocus: index === 0 });
  });
  if (fields.length === 0) toast.error(error.message);
}
