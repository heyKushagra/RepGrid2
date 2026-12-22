import { useEffect, useRef, useState } from "react";
import { Trash2, X, PenLine, Plus } from "lucide-react";
import { add, date, days, status, money, modes, defaultDaysForMonths, planTenuresOf } from "./model";
import { type Props, PaymentRows } from "./views";
import type { Fields } from "./page";
export default function Panel({
  id,
  title,
  now,
  data,
  save,
  close,
  open,
  busy,
  error,
}: Props & { id: string; title: string; close: () => void; error: string }) {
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
  const { plans, members, payments } = data,
    m = members.find((x) => x.id === id),
    p = plans.find((x) => x.id === id);
  const renew = title === "Renew membership",
    member = ["Add member", "Edit member"].includes(title),
    payment = title === "Record payment",
    plan = ["Add plan", "Edit plan"].includes(title),
    remove = title === "Delete member",
    clear = title === "Clear sample data";
  const planTouched = useRef(false);
  const [pid, setPid] = useState(
      payment ? m?.plan || "" : m?.plan || plans[0]?.id || "",
    ),
    chosen = plans.find((x) => x.id === pid),
    chosenTenures = chosen ? planTenuresOf(chosen) : [];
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
      renew && m ? (m.end_date > now ? m.end_date : now) : m?.start_date || now,
    ),
    [end, setEnd] = useState(
      !renew && m ? m.end_date : add(start, chosen?.duration_days || 0),
    ),
    [amount, setAmount] = useState(
      renew || member
        ? String(chosen?.price || "")
        : payment && chosen
          ? String(chosenTenures[0]?.price ?? chosen.price ?? "")
          : "",
    ),
    [paid, setPaid] = useState(false);
  const submit = remove
    ? "Delete member"
    : clear
      ? "Clear sample data"
      : renew
        ? "Renew & record payment"
        : payment
          ? "Record payment"
          : id
            ? "Save changes"
            : title;
  const action = remove
    ? "delete"
    : clear
      ? "clear"
      : renew
        ? "renew"
        : member
          ? "member"
          : payment
            ? "payment"
            : "plan";
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      onClick={(e) => {
        if (e.target === ref.current && !busy) close();
      }}
    >
      <div className="drawer">
        <div className="boxTitle">
          <h2>{title}</h2>
          <button aria-label="Close panel" disabled={busy} onClick={close}>
            <X size={22} />
          </button>
        </div>
        {title === "Member details" && m ? (
          <div className="stack pad">
            <div>
              <h2>{m.name}</h2>
              <p className="status mt-2">
                <i className={"dot " + status(days(m.end_date, now))} />
                {status(days(m.end_date, now))}
              </p>
            </div>
            <div className="flex gap-2 flex-wrap">
              <button
                className="primary"
                onClick={() => open("Renew membership", id)}
              >
                Renew
              </button>
              <button
                className="outline"
                onClick={() => open("Edit member", id)}
              >
                <PenLine size={16} />
                Edit
              </button>
              <button
                className="outline"
                onClick={() => open("Record payment", id)}
              >
                <Plus size={16} />
                Payment
              </button>
            </div>
            <dl>
              {[
                ["Phone", m.phone],
                ["Plan", chosen?.name],
                ["Start date", date(m.start_date)],
                ["End date", date(m.end_date)],
                ["Joined", date(m.joined)],
                ["Email", m.email],
                ["Gender", m.gender],
                ["Date of birth", m.dob && date(m.dob)],
                ["Address", m.address],
                ["Emergency contact", m.emergency],
                ["Health notes", m.health],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v || "—"}</dd>
                </div>
              ))}
            </dl>
            <h3>Payment history</h3>
            <section className="box">
              <PaymentRows
                rows={payments.filter((x) => x.member === id)}
                history
                {...{ data, open }}
              />
            </section>
          </div>
        ) : member && !plans.length ? (
          <div className="stack pad">
            <p>Create your first plan before adding members.</p>
            <button className="primary" onClick={() => open("Add plan")}>
              Add plan
            </button>
          </div>
        ) : payment && !members.length ? (
          <div className="stack pad">
            <p>Add a member before recording payments.</p>
            <button className="primary" onClick={() => open("Add member")}>
              Add member
            </button>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fields = Object.fromEntries(
                new FormData(e.currentTarget),
              ) as Fields;
              const extra: Fields = plan
                ? {
                    price: String(tenures[0]?.price || ""),
                    duration_days: String(tenures[0]?.duration_days || 30),
                    tenures: JSON.stringify(
                      tenures.map((t) => ({
                        months: t.months,
                        duration_days: t.duration_days,
                        price: Number(t.price),
                      })),
                    ),
                  }
                : {};
              save(
                { id, ...fields, ...extra, action, previous: m?.end_date || "" },
                remove
                  ? "Member deleted"
                  : clear
                    ? "Sample data cleared"
                    : renew
                      ? "Membership renewed"
                      : payment
                        ? "Payment recorded"
                        : plan
                          ? "Plan saved"
                          : "Member saved",
              );
            }}
          >
            <div className="stack pad">
              {clear && (
                <p>
                  Remove all sample members, their payments and unused sample
                  plans? Your own members will stay. This cannot be undone.
                </p>
              )}
              {remove && (
                <p>
                  Delete {m?.name} and their personal details? Payments will
                  stay in your totals as “Deleted member”. This cannot be
                  undone.
                </p>
              )}
              {plan && (
                <>
                  <label>
                    Plan name
                    <input
                      name="name"
                      required
                      defaultValue={p?.name}
                      placeholder="e.g. Plan A"
                    />
                  </label>
                  <div className="stack">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium">
                        Tenure &amp; pricing
                      </span>
                      <span className="muted text-xs">
                        Add 1, 3, 6+ month prices
                      </span>
                    </div>
                    <div className="tenureList">
                      {tenures.map((t, idx) => (
                        <div className="tenureRow" key={idx}>
                          <label>
                            Months
                            <input
                              type="number"
                              min={1}
                              max={120}
                              inputMode="numeric"
                              value={t.months}
                              onChange={(e) => {
                                const m = Math.max(
                                  1,
                                  Math.min(120, Number(e.target.value) || 1),
                                );
                                setTenures((prev) =>
                                  prev.map((row, j) =>
                                    j === idx
                                      ? {
                                          ...row,
                                          months: m,
                                          duration_days:
                                            defaultDaysForMonths(m),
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
                              inputMode="numeric"
                              value={t.duration_days}
                              onChange={(e) => {
                                const d = Math.max(
                                  1,
                                  Math.min(36500, Number(e.target.value) || 1),
                                );
                                setTenures((prev) =>
                                  prev.map((row, j) =>
                                    j === idx
                                      ? { ...row, duration_days: d }
                                      : row,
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
                              inputMode="decimal"
                              min="0"
                              step="0.01"
                              placeholder="800"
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
                    <div className="tenureAddRow">
                      {[1, 3, 6, 12]
                        .filter((m) => !tenures.some((t) => t.months === m))
                        .map((m) => (
                          <button
                            key={m}
                            type="button"
                            className="tenureChip"
                            onClick={() =>
                              setTenures((prev) => [
                                ...prev,
                                {
                                  months: m,
                                  duration_days: defaultDaysForMonths(m),
                                  price: "",
                                },
                              ])
                            }
                          >
                            <Plus size={13} />
                            {m} {m === 1 ? "month" : "months"}
                          </button>
                        ))}
                      <button
                        type="button"
                        className="tenureChip"
                        onClick={() => {
                          const used = new Set(tenures.map((t) => t.months));
                          let next = 1;
                          while (used.has(next) && next < 120) next++;
                          setTenures((prev) => [
                            ...prev,
                            {
                              months: next,
                              duration_days: defaultDaysForMonths(next),
                              price: "",
                            },
                          ]);
                        }}
                      >
                        <Plus size={13} />
                        Custom
                      </button>
                    </div>
                  </div>
                </>
              )}
              {member && (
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
                      title="Enter a 10-digit phone number"
                      required
                      maxLength={10}
                      placeholder="10-digit number"
                      defaultValue={m?.phone}
                    />
                  </label>
                </>
              )}
              {renew && m && (
                <div>
                  <h3>{m.name}</h3>
                  <p className="muted">Current end date: {date(m.end_date)}</p>
                </div>
              )}
              {(member || renew) && (
                <>
                  <label>
                    Plan
                    <select
                      name="plan"
                      value={pid}
                      required
                      onChange={(e) => {
                        const p = plans.find((x) => x.id === e.target.value)!;
                        const tiers = planTenuresOf(p);
                        const first = tiers[0];
                        setPid(p.id);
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
                          const m = Number(e.target.value);
                          const t =
                            chosenTenures.find((x) => x.months === m) ||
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
                        readOnly={renew}
                        min="1900-01-01"
                        max="2200-12-31"
                        value={start}
                        onChange={(e) => {
                          const v = e.target.value;
                          setStart(v);
                          if (v.length === 10)
                            setEnd(add(v, chosen!.duration_days));
                        }}
                      />
                    </label>
                    <label>
                      End date
                      <input
                        name="end_date"
                        required
                        type="date"
                        min={renew ? add(start, 1) : start}
                        value={end}
                        onChange={(e) => setEnd(e.target.value)}
                      />
                    </label>
                  </div>
                  <p className="muted">
                    You can change the end date to give extra days.
                  </p>
                </>
              )}
              {member && !m && (
                <>
                  <label className="checkPaid">
                    <input
                      type="checkbox"
                      checked={paid}
                      onChange={(e) => setPaid(e.target.checked)}
                    />
                    Record payment today
                  </label>
                  {paid && (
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
                  )}
                </>
              )}
              {member && (
                <>
                  <h3>
                    Other details <small>Optional</small>
                  </h3>
                  <label>
                    Email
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
                        type="date"
                        name="dob"
                        max={now}
                        defaultValue={m?.dob || ""}
                      />
                    </label>
                  </div>
                  <label>
                    Address
                    <textarea name="address" defaultValue={m?.address || ""} />
                  </label>
                  <label>
                    Emergency contact
                    <input name="emergency" defaultValue={m?.emergency || ""} />
                  </label>
                  <label>
                    Health notes
                    <textarea name="health" defaultValue={m?.health || ""} />
                  </label>
                  {m && (
                    <button
                      className="dangerText self-start"
                      type="button"
                      onClick={() => open("Delete member", id)}
                    >
                      <Trash2 size={16} />
                      Delete member
                    </button>
                  )}
                </>
              )}
              {payment && (
                <>
                  <label>
                    Member
                    <select
                      name="id"
                      defaultValue={id}
                      required
                      onChange={(e) => {
                        if (planTouched.current) return;
                        const selected = members.find(
                          (x) => x.id === e.target.value,
                        );
                        const mp = selected
                          ? plans.find((x) => x.id === selected.plan)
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
                        <option value={x.id} key={x.id}>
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
                            const value = e.target.value;
                            setPid(value);
                            const selectedPlan = plans.find(
                              (x) => x.id === value,
                            );
                            if (!selectedPlan) return;
                            const first = planTenuresOf(selectedPlan)[0];
                            setTenureMonths(first.months);
                            setAmount(String(first.price));
                          }}
                        >
                          <option value="">Select a plan (optional)</option>
                          {plans.map((x) => (
                            <option key={x.id} value={x.id}>
                              {x.name} · {money(x.price)} · {x.duration_days}{" "}
                              days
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
                              const m = Number(e.target.value);
                              const t =
                                chosenTenures.find((x) => x.months === m) ||
                                chosenTenures[0];
                              setTenureMonths(t.months);
                              setAmount(String(t.price));
                            }}
                          >
                            {chosenTenures.map((t) => (
                              <option key={t.months} value={t.months}>
                                {t.months}{" "}
                                {t.months === 1 ? "month" : "months"} ·{" "}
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
                      type="date"
                      name="paid_on"
                      max={now}
                      defaultValue={now}
                      required
                    />
                  </label>
                </>
              )}
              {(payment || renew) && (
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
                  disabled={busy}
                  className="outline"
                  onClick={close}
                >
                  Cancel
                </button>
                <button
                  className={"primary " + (clear || remove ? "danger" : "")}
                  disabled={busy}
                >
                  {busy ? "Saving…" : submit}
                </button>
              </div>
            </footer>
          </form>
        )}
      </div>
    </dialog>
  );
}
