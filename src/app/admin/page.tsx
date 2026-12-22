"use client";
import { createClient } from "@supabase/supabase-js";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ExternalLink,
  Layers,
  LogOut,
  PenLine,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  Users,
  Wallet,
  X,
} from "lucide-react";
import {
  add,
  date,
  days,
  defaultDaysForMonths,
  modes,
  money,
  planTenuresOf,
  status,
  today,
  type Member,
  type Payment,
  type Plan,
  type RegistrationForm,
} from "../model";
import { Logo } from "../graphics";
import "./admin.css";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const sb = url && key ? createClient(url, key) : null;

type Fields = Record<string, string>;

type GymRow = {
  gym_id: string;
  name: string;
  phone: string;
  owner_name: string;
  owner_phone: string;
  address: string;
  reminder: string;
  email: string;
  email_confirmed: boolean | null;
  created_at: string | null;
  last_sign_in_at: string | null;
  members: { total: number; active: number; expiring: number; expired: number };
  revenue: { total: number; month: number };
  plans_count: number;
  form: { slug: string; enabled: boolean } | null;
};

type Overview = {
  totals: {
    gyms: number;
    members: number;
    active_members: number;
    expiring_members: number;
    expired_members: number;
    revenue_total: number;
    revenue_month: number;
    unconfirmed_gyms: number;
  };
  gyms: GymRow[];
  now: string;
  authReadable: boolean;
  admin_email: string;
};

type GymDetail = {
  gym: {
    gym_id: string;
    name: string;
    phone: string;
    owner_name: string;
    owner_phone: string;
    address: string;
    reminder: string;
  };
  owner: {
    email: string;
    confirmed: boolean;
    created_at: string | null;
    last_sign_in_at: string | null;
  } | null;
  plans: Plan[];
  members: Member[];
  payments: Payment[];
  form: RegistrationForm | null;
  formReady: boolean;
  tenuresReady: boolean;
  admin_email: string;
};

type ModalState = {
  kind:
    | ""
    | "member"
    | "renew"
    | "payment"
    | "delete_member"
    | "plan"
    | "delete_gym";
  id: string;
};

class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function adminRequest<T>(fields: Fields): Promise<T> {
  const token = (await sb?.auth.getSession())?.data.session?.access_token;
  if (!token) throw new ApiError("Sign in to continue.", 401);
  const res = await fetch("/api/admin", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(fields),
  });
  const json = await res.json();
  if (!res.ok) throw new ApiError(json.error || "Request failed.", res.status);
  return json as T;
}

