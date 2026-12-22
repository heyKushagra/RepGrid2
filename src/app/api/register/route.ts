import { db } from "@/db";
import { gyms, members, payments, plans, planTenures, registrationForms } from "@/db/schema";
import { localUser, preview } from "@/db/preview";
import { sample } from "@/db/sample";
import { add, today, modes, slugifyGymName, monthsForDays } from "@/app/model";
import { and, eq, ne, sql, desc, asc, inArray } from "drizzle-orm";
import { createClient } from "@supabase/supabase-js";
class Invalid extends Error {}
function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Invalid(message);
}
export async function POST(req: Request) {
  const fail = (error: string, status = 400) =>
    Response.json({ error }, { status });
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail("Request blocked", 403);
  try {
    const b: Record<string, string> = await req.json();
    const a = b.action;
    let user: { id: string; email?: string | null; demo?: boolean } | null;
    if (preview) {
      user = await localUser(a, b);
      if (a === "logout") return Response.json({});
    } else {
      const token = req.headers.get("authorization")?.replace(/^Bearer /, "");
      if (!token) return fail("Sign in to continue.", 401);
      const sb = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
        { auth: { persistSession: false } },
      );
      user = (await sb.auth.getUser(token)).data.user;
    }
    if (!user)
      return fail("Check your email and password and sign in again.", 401);
    if (b.expected && b.expected !== user.id)
      return fail("Account changed. Reload before continuing.", 409);
    const gym_id = user.id,
      now = today();
    const str = (k: string) => String(b[k] || "").trim();
    const name = str("name"),
      phone = str("phone");
    const result = await db.transaction(async (tx) => {
      await tx.execute(sql`set local role authenticated`);
      await tx.execute(
        sql`select set_config('request.jwt.claims',${JSON.stringify({ sub: gym_id, role: "authenticated" })},true)`,
      );
      const hasGymProfileCols =
        (
          await tx.execute<{ c: string }>(
            sql`select column_name as c from information_schema.columns where table_schema='public' and table_name='gyms' and column_name='owner_name'`,
          )
        ).rows.length > 0;
      const [gym] = hasGymProfileCols
        ? await tx
            .select()
            .from(gyms)
            .where(eq(gyms.gym_id, gym_id))
            .for("update")
        : (
            await tx
              .select({
                gym_id: gyms.gym_id,
                name: gyms.name,
                phone: gyms.phone,
                reminder: gyms.reminder,
              })
              .from(gyms)
              .where(eq(gyms.gym_id, gym_id))
              .for("update")
          ).map((g) => ({
            ...g,
            owner_name: "",
            owner_phone: "",
            address: "",
          }));
      check(gym, "Gym not found. Check signup settings.");
      const planList = await tx
        .select()
        .from(plans)
        .orderBy(asc(plans.duration_days));
      const hasTenuresTable = Boolean(
        (
          await tx.execute<{ t: string | null }>(
            sql`select to_regclass('public.plan_tenures') as t`,
          )
        ).rows[0]?.t,
      );
      if (user.demo || a === "load") {
        check(
          !planList.some((p) => p.sample),
          "Sample data is already loaded.",
        );
        const d = sample(gym_id);
        await tx.insert(plans).values(d.plans);
        await tx.insert(members).values(d.members);
        await tx.insert(payments).values(d.payments);
      } else if (a === "clear") {
        await tx.delete(payments).where(eq(payments.sample, true));
        await tx.delete(members).where(eq(members.sample, true));
        const used = (await tx.select().from(members)).map((m) => m.plan);
        if (used.length)
          await tx
            .update(plans)
            .set({ sample: false })
            .where(inArray(plans.id, used));
        await tx.delete(plans).where(eq(plans.sample, true));
      } else if (a === "settings") {
        const owner_name = str("owner_name");
        const owner_phone = str("owner_phone");
        const address = str("address");
        check(
          name &&
            (!phone || /^\d{10}$/.test(phone)) &&
            (!owner_phone || /^\d{10}$/.test(owner_phone)) &&
            str("reminder"),
          "Enter your gym name, reminder and valid 10-digit phone numbers if provided.",
        );
        await tx
          .update(gyms)
          .set(
            hasGymProfileCols
              ? {
                  name,
                  phone,
                  owner_name,
                  owner_phone,
                  address,
                  reminder: str("reminder"),
                }
              : { name, phone, reminder: str("reminder") },
          )
          .where(eq(gyms.gym_id, gym_id));
      } else if (a === "plan") {
        let parsedTenures: {
          months: number;
          duration_days: number;
          price: number;
        }[] = [];
        if (b.tenures) {
          try {
            const raw = JSON.parse(b.tenures);
            check(Array.isArray(raw) && raw.length > 0, "Add at least one tenure option.");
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
            hasTenuresTable,
            "Run supabase-plan-tenures.sql in Supabase SQL Editor first to save multiple tenures per plan.",
          );
        }
        const base = parsedTenures[0];
        const data = {
          gym_id,
          name,
          price: base.price,
          duration_days: base.duration_days,
        };
        check(name, "Enter a plan name.");
        let planId = b.id;
        if (planId) {
          await tx.update(plans).set(data).where(eq(plans.id, planId));
        } else {
          const [inserted] = await tx.insert(plans).values(data).returning();
          planId = inserted.id;
        }
        if (hasTenuresTable) {
          await tx
            .delete(planTenures)
            .where(and(eq(planTenures.gym_id, gym_id), eq(planTenures.plan_id, planId)));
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
      } else if (["member", "delete", "renew", "payment"].includes(a)) {
        const [m] = b.id
          ? await tx
              .select()
              .from(members)
              .where(and(eq(members.id, b.id), eq(members.deleted, false)))
          : [];
        check(m || (!b.id && a === "member"), "Choose an existing member.");
        const plan = planList.find((p) => p.id === b.plan);
        if (a === "delete")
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
            .where(eq(members.id, m.id));
        if (a === "member") {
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
          if (m) await tx.update(members).set(data).where(eq(members.id, m.id));
          else {
            const [created] = await tx
              .insert(members)
              .values({ ...data, joined: b.start_date })
              .returning();
            if (b.amount) {
              check(
                +b.amount > 0 && modes.includes(b.mode),
                "Check payment amount and mode.",
              );
              await tx
                .insert(payments)
                .values({
                  gym_id,
                  member: created.id,
                  amount: +b.amount,
                  mode: b.mode,
                  paid_on: now,
                  note: `New membership · ${plan.name}`,
                });
            }
          }
        }
        if (a === "renew") {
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
            .where(eq(members.id, m.id));
        }
        if (a === "renew" || a === "payment") {
          const paid_on = a === "renew" ? now : b.paid_on;
          if (a === "payment" && str("plan")) {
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
          await tx
            .insert(payments)
            .values({
              gym_id,
              member: m.id,
              amount: +b.amount,
              mode: b.mode,
              paid_on,
              note:
                str("note") ||
                (a === "renew"
                  ? `Renewal · ${plan?.name}`
                  : plan
                    ? `Payment · ${plan.name}${tenureLabel}`
                    : ""),
              sample: m.sample,
            });
        }
      }
      const hasFormTable = Boolean(
        (
          await tx.execute<{ t: string | null }>(
            sql`select to_regclass('public.registration_forms') as t`,
          )
        ).rows[0]?.t,
      );
      if (a === "form") {
        check(
          hasFormTable,
          "Run supabase-registration-form.sql in Supabase SQL Editor first to enable registration forms.",
        );
        const requestedSlug = str("slug")
          ? slugifyGymName(str("slug"))
          : slugifyGymName(gym.name);
        const autoSuffix = !str("slug");
        let slug = requestedSlug;
        const heading = str("heading") || "Start the membership";
        const subheading =
          str("subheading") ||
          "Fill in your details below and we'll get your membership activated at the front desk.";
        const notes_label = str("notes_label") || "Notes";
        const notes_placeholder =
          str("notes_placeholder") ||
          "Fitness goals, preferred timing, or injuries (optional)";
        const submit_label = str("submit_label") || "Start membership";
        const success_message =
          str("success_message") ||
          "You're registered! Visit the front desk to complete payment and start training.";
        const require_email = b.require_email === "true";
        const require_dob = b.require_dob === "true";
        const enabled = b.enabled !== "false";
        check(
          /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) &&
            slug.length >= 2 &&
            slug.length <= 80,
          "Use letters, numbers and hyphens for the form link.",
        );
        const existingTaken = async (candidate: string) =>
          (
            await db
              .select({ gym_id: registrationForms.gym_id })
              .from(registrationForms)
              .where(
                and(
                  eq(registrationForms.slug, candidate),
                  ne(registrationForms.gym_id, gym_id),
                ),
              )
          ).length > 0;
        if (await existingTaken(slug)) {
          if (!autoSuffix) {
            check(
              false,
              "That form link is already used by another gym. Choose a slightly different link.",
            );
          }
          let n = 2;
          while (n < 100 && (await existingTaken(`${requestedSlug}-${n}`))) n++;
          slug =
            n < 100
              ? `${requestedSlug}-${n}`
              : `${requestedSlug}-${gym_id.slice(0, 6)}`;
        }
        await tx
          .insert(registrationForms)
          .values({
            gym_id,
            slug,
            heading,
            subheading,
            notes_label,
            notes_placeholder,
            submit_label,
            success_message,
            require_email,
            require_dob,
            enabled,
            updated_at: new Date(),
          })
          .onConflictDoUpdate({
            target: registrationForms.gym_id,
            set: {
              slug,
              heading,
              subheading,
              notes_label,
              notes_placeholder,
              submit_label,
              success_message,
              require_email,
              require_dob,
              enabled,
              updated_at: new Date(),
            },
          });
      }
      const [form] = hasFormTable
        ? await tx
            .select()
            .from(registrationForms)
            .where(eq(registrationForms.gym_id, gym_id))
        : [];
      const allPlans = await tx
        .select()
        .from(plans)
        .orderBy(asc(plans.duration_days));
      const allTenures = hasTenuresTable
        ? await tx
            .select()
            .from(planTenures)
            .orderBy(asc(planTenures.months))
        : [];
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
      const gymRow = hasGymProfileCols
        ? (await tx.select().from(gyms))[0]
        : (
            await tx
              .select({
                gym_id: gyms.gym_id,
                name: gyms.name,
                phone: gyms.phone,
                reminder: gyms.reminder,
              })
              .from(gyms)
          ).map((g) => ({
            ...g,
            owner_name: "",
            owner_phone: "",
            address: "",
          }))[0];
      return {
        gym: gymRow,
        plans: allPlans.map((p) => ({
          ...p,
          tenures: tenuresByPlan.get(p.id),
        })),
        members: await tx
          .select()
          .from(members)
          .where(eq(members.deleted, false))
          .orderBy(asc(members.name)),
        payments: await tx
          .select()
          .from(payments)
          .orderBy(desc(payments.paid_on)),
        email: user.email || "Demo account",
        form: form || null,
        formReady: hasFormTable,
      };
    });
    return Response.json(result);
  } catch (e) {
    if (e instanceof Invalid) return fail(e.message);
    const err = e as {
      code?: string;
      cause?: { code?: string };
      message?: string;
    };
    const code = err.cause?.code || err.code;
    console.error("Register error", code || (e as Error).name, err.message);
    return fail(
      code === "23505"
        ? "Already registered. Try signing in."
        : "Could not save or load records. Check your details and database connection.",
      500,
    );
  }
}
