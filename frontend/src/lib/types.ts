export type UserRole = "admin" | "staff";
export type ActivityStatus = "pending" | "live" | "completed";

export interface ProjectRef {
  id: number;
  name: string;
  code: string;
}

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  jobTitle: string | null;
  isActive: boolean;
  mustChangePassword: boolean;
  /** Always true for admins. */
  canPostNotices: boolean;
  /** May see who is working where by name. Always true for admins. */
  canSeeWorkStatus: boolean;
  /** Checks expense requests against the policy before the fund code manager approves them. */
  isExpenseController: boolean;
  projects: ProjectRef[];
  /** Line manager who approves travel requests. */
  manager: StaffRef | null;
  createdAt: string;
}

export interface StaffRef {
  id: number;
  name: string;
  jobTitle: string | null;
}

export interface Project extends ProjectRef {
  description: string | null;
  location: string | null;
  isActive: boolean;
  memberCount: number;
  createdAt: string;
}

export interface ActivityPhoto {
  id: number;
  url: string;
  caption: string | null;
}

export interface Activity {
  id: number;
  title: string;
  description: string | null;
  date: string;
  /** Same as `date` for single-day activities. */
  endDate: string;
  startTime: string | null;
  endTime: string | null;
  location: string;
  status: ActivityStatus;
  project: ProjectRef;
  author: StaffRef;
  collaborators: StaffRef[];
  photos: ActivityPhoto[];
  outcome: string | null;
  createdAt: string;
}

export type NoticeKind = "deadline" | "announcement";
export type NoticeRecurrence =
  | "weekly"
  | "monthly"
  | "month-end"
  | "mid-and-month-end"
  | "quarterly"
  | "yearly";

export const RECURRENCE_LABELS: Record<NoticeRecurrence, string> = {
  weekly: "Repeats weekly",
  monthly: "Repeats monthly",
  "month-end": "Repeats on the last day of each month",
  "mid-and-month-end": "Repeats on the 15th and last day of each month",
  quarterly: "Repeats quarterly",
  yearly: "Repeats yearly",
};

export interface Notice {
  id: number;
  kind: NoticeKind;
  title: string;
  details: string | null;
  /** For recurring deadlines, the date of this occurrence. */
  date: string;
  time: string | null;
  recurrence: NoticeRecurrence | null;
  recurUntil: string | null;
  author: StaffRef;
  createdAt: string;
}

export interface DashboardProject extends ProjectRef {
  location: string | null;
  activities: Activity[];
}

export interface Dashboard {
  from: string;
  to: string;
  stats: {
    activities: number;
    projects: number;
    staff: number;
    locations: number;
  };
  projects: DashboardProject[];
}

export type FormState =
  { error?: string; success?: string; secret?: string } | undefined;

export type WorkStatus = "office" | "home" | "field" | "leave";

export const WORK_STATUS_LABELS: Record<WorkStatus, string> = {
  office: "Office",
  home: "Home",
  field: "On field",
  leave: "On leave",
};

export interface WorkStatusCounts {
  date: string;
  office: number;
  home: number;
  field: number;
  leave: number;
  notSet: number;
}

export interface WorkStatusPerson {
  id: number;
  name: string;
  jobTitle: string | null;
  status: WorkStatus | null;
}

export interface MyWorkStatusDay {
  date: string;
  status: WorkStatus | null;
}

/** returned: sent back by the manager for the traveller to edit and resubmit. */
export type TravelStatus =
  "pending" | "returned" | "approved" | "rejected" | "cancelled";

/** Accounting codes on the travel authorization form, in the template's order. */
export const TRAVEL_CODE_FIELDS = [
  {
    key: "businessUnit",
    label: "Business Unit",
    hint: "Country Office or CI HQ Office",
  },
  { key: "account", label: "Account", hint: "Pamodzi Account" },
  { key: "deptId", label: "Dept ID", hint: "Main office / Sub-office" },
  { key: "fundCode", label: "Fund Code", hint: "Agreement or Award Number" },
  { key: "projectId", label: "Project ID", hint: "Pamodzi Projects" },
  { key: "activityId", label: "Activity ID", hint: "Budget Line Item" },
  { key: "sourceType", label: "Source Type", hint: "CARE Activity or Task" },
  {
    key: "category",
    label: "Category",
    hint: "Sub-Analysis, Employee ID, etc.",
  },
] as const;

export type TravelCodeField = (typeof TRAVEL_CODE_FIELDS)[number]["key"];

export type TravelRequest = {
  id: number;
  traveller: StaffRef;
  approver: StaffRef;
  destination: string;
  purpose: string;
  departureDate: string;
  departureTime: string | null;
  returnDate: string;
  returnTime: string | null;
  comments: string | null;
  status: TravelStatus;
  /** What the manager asked to change the last time they sent it back. */
  returnComment: string | null;
  returnedAt: string | null;
  decisionComment: string | null;
  decidedAt: string | null;
  createdAt: string;
} & Record<TravelCodeField, string | null>;

export type SignOffKind = "arrival" | "departure";

export type TravelSignOff = {
  id: number;
  kind: SignOffKind;
  place: string;
  date: string;
  time: string;
  authorityName: string;
  authorityPhone: string;
  /** PNG data URL */
  signature: string;
  latitude: number | null;
  longitude: number | null;
  /** Metres */
  accuracy: number | null;
  /** Nearest landmark or address at the GPS position. */
  locationName: string | null;
  createdAt: string;
};

export type TravelRequestDetail = TravelRequest & { signOffs: TravelSignOff[] };

export const MEALS = [
  { key: "breakfast", label: "Breakfast" },
  { key: "lunch", label: "Lunch" },
  { key: "dinner", label: "Dinner" },
] as const;

export type Meal = (typeof MEALS)[number]["key"];

/** RWF per meal. */
export type MealRates = Record<Meal, number>;

/** A project code, which is also the fund code on travel requests, with who approves expenses charged to it. */
export type FundCode = {
  projectId: number;
  code: string;
  name: string;
  isActive: boolean;
  manager: StaffRef | null;
};

export type ExpenseDay = { date: string } & Record<Meal, boolean>;

/** advance: paid before or during the trip; reimbursement: claimed once it is over. */
export type ExpenseKind = "advance" | "reimbursement";

export const EXPENSE_KIND_LABEL: Record<ExpenseKind, string> = {
  advance: "Advance",
  reimbursement: "Reimbursement",
};

/** checking: waiting for a controller; pending: checked, waiting for the fund code manager; returned: sent back to edit. */
export type ExpenseStatus =
  "checking" | "pending" | "returned" | "approved" | "rejected" | "cancelled";

export type ExpenseAction =
  | "submitted"
  | "checked"
  | "returned"
  | "resubmitted"
  | "approved"
  | "rejected"
  | "cancelled";

export type ExpenseEvent = {
  action: ExpenseAction;
  by: { id: number; name: string };
  at: string;
  comment: string | null;
};

export type ExpenseRequest = {
  id: number;
  kind: ExpenseKind;
  travel: TravelRequest;
  requester: StaffRef;
  approver: StaffRef;
  fundCode: string;
  days: ExpenseDay[];
  rates: MealRates;
  total: number;
  status: ExpenseStatus;
  checkedBy: StaffRef | null;
  checkedAt: string | null;
  history: ExpenseEvent[];
  decisionComment: string | null;
  decidedAt: string | null;
  createdAt: string;
};

export type ExpenseDraft = {
  travel: TravelRequest;
  dates: string[];
  rates: MealRates;
  kind: ExpenseKind;
  blocker: string | null;
};
