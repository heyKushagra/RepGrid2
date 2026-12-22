import {
  pgTable,
  uuid,
  text,
  integer,
  date,
  boolean,
  numeric,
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
