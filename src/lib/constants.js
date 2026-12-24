// Names shared with the API (server/src/utils.js and the models), plus how they look here.

export const TIME_ZONE = "Asia/Dhaka";

// Where this browser remembers whether the large-screen sidebar is folded ("collapsed" or "open").
export const SIDEBAR_STORAGE_KEY = "pz-sidebar";

export const ROLES = {
  admin: { label: "Admin", description: "Manages the team and sees everything" },
  marketing: { label: "Marketing", description: "Fills in forms and updates their status" },
  support: { label: "Support", description: "Logs support calls from doctors and pharmacies" },
};

// How each role's badge looks (components/ui/badge.jsx variants).
export const ROLE_BADGE = { admin: "default", marketing: "secondary", support: "outline" };

// Where each role lands after signing in: the support team has its own part of the app.
export const homePage = (role) => (role === "support" ? "/support-calls" : "/");

// The two sides of the app, as the roles that may open their pages (see components/layout/Protected.jsx).
export const ONBOARDING_ROLES = ["admin", "marketing"];
export const SUPPORT_ROLES = ["admin", "support"];

// A support call is open until the problem is solved. The colors are the status colors in globals.css.
export const CALL_STATUSES = {
  open: { label: "Open", dot: "bg-status-setup", badge: "bg-status-setup-soft text-status-setup-ink" },
  resolved: { label: "Resolved", dot: "bg-status-implementation", badge: "bg-status-implementation-soft text-status-implementation-ink" },
};

// The onboarding steps, in order. The classes use the status colors in globals.css.
export const STATUSES = {
  account_creation: {
    label: "Account Creation",
    hint: "Account created in PharmaZ247",
    dot: "bg-status-account",
    badge: "bg-status-account-soft text-status-account-ink",
    chip: "bg-status-account-soft text-status-account-ink border-status-account",
  },
  demo: {
    label: "Demo",
    hint: "First visit: showing PharmaZ247",
    dot: "bg-status-demo",
    badge: "bg-status-demo-soft text-status-demo-ink",
    chip: "bg-status-demo-soft text-status-demo-ink border-status-demo",
  },
  ongoing: {
    label: "Ongoing",
    hint: "Talks have started",
    dot: "bg-status-ongoing",
    badge: "bg-status-ongoing-soft text-status-ongoing-ink",
    chip: "bg-status-ongoing-soft text-status-ongoing-ink border-status-ongoing",
  },
  setup: {
    label: "Setup",
    hint: "Profile and slots being set up",
    dot: "bg-status-setup",
    badge: "bg-status-setup-soft text-status-setup-ink",
    chip: "bg-status-setup-soft text-status-setup-ink border-status-setup",
  },
  implementation: {
    label: "Implementation",
    hint: "Going live in PharmaZ247",
    dot: "bg-status-implementation",
    badge: "bg-status-implementation-soft text-status-implementation-ink",
    chip: "bg-status-implementation-soft text-status-implementation-ink border-status-implementation",
  },
  support: {
    label: "Support",
    hint: "Live, now supporting them",
    dot: "bg-status-support",
    badge: "bg-status-support-soft text-status-support-ink",
    chip: "bg-status-support-soft text-status-support-ink border-status-support",
  },
};

// The steps a doctor or a pharmacy can be in. A pharmacy's demo is a record of its own (the Demo
// pharmacies page), so Demo isn't one of its steps.
export function statusesOf(type) {
  if (type !== "pharmacy") return STATUSES;
  const { demo, ...steps } = STATUSES;
  return steps;
}

export const TYPES = {
  doctor: { label: "Doctor", plural: "Doctors", path: "/doctors", formTitle: "Doctor Onboarding Form" },
  pharmacy: { label: "Pharmacy", plural: "Pharmacies", path: "/pharmacies", formTitle: "Pharmacy Onboarding Form" },
  demo: { label: "Demo", plural: "Demo pharmacies", path: "/demo-pharmacies", formTitle: "Pharmacy Demo Form" },
};

