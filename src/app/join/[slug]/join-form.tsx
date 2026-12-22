"use client";
import { FormEvent, useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Check,
  Dumbbell,
  Phone,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  date,
  endDateForMonths,
  money,
  monthsForDays,
  today,
  type PlanTenure,
} from "@/app/model";

type PublicPlan = {
  id: string;
  name: string;
  price: number;
  duration_days: number;
  tenures?: PlanTenure[];
};

type PublicForm = {
  slug: string;
  heading: string;
  subheading: string;
  notes_label: string;
  notes_placeholder: string;
  submit_label: string;
  success_message: string;
  require_email: boolean;
  require_dob: boolean;
};

type Confirmation = {
  gymName: string;
  gymPhone: string;
  memberName: string;
  planName: string;
  months: number;
  start_date: string;
  end_date: string;
  message: string;
};

const quickMonths = [1, 3, 6, 12];

export default function JoinForm({
  gym,
  form,
  plans,
}: {
  gym: { name: string; phone: string };
  form: PublicForm;
  plans: PublicPlan[];
}) {
  const defaultPlan = plans[0];
  const initialMonths = defaultPlan
    ? defaultPlan.tenures?.[0]?.months ??
      monthsForDays(defaultPlan.duration_days)
    : 1;
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState("");
  const [address, setAddress] = useState("");
  const [planId, setPlanId] = useState(defaultPlan?.id || "");
  const [months, setMonths] = useState(initialMonths);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<Confirmation | null>(null);

  const now = useMemo(() => today(), []);
  const selectedPlan = plans.find((p) => p.id === planId) || defaultPlan;
  const planTenures = useMemo(
    () =>
      selectedPlan?.tenures && selectedPlan.tenures.length
        ? selectedPlan.tenures
        : [],
    [selectedPlan],
  );
  const matchedTenure = planTenures.find((t) => t.months === months);
  const endPreview = selectedPlan
    ? matchedTenure
      ? new Date(Date.parse(now) + 86400000 * matchedTenure.duration_days)
          .toISOString()
          .slice(0, 10)
      : endDateForMonths(now, selectedPlan.duration_days, Math.max(1, months))
    : "";
  const estimatedFee = selectedPlan
    ? matchedTenure
      ? matchedTenure.price
      : selectedPlan.duration_days > 0
        ? Math.round(
            (selectedPlan.price / monthsForDays(selectedPlan.duration_days)) *
              Math.max(1, months),
          )
        : selectedPlan.price
    : 0;

  function pickPlan(p: PublicPlan) {
    setPlanId(p.id);
    setMonths(p.tenures?.[0]?.months ?? monthsForDays(p.duration_days));
  }

  function resetForAnother() {
    setDone(null);
    setName("");
    setPhone("");
    setEmail("");
    setDob("");
    setGender("");
    setAddress("");
    setNotes("");
    setError("");
    if (defaultPlan) {
      setPlanId(defaultPlan.id);
      setMonths(
        defaultPlan.tenures?.[0]?.months ??
          monthsForDays(defaultPlan.duration_days),
      );
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selectedPlan || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/join/${encodeURIComponent(form.slug)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          email,
          dob,
          gender,
          address,
          plan: selectedPlan.id,
          months,
          notes,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw Error(json.error || "Could not submit registration.");
      setDone(json as Confirmation);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const formattedPhone =
    gym.phone && gym.phone.length === 10
      ? `${gym.phone.slice(0, 5)} ${gym.phone.slice(5)}`
      : gym.phone;

  return (
    <main className="joinPage">
      <div className="joinTopStrip" />
      <header className="joinHero">
        <div className="joinWrap joinHeroTop">
          <span className="joinGymMark">
            <Dumbbell size={16} />
            {gym.name}
          </span>
          <span className="joinPowered">
            <img
              src="/repgrid-logo.png"
              alt="RepGrid"
              className="joinBrandLogo"
            />
          </span>
        </div>
        <div className="joinWrap joinHeroBody">
          <span className="joinEyebrow">
            <Sparkles size={13} />
            Official membership registration
          </span>
          <h1>Join {gym.name}</h1>
          <p className="joinLead">
            Lock in your plan, pick your months, and get ready to train. Takes
            less than a minute.
          </p>
          <div className="joinMetaRow">
            <span>
              <ShieldCheck size={15} />
              Synced straight to {gym.name}
            </span>
            <span>
              <CalendarDays size={15} />
              Starts today · {date(now)}
            </span>
            {gym.phone && (
              <a href={`tel:+91${gym.phone}`}>
                <Phone size={15} />
                {formattedPhone}
              </a>
            )}
          </div>
        </div>
      </header>

      <div className="joinWrap joinContent">
        {done ? (
          <section className="joinCard joinSuccess">
            <div className="joinSuccessIcon">
              <Check size={28} strokeWidth={2.6} />
            </div>
            <span className="joinStepTag">Registration complete</span>
            <h2>Welcome to {done.gymName}, {done.memberName}!</h2>
            <p className="joinCardSub">{done.message}</p>
            <div className="joinSummaryGrid">
              <div>
                <span>Plan</span>
                <strong>{done.planName}</strong>
              </div>
              <div>
                <span>Duration</span>
                <strong className="num">
                  {done.months} {done.months === 1 ? "month" : "months"}
                </strong>
              </div>
              <div>
                <span>Starts</span>
                <strong className="num">{date(done.start_date)}</strong>
              </div>
              <div>
                <span>Valid until</span>
                <strong className="num">{date(done.end_date)}</strong>
              </div>
            </div>
            <div className="flex gap-3 flex-wrap justify-center mt-2">
              <button
                type="button"
                className="primary"
                onClick={resetForAnother}
              >
                Register another member
              </button>
              {done.gymPhone && (
                <a className="outline" href={`tel:+91${done.gymPhone}`}>
                  <Phone size={15} />
                  Call {done.gymName}
                </a>
              )}
            </div>
          </section>
        ) : (
          <section className="joinCard">
            <div className="joinCardHeader">
              <div>
                <span className="joinStepTag">New member pass</span>
                <h2>{form.heading}</h2>
                {form.subheading && (
                  <p className="joinCardSub">{form.subheading}</p>
                )}
              </div>
            </div>

            {!plans.length ? (
              <div className="joinNoPlans">
                <h3>Plans coming soon</h3>
                <p>
                  {gym.name} hasn&apos;t added membership plans yet. Please
                  contact the front desk to register.
                </p>
              </div>
            ) : (
              <form className="joinFormBody" onSubmit={onSubmit}>
                <fieldset className="joinSection">
                  <legend>
                    <span className="joinNum">01</span> Your details
                  </legend>
                  <div className="joinGrid">
                    <label>
                      Name *
                      <input
                        name="name"
                        autoComplete="name"
                        placeholder="Your full name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                      />
                    </label>
                    <label>
                      Mobile number *
                      <div className="joinPhoneInput">
                        <span>+91</span>
                        <input
                          name="phone"
                          type="tel"
                          inputMode="numeric"
                          autoComplete="tel-national"
                          placeholder="10-digit mobile number"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          required
                        />
                      </div>
                    </label>
                    <label>
                      Email {form.require_email ? "*" : "(optional)"}
                      <input
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required={form.require_email}
                      />
                    </label>
                    <label>
                      Date of birth {form.require_dob ? "*" : "(optional)"}
                      <input
                        name="dob"
                        type="date"
                        max={now}
                        min="1900-01-01"
                        value={dob}
                        onChange={(e) => setDob(e.target.value)}
                        required={form.require_dob}
                      />
                    </label>
                    <label>
                      Gender *
                      <select
                        name="gender"
                        value={gender}
                        onChange={(e) => setGender(e.target.value)}
                        required
                      >
                        <option value="">Select gender</option>
                        <option value="Female">Female</option>
                        <option value="Male">Male</option>
                        <option value="Other">Other</option>
                      </select>
                    </label>
                    <label className="joinFull">
                      Address *
                      <textarea
                        name="address"
                        rows={2}
                        maxLength={500}
                        placeholder="House/Flat no., street, area, city"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        required
                      />
                    </label>
                  </div>
                </fieldset>

                <fieldset className="joinSection">
                  <legend>
                    <span className="joinNum">02</span> Choose plan &amp; months
                  </legend>
                  <div className="joinPlans" role="radiogroup" aria-label="Plan">
                    {plans.map((p) => {
                      const active = selectedPlan?.id === p.id;
                      const tiers =
                        p.tenures && p.tenures.length > 1 ? p.tenures : null;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          className={`joinPlanCard ${active ? "active" : ""}`}
                          onClick={() => pickPlan(p)}
                        >
                          <div className="joinPlanTop">
                            <strong>{p.name}</strong>
                            <span className="joinRadio" aria-hidden>
                              {active && <Check size={12} strokeWidth={3} />}
                            </span>
                          </div>
                          <div className="joinPlanPrice num">
                            {tiers
                              ? `From ${money(tiers[0].price)}`
                              : money(p.price)}
                          </div>
                          {tiers ? (
                            <div className="joinPlanTiers">
                              {tiers.map((t) => (
                                <span key={t.months} className="num">
                                  {t.months}m · {money(t.price)}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <small>{p.duration_days} days cycle</small>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="joinMonthsRow">
                    <div className="flex flex-col gap-2">
                      <span className="joinMiniLabel">
                        {planTenures.length > 1
                          ? "Select tenure (months) *"
                          : "Months *"}
                      </span>
                      <div className="joinMonthPills">
                        {planTenures.length > 0
                          ? planTenures.map((t) => (
                              <button
                                key={t.months}
                                type="button"
                                className={`joinPill ${months === t.months ? "active" : ""}`}
                                onClick={() => setMonths(t.months)}
                              >
                                {t.months} {t.months === 1 ? "mo" : "mos"} ·{" "}
                                {money(t.price)}
                              </button>
                            ))
                          : quickMonths.map((m) => (
                              <button
                                key={m}
                                type="button"
                                className={`joinPill ${months === m ? "active" : ""}`}
                                onClick={() => setMonths(m)}
                              >
                                {m} {m === 1 ? "mo" : "mos"}
                              </button>
                            ))}
                      </div>
                    </div>
                    <label className="joinMonthsInput">
                      Custom months
                      <input
                        name="months"
                        type="number"
                        min={1}
                        max={36}
                        inputMode="numeric"
                        value={months}
                        onChange={(e) =>
                          setMonths(
                            Math.max(
                              1,
                              Math.min(36, Number(e.target.value) || 1),
                            ),
                          )
                        }
                        required
                      />
                    </label>
                  </div>

                  {selectedPlan && (
                    <div className="joinEstimate">
                      <div>
                        <span>Selected plan</span>
                        <strong>{selectedPlan.name}</strong>
                      </div>
                      <div>
                        <span>Duration</span>
                        <strong className="num">
                          {months} {months === 1 ? "month" : "months"}
                        </strong>
                      </div>
                      <div>
                        <span>Valid until</span>
                        <strong className="num">{date(endPreview)}</strong>
                      </div>
                      <div>
                        <span>
                          {matchedTenure ? "Plan fee" : "Estimated fee"}
                        </span>
                        <strong className="num">{money(estimatedFee)}</strong>
                      </div>
                    </div>
                  )}
                </fieldset>

                <fieldset className="joinSection">
                  <legend>
                    <span className="joinNum">03</span> {form.notes_label}
                  </legend>
                  <label>
                    <span className="sr-only">{form.notes_label}</span>
                    <textarea
                      name="notes"
                      rows={3}
                      maxLength={1000}
                      placeholder={form.notes_placeholder}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                  </label>
                </fieldset>

                {error && (
                  <p className="error joinError" role="alert">
                    {error}
                  </p>
                )}

                <div className="joinSubmitBar">
                  <p className="muted">
                    No online payment required now. Finalize payment at{" "}
                    <strong>{gym.name}</strong> front desk.
                  </p>
                  <button className="joinSubmitBtn" disabled={busy}>
                    {busy ? "Registering…" : form.submit_label}
                    {!busy && <ArrowRight size={18} />}
                  </button>
                </div>
              </form>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
