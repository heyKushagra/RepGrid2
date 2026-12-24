import { db } from "@/db";
import {
  gyms,
  members,
  payments,
  plans,
  planTenures,
  registrationForms,
} from "@/db/schema";
import { add, modes, monthsForDays, today } from "@/app/model";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { createClient } from "@supabase/supabase-js";

class Invalid extends Error {}
function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Invalid(message);
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getAdminEmails(): string[] {
  return (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

type AuthUserRow = {
  id: string;
  email: string | null;
  email_confirmed_at: string | null;
  created_at: string | null;
  last_sign_in_at: string | null;
};

async function getDbCapabilities() {
  const [gymCols, tenuresTbl, formTbl] = await Promise.all([
    db.execute<{ c: string }>(
      sql`select column_name as c from information_schema.columns where table_schema='public' and table_name='gyms' and column_name='owner_name'`,
    ),
    db.execute<{ t: string | null }>(
      sql`select to_regclass('public.plan_tenures') as t`,
    ),
    db.execute<{ t: string | null }>(
      sql`select to_regclass('public.registration_forms') as t`,
    ),
  ]);
  return {
    hasGymProfileCols: gymCols.rows.length > 0,
    hasTenuresTable: Boolean(tenuresTbl.rows[0]?.t),
    hasFormTable: Boolean(formTbl.rows[0]?.t),
  };
}

async function fetchAuthUsersMap(): Promise<Map<string, AuthUserRow>> {
  const map = new Map<string, AuthUserRow>();
  try {
    const res = await db.execute<AuthUserRow>(
      sql`select id, email, email_confirmed_at, created_at, last_sign_in_at from auth.users`,
    );
    for (const row of res.rows) map.set(row.id, row);
  } catch {
    // Gracefully degrade if the DB role cannot read auth.users.
  }
  return map;
}

async function loadGymDetail(
  gym_id: string,
  caps: Awaited<ReturnType<typeof getDbCapabilities>>,
) {
  const [gym] = caps.hasGymProfileCols
    ? await db.select().from(gyms).where(eq(gyms.gym_id, gym_id))
    : (
        await db
          .select({
            gym_id: gyms.gym_id,
            name: gyms.name,
            phone: gyms.phone,
            reminder: gyms.reminder,
          })
          .from(gyms)
          .where(eq(gyms.gym_id, gym_id))
      ).map((g) => ({
        ...g,
        owner_name: "",
        owner_phone: "",
        address: "",
      }));
  check(gym, "Gym not found.");

  const [allPlans, allTenures, allMembers, allPayments, formRows, authUser] =
    await Promise.all([
      db
        .select()
        .from(plans)
        .where(eq(plans.gym_id, gym_id))
        .orderBy(asc(plans.duration_days)),
      caps.hasTenuresTable
        ? db
            .select()
            .from(planTenures)
            .where(eq(planTenures.gym_id, gym_id))
            .orderBy(asc(planTenures.months))
        : Promise.resolve([]),
      db
        .select()
        .from(members)
        .where(and(eq(members.gym_id, gym_id), eq(members.deleted, false)))
        .orderBy(asc(members.name)),
      db
        .select()
        .from(payments)
        .where(eq(payments.gym_id, gym_id))
        .orderBy(desc(payments.paid_on)),
      caps.hasFormTable
        ? db
            .select()
            .from(registrationForms)
            .where(eq(registrationForms.gym_id, gym_id))
        : Promise.resolve([]),
      (async () => {
        try {
          const r = await db.execute<AuthUserRow>(
            sql`select id, email, email_confirmed_at, created_at, last_sign_in_at from auth.users where id = ${gym_id}`,
          );
          return r.rows[0] || null;
        } catch {
          return null;
        }
      })(),
    ]);

  const tenuresByPlan = new Map<
    string,
    { months: number; duration_days: number; price: number }[]
  >();
  for (const t of allTenures) {
    const list = tenuresByPlan.get(t.plan_id) || [];
    list.push({
      months: t.months,
      duration_days: t.duration_days,
      price: t.price,
    });
    tenuresByPlan.set(t.plan_id, list);
  }

  return {
    gym,
    owner: authUser
      ? {
          email: authUser.email || "",
          confirmed: Boolean(authUser.email_confirmed_at),
          created_at: authUser.created_at,
          last_sign_in_at: authUser.last_sign_in_at,
        }
      : null,
    plans: allPlans.map((p) => ({
      ...p,
      tenures: tenuresByPlan.get(p.id),
    })),
    members: allMembers,
    payments: allPayments,
    form: formRows[0] || null,
    formReady: caps.hasFormTable,
    tenuresReady: caps.hasTenuresTable,
  };
}

async function loadOverview(
  caps: Awaited<ReturnType<typeof getDbCapabilities>>,
  now: string,
) {
  const monthPrefix = now.slice(0, 7);
  const [allGyms, allMembers, allPayments, allPlans, allForms, authUsers] =
    await Promise.all([
      caps.hasGymProfileCols
        ? db.select().from(gyms).orderBy(asc(gyms.name))
        : db
            .select({
              gym_id: gyms.gym_id,
              name: gyms.name,
              phone: gyms.phone,
              reminder: gyms.reminder,
            })
            .from(gyms)
            .orderBy(asc(gyms.name))
            .then((rows) =>
              rows.map((g) => ({
                ...g,
                owner_name: "",
                owner_phone: "",
                address: "",
              })),
            ),
      db
        .select({
          gym_id: members.gym_id,
          end_date: members.end_date,
        })
        .from(members)
        .where(eq(members.deleted, false)),
      db
        .select({
          gym_id: payments.gym_id,
          amount: payments.amount,
          paid_on: payments.paid_on,
        })
        .from(payments),
      db.select({ gym_id: plans.gym_id }).from(plans),
      caps.hasFormTable
        ? db
            .select({
              gym_id: registrationForms.gym_id,
              slug: registrationForms.slug,
              enabled: registrationForms.enabled,
            })
            .from(registrationForms)
        : Promise.resolve([]),
      fetchAuthUsersMap(),
    ]);

  const nowMs = Date.parse(now);
  const memberStats = new Map<
    string,
    { total: number; active: number; expiring: number; expired: number }
  >();
  let totalMembers = 0,
    activeMembers = 0,
    expiringMembers = 0,
    expiredMembers = 0;

  for (const m of allMembers) {
    const s = memberStats.get(m.gym_id) || {
      total: 0,
      active: 0,
      expiring: 0,
      expired: 0,
    };
    const d = (Date.parse(m.end_date) - nowMs) / 86400000;
    s.total++;
    totalMembers++;
    if (d < 0) {
      s.expired++;
      expiredMembers++;
    } else if (d <= 7) {
      s.expiring++;
      expiringMembers++;
    } else {
      s.active++;
      activeMembers++;
    }
    memberStats.set(m.gym_id, s);
  }

  const revenueStats = new Map<string, { total: number; month: number }>();
  let totalRevenue = 0,
    monthRevenue = 0;
  for (const p of allPayments) {
    const r = revenueStats.get(p.gym_id) || { total: 0, month: 0 };
    const amt = Number(p.amount) || 0;
    r.total += amt;
    totalRevenue += amt;
    if (p.paid_on.startsWith(monthPrefix)) {
      r.month += amt;
      monthRevenue += amt;
    }
    revenueStats.set(p.gym_id, r);
  }

  const planCounts = new Map<string, number>();
  for (const p of allPlans) {
    planCounts.set(p.gym_id, (planCounts.get(p.gym_id) || 0) + 1);
  }

  const formByGym = new Map<string, { slug: string; enabled: boolean }>();
  for (const f of allForms) {
    formByGym.set(f.gym_id, { slug: f.slug, enabled: f.enabled });
  }

  const gymSummaries = allGyms.map((g) => {
    const u = authUsers.get(g.gym_id);
    const ms = memberStats.get(g.gym_id) || {
      total: 0,
      active: 0,
      expiring: 0,
      expired: 0,
    };
    const rs = revenueStats.get(g.gym_id) || { total: 0, month: 0 };
    return {
      ...g,
      email: u?.email || "",
      email_confirmed: u ? Boolean(u.email_confirmed_at) : null,
      created_at: u?.created_at || null,
      last_sign_in_at: u?.last_sign_in_at || null,
      members: ms,
      revenue: rs,
      plans_count: planCounts.get(g.gym_id) || 0,
      form: formByGym.get(g.gym_id) || null,
    };
  });

  return {
    totals: {
      gyms: allGyms.length,
      members: totalMembers,
      active_members: activeMembers,
      expiring_members: expiringMembers,
      expired_members: expiredMembers,
      revenue_total: totalRevenue,
      revenue_month: monthRevenue,
      unconfirmed_gyms: gymSummaries.filter((g) => g.email_confirmed === false)
        .length,
    },
    gyms: gymSummaries,
    now,
    authReadable: authUsers.size > 0 || allGyms.length === 0,
  };
}

export async function POST(req: Request) {
  const fail = (error: string, status = 400) =>
    Response.json({ error }, { status });

  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("sec-fetch-site") === "cross-site"
  ) {
    return fail("Request blocked", 403);
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    return fail(
      "Admin panel requires Supabase Auth environment variables.",
      503,
    );
  }

  const adminEmails = getAdminEmails();
  if (!adminEmails.length) {
    return fail(
      "Admin access is not configured. Add ADMIN_EMAILS=your-email@example.com to .env.local and Vercel environment variables.",
      403,
    );
  }

  const token = req.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!token) return fail("Sign in to continue.", 401);

  const sb = createClient(url, key, { auth: { persistSession: false } });
  const { data: userData, error: userErr } = await sb.auth.getUser(token);
  const user = userData?.user;
  if (userErr || !user) {
    return fail("Session expired. Sign in again.", 401);
  }

  const userEmail = (user.email || "").trim().toLowerCase();
  if (!userEmail || !user.email_confirmed_at || !adminEmails.includes(userEmail)) {
    return fail("Access denied. This account is not an admin.", 403);
  }

  try {
    const b: Record<string, string> = await req.json();
    const action = b.action || "overview";
    if (action === "check") {
      return Response.json({ admin: true, admin_email: userEmail });
    }
    const now = today();
    const str = (k: string) => String(b[k] || "").trim();
    const caps = await getDbCapabilities();

    if (action === "overview") {
      const overview = await loadOverview(caps, now);
      return Response.json({ ...overview, admin_email: userEmail });
    }

    const gym_id = str("gym_id");
    check(UUID_RE.test(gym_id), "Invalid gym selected.");

    if (action === "gym_detail") {
      const detail = await loadGymDetail(gym_id, caps);
      return Response.json({ ...detail, admin_email: userEmail });
    }

    if (action === "confirm_email") {
      const res = await db.execute<{ id: string; email: string }>(
        sql`update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where id = ${gym_id} returning id, email`,
      );
      check(res.rows.length > 0, "User account not found.");
      const overview = await loadOverview(caps, now);
      return Response.json({ ...overview, admin_email: userEmail });
    }

    if (action === "update_gym") {
      const name = str("name");
      const phone = str("phone");
      const owner_name = str("owner_name");
      const owner_phone = str("owner_phone");
      const address = str("address");
      const reminder = str("reminder");
      check(
        name &&
          (!phone || /^\d{10}$/.test(phone)) &&
          (!owner_phone || /^\d{10}$/.test(owner_phone)) &&
          reminder,
        "Enter a gym name, reminder, and valid 10-digit phone numbers if provided.",
      );
      await db
        .update(gyms)
        .set(
          caps.hasGymProfileCols
            ? { name, phone, owner_name, owner_phone, address, reminder }
            : { name, phone, reminder },
        )
        .where(eq(gyms.gym_id, gym_id));
      const detail = await loadGymDetail(gym_id, caps);
      return Response.json({ ...detail, admin_email: userEmail });
    }

    if (action === "toggle_form") {
      check(caps.hasFormTable, "Registration forms table is not set up.");
      const enabled = b.enabled === "true";
      const updated = await db
        .update(registrationForms)
        .set({ enabled, updated_at: new Date() })
        .where(eq(registrationForms.gym_id, gym_id))
        .returning({ gym_id: registrationForms.gym_id });
      check(updated.length > 0, "This gym has no registration form yet.");
      const detail = await loadGymDetail(gym_id, caps);
      return Response.json({ ...detail, admin_email: userEmail });
    }

    if (action === "save_plan") {
      const name = str("name");
      check(name, "Enter a plan name.");
      let parsedTenures: {
        months: number;
        duration_days: number;
        price: number;
      }[] = [];
      if (b.tenures) {
        try {
          const raw = JSON.parse(b.tenures);
          check(
            Array.isArray(raw) && raw.length > 0,
            "Add at least one tenure option.",
          );
          parsedTenures = raw.map((t: Record<string, unknown>) => ({
            months: Number(t.months),
            duration_days: Number(t.duration_days),
            price: Number(t.price),
          }));
        } catch (e) {
          if (e instanceof Invalid) throw e;
          check(false, "Invalid plan tenure data.");
        }
      } else {
        parsedTenures = [
          {
            months: monthsForDays(+b.duration_days),
            duration_days: +b.duration_days,
            price: +b.price,
          },
        ];
      }
      const seenMonths = new Set<number>();
      for (const t of parsedTenures) {
        check(
          Number.isInteger(t.months) && t.months >= 1 && t.months <= 120,
          "Tenure months must be between 1 and 120.",
        );
        check(!seenMonths.has(t.months), "Duplicate tenure months in plan.");
        seenMonths.add(t.months);
        check(
          Number.isFinite(t.price) &&
            t.price >= 0 &&
            Number.isInteger(t.duration_days) &&
            t.duration_days > 0 &&
            t.duration_days <= 36500,
          "Check the price and duration for each tenure.",
        );
      }
      parsedTenures.sort((x, y) => x.months - y.months);
      if (parsedTenures.length > 1) {
        check(
          caps.hasTenuresTable,
          "Run supabase-plan-tenures.sql first to save multiple tenures per plan.",
        );
      }
      const base = parsedTenures[0];
      await db.transaction(async (tx) => {
        let planId = str("id");
        if (planId) {
          check(UUID_RE.test(planId), "Invalid plan ID.");
          const updated = await tx
            .update(plans)
            .set({ name, price: base.price, duration_days: base.duration_days })
            .where(and(eq(plans.gym_id, gym_id), eq(plans.id, planId)))
            .returning({ id: plans.id });
          check(updated.length > 0, "Plan not found.");
        } else {
          const [inserted] = await tx
            .insert(plans)
            .values({
              gym_id,
              name,
              price: base.price,
              duration_days: base.duration_days,
            })
            .returning({ id: plans.id });
          planId = inserted.id;
        }
        if (caps.hasTenuresTable) {
          await tx
            .delete(planTenures)
            .where(
              and(
                eq(planTenures.gym_id, gym_id),
                eq(planTenures.plan_id, planId),
              ),
            );
          await tx.insert(planTenures).values(
            parsedTenures.map((t) => ({
              gym_id,
              plan_id: planId,
              months: t.months,
              duration_days: t.duration_days,
              price: t.price,
            })),
          );
        }
      });
      const detail = await loadGymDetail(gym_id, caps);
      return Response.json({ ...detail, admin_email: userEmail });
    }

    if (
      ["save_member", "delete_member", "renew_member", "record_payment"].includes(
        action,
      )
    ) {
      const id = str("id");
      const name = str("name");
      const phone = str("phone");
      await db.transaction(async (tx) => {
        const [m] = id
          ? await tx
              .select()
              .from(members)
              .where(
                and(
                  eq(members.gym_id, gym_id),
                  eq(members.id, id),
                  eq(members.deleted, false),
                ),
              )
          : [];
        check(
          m || (!id && action === "save_member"),
          "Choose an existing member.",
        );

        const planId = str("plan");
        const [plan] = planId
          ? await tx
              .select()
              .from(plans)
              .where(and(eq(plans.gym_id, gym_id), eq(plans.id, planId)))
          : [];

        if (action === "delete_member") {
          await tx
            .update(members)
            .set({
              deleted: true,
              email: null,
              dob: null,
              address: null,
              emergency: null,
              health: null,
              gender: null,
              phone: "0000000000",
              name: "Deleted member",
            })
            .where(and(eq(members.gym_id, gym_id), eq(members.id, m.id)));
          return;
        }

        if (action === "save_member") {
          check(
            name && /^\d{10}$/.test(phone),
            "Enter a name and a 10-digit phone number.",
          );
          check(
            plan && b.start_date && b.end_date >= b.start_date,
            "Select a plan and check membership dates.",
          );
          const data = {
            gym_id,
            name,
            phone,
            plan: plan.id,
            start_date: b.start_date,
            end_date: b.end_date,
            email: str("email"),
            dob: b.dob || null,
            address: str("address"),
            health: str("health"),
            emergency: str("emergency"),
            gender: str("gender"),
          };
          if (m) {
            await tx
              .update(members)
              .set(data)
              .where(and(eq(members.gym_id, gym_id), eq(members.id, m.id)));
          } else {
            const [created] = await tx
              .insert(members)
              .values({ ...data, joined: b.start_date })
              .returning();
            if (b.amount) {
              check(
                +b.amount > 0 && modes.includes(b.mode),
                "Check payment amount and mode.",
              );
              await tx.insert(payments).values({
                gym_id,
                member: created.id,
                amount: +b.amount,
                mode: b.mode,
                paid_on: now,
                note: `New membership · ${plan.name}`,
              });
            }
          }
          return;
        }

        if (action === "renew_member") {
          check(
            plan && m.end_date === b.previous,
            "Membership changed. Refresh and try again.",
          );
          const start_date = m.end_date >= now ? m.end_date : now;
          const end_date = b.end_date || add(start_date, plan.duration_days);
          check(
            end_date > start_date,
            "Choose an end date after the renewal starts.",
          );
          await tx
            .update(members)
            .set({ start_date, end_date, plan: plan.id })
            .where(and(eq(members.gym_id, gym_id), eq(members.id, m.id)));
        }

        if (action === "renew_member" || action === "record_payment") {
          const paid_on = action === "renew_member" ? now : b.paid_on;
          if (action === "record_payment" && planId) {
            check(plan, "Selected plan not found.");
          }
          check(
            +b.amount > 0 &&
              modes.includes(b.mode) &&
              paid_on &&
              paid_on <= now,
            "Check payment amount, mode and date.",
          );
          const tenureLabel =
            plan && b.tenure_months && Number(b.tenure_months) > 0
              ? ` (${Number(b.tenure_months)} ${Number(b.tenure_months) === 1 ? "month" : "months"})`
              : "";
          await tx.insert(payments).values({
            gym_id,
            member: m.id,
            amount: +b.amount,
            mode: b.mode,
            paid_on,
            note:
              str("note") ||
              (action === "renew_member"
                ? `Renewal · ${plan?.name}`
                : plan
                  ? `Payment · ${plan.name}${tenureLabel}`
                  : ""),
            sample: m.sample,
          });
        }
      });
      const detail = await loadGymDetail(gym_id, caps);
      return Response.json({ ...detail, admin_email: userEmail });
    }

    if (action === "delete_payment") {
      const id = str("id");
      check(UUID_RE.test(id), "Invalid payment ID.");
      const deleted = await db
        .delete(payments)
        .where(and(eq(payments.gym_id, gym_id), eq(payments.id, id)))
        .returning({ id: payments.id });
      check(deleted.length > 0, "Payment not found.");
      const detail = await loadGymDetail(gym_id, caps);
      return Response.json({ ...detail, admin_email: userEmail });
    }

    if (action === "delete_gym") {
      const [gym] = await db
        .select({ gym_id: gyms.gym_id, name: gyms.name })
        .from(gyms)
        .where(eq(gyms.gym_id, gym_id));
      check(gym, "Gym not found.");
      check(
        str("confirm_name") === gym.name,
        "Type the exact gym name to confirm deletion.",
      );
      await db.transaction(async (tx) => {
        await tx.delete(payments).where(eq(payments.gym_id, gym_id));
        await tx.delete(members).where(eq(members.gym_id, gym_id));
        if (caps.hasTenuresTable) {
          await tx.delete(planTenures).where(eq(planTenures.gym_id, gym_id));
        }
        await tx.delete(plans).where(eq(plans.gym_id, gym_id));
        if (caps.hasFormTable) {
          await tx
            .delete(registrationForms)
            .where(eq(registrationForms.gym_id, gym_id));
        }
        await tx.delete(gyms).where(eq(gyms.gym_id, gym_id));
      });
      const overview = await loadOverview(caps, now);
      return Response.json({ ...overview, admin_email: userEmail });
    }

    return fail("Unknown admin action.", 400);
  } catch (e) {
    if (e instanceof Invalid) return fail(e.message);
    const err = e as {
      code?: string;
      cause?: { code?: string };
      message?: string;
    };
    console.error("Admin API error", err.cause?.code || err.code, err.message);
    return fail("Admin request failed. Check server logs for details.", 500);
  }
}
