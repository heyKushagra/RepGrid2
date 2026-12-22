import type {
  members,
  plans,
  payments,
  gyms,
  registrationForms,
} from "@/db/schema";
export type Member = typeof members.$inferSelect;
export type PlanTenure = {
  months: number;
  duration_days: number;
  price: number;
};
export type Plan = typeof plans.$inferSelect & {
  tenures?: PlanTenure[];
};
export type Payment = typeof payments.$inferSelect;
export type RegistrationForm = typeof registrationForms.$inferSelect;
export type Data = {
  gym: typeof gyms.$inferSelect;
  plans: Plan[];
  members: Member[];
  payments: Payment[];
  email: string;
  form?: RegistrationForm | null;
  formReady?: boolean;
};
export const slugifyGymName = (raw: string) => {
  const base = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
  if (!base) return "gym";
  return base.length < 2 ? `${base}-gym` : base;
};
export const monthsForDays = (durationDays: number) =>
  Math.max(1, Math.min(36, Math.round(durationDays / 30)));
export const defaultDaysForMonths = (months: number) =>
  months === 12 ? 365 : months * 30;
export const planTenuresOf = (p: Plan): PlanTenure[] =>
  p.tenures && p.tenures.length
    ? p.tenures
    : [
        {
          months: monthsForDays(p.duration_days),
          duration_days: p.duration_days,
          price: p.price,
        },
      ];
export const endDateForMonths = (
  startDate: string,
  planDurationDays: number,
  months: number,
) =>
  months === monthsForDays(planDurationDays)
    ? add(startDate, planDurationDays)
    : add(startDate, months * 30);
export const today = () =>
  new Date(Date.now() + 19800000).toISOString().slice(0, 10);
export const add = (s: string, n: number) =>
  s ? new Date(Date.parse(s) + 86400000 * n).toISOString().slice(0, 10) : "";
export const days = (s: string, now = today()) =>
  (Date.parse(s) - Date.parse(now)) / 86400000;
export const status = (n: number) =>
  n < 0 ? "Expired" : n <= 7 ? "Expiring" : "Active";
export const money = (n: number) =>
  "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const date = (s: string) =>
  new Date(s)
    .toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    })
    .replace("Sept", "Sep");
export const modes = ["UPI", "Cash", "Card"];
