"use client";

// The pieces of the doctor and pharmacy forms (used by RecordForm.jsx):
//   DoctorFields, PharmacyFields, DemoFields   the numbered fields of each paper form, in order
//   NumberedField, RequiredLabel   how a field is shown
//   ChoiceChips, DaysAndHours, TakaInput, StatusChoice   the special inputs

import { Controller } from "react-hook-form";

import { TimeSelect } from "@/components/shared/TimeSelect";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CONSULTATION_TYPES, DAYS, DEMO_MODES, FIELDS, PAYMENT_METHODS, PHARMACY_TYPES, SLOT_DURATIONS, statusesOf } from "@/lib/constants";
import { cn } from "@/lib/utils";

const SELECT_CLASSES =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm";

const YES_NO = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

// ---------------------------------------------------------------------------
// The fields of each form, in paper-form order
// ---------------------------------------------------------------------------
export function DoctorFields({ register, control, errors }) {
  const f = FIELDS.doctor;
  return (
    <>
      <NumberedField field={f.name} id="name" wide error={errors.name}>
        <Input id="name" placeholder="e.g. Dr. Tanvir Ahmed (Cardiology)" {...register("name")} />
      </NumberedField>
      <NumberedField field={f.bmdcRegNo} id="bmdcRegNo" error={errors.bmdcRegNo}>
        <Input id="bmdcRegNo" placeholder="e.g. A-43921" {...register("bmdcRegNo")} />
      </NumberedField>
      <NumberedField field={f.phone} id="phone" error={errors.phone}>
        <Input id="phone" type="tel" inputMode="tel" placeholder="01711-234567" {...register("phone")} />
      </NumberedField>
      <NumberedField field={f.email} id="email" wide error={errors.email}>
        <Input id="email" type="email" inputMode="email" placeholder="name@example.com" {...register("email")} />
      </NumberedField>
      <NumberedField field={f.chamberName} id="chamberName" wide error={errors.chamberName}>
        <Input id="chamberName" placeholder="e.g. Square Hospital Chambers" {...register("chamberName")} />
      </NumberedField>
      <NumberedField field={f.address} id="address" wide error={errors.address}>
        <Textarea id="address" rows={2} placeholder="Floor, building, road, area, city" {...register("address")} />
      </NumberedField>
      <NumberedField field={f.consultationTypes} group error={errors.consultationTypes}>
        <ChoiceChips name="consultationTypes" options={CONSULTATION_TYPES} register={register} />
      </NumberedField>
      <NumberedField field={f.chamberNo} id="chamberNo" error={errors.chamberNo}>
        <Input id="chamberNo" placeholder="e.g. Room 402" {...register("chamberNo")} />
      </NumberedField>
      <NumberedField field={f.slotDuration} id="slotDuration" error={errors.slotDuration}>
        <select id="slotDuration" className={SELECT_CLASSES} {...register("slotDuration")}>
          <option value="">Choose…</option>
          {SLOT_DURATIONS.map((minutes) => (
            <option key={minutes} value={minutes}>
              {minutes} mins
            </option>
          ))}
        </select>
      </NumberedField>
      <NumberedField field={f.available} group wide error={errors.availableDays || errors.availableFrom || errors.availableTo}>
        <DaysAndHours register={register} control={control} />
      </NumberedField>
      <NumberedField field={f.firstVisit} id="fees.firstVisit" error={errors.fees?.firstVisit}>
        <TakaInput id="fees.firstVisit" {...register("fees.firstVisit")} />
      </NumberedField>
      <NumberedField field={f.reportView} id="fees.reportView" error={errors.fees?.reportView}>
        <TakaInput id="fees.reportView" {...register("fees.reportView")} />
      </NumberedField>
      <NumberedField field={f.secondVisit} id="fees.secondVisit" error={errors.fees?.secondVisit}>
        <TakaInput id="fees.secondVisit" {...register("fees.secondVisit")} />
      </NumberedField>
      <NumberedField field={f.afterOneMonth} id="fees.afterOneMonth" error={errors.fees?.afterOneMonth}>
        <TakaInput id="fees.afterOneMonth" {...register("fees.afterOneMonth")} />
      </NumberedField>
    </>
  );
}

