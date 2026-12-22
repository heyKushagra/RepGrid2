import { db } from "@/db";
import { gyms, members, plans, planTenures, registrationForms } from "@/db/schema";
import { add, endDateForMonths, today } from "@/app/model";
import { and, asc, eq, sql } from "drizzle-orm";

class Invalid extends Error {}
function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Invalid(message);
}

function cleanPhone(raw: string) {
  let digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits;
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await context.params;
    const normalized = slug.trim().toLowerCase();
    const [form] = await db
      .select({
        gym_id: registrationForms.gym_id,
        slug: registrationForms.slug,
        heading: registrationForms.heading,
        subheading: registrationForms.subheading,
        notes_label: registrationForms.notes_label,
        notes_placeholder: registrationForms.notes_placeholder,
        submit_label: registrationForms.submit_label,
        success_message: registrationForms.success_message,
        require_email: registrationForms.require_email,
        require_dob: registrationForms.require_dob,
        enabled: registrationForms.enabled,
      })
      .from(registrationForms)
      .where(eq(registrationForms.slug, normalized));
    if (!form)
      return Response.json(
        { error: "Registration form not found." },
        { status: 404 },
      );
    if (!form.enabled)
      return Response.json(
        { error: "This registration form is currently paused." },
        { status: 403 },
      );
    const [gym] = await db
      .select({ name: gyms.name, phone: gyms.phone })
      .from(gyms)
      .where(eq(gyms.gym_id, form.gym_id));
    if (!gym)
      return Response.json({ error: "Gym not found." }, { status: 404 });
    const planList = await db
      .select({
        id: plans.id,
        name: plans.name,
        price: plans.price,
        duration_days: plans.duration_days,
      })
      .from(plans)
      .where(eq(plans.gym_id, form.gym_id))
      .orderBy(asc(plans.duration_days));
    const hasTenuresTable = Boolean(
      (
        await db.execute<{ t: string | null }>(
          sql`select to_regclass('public.plan_tenures') as t`,
        )
      ).rows[0]?.t,
    );
    const tenureRows = hasTenuresTable
      ? await db
          .select({
            plan_id: planTenures.plan_id,
            months: planTenures.months,
            duration_days: planTenures.duration_days,
            price: planTenures.price,
          })
          .from(planTenures)
          .where(eq(planTenures.gym_id, form.gym_id))
          .orderBy(asc(planTenures.months))
      : [];
    const tenuresByPlan = new Map<
      string,
      { months: number; duration_days: number; price: number }[]
    >();
    for (const t of tenureRows) {
      const list = tenuresByPlan.get(t.plan_id) || [];
      list.push({
        months: t.months,
        duration_days: t.duration_days,
        price: t.price,
      });
      tenuresByPlan.set(t.plan_id, list);
    }
    const { gym_id: _unused, ...publicForm } = form;
    void _unused;
    return Response.json({
      gym,
      form: publicForm,
      plans: planList.map((p) => ({
        ...p,
        tenures: tenuresByPlan.get(p.id),
      })),
    });
  } catch (e) {
    const err = e as { code?: string; cause?: { code?: string }; message?: string };
    console.error("Join GET error", err.cause?.code || err.code || (e as Error).name, err.message);
    return Response.json(
      { error: "Could not load registration form." },
      { status: 500 },
    );
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const fail = (error: string, status = 400) =>
    Response.json({ error }, { status });
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail("Request blocked.", 403);
  try {
    const { slug } = await context.params;
    const normalized = slug.trim().toLowerCase();
    const b: Record<string, unknown> = await req.json();
    const str = (k: string) => String(b[k] ?? "").trim();

    const [form] = await db
      .select()
      .from(registrationForms)
      .where(eq(registrationForms.slug, normalized));
    if (!form) return fail("Registration form not found.", 404);
    if (!form.enabled)
      return fail(
        "This registration form is currently paused. Please contact the gym front desk.",
        403,
      );

    const name = str("name");
    const phone = cleanPhone(str("phone"));
    const email = str("email");
    const dob = str("dob");
    const gender = str("gender");
    const address = str("address");
    const planId = str("plan");
    const months = Number(b.months);
    const notes = str("notes");
    const now = today();

    check(name.length >= 2 && name.length <= 120, "Enter your full name.");
    check(/^\d{10}$/.test(phone), "Enter a valid 10-digit mobile number.");
    check(
      ["Female", "Male", "Other"].includes(gender),
      "Select your gender.",
    );
    check(
      address.length >= 3 && address.length <= 500,
      "Enter your full address.",
    );
    if (form.require_email || email) {
      check(
        email.length <= 160 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
        "Enter a valid email address.",
      );
    }
    if (form.require_dob || dob) {
      check(
        /^\d{4}-\d{2}-\d{2}$/.test(dob) && dob <= now && dob >= "1900-01-01",
        "Enter a valid date of birth.",
      );
    }
    check(planId, "Select a membership plan.");
    check(
      Number.isInteger(months) && months >= 1 && months <= 36,
      "Choose duration between 1 and 36 months.",
    );
    check(notes.length <= 1000, "Keep notes under 1000 characters.");

    const result = await db.transaction(async (tx) => {
      await tx.execute(sql`set local role authenticated`);
      await tx.execute(
        sql`select set_config('request.jwt.claims',${JSON.stringify({ sub: form.gym_id, role: "authenticated" })},true)`,
      );
      const [gym] = await tx
        .select({ name: gyms.name, phone: gyms.phone })
        .from(gyms)
        .where(eq(gyms.gym_id, form.gym_id));
      check(gym, "Gym not found.");
      const [plan] = await tx
        .select()
        .from(plans)
        .where(eq(plans.id, planId));
      check(plan, "Selected plan is no longer available. Please refresh.");
      const hasTenuresTable = Boolean(
        (
          await tx.execute<{ t: string | null }>(
            sql`select to_regclass('public.plan_tenures') as t`,
          )
        ).rows[0]?.t,
      );
      const [matchingTenure] = hasTenuresTable
        ? await tx
            .select()
            .from(planTenures)
            .where(
              and(
                eq(planTenures.plan_id, plan.id),
                eq(planTenures.months, months),
              ),
            )
        : [];
      const start_date = now;
      const end_date = matchingTenure
        ? add(start_date, matchingTenure.duration_days)
        : endDateForMonths(start_date, plan.duration_days, months);
      await tx.insert(members).values({
        gym_id: form.gym_id,
        name,
        phone,
        email: email || null,
        gender,
        dob: dob || null,
        address,
        health: notes || null,
        plan: plan.id,
        start_date,
        end_date,
        joined: start_date,
        deleted: false,
        sample: false,
      });
      return {
        ok: true,
        gymName: gym.name,
        gymPhone: gym.phone,
        memberName: name,
        planName: plan.name,
        months,
        start_date,
        end_date,
        message: form.success_message,
      };
    });

    return Response.json(result, { status: 201 });
  } catch (e) {
    if (e instanceof Invalid) return fail(e.message);
    const err = e as { code?: string; cause?: { code?: string }; message?: string };
    console.error("Join POST error", err.cause?.code || err.code || (e as Error).name, err.message);
    return fail("Could not submit registration. Please try again.", 500);
  }
}
