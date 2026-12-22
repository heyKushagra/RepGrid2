import { db } from "@/db";
import { sql } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
export const preview =
  !process.env.VERCEL &&
  !process.env.NEXT_PUBLIC_SUPABASE_URL &&
  /^(localhost|127\.0\.0\.1)$/.test(
    new URL(process.env.DATABASE_URL || "http://invalid").hostname,
  );
let ready: Promise<void> | undefined;
async function init() {
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(319221)`);
    if (
      (await tx.execute(sql`select to_regclass('auth.preview_sessions') as t`))
        .rows[0].t
    )
      return;
    await tx.execute(
      sql.raw(
        `do $$ begin if not exists(select from pg_roles where rolname='authenticated') then create role authenticated; end if; if not exists(select from pg_roles where rolname='anon') then create role anon; end if; end $$;
 create schema auth; create table auth.users(id uuid primary key,email text unique,secret text,raw_user_meta_data jsonb);
 create table auth.preview_sessions(token uuid primary key,owner uuid references auth.users,expires timestamptz default now()+interval '30 days');
 create function auth.uid() returns uuid stable language sql as $$select (current_setting('request.jwt.claims',true)::jsonb->>'sub')::uuid$$;grant usage on schema auth,public to authenticated;` +
          readFileSync("supabase.sql", "utf8").replace(
            /^begin;|commit;\s*$/g,
            "",
          ),
      ),
    );
  });
}
export async function localUser(action: string, b: Record<string, string>) {
  if (!preview) throw Error("Preview unavailable");
  await (ready ??= init());
  const jar = await cookies(),
    key = "repgrid-preview",
    token = jar.get(key)?.value;
  const embedded = (await headers()).get("x-forwarded-proto") === "https";
  const opts = {
    httpOnly: true,
    secure: embedded,
    partitioned: embedded,
    sameSite: embedded ? ("none" as const) : ("lax" as const),
  };
  if (action === "logout") {
    if (token)
      await db.execute(
        sql`delete from auth.preview_sessions where token=${token}`,
      );
    jar.set(key, "out", opts);
    return null;
  }
  if (token === "out" && action === "read") return null;
  if (token && !["login", "signup", "demo"].includes(action)) {
    const u = (
      await db.execute<{ id: string; email: string }>(
        sql`select id,email from auth.users join auth.preview_sessions on owner=id where token=${token} and expires>now()`,
      )
    ).rows[0];
    return u || null;
  }
  const demo = action === "demo" || (!token && action === "read");
  if (!demo && !["login", "signup"].includes(action)) return null;
  let id: string = randomUUID();
  const email = demo ? "Demo account" : b.email?.trim().toLowerCase();
  if (!demo && (!email?.includes("@") || !b.password || b.password.length < 8))
    return null;
  if (action === "login") {
    const user = (
      await db.execute<{ id: string; secret: string }>(
        sql`select id,secret from auth.users where email=${email}`,
      )
    ).rows[0];
    if (
      !user ||
      !timingSafeEqual(
        Buffer.from(user.secret, "hex"),
        scryptSync(b.password, user.id, 32),
      )
    )
      return null;
    id = user.id;
  } else {
    const cleanNum = (raw?: string) => {
      let d = (raw || "").replace(/\D/g, "");
      if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
      if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
      return d;
    };
    const gymPhone = cleanNum(b.phone);
    const ownerPhone = cleanNum(b.owner_phone);
    if (
      !demo &&
      (!b.name?.trim() ||
        !/^\d{10}$/.test(gymPhone) ||
        !b.owner_name?.trim() ||
        !/^\d{10}$/.test(ownerPhone) ||
        !b.address?.trim())
    )
      return null;
    const meta = JSON.stringify(
      demo
        ? { gym_name: "Iron House Gym" }
        : {
            gym_name: b.name.trim(),
            phone: gymPhone,
            owner_name: b.owner_name.trim(),
            owner_phone: ownerPhone,
            address: b.address.trim(),
          },
    );
    await db.execute(
      sql`insert into auth.users values(${id},${demo ? null : email},${demo ? null : scryptSync(b.password, id, 32).toString("hex")},${meta}::jsonb)`,
    );
  }
  const t = randomUUID();
  await db.execute(
    sql`insert into auth.preview_sessions(token,owner) values(${t},${id})`,
  );
  jar.set(key, t, { ...opts, maxAge: 2592000 });
  return { id, email: demo ? "Demo account" : email, demo };
}