export function PharmacyFields({ register, control, errors }) {
  const f = FIELDS.pharmacy;
  return (
    <>
      <NumberedField field={f.name} id="name" wide error={errors.name}>
        <Input id="name" placeholder="e.g. Rahman Pharmacy" {...register("name")} />
      </NumberedField>
      <NumberedField field={f.pharmacyType} group error={errors.pharmacyType}>
        <ChoiceChips name="pharmacyType" type="radio" options={PHARMACY_TYPES} register={register} />
      </NumberedField>
      <NumberedField field={f.ownerName} id="ownerName" error={errors.ownerName}>
        <Input id="ownerName" placeholder="e.g. Abdur Rahman" {...register("ownerName")} />
      </NumberedField>
      <NumberedField field={f.phone} id="phone" error={errors.phone}>
        <Input id="phone" type="tel" inputMode="tel" placeholder="01811-223344" {...register("phone")} />
      </NumberedField>
      <NumberedField field={f.email} id="email" error={errors.email}>
        <Input id="email" type="email" inputMode="email" placeholder="name@example.com" {...register("email")} />
      </NumberedField>
      <NumberedField field={f.drugLicenseNo} id="drugLicenseNo" error={errors.drugLicenseNo}>
        <Input id="drugLicenseNo" placeholder="DGDA licence number" {...register("drugLicenseNo")} />
      </NumberedField>
      <NumberedField field={f.tradeLicenseNo} id="tradeLicenseNo" error={errors.tradeLicenseNo}>
        <Input id="tradeLicenseNo" {...register("tradeLicenseNo")} />
      </NumberedField>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:col-span-2">
        <NumberedField field={f.drugLicenseIssueDate} id="drugLicenseIssueDate" error={errors.drugLicenseIssueDate}>
          <Input id="drugLicenseIssueDate" type="date" {...register("drugLicenseIssueDate")} />
        </NumberedField>
        <NumberedField field={f.drugLicenseExpireDate} id="drugLicenseExpireDate" error={errors.drugLicenseExpireDate}>
          <Input id="drugLicenseExpireDate" type="date" {...register("drugLicenseExpireDate")} />
        </NumberedField>
      </div>
      <NumberedField field={f.address} id="address" wide error={errors.address}>
        <Textarea id="address" rows={2} placeholder="House, road, area, city" {...register("address")} />
      </NumberedField>
      <NumberedField field={f.area} id="area" error={errors.area}>
        <Input id="area" placeholder="e.g. Dhanmondi" {...register("area")} />
      </NumberedField>
      <NumberedField field={f.district} id="district" error={errors.district}>
        <Input id="district" placeholder="e.g. Dhaka" {...register("district")} />
      </NumberedField>
      <NumberedField field={f.available} group wide error={errors.availableDays || errors.availableFrom || errors.availableTo}>
        <DaysAndHours register={register} control={control} />
      </NumberedField>
      <NumberedField field={f.homeDelivery} group error={errors.homeDelivery}>
        <ChoiceChips name="homeDelivery" type="radio" options={YES_NO} register={register} />
      </NumberedField>
      <NumberedField field={f.paymentMethods} group error={errors.paymentMethods}>
        <ChoiceChips name="paymentMethods" options={PAYMENT_METHODS} register={register} />
      </NumberedField>
    </>
  );
}

// A demo's short form: who the pharmacy is, and whether the demo is onsite or online. The rest of the
// pharmacy's details are asked when its onboarding starts.
export function DemoFields({ register, errors }) {
  const f = FIELDS.demo;
  return (
    <>
      <NumberedField field={f.name} id="name" wide error={errors.name}>
        <Input id="name" placeholder="e.g. Rahman Pharmacy" {...register("name")} />
      </NumberedField>
      <NumberedField field={f.ownerName} id="ownerName" error={errors.ownerName}>
        <Input id="ownerName" placeholder="e.g. Abdur Rahman" {...register("ownerName")} />
      </NumberedField>
      <NumberedField field={f.phone} id="phone" error={errors.phone}>
        <Input id="phone" type="tel" inputMode="tel" placeholder="01811-223344" {...register("phone")} />
      </NumberedField>
      <NumberedField field={f.email} id="email" wide error={errors.email}>
        <Input id="email" type="email" inputMode="email" placeholder="name@example.com" {...register("email")} />
      </NumberedField>
      <NumberedField field={f.address} id="address" wide error={errors.address}>
        <Textarea id="address" rows={2} placeholder="House, road, area, city" {...register("address")} />
      </NumberedField>
      <NumberedField field={f.area} id="area" error={errors.area}>
        <Input id="area" placeholder="e.g. Dhanmondi" {...register("area")} />
      </NumberedField>
      <NumberedField field={f.district} id="district" error={errors.district}>
        <Input id="district" placeholder="e.g. Dhaka" {...register("district")} />
      </NumberedField>
      <NumberedField field={f.mode} group required wide error={errors.mode}>
        <ChoiceChips name="mode" type="radio" options={DEMO_MODES} register={register} />
      </NumberedField>
    </>
  );
}

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------
export function RequiredLabel({ children }) {
  return (
    <>
      {children} <span className="text-destructive">*</span>
    </>
  );
}

