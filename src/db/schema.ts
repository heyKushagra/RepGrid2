import {
  pgTable,
  uuid,
  text,
  integer,
  date,
  boolean,
  numeric,
  timestamp,
  primaryKey,
  foreignKey,
} from "drizzle-orm/pg-core";
const tenant = () => uuid("gym_id").notNull();
const base = () => ({
  gym_id: tenant(),
  id: uuid().defaultRandom().notNull(),
  sample: boolean().notNull().default(false),
});
const name = () => text().notNull();
export const gyms = pgTable("gyms", {
  gym_id: tenant().primaryKey(),
  name: name(),
  phone: text().notNull().default(""),
  owner_name: text().notNull().default(""),
  owner_phone: text().notNull().default(""),
  address: text().notNull().default(""),
  reminder: text().notNull(),
});
export const plans = pgTable(
  "plans",
  {
    ...base(),
    name: name(),
    price: numeric({ precision: 12, scale: 2, mode: "number" }).notNull(),
    duration_days: integer().notNull(),
  },
  (t) => [primaryKey({ columns: [t.gym_id, t.id] })],
);
export const planTenures = pgTable(
  "plan_tenures",
  {
    gym_id: tenant(),
    plan_id: uuid().notNull(),
    months: integer().notNull(),
    duration_days: integer().notNull(),
    price: numeric({ precision: 12, scale: 2, mode: "number" }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.gym_id, t.plan_id, t.months] }),
    foreignKey({
      columns: [t.gym_id, t.plan_id],
      foreignColumns: [plans.gym_id, plans.id],
    }),
  ],
);
export const members = pgTable(
  "members",
  {
    ...base(),
    name: name(),
    phone: text().notNull(),
    email: text(),
    gender: text(),
    dob: date(),
    address: text(),
    emergency: text(),
    health: text(),
    plan: uuid().notNull(),
    start_date: date().notNull(),
    end_date: date().notNull(),
    joined: date().notNull(),
    deleted: boolean().default(false).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.gym_id, t.id] }),
    foreignKey({
      columns: [t.gym_id, t.plan],
      foreignColumns: [plans.gym_id, plans.id],
    }),
  ],
);
export const payments = pgTable(
  "payments",
  {
    ...base(),
    member: uuid().notNull(),
    amount: numeric({ precision: 12, scale: 2, mode: "number" }).notNull(),
    paid_on: date().notNull(),
    mode: text().notNull(),
    note: text(),
  },
  (t) => [
    primaryKey({ columns: [t.gym_id, t.id] }),
    foreignKey({
      columns: [t.gym_id, t.member],
      foreignColumns: [members.gym_id, members.id],
    }),
  ],
);
export const registrationForms = pgTable("registration_forms", {
  gym_id: tenant().primaryKey(),
  slug: text().notNull().unique(),
  heading: text().notNull().default("Start the membership"),
  subheading: text()
    .notNull()
    .default(
      "Fill in your details below and we'll get your membership activated at the front desk.",
    ),
  notes_label: text().notNull().default("Notes"),
  notes_placeholder: text()
    .notNull()
    .default("Fitness goals, preferred timing, or injuries (optional)"),
  submit_label: text().notNull().default("Start membership"),
  success_message: text()
    .notNull()
    .default(
      "You're registered! Visit the front desk to complete payment and start training.",
    ),
  require_email: boolean().notNull().default(false),
  require_dob: boolean().notNull().default(false),
  enabled: boolean().notNull().default(true),
  updated_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
});
