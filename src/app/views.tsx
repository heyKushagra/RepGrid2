import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowDownRight,
  Download,
  Search,
  PenLine,
  Plus,
  Database,
  Trash2,
  ChevronRight,
  ArrowDownUp,
} from "lucide-react";
import {
  type Data,
  type Member,
  type Payment,
  date,
  money,
  status,
  days,
} from "./model";
import type { Fields, Open } from "./page";
import { Art, Chart, WhatsApp } from "./graphics";
import RegistrationCard from "./registration-card";
export type Props = {
  data: Data;
  open: Open;
  now: string;
  busy: boolean;
  save: (b: Fields, msg: string) => Promise<boolean>;
};
const states = ["Active", "Expiring", "Expired"];
const initials = (s: string) =>
  s
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p.charAt(0))
    .join("")
    .toUpperCase();
const phone = (s: string) => s.slice(0, 5) + " " + s.slice(5);
function Person({ m, open }: { m: Member; open: Open }) {
  return (
    <button className="person" onClick={() => open("Member details", m.id)}>
      <span className="avatar">{initials(m.name)}</span>
      <span className="min-w-0">
        <strong>{m.name}</strong>
        <small>{phone(m.phone)}</small>
      </span>
    </button>
  );
}
function Empty({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      <p>{hint}</p>
    </div>
  );
}
export function PaymentRows({
  rows,
  data,
  open,
  short = false,
  history = false,
}: {
  rows: Payment[];
  data: Data;
  open: Open;
  short?: boolean;
  history?: boolean;
}) {
  const lookup = new Map(data.members.map((m) => [m.id, m]));
  return (
    <>
      {!rows.length ? (
        <Empty
          title="No payments"
          hint="Payments appear here when you record them."
        />
      ) : (
        rows.map((p) => {
          const m = lookup.get(p.member);
          return (
            <div
              className={"payrow " + (short || history ? "short" : "")}
              key={p.id}
            >
              <div>
                {!history && (
                  <button
                    disabled={!m}
                    onClick={() => open("Member details", p.member)}
                  >
                    {m?.name || "Deleted member"}
                  </button>
                )}
                <small>
                  {date(p.paid_on)} {(short || history) && ` · ${p.mode}`}
                </small>
                {history && <p>{p.note}</p>}
              </div>
              {!history && !short && (
                <>
                  <span>{p.mode}</span>
                  <p>{p.note || "—"}</p>
                </>
              )}
              <b className="num">{money(p.amount)}</b>
            </div>
          );
        })
      )}
    </>
  );
}
export default function Views({
  data,
  tab,
  now,
  open,
  navigate,
  filter,
  save,
  busy,
}: Props & {
  tab: number;
  navigate: (t: number, f?: string) => void;
  filter: string;
}) {
  const { members, plans, payments, gym } = data;
  const [q, setQ] = useState(""),
    [state, setState] = useState(filter),
    [plan, setPlan] = useState(""),
    [sort, setSort] = useState("Name A–Z"),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [limit, setLimit] = useState(10);
  const left = (m: Member) => days(m.end_date, now),
    stat = (m: Member) => status(left(m)),
    planName = (m: Member) => plans.find((p) => p.id === m.plan)?.name || "";
  const month = now.slice(0, 7),
    joins = members.filter(
      (m) => m.joined.startsWith(month) && m.joined <= now,
    );
  if (tab === 0) {
    const chart = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(month + "-01");
      d.setUTCMonth(d.getUTCMonth() + i - 5);
      return {
        month: d.toLocaleString("en-US", { month: "short", timeZone: "UTC" }),
        total: payments
          .filter((p) => p.paid_on.startsWith(d.toISOString().slice(0, 7)))
          .reduce((s, p) => s + p.amount, 0),
        fill: i === 5 ? "#c4f444" : "#252622",
      };
    });
    const total = chart[5].total,
      last = chart[4].total,
      change = last ? Math.round(((total - last) / last) * 100) : 0;
    const due = members.filter((m) => left(m) >= -7 && left(m) <= 7);
    const rank = (m: Member) => {
      const n = left(m);
      if (n >= 0 && n <= 7) return n;
      if (n < 0 && n >= -7) return 8 - n;
      if (n > 7) return 20 + n;
      return 1000 - n;
    };
    const rows = members
      .filter((m) =>
        !state
          ? !m.sample || (left(m) >= -7 && left(m) <= 7)
          : stat(m) === state,
      )
      .sort((a, b) => {
        if (a.sample !== b.sample) return a.sample ? 1 : -1;
        return rank(a) - rank(b);
      });
    return (
      <>
        <section className="stats box">
          {["Active members", "Expiring soon", "Expired", "New joins"].map(
            (label, i) => (
              <button
                key={label}
                onClick={() => navigate(1, states[i] || "New joins")}
              >
                <span>
                  <span className="statlabel">
                    {i < 3 && <i className={"dot " + states[i]} />}
                    {label}
                  </span>
                  <span className="value">
                    {i === 3
                      ? joins.length
                      : members.filter((m) => stat(m) === states[i]).length}
                  </span>
                  <small>
                    {
                      [
                        "More than 7 days left",
                        "Next 7 days",
                        "Memberships ended",
                        "This month",
                      ][i]
                    }
                  </small>
                </span>
                <Art i={i} />
              </button>
            ),
          )}
        </section>
        <div className="dashboard">
          <section className="box renewals">
            <div className="boxTitle">
              <h2>
                Renewals <mark>{due.length}</mark>
              </h2>
              <div className="segments">
                {["", "Expiring", "Expired", "Active"].map((t) => (
                  <button
                    className={state === t ? "current" : ""}
                    key={t}
                    onClick={() => {
                      setState(t);
                      setLimit(10);
                    }}
                  >
                    {t || "All"}
                  </button>
                ))}
              </div>
            </div>
            <div className="renewrow cap">
              <span>Member</span>
              <span>Plan</span>
              <span>Expiry</span>
              <span>Actions</span>
            </div>
            {rows.slice(0, limit).map((m) => {
              const n = left(m),
                abs = Math.abs(n),
                d = `${abs} day${abs === 1 ? "" : "s"}`;
              const msg = gym.reminder.replace(
                /\{(name|gym|date)\}/g,
                (_, k: string) =>
                  k === "name"
                    ? m.name
                    : k === "gym"
                      ? gym.name
                      : date(m.end_date),
              );
              return (
                <div className="renewrow" key={m.id}>
                  <Person m={m} open={open} />
                  <span className="planName">{planName(m)}</span>
                  <span className="status">
                    <i className={"dot " + stat(m)} />
                    {n === 0
                      ? "Expires today"
                      : n < 0
                        ? `Expired ${d} ago`
                        : `Expires in ${d}`}
                  </span>
                  <div className="actions">
                    <button
                      className="outline"
                      onClick={() => open("Renew membership", m.id)}
                    >
                      Renew
                    </button>
                    <a
                      className="outline whatsapp"
                      title={`WhatsApp ${m.name}`}
                      aria-label={`WhatsApp ${m.name}`}
                      target="_blank"
                      rel="noreferrer"
                      href={`https://wa.me/91${m.phone}?text=${encodeURIComponent(msg)}`}
                    >
                      <WhatsApp />
                    </a>
                  </div>
                </div>
              );
            })}
            {!rows.length && (
              <Empty
                title="No renewals due"
                hint="Memberships ending within 7 days either side of today appear here."
              />
            )}
            {rows.length > limit ? (
              <button className="more" onClick={() => setLimit(limit + 20)}>
                Show {rows.length - limit} more
              </button>
            ) : (
              <button className="more" onClick={() => navigate(1)}>
                View all members <ArrowRight size={16} />
              </button>
            )}
          </section>
          <aside className="stack">
            <section className="box revenue">
              <div className="boxTitle">
                <h2>Revenue</h2>
                <span>This month</span>
              </div>
              <div className="bigMoney">{money(total)}</div>
              <p className="comparison">
                {last > 0 && (
                  <b className={change < 0 ? "negative" : ""}>
                    {change < 0 ? (
                      <ArrowDownRight size={16} />
                    ) : (
                      <ArrowUpRight size={16} />
                    )}
                    {Math.abs(change)}%
                  </b>
                )}{" "}
                vs {money(last)} last month
              </p>
              <Chart data={chart} />
            </section>
            <section className="box recent">
              <div className="boxTitle">
                <h2>Recent payments</h2>
                <button onClick={() => navigate(2)}>
                  View all <ArrowRight size={15} />
                </button>
              </div>
              <PaymentRows
                rows={payments.slice(0, 5)}
                {...{ data, open }}
                short
              />
            </section>
          </aside>
        </div>
      </>
    );
  }
  if (tab === 1) {
    const rows = members
      .filter(
        (m) =>
          (m.name.toLowerCase().includes(q.toLowerCase().trim()) ||
            m.phone.includes(q.replaceAll(" ", ""))) &&
          (!state ||
            (state === "New joins" ? joins.includes(m) : stat(m) === state)) &&
          (!plan || m.plan === plan),
      )
      .sort((a, b) =>
        sort === "Name Z–A"
          ? b.name.localeCompare(a.name)
          : sort === "Expiry date"
            ? left(a) - left(b)
            : sort === "Newest first"
              ? b.joined.localeCompare(a.joined)
              : a.name.localeCompare(b.name),
      );
    function csv() {
      const cell = (v: string | null) =>
        '"' +
        (/^[\s]*[=+@-]/.test(v || "") ? "'" : "") +
        (v || "").replaceAll('"', '""') +
        '"';
      const text = [
        [
          "Name",
          "Phone",
          "Email",
          "Plan",
          "Start",
          "End",
          "Status",
          "Gender",
          "Date of birth",
          "Address",
          "Emergency contact",
          "Health notes",
        ],
        ...rows.map((m) => [
          m.name,
          m.phone,
          m.email,
          planName(m),
          date(m.start_date),
          date(m.end_date),
          stat(m),
          m.gender,
          m.dob ? date(m.dob) : "",
          m.address,
          m.emergency,
          m.health,
        ]),
      ]
        .map((r) => r.map(cell).join(","))
        .join("\r\n");
      const link = document.createElement("a");
      link.href = URL.createObjectURL(
        new Blob(["\uFEFF" + text], { type: "text/csv;charset=utf-8" }),
      );
      link.download = `members-${now}.csv`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }
    return (
      <>
        <div className="filters">
          <label className="search">
            <Search size={17} />
            <input
              aria-label="Search members"
              placeholder="Search name or phone"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
          <select
            aria-label="Status"
            value={state}
            onChange={(e) => setState(e.target.value)}
          >
            <option value="">All statuses</option>
            {[...states, "New joins"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select
            aria-label="Plan"
            value={plan}
            onChange={(e) => setPlan(e.target.value)}
          >
            <option value="">All plans</option>
            {plans.map((p) => (
              <option value={p.id} key={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <label className="sort">
            <ArrowDownUp size={16} />
            <select
              aria-label="Sort by"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              {["Name A–Z", "Name Z–A", "Expiry date", "Newest first"].map(
                (s) => (
                  <option key={s}>{s}</option>
                ),
              )}
            </select>
          </label>
          <button className="outline" onClick={csv}>
            <Download size={16} />
            Export CSV
          </button>
        </div>
        <section className="box">
          <div className="memberrow cap">
            <span>Member ({rows.length})</span>
            <span>Plan</span>
            <span>Start date</span>
            <span>End date</span>
            <span>Status</span>
          </div>
          {rows.map((m) => (
            <div className="memberrow" key={m.id}>
              <Person m={m} open={open} />
              <span>{planName(m)}</span>
              <span className="num">{date(m.start_date)}</span>
              <span className="num">{date(m.end_date)}</span>
              <span className="status">
                <i className={"dot " + stat(m)} />
                {stat(m)}
              </span>
              <button
                className="outline"
                onClick={() => open("Edit member", m.id)}
              >
                Edit <PenLine size={14} />
              </button>
              <button
                aria-label={`Details for ${m.name}`}
                onClick={() => open("Member details", m.id)}
              >
                <ChevronRight size={17} />
              </button>
            </div>
          ))}
          {!rows.length && (
            <Empty
              title={members.length ? "No matches" : "No members yet"}
              hint={
                members.length
                  ? "Change the search or filters."
                  : "Add your first member or load samples in Settings."
              }
            />
          )}
        </section>
      </>
    );
  }
  if (tab === 2) {
    const rows = payments.filter(
      (p) => (!from || from <= p.paid_on) && (!to || to >= p.paid_on),
    );
    return (
      <>
        <div className="filters">
          <label>
            From
            <input
              type="date"
              max={to || now}
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label>
            To
            <input
              type="date"
              min={from}
              max={now}
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
          <button
            className="outline"
            onClick={() => {
              setFrom("");
              setTo("");
            }}
          >
            All dates
          </button>
        </div>
        {to && from > to && (
          <p className="error">
            Choose an end date on or after the start date.
          </p>
        )}
        <section className="box">
          <div className="boxTitle">
            <h2>{rows.length} payments</h2>
            <h2 className="num">
              {money(rows.reduce((s, p) => s + p.amount, 0))}
            </h2>
          </div>
          <div className="payrow cap">
            <span>Member / Date</span>
            <span>Mode</span>
            <span>Note</span>
            <span>Amount</span>
          </div>
          <PaymentRows {...{ rows, data, open }} />
        </section>
      </>
    );
  }
  if (tab === 3)
    return (
      <section className="box">
        {!plans.length && (
          <Empty
            title="No plans yet"
            hint="Add a plan with a price and number of days before adding members."
          />
        )}
        {plans.map((p) => {
          const tiers = p.tenures && p.tenures.length > 1 ? p.tenures : null;
          return (
            <div className="planrow" key={p.id}>
              <div>
                <h3>{p.name}</h3>
                {tiers && (
                  <div className="planTenuresList">
                    {tiers.map((t) => (
                      <span key={t.months} className="planTenureTag num">
                        {t.months} {t.months === 1 ? "mo" : "mos"} ·{" "}
                        {money(t.price)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <span>
                {tiers
                  ? `${tiers.map((t) => `${t.months}m`).join(" / ")} tenures`
                  : `${p.duration_days} days`}
              </span>
              <b className="num">
                {tiers ? `From ${money(tiers[0].price)}` : money(p.price)}
              </b>
              <button
                className="outline"
                onClick={() => open("Edit plan", p.id)}
              >
                <PenLine size={15} />
                Edit
              </button>
            </div>
          );
        })}
      </section>
    );
  const loaded = plans.some((p) => p.sample);
  return (
    <div className="settings">
      <div className="stack">
        <form
          className="box stack pad"
          onSubmit={(e) => {
            e.preventDefault();
            save(
              {
                ...(Object.fromEntries(new FormData(e.currentTarget)) as Fields),
                action: "settings",
              },
              "Settings saved",
            );
          }}
        >
          <h2>Gym details</h2>
          <label>
            Gym name
            <input name="name" defaultValue={gym.name} required />
          </label>
          <label>
            Gym mobile number
            <input
              name="phone"
              type="tel"
              pattern="[0-9]{10}"
              title="Enter 10 digits"
              placeholder="10-digit number"
              defaultValue={gym.phone}
            />
          </label>
          <div className="pair">
            <label>
              Gym owner name
              <input
                name="owner_name"
                placeholder="Owner full name"
                defaultValue={gym.owner_name}
              />
            </label>
            <label>
              Gym owner mobile number
              <input
                name="owner_phone"
                type="tel"
                pattern="[0-9]{10}"
                title="Enter 10 digits"
                placeholder="10-digit number"
                defaultValue={gym.owner_phone}
              />
            </label>
          </div>
          <label>
            Gym complete address
            <textarea
              name="address"
              rows={2}
              placeholder="Building, street, area, city, pincode"
              defaultValue={gym.address}
            />
          </label>
          <label>
            WhatsApp reminder
            <textarea
              name="reminder"
              defaultValue={gym.reminder}
              rows={4}
              required
            />
          </label>
          <p className="muted">
            Use {"{name}"} for the member, {"{gym}"} for your gym and {"{date}"}{" "}
            for the expiry date.
          </p>
          <button className="primary self-start" disabled={busy}>
            {busy ? "Saving…" : "Save changes"}
          </button>
        </form>
        <RegistrationCard data={data} busy={busy} save={save} />
      </div>
      <div className="stack">
        <section className="box stack pad">
          <h2>Sample data</h2>
          <p>
            {loaded
              ? "Sample records are loaded. Clearing them removes sample members, their payments and unused sample plans."
              : "Try the register with 40 sample members, four plans and six months of payments."}
          </p>
          <button
            className="outline self-start"
            disabled={busy}
            onClick={() =>
              loaded
                ? open("Clear sample data")
                : save({ action: "load" }, "Sample data loaded")
            }
          >
            {loaded ? <Trash2 size={17} /> : <Database size={17} />}
            {loaded ? "Clear sample data" : "Load sample data"}
          </button>
        </section>
        <section className="box stack pad">
          <h2>Account</h2>
          <p>{data.email}</p>
          <button
            className="outline self-start"
            disabled={busy}
            onClick={() => save({ action: "logout" }, "")}
          >
            Sign out
          </button>
        </section>
      </div>
    </div>
  );
}
