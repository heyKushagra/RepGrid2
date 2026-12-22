import type { members, plans, payments, gyms } from "@/db/schema";
export type Member = typeof members.$inferSelect;
export type Plan = typeof plans.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type Data = {
  gym: typeof gyms.$inferSelect;
  plans: Plan[];
  members: Member[];
  payments: Payment[];
  email: string;
};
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
