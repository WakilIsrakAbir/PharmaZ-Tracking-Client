"use client";

// Log an outbound demo call, or edit one:
//   /demo-calls/new        "Demo call" in the menu
//   /demo-calls/:id/edit

import { use, useEffect } from "react";
import Link from "next/link";
import { io } from "next/cache";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { CheckCircle2, Clock, LoaderCircle, MapPin, Phone, Pill, SearchX, XCircle } from "lucide-react";
import { toast } from "sonner";

import { useUser } from "@/components/app-shell/useUser";
import { EmptyState, FormField, PageHeader, PageSkeleton, fieldProps } from "@/components/shared/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useDemoCall, useSaveDemoCall } from "@/lib/api";
import { dhakaDateTime, formatPhone, toDateInput, toTimeInput } from "@/lib/format";
import { cn } from "@/lib/utils";

export function NewDemoCallForm() {
  return <DemoCallForm />;
}

export function EditDemoCallForm({ id }) {
  const { data: call, isPending, isError } = useDemoCall(id);
  if (isPending) return <PageSkeleton />;
  if (isError || !call) {
    return <EmptyState icon={SearchX} title="We couldn't find this demo call" description="It may have been deleted." />;
  }
  return <DemoCallForm call={call} />;
}

function DemoCallForm({ call }) {
  use(io());
  const router = useRouter();
  const save = useSaveDemoCall();
  const user = useUser();
  const isEditing = Boolean(call);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: startingValues(call) });

  const wantsDemo = useWatch({ control, name: "wantsDemo" });

  // When the client doesn't want a demo, ensure demoSent is turned off.
  useEffect(() => {
    if (wantsDemo === "no") {
      setValue("demoSent", "no");
    }
  }, [wantsDemo, setValue]);

  const backHref = isEditing ? `/demo-calls/${call.id}` : "/demo-calls";
  const loggedBy = isEditing ? call.createdBy : user;
  const latestDay = toDateInput(new Date());

  async function onSubmit(formValues) {
    try {
      const saved = await save.mutateAsync({ id: call?.id, values: toApiValues(formValues) });
      if (isEditing) {
        toast.success("Demo call updated.");
        router.push(`/demo-calls/${saved.id}`);
        return;
      }
      toast.success(`${saved.pharmacyName} added to the demo log.`);
      reset(startingValues());
      router.push("/demo-calls");
    } catch (error) {
      showApiErrors(error, setError);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        back={{ href: backHref, label: isEditing ? "Back to demo call" : "Demo log" }}
        title={isEditing ? `Edit: ${call.pharmacyName}` : "New demo call"}
        description={
          isEditing
            ? "Update the pharmacy details or demo status below, then save."
            : "Call a pharmacy, ask if they want a demo, and track whether it was sent. Fields with * are required."
        }
      />

      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1 border-b-[3px] border-primary px-5 py-4 sm:px-6">
          <h2 className="text-xl font-bold tracking-tight text-primary">Client Demo Tracker</h2>
          {loggedBy && (
            <p className="text-sm text-muted-foreground">
              Logged by: <span className="font-medium text-foreground">{loggedBy.name}</span>
              {loggedBy.phone && <span className="tabular-nums"> · {formatPhone(loggedBy.phone)}</span>}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-x-8 gap-y-5 p-5 sm:grid-cols-2 sm:p-6">
          <FormField id="pharmacyName" label={<Required>Pharmacy Name</Required>} error={errors.pharmacyName}>
            <div className="relative">
              <Pill className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                placeholder="e.g. Rahman Pharmacy"
                autoFocus
                className="pl-9"
                {...fieldProps("pharmacyName", errors.pharmacyName)}
                {...register("pharmacyName", { required: "Please enter the pharmacy name." })}
              />
            </div>
          </FormField>

          <FormField id="phone" label={<Required>Phone Number</Required>} error={errors.phone} hint="e.g. 01711-234567">
            <div className="relative">
              <Phone className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                type="tel"
                inputMode="tel"
                placeholder="01711-234567"
                className="pl-9"
                {...fieldProps("phone", errors.phone)}
                {...register("phone", { required: "Please enter their phone number." })}
              />
            </div>
          </FormField>

          <FormField
            id="location"
            label={<Required>Location</Required>}
            error={errors.location}
            hint="Area, road, or district — e.g. Dhanmondi 27, Dhaka"
            className="sm:col-span-2"
          >
            <div className="relative">
              <MapPin className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                placeholder="Enter pharmacy address or area"
                className="pl-9"
                {...fieldProps("location", errors.location)}
                {...register("location", { required: "Please enter the pharmacy location." })}
              />
            </div>
          </FormField>

          {/* Step 1: Ask if the client wants to see a demo */}
          <fieldset className="space-y-2 sm:col-span-2">
            <legend className="text-sm font-medium">
              Does the client want to see a demo? <span className="text-destructive">*</span>
            </legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className={tileClass}>
                <input type="radio" value="yes" className="size-4 accent-primary" {...register("wantsDemo")} />
                <CheckCircle2 className="size-4 text-status-implementation-ink" aria-hidden="true" />
                <span className="text-sm font-medium">Yes, wants a demo</span>
              </label>
              <label className={tileClass}>
                <input type="radio" value="no" className="size-4 accent-primary" {...register("wantsDemo")} />
                <XCircle className="size-4 text-muted-foreground" aria-hidden="true" />
                <span className="text-sm font-medium">No, not interested</span>
              </label>
            </div>
          </fieldset>

          {/* Step 2: Demo Sent or Not option (enabled when client wants a demo) */}
          <fieldset className={cn("space-y-2 sm:col-span-2", wantsDemo === "no" && "opacity-55")} disabled={wantsDemo === "no"}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <legend className="text-sm font-medium">Demo Sent Status</legend>
              {wantsDemo === "no" && (
                <span className="text-xs text-muted-foreground">Enabled when client wants a demo</span>
              )}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className={cn(tileClass, wantsDemo === "no" && "pointer-events-none")}>
                <input type="radio" value="yes" className="size-4 accent-primary" disabled={wantsDemo === "no"} {...register("demoSent")} />
                <span className="size-2.5 rounded-full bg-status-implementation" aria-hidden="true" />
                <span className="text-sm font-medium">Demo Sent</span>
              </label>
              <label className={cn(tileClass, wantsDemo === "no" && "pointer-events-none")}>
                <input type="radio" value="no" className="size-4 accent-primary" disabled={wantsDemo === "no"} {...register("demoSent")} />
                <Clock className="size-4 text-status-setup-ink" aria-hidden="true" />
                <span className="text-sm font-medium">Not Sent Yet</span>
              </label>
            </div>
          </fieldset>

          <FormField id="calledDay" label={<Required>Call Date</Required>} error={errors.calledDay}>
            <Input id="calledDay" type="date" max={latestDay} {...register("calledDay", { required: "Please pick the day of the call." })} />
          </FormField>
          <FormField id="calledTime" label={<Required>Call Time</Required>} error={errors.calledTime}>
            <Input id="calledTime" type="time" {...register("calledTime", { required: "Please pick the time of the call." })} />
          </FormField>

          <FormField
            id="notes"
            label="Notes"
            error={errors.notes}
            hint="Optional details — e.g. preferred demo time, WhatsApp number, or feedback."
            className="sm:col-span-2"
          >
            <Textarea id="notes" rows={3} placeholder="Any notes from the call..." {...register("notes")} />
          </FormField>
        </div>
      </section>

      <div className="sticky bottom-0 z-10 -mx-4 flex justify-end gap-2 border-t bg-canvas/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
        <Button variant="outline" size="lg" asChild>
          <Link href={backHref}>Cancel</Link>
        </Button>
        <Button type="submit" size="lg" disabled={isSubmitting}>
          {isSubmitting && <LoaderCircle className="animate-spin" />}
          {isEditing ? "Save changes" : "Save demo call"}
        </Button>
      </div>
    </form>
  );
}

const tileClass =
  "flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50 has-checked:border-primary has-checked:bg-secondary has-focus-visible:ring-3 has-focus-visible:ring-ring/50";

function Required({ children }) {
  return (
    <>
      {children} <span className="text-destructive">*</span>
    </>
  );
}

function startingValues(call) {
  const now = new Date();
  return {
    pharmacyName: call?.pharmacyName ?? "",
    phone: call ? formatPhone(call.phone) : "",
    location: call?.location ?? "",
    wantsDemo: call ? (call.wantsDemo ? "yes" : "no") : "yes",
    demoSent: call ? (call.demoSent ? "yes" : "no") : "no",
    notes: call?.notes ?? "",
    calledDay: toDateInput(call ? call.calledAt : now),
    calledTime: toTimeInput(call ? call.calledAt : now),
  };
}

function toApiValues({ calledDay, calledTime, wantsDemo, demoSent, ...fields }) {
  const wants = wantsDemo === "yes";
  return {
    ...fields,
    wantsDemo: wants,
    demoSent: wants && demoSent === "yes",
    calledAt: dhakaDateTime(calledDay, calledTime || "00:00"),
  };
}

function showApiErrors(error, setError) {
  const fields = Object.entries(error.fields ?? {});
  fields.forEach(([field, message], index) => {
    const formField = field === "calledAt" ? "calledDay" : field;
    setError(formField, { type: "server", message }, { shouldFocus: index === 0 });
  });
  if (fields.length === 0) toast.error(error.message);
}