// Where a demo is shown.
export const DEMO_MODES = [
  { value: "onsite", label: "Onsite" },
  { value: "online", label: "Online" },
];

// Where a demo is: by its day, seen from today; done (shown, the pharmacy hasn't decided yet);
// onboarded (its onboarding was started); or lost (it isn't joining). The tabs of the demo page.
export const DEMO_WHEN = {
  today: { label: "Today", dot: "bg-status-setup", badge: "bg-status-setup-soft text-status-setup-ink" },
  late: { label: "Late", dot: "bg-red-500", badge: "bg-red-500/10 text-red-600 dark:text-red-400" },
  future: { label: "Future", dot: "bg-status-demo", badge: "bg-status-demo-soft text-status-demo-ink" },
  done: { label: "Done", dot: "bg-status-implementation", badge: "bg-status-implementation-soft text-status-implementation-ink" },
  onboarded: { label: "Onboarded", dot: "bg-status-ongoing", badge: "bg-status-ongoing-soft text-status-ongoing-ink" },
  lost: { label: "Lost", dot: "bg-status-account", badge: "bg-status-account-soft text-status-account-ink" },
};

// The week starts on Saturday in Bangladesh.
export const DAYS = [
  { value: "sat", label: "Sat" },
  { value: "sun", label: "Sun" },
  { value: "mon", label: "Mon" },
  { value: "tue", label: "Tue" },
  { value: "wed", label: "Wed" },
  { value: "thu", label: "Thu" },
  { value: "fri", label: "Fri" },
];

export const CONSULTATION_TYPES = [
  { value: "in_person", label: "In-Person" },
  { value: "teleconsultation", label: "Teleconsultation" },
];

export const SLOT_DURATIONS = [10, 15, 20, 30, 45, 60];

export const PHARMACY_TYPES = [
  { value: "single", label: "Single" },
  { value: "chain", label: "Chain" },
];

export const PAYMENT_METHODS = [
  { value: "cash", label: "Cash" },
  { value: "bkash", label: "bKash" },
  { value: "nagad", label: "Nagad" },
  { value: "card", label: "Card" },
];

// Field numbers and labels exactly as on the paper forms, used by the forms and the details view.
export const FIELDS = {
  doctor: {
    name: [1, "Full Name"],
    bmdcRegNo: [3, "BMDC Reg. No."],
    phone: [4, "Phone No"],
    email: [5, "Email"],
    chamberName: [6, "Chamber Name"],
    address: [7, "Chamber Address"],
    consultationTypes: [8, "Consultation Type"],
    chamberNo: [9, "Chamber No."],
    slotDuration: [10, "Slot Duration"],
    available: [11, "Available Days & Time"],
    firstVisit: [12, "First Visit"],
    reportView: [13, "Report View"],
    secondVisit: [14, "2nd Visit (within 1 mo.)"],
    afterOneMonth: [15, "After 1 mo."],
  },
  pharmacy: {
    name: [1, "Pharmacy Name"],
    pharmacyType: [2, "Pharmacy Type"],
    ownerName: [3, "Owner Name"],
    phone: [4, "Phone No"],
    email: [5, "Email"],
    drugLicenseNo: [6, "Drug License No."],
    drugLicenseIssueDate: [6, "Issue Date"],
    drugLicenseExpireDate: [6, "Expire Date"],
    tradeLicenseNo: [7, "Trade License No."],
    address: [8, "Address"],
    area: [9, "Area / Thana"],
    district: [10, "District"],
    available: [11, "Opening Days & Time"],
    homeDelivery: [12, "Home Delivery"],
    paymentMethods: [13, "Payment Methods"],
  },
  demo: {
    name: [1, "Pharmacy Name"],
    ownerName: [2, "Owner Name"],
    phone: [3, "Phone No"],
    email: [4, "Email"],
    address: [5, "Address"],
    area: [6, "Area / Thana"],
    district: [7, "District"],
    mode: [8, "Onsite or Online"],
  },
};
