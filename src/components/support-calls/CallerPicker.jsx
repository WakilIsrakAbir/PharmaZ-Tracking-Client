"use client";

// "Log a call": find the pharmacy (or doctor) that called among those already in the database.
//   [🔍 Find a pharmacy in the database…            ]
//    ┌──────────────────────────────────────────────┐
//    │ Rahman Pharmacy        +880 1711-234567      │
//    │ Owner: Karim · Mirpur                        │
//    └──────────────────────────────────────────────┘
// Picking one calls onPick({ id, name, phone }): the form fills in the name and phone and links the
// call to it, and this box becomes a "Linked to …" chip with Unlink. A caller who isn't in the
// database is simply typed into Name and Phone (nothing is linked then).

import { useDeferredValue, useId, useState } from "react";
import { Link2, LoaderCircle, Search, X } from "lucide-react";

import { TypeIcon } from "@/components/shared/common";
import { Input } from "@/components/ui/input";
import { useCallers } from "@/lib/api";
import { TYPES } from "@/lib/constants";
import { formatPhone } from "@/lib/format";
import { cn } from "@/lib/utils";

export function CallerPicker({ type, linked, onPick, onUnlink, error }) {
  const listId = useId();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0); // the highlighted option (arrow keys)
  const query = useDeferredValue(search.trim());
  const { data: callers = [], isFetching, isError } = useCallers(type, query, { enabled: open && !linked });
  const label = TYPES[type].label.toLowerCase();

  function pick(caller) {
    onPick(caller);
    setSearch("");
    setOpen(false);
  }

  function onKeyDown(event) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      if (callers.length) setActive((current) => (current + step + callers.length) % callers.length);
    } else if (event.key === "Enter" && open && callers[active]) {
      event.preventDefault(); // pick, don't submit the form
      pick(callers[active]);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  if (linked) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-primary/30 bg-secondary/60 px-3 py-2 text-sm">
        <Link2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">
          Linked to <span className="font-semibold">{linked.name || `an unnamed ${label}`}</span>
          <span className="text-muted-foreground"> · this call also shows on its page</span>
        </span>
        <button
          type="button"
          onClick={onUnlink}
          className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold text-primary outline-none hover:bg-background focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <X className="size-3.5" aria-hidden="true" /> Unlink
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          type="search"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && callers[active] ? `${listId}-${active}` : undefined}
          aria-label={`Find the ${label} in the database`}
          aria-invalid={error ? true : undefined}
          placeholder={`Find a ${label} in the database: name or phone`}
          className="pl-9"
          value={search}
          autoComplete="off"
          onChange={(event) => {
            setSearch(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
        />
        {open && (
          <ul id={listId} role="listbox" className="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border bg-popover p-1 text-popover-foreground shadow-lg">
            {isError ? (
              <li className="px-3 py-2 text-sm text-destructive">We couldn&apos;t search right now. Type the name below instead.</li>
            ) : callers.length === 0 ? (
              <li className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground">
                {isFetching ? (
                  <>
                    <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> Searching…
                  </>
                ) : (
                  `No ${label} matches. Just type the name and phone below.`
                )}
              </li>
            ) : (
              callers.map((caller, index) => (
                <li
                  key={caller.id}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={index === active}
                  // Keep the focus in the box, so the list doesn't close before the click lands.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => pick(caller)}
                  onMouseEnter={() => setActive(index)}
                  className={cn("flex cursor-pointer items-start gap-2.5 rounded-md px-2.5 py-2", index === active && "bg-muted")}
                >
                  <TypeIcon type={type} className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate font-medium">{caller.name || `Unnamed ${label}`}</span>
                      {caller.phone && <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{formatPhone(caller.phone)}</span>}
                    </p>
                    {caller.subtitle && <p className="truncate text-xs text-muted-foreground">{caller.subtitle}</p>}
                  </div>
                </li>
              ))
            )}
          </ul>
        )}
      </div>
      {error ? (
        <p className="text-sm text-destructive">{error.message}</p>
      ) : (
        <p className="text-sm text-muted-foreground">Pick one to fill in the name and phone. Not in the list? Just type them below.</p>
      )}
    </div>
  );
}
