import type { Metadata } from "next";
import { db } from "@/db";
import { gyms, plans, planTenures, registrationForms } from "@/db/schema";
import { asc, eq, sql } from "drizzle-orm";
import JoinForm from "./join-form";

export const dynamic = "force-dynamic";

async function loadPublicForm(rawSlug: string) {
  const slug = rawSlug.trim().toLowerCase();
  const hasTable = Boolean(
    (
      await db.execute<{ t: string | null }>(
        sql`select to_regclass('public.registration_forms') as t`,
      )
    ).rows[0]?.t,
  );
  if (!hasTable) return { status: "missing" as const };
  const [form] = await db
    .select()
    .from(registrationForms)
    .where(eq(registrationForms.slug, slug));
  if (!form) return { status: "missing" as const };
  const [gym] = await db
    .select({ name: gyms.name, phone: gyms.phone })
    .from(gyms)
    .where(eq(gyms.gym_id, form.gym_id));
  if (!gym) return { status: "missing" as const };
  if (!form.enabled) return { status: "paused" as const, gym };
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
  return {
    status: "ok" as const,
    gym,
    form: {
      slug: form.slug,
      heading: form.heading,
      subheading: form.subheading,
      notes_label: form.notes_label,
      notes_placeholder: form.notes_placeholder,
      submit_label: form.submit_label,
      success_message: form.success_message,
      require_email: form.require_email,
      require_dob: form.require_dob,
    },
    plans: planList.map((p) => ({
      ...p,
      tenures: tenuresByPlan.get(p.id),
    })),
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  try {
    const { slug } = await params;
    const data = await loadPublicForm(slug);
    if (data.status === "ok" || data.status === "paused") {
      return {
        title: `Join ${data.gym.name}`,
        description: `Start your membership at ${data.gym.name}.`,
      };
    }
  } catch {
    // fallback title below
  }
  return {
    title: "Registration Form — RepGrid",
  };
}

export default async function JoinPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let data: Awaited<ReturnType<typeof loadPublicForm>>;
  try {
    data = await loadPublicForm(slug);
  } catch {
    return (
      <main className="joinPage">
        <div className="joinTopStrip" />
        <header className="joinHero">
          <div className="joinWrap joinHeroTop">
            <img
              src="/repgrid-logo.png"
              alt="RepGrid"
              className="brand-logo"
            />
          </div>
          <div className="joinWrap joinHeroBody">
            <h1>Registration temporarily unavailable</h1>
            <p className="joinLead">
              We could not load this form right now. Please try again in a
              moment or contact your gym front desk.
            </p>
          </div>
        </header>
      </main>
    );
  }

  if (data.status === "missing") {
    return (
      <main className="joinPage">
        <div className="joinTopStrip" />
        <header className="joinHero">
          <div className="joinWrap joinHeroTop">
            <img
              src="/repgrid-logo.png"
              alt="RepGrid"
              className="brand-logo"
            />
          </div>
          <div className="joinWrap joinHeroBody">
            <span className="joinEyebrow">Link not found</span>
            <h1>Form unavailable</h1>
            <p className="joinLead">
              This registration link doesn&apos;t exist or may have changed. Ask
              your gym for the latest signup link.
            </p>
          </div>
        </header>
      </main>
    );
  }

  if (data.status === "paused") {
    return (
      <main className="joinPage">
        <div className="joinTopStrip" />
        <header className="joinHero">
          <div className="joinWrap joinHeroTop">
            <span className="joinGymMark">{data.gym.name}</span>
            <img
              src="/repgrid-logo.png"
              alt="RepGrid"
              className="brand-logo"
            />
          </div>
          <div className="joinWrap joinHeroBody">
            <span className="joinEyebrow">Registrations paused</span>
            <h1>Join {data.gym.name}</h1>
            <p className="joinLead">
              Online registrations are paused for now.
              {data.gym.phone
                ? ` Reach out to the front desk at ${data.gym.phone}.`
                : " Please visit the front desk to enroll."}
            </p>
          </div>
        </header>
      </main>
    );
  }

  return <JoinForm gym={data.gym} form={data.form} plans={data.plans} />;
}