export default function AdminPage() {
  const [phase, setPhase] = useState<
    "loading" | "login" | "denied" | "ready"
  >(sb ? "loading" : "denied");
  const [adminEmail, setAdminEmail] = useState("");
  const [signedEmail, setSignedEmail] = useState("");
  const [overview, setOverview] = useState<Overview | null>(null);
  const [detail, setDetail] = useState<GymDetail | null>(null);
  const [tab, setTab] = useState(0);
  const [gymSearch, setGymSearch] = useState("");
  const [memberSearch, setMemberSearch] = useState("");
  const [memberStatus, setMemberStatus] = useState("");
  const [modal, setModal] = useState<ModalState>({ kind: "", id: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(
    sb ? "" : "Supabase Auth environment variables are missing.",
  );
  const [modalError, setModalError] = useState("");
  const [notice, setNotice] = useState("");
  const [now] = useState(today);
  const initRef = useRef(false);

  const loadOverview = useCallback(async () => {
    setError("");
    try {
      const d = await adminRequest<Overview>({ action: "overview" });
      setOverview(d);
      setAdminEmail(d.admin_email);
      setPhase("ready");
    } catch (e) {
      const err = e as ApiError;
      if (err.status === 401) {
        setPhase("login");
      } else if (err.status === 403) {
        const session = (await sb?.auth.getSession())?.data.session;
        setSignedEmail(session?.user?.email || "");
        setError(err.message);
        setPhase("denied");
      } else {
        setError(err.message);
        setPhase("ready");
      }
    }
  }, []);

  useEffect(() => {
    if (initRef.current || !sb) return;
    initRef.current = true;
    let active = true;
    async function init() {
      try {
        const d = await adminRequest<Overview>({ action: "overview" });
        if (!active) return;
        setOverview(d);
        setAdminEmail(d.admin_email);
        setPhase("ready");
      } catch (e) {
        if (!active) return;
        const err = e as ApiError;
        if (err.status === 401) {
          setPhase("login");
        } else if (err.status === 403) {
          const session = (await sb?.auth.getSession())?.data.session;
          if (!active) return;
          setSignedEmail(session?.user?.email || "");
          setError(err.message);
          setPhase("denied");
        } else {
          setError(err.message);
          setPhase("ready");
        }
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 3200);
    return () => clearTimeout(t);
  }, [notice]);

  async function handleLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!sb) return;
    setBusy(true);
    setError("");
    try {
      const f = Object.fromEntries(new FormData(e.currentTarget)) as Fields;
      const res = await sb.auth.signInWithPassword({
        email: f.email,
        password: f.password,
      });
      if (res.error) throw res.error;
      await loadOverview();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    if (!sb) return;
    setBusy(true);
    try {
      await sb.auth.signOut({ scope: "local" });
      setOverview(null);
      setDetail(null);
      setAdminEmail("");
      setSignedEmail("");
      setError("");
      setPhase("login");
    } finally {
      setBusy(false);
    }
  }

  async function openGym(gym_id: string) {
    setBusy(true);
    setError("");
    try {
      const d = await adminRequest<GymDetail>({ action: "gym_detail", gym_id });
      setDetail(d);
      setTab(0);
      setMemberSearch("");
      setMemberStatus("");
      window.scrollTo(0, 0);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function runOverviewAction(fields: Fields, message: string) {
    setBusy(true);
    setError("");
    setModalError("");
    try {
      const d = await adminRequest<Overview>(fields);
      setOverview(d);
      setDetail(null);
      setModal({ kind: "", id: "" });
      setNotice(message);
    } catch (err) {
      const msg = (err as Error).message;
      if (modal.kind) setModalError(msg);
      else setError(msg);
    } finally {
      setBusy(false);
    }
  }

  async function runDetailAction(fields: Fields, message: string) {
    if (!detail) return;
    setBusy(true);
    setError("");
    setModalError("");
    try {
      const d = await adminRequest<GymDetail>({
        ...fields,
        gym_id: detail.gym.gym_id,
      });
      setDetail(d);
      setModal({ kind: "", id: "" });
      setNotice(message);
    } catch (err) {
      const msg = (err as Error).message;
      if (modal.kind) setModalError(msg);
      else setError(msg);
    } finally {
      setBusy(false);
    }
  }

  if (phase === "loading") {
    return (
      <main className="auth">
        <div className="authBrand">
          <Logo />
          <span className="adm-badge">Admin console</span>
        </div>
        <p role="status" className="muted">
          Checking admin access…
        </p>
      </main>
    );
  }

  if (phase === "login") {
    return (
      <main className="auth">
        <div className="authBrand">
          <Logo />
          <span className="adm-badge">Admin console</span>
        </div>
        <form onSubmit={handleLogin} className="box stack">
          <h1>Admin sign in</h1>
          <p className="muted">
            Sign in with an account listed in <code>ADMIN_EMAILS</code>.
          </p>
          <label>
            Email
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <button className="primary" disabled={busy}>
            {busy ? "Signing in…" : "Sign in to admin"} <ArrowRight size={17} />
          </button>
          <Link href="/" className="outline">
            Back to gym register
          </Link>
        </form>
      </main>
    );
  }

  if (phase === "denied") {
    return (
      <main className="auth">
        <div className="authBrand">
          <Logo />
          <span className="adm-badge">Admin console</span>
        </div>
        <div className="box pad stack" style={{ width: "100%" }}>
          <h1>Access denied</h1>
          <p className="error" role="alert">
            {error}
          </p>
          {signedEmail && (
            <p className="muted">
              Signed in as <strong>{signedEmail}</strong>.
            </p>
          )}
          <div className="flex gap-2 flex-wrap">
            {sb && (
              <button
                type="button"
                className="primary"
                disabled={busy}
                onClick={handleSignOut}
              >
                <LogOut size={16} /> Sign out
              </button>
            )}
            <Link href="/" className="outline">
              Open gym register
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const filteredGyms = (overview?.gyms || []).filter((g) => {
    const q = gymSearch.trim().toLowerCase();
    if (!q) return true;
    return [g.name, g.owner_name, g.email, g.phone, g.owner_phone, g.address]
      .join(" ")
      .toLowerCase()
      .includes(q);
  });

  const filteredMembers = (detail?.members || []).filter((m) => {
    const st = status(days(m.end_date, now));
    if (memberStatus && st !== memberStatus) return false;
    const q = memberSearch.trim().toLowerCase();
    if (!q) return true;
    return [m.name, m.phone, m.email || ""].join(" ").toLowerCase().includes(q);
  });

  const planById = new Map((detail?.plans || []).map((p) => [p.id, p]));
  const memberById = new Map((detail?.members || []).map((m) => [m.id, m]));

  return (
    <>
      <header>
        <div className="wrap adm-topbar">
          <div className="adm-brand">
            <button
              type="button"
              onClick={() => {
                setDetail(null);
                void loadOverview();
              }}
              aria-label="RepGrid Admin Home"
            >
              <Logo />
            </button>
            <span className="adm-badge">
              <ShieldCheck size={12} /> Admin
            </span>
          </div>
          <div className="adm-userbar">
            <Link href="/" className="outline adm-btn-sm">
              Gym register <ExternalLink size={13} />
            </Link>
            {adminEmail && <span className="adm-email">{adminEmail}</span>}
            <button
              type="button"
              className="outline adm-btn-sm"
              disabled={busy}
              onClick={handleSignOut}
            >
              <LogOut size={14} /> Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="wrap">
        {error && !modal.kind && (
          <p className="error mb-3" role="alert">
            {error}
          </p>
        )}

        {!detail ? (
          <>
            <div className="pageTitle">
              <div className="flex items-center gap-3 flex-wrap">
                <h1>Platform admin</h1>
                <span className="muted">All gyms, members &amp; revenue</span>
              </div>
              <button
                type="button"
                className="outline"
                disabled={busy}
                onClick={() => void loadOverview()}
              >
                <RefreshCw size={15} /> Refresh
              </button>
            </div>

            {overview && (
              <section className="box adm-stats">
                <div className="adm-stat">
                  <span className="adm-stat-label">Registered gyms</span>
                  <span className="adm-stat-val">{overview.totals.gyms}</span>
                  <span className="adm-stat-sub">
                    {overview.totals.unconfirmed_gyms > 0
                      ? `${overview.totals.unconfirmed_gyms} unverified email`
                      : "All accounts active"}
                  </span>
                </div>
                <div className="adm-stat">
                  <span className="adm-stat-label">Total members</span>
                  <span className="adm-stat-val">
                    {overview.totals.members}
                  </span>
                  <span className="adm-stat-sub">
                    {overview.totals.active_members} active ·{" "}
                    {overview.totals.expiring_members} expiring ·{" "}
                    {overview.totals.expired_members} expired
                  </span>
                </div>
                <div className="adm-stat">
                  <span className="adm-stat-label">Revenue (this month)</span>
                  <span className="adm-stat-val">
                    {money(overview.totals.revenue_month)}
                  </span>
                  <span className="adm-stat-sub">Across all gyms</span>
                </div>
                <div className="adm-stat">
                  <span className="adm-stat-label">Revenue (all time)</span>
                  <span className="adm-stat-val">
                    {money(overview.totals.revenue_total)}
                  </span>
                  <span className="adm-stat-sub">Recorded payments</span>
                </div>
              </section>
            )}

            <div className="adm-toolbar">
              <div className="adm-search">
                <Search size={16} />
                <input
                  value={gymSearch}
                  onChange={(e) => setGymSearch(e.target.value)}
                  placeholder="Search gyms, owners, emails, phones…"
                />
              </div>
              <span className="muted">
                Showing {filteredGyms.length} of {overview?.gyms.length || 0}{" "}
                gyms
              </span>
            </div>

            <section className="box adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Gym</th>
                    <th>Owner account</th>
                    <th>Members</th>
                    <th>Plans</th>
                    <th>Revenue</th>
                    <th>Join form</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredGyms.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: "center", padding: 40 }}>
                        <span className="muted">No gyms found.</span>
                      </td>
                    </tr>
                  ) : (
                    filteredGyms.map((g) => (
                      <tr key={g.gym_id}>
                        <td>
                          <span className="adm-cell-main">{g.name}</span>
                          <span className="adm-cell-sub">
                            {[g.owner_name, g.phone || g.owner_phone]
                              .filter(Boolean)
                              .join(" · ") || "—"}
                          </span>
                        </td>
                        <td>
                          <span className="adm-cell-main adm-num">
                            {g.email || "—"}
                          </span>
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            {g.email_confirmed === true && (
                              <span className="adm-pill ok">
                                <CheckCircle2 size={11} /> Verified
                              </span>
                            )}
                            {g.email_confirmed === false && (
                              <>
                                <span className="adm-pill warn">Unverified</span>
                                <button
                                  type="button"
                                  className="outline adm-btn-sm"
                                  style={{ minHeight: 24, padding: "0 8px" }}
                                  disabled={busy}
                                  onClick={() =>
                                    void runOverviewAction(
                                      {
                                        action: "confirm_email",
                                        gym_id: g.gym_id,
                                      },
                                      `Confirmed ${g.email}`,
                                    )
                                  }
                                >
                                  Confirm
                                </button>
                              </>
                            )}
                            {g.created_at && (
                              <span className="adm-cell-sub" style={{ margin: 0 }}>
                                {date(g.created_at.slice(0, 10))}
                              </span>
                            )}
                          </div>
                        </td>
                        <td>
                          <span className="adm-cell-main adm-num">
                            {g.members.total}
                          </span>
                          <span className="adm-cell-sub">
                            {g.members.active} act · {g.members.expiring} exp ·{" "}
                            {g.members.expired} due
                          </span>
                        </td>
                        <td className="adm-num">{g.plans_count}</td>
                        <td>
                          <span className="adm-cell-main adm-num">
                            {money(g.revenue.total)}
                          </span>
                          <span className="adm-cell-sub adm-num">
                            {money(g.revenue.month)} this mo
                          </span>
                        </td>
                        <td>
                          {g.form ? (
                            <a
                              href={`/join/${g.form.slug}`}
                              target="_blank"
                              rel="noreferrer"
                              className={
                                "adm-pill " + (g.form.enabled ? "ok" : "warn")
                              }
                            >
                              /{g.form.slug}{" "}
                              <ExternalLink size={10} />
                            </a>
                          ) : (
                            <span className="muted">—</span>
                          )}
                        </td>
                        <td>
                          <div className="adm-actions">
                            <button
                              type="button"
                              className="primary adm-btn-sm"
                              disabled={busy}
                              onClick={() => void openGym(g.gym_id)}
                            >
                              Manage <ArrowRight size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </section>
          </>
        ) : (
          <>
            <button
              type="button"
              className="adm-back"
              onClick={() => {
                setDetail(null);
                void loadOverview();
              }}
            >
              <ArrowLeft size={16} /> Back to all gyms
            </button>

            <div className="adm-gym-head">
              <div>
                <h1>{detail.gym.name}</h1>
                <div className="adm-gym-meta">
                  <span>{detail.owner?.email || "No email"}</span>
                  {detail.owner?.confirmed === true && (
                    <span className="adm-pill ok">Verified</span>
                  )}
                  {detail.owner?.confirmed === false && (
                    <span className="adm-pill warn">Unverified</span>
                  )}
                  {detail.gym.owner_name && (
                    <span>Owner: {detail.gym.owner_name}</span>
                  )}
                  {detail.gym.phone && (
                    <span className="adm-num">{detail.gym.phone}</span>
                  )}
                  {detail.form && (
                    <a
                      href={`/join/${detail.form.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="adm-pill ok"
                    >
                      /join/{detail.form.slug} <ExternalLink size={11} />
                    </a>
                  )}
                </div>
              </div>
              <div className="flex gap-2 flex-wrap">
                {tab === 0 && (
                  <button
                    type="button"
                    className="primary"
                    disabled={!detail.plans.length}
                    onClick={() => {
                      setModalError("");
                      setModal({ kind: "member", id: "" });
                    }}
                  >
                    <Plus size={16} /> Add member
                  </button>
                )}
                {tab === 1 && (
                  <button
                    type="button"
                    className="primary"
                    disabled={!detail.members.length}
                    onClick={() => {
                      setModalError("");
                      setModal({ kind: "payment", id: "" });
                    }}
                  >
                    <Plus size={16} /> Record payment
                  </button>
                )}
                {tab === 2 && (
                  <button
                    type="button"
                    className="primary"
                    onClick={() => {
                      setModalError("");
                      setModal({ kind: "plan", id: "" });
                    }}
                  >
                    <Plus size={16} /> Add plan
                  </button>
                )}
              </div>
            </div>

            <div className="adm-tabs">
              {[
                { label: `Members (${detail.members.length})`, Icon: Users },
                { label: `Payments (${detail.payments.length})`, Icon: Wallet },
                { label: `Plans (${detail.plans.length})`, Icon: Layers },
                { label: "Gym & Form", Icon: Settings },
              ].map(({ label, Icon }, i) => (
                <button
                  key={label}
                  type="button"
                  className={tab === i ? "active" : ""}
                  onClick={() => setTab(i)}
                >
                  <Icon size={16} /> {label}
                </button>
              ))}
            </div>

            {tab === 0 && (
              <>
                <div className="adm-toolbar">
                  <div className="adm-search">
                    <Search size={16} />
                    <input
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      placeholder="Search members by name, phone, email…"
                    />
                  </div>
                  <select
                    value={memberStatus}
                    onChange={(e) => setMemberStatus(e.target.value)}
                    style={{ width: "auto", minWidth: 150 }}
                  >
                    <option value="">All statuses</option>
                    <option value="Active">Active</option>
                    <option value="Expiring">Expiring (≤7d)</option>
                    <option value="Expired">Expired</option>
                  </select>
                </div>

                {!detail.plans.length && (
                  <p className="muted mb-3">
                    Create a plan in the <strong>Plans</strong> tab before
                    adding members.
                  </p>
                )}

                <section className="box adm-table-wrap">
                  <table className="adm-table">
                    <thead>
                      <tr>
                        <th>Member</th>
                        <th>Plan</th>
                        <th>Status</th>
                        <th>Start</th>
                        <th>End</th>
                        <th style={{ textAlign: "right" }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredMembers.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            style={{ textAlign: "center", padding: 36 }}
                          >
                            <span className="muted">No members found.</span>
                          </td>
                        </tr>
                      ) : (
                        filteredMembers.map((m) => {
                          const dLeft = days(m.end_date, now);
                          const st = status(dLeft);
                          const p = planById.get(m.plan);
                          return (
                            <tr key={m.id}>
                              <td>
                                <span className="adm-cell-main">{m.name}</span>
                                <span className="adm-cell-sub adm-num">
                                  {m.phone}
                                  {m.email ? ` · ${m.email}` : ""}
                                </span>
                              </td>
                              <td>{p?.name || "—"}</td>
                              <td>
                                <span
                                  className={
                                    "adm-pill " +
                                    (st === "Active"
                                      ? "ok"
                                      : st === "Expiring"
                                        ? "warn"
                                        : "bad")
                                  }
                                >
                                  {st}
                                </span>
                              </td>
                              <td className="adm-num">{date(m.start_date)}</td>
                              <td className="adm-num">{date(m.end_date)}</td>
                              <td>
                                <div className="adm-actions">
                                  <button
                                    type="button"
                                    className="outline adm-btn-sm"
                                    onClick={() => {
                                      setModalError("");
                                      setModal({ kind: "renew", id: m.id });
                                    }}
                                  >
                                    Renew
                                  </button>
                                  <button
                                    type="button"
                                    className="outline adm-btn-sm"
                                    onClick={() => {
                                      setModalError("");
                                      setModal({ kind: "payment", id: m.id });
                                    }}
                                  >
                                    Pay
                                  </button>
                                  <button
                                    type="button"
                                    className="outline adm-btn-sm"
                                    aria-label={`Edit ${m.name}`}
                                    onClick={() => {
                                      setModalError("");
                                      setModal({ kind: "member", id: m.id });
                                    }}
                                  >
                                    <PenLine size={13} />
                                  </button>
                                  <button
                                    type="button"
                                    className="outline adm-btn-sm dangerText"
                                    aria-label={`Delete ${m.name}`}
                                    onClick={() => {
                                      setModalError("");
                                      setModal({
                                        kind: "delete_member",
                                        id: m.id,
                                      });
                                    }}
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </section>
              </>
            )}

            {tab === 1 && (
              <section className="box adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>Member</th>
                      <th>Date</th>
                      <th>Mode</th>
                      <th>Note</th>
                      <th style={{ textAlign: "right" }}>Amount</th>
                      <th style={{ textAlign: "right" }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.payments.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          style={{ textAlign: "center", padding: 36 }}
                        >
                          <span className="muted">
                            No payments recorded yet.
                          </span>
                        </td>
                      </tr>
                    ) : (
                      detail.payments.map((pay) => {
                        const mem = memberById.get(pay.member);
                        return (
                          <tr key={pay.id}>
                            <td>
                              <span className="adm-cell-main">
                                {mem ? mem.name : "Deleted member"}
                              </span>
                            </td>
                            <td className="adm-num">{date(pay.paid_on)}</td>
                            <td>
                              <span className="adm-pill">{pay.mode}</span>
                            </td>
                            <td>{pay.note || "—"}</td>
                            <td
                              className="adm-num"
                              style={{ textAlign: "right", fontWeight: 600 }}
                            >
                              {money(Number(pay.amount))}
                            </td>
                            <td>
                              <div className="adm-actions">
                                <button
                                  type="button"
                                  className="outline adm-btn-sm dangerText"
                                  disabled={busy}
                                  onClick={() => {
                                    if (
                                      !confirm(
                                        `Delete payment of ${money(Number(pay.amount))}?`,
                                      )
                                    )
                                      return;
                                    void runDetailAction(
                                      { action: "delete_payment", id: pay.id },
                                      "Payment deleted",
                                    );
                                  }}
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </section>
            )}

            {tab === 2 && (
              <section className="box adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>Plan</th>
                      <th>Pricing &amp; tenures</th>
                      <th style={{ textAlign: "right" }}>Members</th>
                      <th style={{ textAlign: "right" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.plans.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          style={{ textAlign: "center", padding: 36 }}
                        >
                          <span className="muted">No plans created yet.</span>
                        </td>
                      </tr>
                    ) : (
                      detail.plans.map((p) => {
                        const tiers = planTenuresOf(p);
                        const count = detail.members.filter(
                          (m) => m.plan === p.id,
                        ).length;
                        return (
                          <tr key={p.id}>
                            <td>
                              <span className="adm-cell-main">{p.name}</span>
                            </td>
                            <td>
                              <div className="planTenuresList" style={{ marginTop: 0 }}>
                                {tiers.map((t) => (
                                  <span key={t.months} className="planTenureTag">
                                    {t.months}{" "}
                                    {t.months === 1 ? "mo" : "mos"} ·{" "}
                                    {money(t.price)} · {t.duration_days}d
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td className="adm-num" style={{ textAlign: "right" }}>
                              {count}
                            </td>
                            <td>
                              <div className="adm-actions">
                                <button
                                  type="button"
                                  className="outline adm-btn-sm"
                                  onClick={() => {
                                    setModalError("");
                                    setModal({ kind: "plan", id: p.id });
                                  }}
                                >
                                  <PenLine size={13} /> Edit
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </section>
            )}

            {tab === 3 && (
              <div className="stack">
                <form
                  className="box pad stack"
                  key={detail.gym.gym_id}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const fields = Object.fromEntries(
                      new FormData(e.currentTarget),
                    ) as Fields;
                    void runDetailAction(
                      { ...fields, action: "update_gym" },
                      "Gym details updated",
                    );
                  }}
                >
                  <h3>Gym details</h3>
                  <div className="pair">
                    <label>
                      Gym name
                      <input
                        name="name"
                        required
                        defaultValue={detail.gym.name}
                      />
                    </label>
                    <label>
                      Gym phone
                      <input
                        name="phone"
                        type="tel"
                        maxLength={10}
                        defaultValue={detail.gym.phone}
                      />
                    </label>
                  </div>
                  <div className="pair">
                    <label>
                      Owner name
                      <input
                        name="owner_name"
                        defaultValue={detail.gym.owner_name}
                      />
                    </label>
                    <label>
                      Owner phone
                      <input
                        name="owner_phone"
                        type="tel"
                        maxLength={10}
                        defaultValue={detail.gym.owner_phone}
                      />
                    </label>
                  </div>
                  <label>
                    Address
                    <textarea
                      name="address"
                      rows={2}
                      defaultValue={detail.gym.address}
                    />
                  </label>
                  <label>
                    Reminder template
                    <textarea
                      name="reminder"
                      rows={2}
                      required
                      defaultValue={detail.gym.reminder}
                    />
                  </label>
                  <div className="flex justify-end">
                    <button className="primary" disabled={busy}>
                      {busy ? "Saving…" : "Save gym details"}
                    </button>
                  </div>
                </form>

                <section className="box pad stack">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div>
                      <h3>Public registration form</h3>
                      <p className="muted mt-1">
                        {detail.form
                          ? `Link: /join/${detail.form.slug}`
                          : "This gym has not set up a public join form yet."}
                      </p>
                    </div>
                    {detail.form && (
                      <div className="flex items-center gap-2">
                        <span
                          className={
                            "adm-pill " + (detail.form.enabled ? "ok" : "warn")
                          }
                        >
                          {detail.form.enabled ? "Active" : "Paused"}
                        </span>
                        <button
                          type="button"
                          className="outline"
                          disabled={busy}
                          onClick={() =>
                            void runDetailAction(
                              {
                                action: "toggle_form",
                                enabled: String(!detail.form!.enabled),
                              },
                              detail.form!.enabled
                                ? "Form paused"
                                : "Form enabled",
                            )
                          }
                        >
                          {detail.form.enabled ? "Pause form" : "Enable form"}
                        </button>
                      </div>
                    )}
                  </div>
                </section>

                <section className="adm-danger-zone">
                  <div>
                    <h3>Delete gym and all records</h3>
                    <p>
                      Permanently removes <strong>{detail.gym.name}</strong> and
                      all of its members, payments, plans, and join form.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="primary danger"
                    onClick={() => {
                      setModalError("");
                      setModal({ kind: "delete_gym", id: detail.gym.gym_id });
                    }}
                  >
                    <Trash2 size={15} /> Delete gym
                  </button>
                </section>
              </div>
            )}
          </>
        )}
      </main>

      {modal.kind && detail && (
        <AdminDrawer
          modal={modal}
          detail={detail}
          now={now}
          busy={busy}
          error={modalError}
          onClose={() => {
            setModal({ kind: "", id: "" });
            setModalError("");
          }}
          onSubmitDetail={runDetailAction}
          onSubmitOverview={runOverviewAction}
        />
      )}

      {notice && (
        <div className="toast" role="status">
          <Check size={18} />
          {notice}
        </div>
      )}
    </>
  );
}

function AdminDrawer({
  modal,
  detail,
  now,
  busy,
  error,
  onClose,
  onSubmitDetail,
  onSubmitOverview,
}: {
  modal: ModalState;
  detail: GymDetail;
  now: string;
  busy: boolean;
  error: string;
  onClose: () => void;
  onSubmitDetail: (fields: Fields, msg: string) => Promise<void>;
  onSubmitOverview: (fields: Fields, msg: string) => Promise<void>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = "";
    };
  }, []);

  const { plans, members } = detail;
  const m = members.find((x) => x.id === modal.id);
  const p = plans.find((x) => x.id === modal.id);
  const isMember = modal.kind === "member";
  const isRenew = modal.kind === "renew";
  const isPayment = modal.kind === "payment";
  const isDeleteMember = modal.kind === "delete_member";
  const isPlan = modal.kind === "plan";
  const isDeleteGym = modal.kind === "delete_gym";

  const planTouched = useRef(false);
  const [pid, setPid] = useState(
    isPayment ? m?.plan || "" : m?.plan || plans[0]?.id || "",
  );
  const chosen = plans.find((x) => x.id === pid);
  const chosenTenures = chosen ? planTenuresOf(chosen) : [];
  const [tenureMonths, setTenureMonths] = useState(
    chosenTenures[0]?.months || 1,
  );
  const [tenures, setTenures] = useState<
    { months: number; duration_days: number; price: string }[]
  >(() =>
    p
      ? planTenuresOf(p).map((t) => ({
          months: t.months,
          duration_days: t.duration_days,
          price: String(t.price),
        }))
      : [{ months: 1, duration_days: 30, price: "" }],
  );
  const [start, setStart] = useState(
    isRenew && m ? (m.end_date > now ? m.end_date : now) : m?.start_date || now,
  );
  const [end, setEnd] = useState(
    !isRenew && m ? m.end_date : add(start, chosen?.duration_days || 30),
  );
  const [amount, setAmount] = useState(
    isRenew || isMember
      ? String(chosen?.price || "")
      : isPayment && chosen
        ? String(chosenTenures[0]?.price ?? chosen.price ?? "")
        : "",
  );
  const [confirmGymName, setConfirmGymName] = useState("");

  const title = isMember
    ? m
      ? "Edit member"
      : "Add member"
    : isRenew
      ? "Renew membership"
      : isPayment
        ? "Record payment"
        : isDeleteMember
          ? "Delete member"
          : isPlan
            ? p
              ? "Edit plan"
              : "Add plan"
            : "Delete gym";

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current && !busy) onClose();
      }}
    >
      <div className="drawer">
        <div className="boxTitle">
          <h2>{title}</h2>
          <button
            type="button"
            aria-label="Close panel"
            disabled={busy}
            onClick={onClose}
          >
            <X size={22} />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fields = Object.fromEntries(
              new FormData(e.currentTarget),
            ) as Fields;
            if (isDeleteGym) {
              void onSubmitOverview(
                {
                  action: "delete_gym",
                  gym_id: detail.gym.gym_id,
                  confirm_name: confirmGymName,
                },
                "Gym deleted",
              );
              return;
            }
            if (isDeleteMember) {
              void onSubmitDetail(
                { action: "delete_member", id: modal.id },
                "Member deleted",
              );
              return;
            }
            if (isPlan) {
              void onSubmitDetail(
                {
                  action: "save_plan",
                  id: modal.id,
                  name: fields.name,
                  price: String(tenures[0]?.price || ""),
                  duration_days: String(tenures[0]?.duration_days || 30),
                  tenures: JSON.stringify(
                    tenures.map((t) => ({
                      months: t.months,
                      duration_days: t.duration_days,
                      price: Number(t.price),
                    })),
                  ),
                },
                "Plan saved",
              );
              return;
            }
            if (isMember) {
              void onSubmitDetail(
                { ...fields, action: "save_member", id: modal.id },
                "Member saved",
              );
              return;
            }
            if (isRenew) {
              void onSubmitDetail(
                {
                  ...fields,
                  action: "renew_member",
                  id: modal.id,
                  previous: m?.end_date || "",
                },
                "Membership renewed",
              );
              return;
            }
            if (isPayment) {
              void onSubmitDetail(
                { ...fields, action: "record_payment" },
                "Payment recorded",
              );
            }
          }}
        >
          <div className="stack pad">
            {isDeleteGym && (
              <>
                <p>
                  This permanently deletes <strong>{detail.gym.name}</strong>{" "}
                  and all of its members, payments, plans, and registration
                  form. This cannot be undone.
                </p>
                <label>
                  Type <strong>{detail.gym.name}</strong> to confirm
                  <input
                    value={confirmGymName}
                    onChange={(e) => setConfirmGymName(e.target.value)}
                    required
                  />
                </label>
              </>
            )}

            {isDeleteMember && (
              <p>
                Delete <strong>{m?.name}</strong> and their personal details?
                Payment totals will stay as “Deleted member”.
              </p>
            )}

            {isPlan && (
              <>
                <label>
                  Plan name
                  <input
                    name="name"
                    required
                    defaultValue={p?.name}
                    placeholder="e.g. Monthly"
                  />
                </label>
                <div className="tenureList">
                  {tenures.map((t, idx) => (
                    <div className="tenureRow" key={idx}>
                      <label>
                        Months
                        <input
                          type="number"
                          min={1}
                          max={120}
                          value={t.months}
                          onChange={(e) => {
                            const months = Math.max(
                              1,
                              Math.min(120, Number(e.target.value) || 1),
                            );
                            setTenures((prev) =>
                              prev.map((row, j) =>
                                j === idx
                                  ? {
                                      ...row,
                                      months,
                                      duration_days:
                                        defaultDaysForMonths(months),
                                    }
                                  : row,
                              ),
                            );
                          }}
                          required
                        />
                      </label>
                      <label>
                        Days
                        <input
                          type="number"
                          min={1}
                          max={36500}
                          value={t.duration_days}
                          onChange={(e) => {
                            const d = Math.max(
                              1,
                              Math.min(36500, Number(e.target.value) || 1),
                            );
                            setTenures((prev) =>
                              prev.map((row, j) =>
                                j === idx ? { ...row, duration_days: d } : row,
                              ),
                            );
                          }}
                          required
                        />
                      </label>
                      <label>
                        Price (₹)
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={t.price}
                          onChange={(e) => {
                            const val = e.target.value;
                            setTenures((prev) =>
                              prev.map((row, j) =>
                                j === idx ? { ...row, price: val } : row,
                              ),
                            );
                          }}
                          required
                        />
                      </label>
                      {tenures.length > 1 && (
                        <button
                          type="button"
                          className="outline tenureRemove"
                          aria-label="Remove tenure"
                          onClick={() =>
                            setTenures((prev) =>
                              prev.filter((_, j) => j !== idx),
                            )
                          }
                        >
                          <X size={15} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                {detail.tenuresReady && (
                  <div className="tenureAddRow">
                    {[1, 3, 6, 12]
                      .filter((mo) => !tenures.some((t) => t.months === mo))
                      .map((mo) => (
                        <button
                          key={mo}
                          type="button"
                          className="tenureChip"
                          onClick={() =>
                            setTenures((prev) => [
                              ...prev,
                              {
                                months: mo,
                                duration_days: defaultDaysForMonths(mo),
                                price: "",
                              },
                            ])
                          }
                        >
                          <Plus size={13} />
                          {mo} {mo === 1 ? "month" : "months"}
                        </button>
                      ))}
                  </div>
                )}
              </>
            )}

            {isMember && (
              <>
                <label>
                  Full name
                  <input name="name" required defaultValue={m?.name} />
                </label>
                <label>
                  Phone
                  <input
                    name="phone"
                    type="tel"
                    pattern="[0-9]{10}"
                    maxLength={10}
                    required
                    defaultValue={m?.phone}
                  />
                </label>
              </>
            )}

            {isRenew && m && (
              <div>
                <h3>{m.name}</h3>
                <p className="muted">Current end date: {date(m.end_date)}</p>
              </div>
            )}

            {(isMember || isRenew) && (
              <>
                <label>
                  Plan
                  <select
                    name="plan"
                    value={pid}
                    required
                    onChange={(e) => {
                      const pl = plans.find((x) => x.id === e.target.value)!;
                      const first = planTenuresOf(pl)[0];
                      setPid(pl.id);
                      setTenureMonths(first.months);
                      setEnd(add(start, first.duration_days));
                      setAmount(String(first.price));
                    }}
                  >
                    {plans.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name} · {money(x.price)} · {x.duration_days} days
                      </option>
                    ))}
                  </select>
                </label>
                {chosenTenures.length > 1 && (
                  <label>
                    Tenure
                    <select
                      value={tenureMonths}
                      onChange={(e) => {
                        const mo = Number(e.target.value);
                        const t =
                          chosenTenures.find((x) => x.months === mo) ||
                          chosenTenures[0];
                        setTenureMonths(t.months);
                        setEnd(add(start, t.duration_days));
                        setAmount(String(t.price));
                      }}
                    >
                      {chosenTenures.map((t) => (
                        <option key={t.months} value={t.months}>
                          {t.months} {t.months === 1 ? "month" : "months"} ·{" "}
                          {money(t.price)} · {t.duration_days} days
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <div className="pair">
                  <label>
                    Start date
                    <input
                      name="start_date"
                      type="date"
                      required
                      readOnly={isRenew}
                      value={start}
                      onChange={(e) => {
                        const v = e.target.value;
                        setStart(v);
                        if (v.length === 10 && chosen)
                          setEnd(add(v, chosen.duration_days));
                      }}
                    />
                  </label>
                  <label>
                    End date
                    <input
                      name="end_date"
                      type="date"
                      required
                      min={isRenew ? add(start, 1) : start}
                      value={end}
                      onChange={(e) => setEnd(e.target.value)}
                    />
                  </label>
                </div>
              </>
            )}

            {isMember && (
              <>
                <label>
                  Email (optional)
                  <input
                    name="email"
                    type="email"
                    defaultValue={m?.email || ""}
                  />
                </label>
                <div className="pair">
                  <label>
                    Gender
                    <select name="gender" defaultValue={m?.gender || ""}>
                      <option value="">Select</option>
                      <option>Female</option>
                      <option>Male</option>
                      <option>Other</option>
                    </select>
                  </label>
                  <label>
                    Date of birth
                    <input
                      name="dob"
                      type="date"
                      max={now}
                      defaultValue={m?.dob || ""}
                    />
                  </label>
                </div>
                <label>
                  Address
                  <textarea name="address" defaultValue={m?.address || ""} />
                </label>
              </>
            )}

            {isPayment && (
              <>
                <label>
                  Member
                  <select
                    name="id"
                    defaultValue={modal.id}
                    required
                    onChange={(e) => {
                      if (planTouched.current) return;
                      const sel = members.find((x) => x.id === e.target.value);
                      const mp = sel
                        ? plans.find((x) => x.id === sel.plan)
                        : undefined;
                      if (!mp) {
                        setPid("");
                        return;
                      }
                      const first = planTenuresOf(mp)[0];
                      setPid(mp.id);
                      setTenureMonths(first.months);
                      setAmount(String(first.price));
                    }}
                  >
                    <option value="">Select a member</option>
                    {members.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name} · {x.phone}
                      </option>
                    ))}
                  </select>
                </label>
                {plans.length > 0 && (
                  <>
                    <label>
                      Plan
                      <select
                        name="plan"
                        value={pid}
                        onChange={(e) => {
                          planTouched.current = true;
                          const val = e.target.value;
                          setPid(val);
                          const pl = plans.find((x) => x.id === val);
                          if (!pl) return;
                          const first = planTenuresOf(pl)[0];
                          setTenureMonths(first.months);
                          setAmount(String(first.price));
                        }}
                      >
                        <option value="">Select a plan (optional)</option>
                        {plans.map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.name} · {money(x.price)} · {x.duration_days} days
                          </option>
                        ))}
                      </select>
                    </label>
                    {chosenTenures.length > 1 && (
                      <label>
                        Tenure
                        <select
                          name="tenure_months"
                          value={tenureMonths}
                          onChange={(e) => {
                            const mo = Number(e.target.value);
                            const t =
                              chosenTenures.find((x) => x.months === mo) ||
                              chosenTenures[0];
                            setTenureMonths(t.months);
                            setAmount(String(t.price));
                          }}
                        >
                          {chosenTenures.map((t) => (
                            <option key={t.months} value={t.months}>
                              {t.months} {t.months === 1 ? "month" : "months"} ·{" "}
                              {money(t.price)} · {t.duration_days} days
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </>
                )}
                <label>
                  Paid on
                  <input
                    name="paid_on"
                    type="date"
                    max={now}
                    defaultValue={now}
                    required
                  />
                </label>
              </>
            )}

            {(isPayment || isRenew) && (
              <>
                <div className="pair">
                  <label>
                    Amount (₹)
                    <input
                      name="amount"
                      type="number"
                      min="0.01"
                      step="0.01"
                      inputMode="decimal"
                      required
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                    />
                  </label>
                  <label>
                    Payment mode
                    <select name="mode">
                      {modes.map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <label>
                  Note (optional)
                  <textarea name="note" />
                </label>
              </>
            )}
          </div>

          <footer>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="outline"
                disabled={busy}
                onClick={onClose}
              >
                Cancel
              </button>
              <button
                className={
                  "primary " + (isDeleteGym || isDeleteMember ? "danger" : "")
                }
                disabled={busy}
              >
                {busy ? "Saving…" : title}
              </button>
            </div>
          </footer>
        </form>
      </div>
    </dialog>
  );
}