// The navy number circle from the paper form.
function NumberCircle({ no }) {
  return (
    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
      {no}
    </span>
  );
}

// A paper-form field: the number, the label, the input, and the error under it.
// `group` is for a set of choices, so it uses fieldset + legend instead of a label.
function NumberedField({ field: [no, label], id, required, wide, group, error, children }) {
  const Wrapper = group ? "fieldset" : "div";
  const Caption = group ? "legend" : "label";
  return (
    <Wrapper className={cn("space-y-2", wide && "md:col-span-2")}>
      <Caption {...(!group && { htmlFor: id })} className="mb-2 flex items-center gap-2 text-sm font-medium">
        <NumberCircle no={no} />
        {label}
        {required && <span className="text-destructive">*</span>}
      </Caption>
      {children}
      {error?.message && <p className="text-sm text-destructive">{error.message}</p>}
    </Wrapper>
  );
}

// Tick boxes (or radio buttons) shown as chips.
function ChoiceChips({ name, options, register, type = "checkbox" }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(({ value, label }) => (
        <label
          key={value}
          className="inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors hover:bg-muted/50 has-checked:border-primary has-checked:bg-secondary has-checked:font-medium has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
        >
          <input type={type} value={value} className="size-4 accent-primary" {...register(name)} />
          {label}
        </label>
      ))}
    </div>
  );
}

// Field 11: which days, and from–to hours (the same time picker as the visit; either may be left out).
// Opening hours can run past midnight, so "to" offers every time, not only those after "from".
function DaysAndHours({ register, control }) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {DAYS.map(({ value, label }) => (
          <label
            key={value}
            className="cursor-pointer rounded-lg border px-3 py-2 text-sm font-medium text-muted-foreground transition-colors select-none hover:bg-muted/50 has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
          >
            <input type="checkbox" value={value} className="sr-only" {...register("availableDays")} />
            {label}
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">From</span>
        <Controller
          name="availableFrom"
          control={control}
          render={({ field }) => (
            <TimeSelect aria-label="From" className="w-36" value={field.value} onChange={field.onChange} optional noneLabel="Not set" placeholder="Not set" />
          )}
        />
        <span className="text-muted-foreground">to</span>
        <Controller
          name="availableTo"
          control={control}
          render={({ field }) => (
            <TimeSelect aria-label="To" className="w-36" value={field.value} onChange={field.onChange} optional noneLabel="Not set" placeholder="Not set" />
          )}
        />
      </div>
    </div>
  );
}

// A number box with a ৳ sign in front.
function TakaInput(props) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground">৳</span>
      <Input type="number" inputMode="numeric" min="0" step="1" placeholder="0" className="pl-7" {...props} />
    </div>
  );
}

// The status choices in one row without description hints (Implementation and Account Creation get larger width).
export function StatusChoice({ type, register }) {
  return (
    <fieldset className="space-y-2 sm:col-span-2">
      <legend className="text-sm font-medium">Status</legend>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:flex md:flex-nowrap">
        {Object.entries(statusesOf(type)).map(([value, status]) => (
          <label
            key={value}
            className={cn(
              "flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-2 transition-colors hover:bg-muted/50 has-checked:border-primary has-checked:bg-secondary has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
              value === "implementation"
                ? "md:flex-[1.4]"
                : value === "account_creation"
                  ? "md:flex-[1.15]"
                  : "md:flex-1",
            )}
          >
            <input type="radio" value={value} className="size-3.5 shrink-0 accent-primary" {...register("status")} />
            <span className={cn("size-2 shrink-0 rounded-full", status.dot)} />
            <span
              className={cn(
                "min-w-0 text-xs font-semibold leading-tight text-foreground",
                value === "account_creation" ? "break-words" : "whitespace-nowrap",
              )}
            >
              {status.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

