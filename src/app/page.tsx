"use client";
import { createClient } from "@supabase/supabase-js";
import { useState, useEffect, useRef, FormEvent } from "react";
import {
  LayoutDashboard,
  Users,
  Wallet,
  Layers,
  Settings,
  ChevronDown,
  LogOut,
  Plus,
  CalendarDays,
  Check,
  ArrowRight,
} from "lucide-react";
import { type Data, today, date } from "./model";
import { Logo } from "./graphics";
import Views from "./views";
import Panel from "./panel";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const sb = url && key ? createClient(url, key) : null;
const tabs = ["Dashboard", "Members", "Payments", "Plans", "Settings"];
const actions = ["Add member", "Add member", "Record payment", "Add plan", ""];
const icons = [LayoutDashboard, Users, Wallet, Layers, Settings];
export type Fields = Record<string, string>;
export type Open = (title: string, id?: string) => void;
async function request(fields: Fields) {
  const token = (await sb?.auth.getSession())?.data.session?.access_token;
  const res = await fetch("/api/register", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(fields),
  });
  const json = await res.json();
  if (!res.ok) {
    if (res.status === 401 && fields.action === "read") return null;
    throw Error(json.error);
  }
  return json as Data;
}
async function checkAdmin(token?: string) {
  if (!token) return false;
  try {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action: "check" }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
export default function Home() {
  const [data, setData] = useState<Data | null>(),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [signup, setSignup] = useState(false),
    [busy, setBusy] = useState(false),
    [tab, setTab] = useState(0),
    [filter, setFilter] = useState(""),
    [panel, setPanel] = useState({ title: "", id: "" }),
    [now, setNow] = useState(today),
    [menu, setMenu] = useState(false);
  const initialized = useRef(false),
    lock = useRef(false),
    rev = useRef(0);
  const close = () => {
    setPanel({ title: "", id: "" });
    setError("");
  };
  function navigate(t: number, f = "") {
    setTab(t);
    setFilter(f);
    close();
    setMenu(false);
    window.scrollTo(0, 0);
  }
  const open: Open = (title, id = "") => {
    setError("");
    setPanel({ title, id });
  };
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    async function read() {
      const n = rev.current;
      try {
        const d = await request({ action: "read" });
        if (n === rev.current && !lock.current) setData(d);
      } catch (e) {
        const msg = (e as Error).message;
        if (sb && msg.includes("Gym not found")) {
          const token = (await sb.auth.getSession()).data.session?.access_token;
          if (await checkAdmin(token)) {
            location.replace("/admin");
            return;
          }
        }
        if (n === rev.current) setError(msg);
      }
    }
    void read();
  }, []);
  useEffect(() => {
    const tick = setInterval(() => setNow(today()), 30000);
    const onFocus = () => {
      setNow(today());
      if (data && !panel.title && !lock.current && tab !== 4) {
        const n = rev.current;
        request({ action: "read" })
          .then((d) => {
            if (n === rev.current && !lock.current) {
              if (d && d.gym.gym_id !== data.gym.gym_id) location.reload();
              else setData(d);
            }
          })
          .catch(() => {});
      }
    };
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(tick);
      window.removeEventListener("focus", onFocus);
    };
  }, [data, panel, tab]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3200);
    return () => clearTimeout(timer);
  }, [notice]);
  async function save(fields: Fields, message = ""): Promise<boolean> {
    if (lock.current) return false;
    lock.current = true;
    rev.current++;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { action, email, password, name } = fields;
      const cleanNum = (raw?: string) => {
        let d = (raw || "").replace(/\D/g, "");
        if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
        if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
        return d;
      };
      if (action === "logout") {
        if (sb) {
          const { error } = await sb.auth.signOut({ scope: "local" });
          if (error) throw error;
        } else await request(fields);
        setData(null);
        navigate(0);
        setSignup(false);
        return true;
      }
      if (action === "signup") {
        const gymPhone = cleanNum(fields.phone);
        const ownerPhone = cleanNum(fields.owner_phone);
        const ownerName = (fields.owner_name || "").trim();
        const address = (fields.address || "").trim();
        if (!name?.trim()) throw Error("Enter your gym name.");
        if (!/^\d{10}$/.test(gymPhone))
          throw Error("Enter a valid 10-digit gym mobile number.");
        if (!ownerName) throw Error("Enter the gym owner name.");
        if (!/^\d{10}$/.test(ownerPhone))
          throw Error("Enter a valid 10-digit gym owner mobile number.");
        if (!address) throw Error("Enter the gym complete address.");
        fields = {
          ...fields,
          name: name.trim(),
          phone: gymPhone,
          owner_name: ownerName,
          owner_phone: ownerPhone,
          address,
        };
      }
      if (sb && ["login", "signup"].includes(action)) {
        const result =
          action === "login"
            ? await sb.auth.signInWithPassword({ email, password })
            : await sb.auth.signUp({
                email,
                password,
                options: {
                  data: {
                    gym_name: fields.name,
                    phone: fields.phone,
                    owner_name: fields.owner_name,
                    owner_phone: fields.owner_phone,
                    address: fields.address,
                  },
                },
              });
        if (result.error) throw result.error;
        if (!result.data.session) {
          setSignup(false);
          setNotice("Check your email to confirm your account.");
          return true;
        }
        if (action === "login" && (await checkAdmin(result.data.session.access_token))) {
          location.replace("/admin");
          return true;
        }
        fields = { action: "read" };
      }
      const d = await request({ ...fields, expected: data?.gym.gym_id || "" });
      setData(d);
      close();
      setNotice(message);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void save({
      ...(Object.fromEntries(new FormData(e.currentTarget)) as Fields),
      action: signup ? "signup" : "login",
    });
  }
  if (data === undefined)
    return (
      <main className="auth">
        <div className="authBrand">
          <Logo />
          <p className="authTagline">
            Skip Paperwork, <span>Use RepGrid</span>
          </p>
        </div>
        {error ? (
          <>
            <p className="error">{error}</p>
            <button className="primary" onClick={() => location.reload()}>
              Try again
            </button>
          </>
        ) : (
          <p role="status" className="muted">
            Opening register…
          </p>
        )}
      </main>
    );
  if (!data)
    return (
      <main className={`auth ${signup ? "authSignup" : ""}`}>
        <div className="authBrand">
          <Logo />
          <p className="authTagline">
            Skip Paperwork, <span>Use RepGrid</span>
          </p>
        </div>
        <form onSubmit={login} className="box stack">
          <h1>{signup ? "Create your gym" : "Sign in"}</h1>
          {signup && (
            <>
              <div className="pair">
                <label>
                  Gym name *
                  <input
                    name="name"
                    placeholder="e.g. Iron House Gym"
                    required
                  />
                </label>
                <label>
                  Mobile number *
                  <input
                    name="phone"
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]{10}"
                    maxLength={10}
                    title="Enter a 10-digit mobile number"
                    placeholder="10-digit gym number"
                    required
                  />
                </label>
              </div>
              <div className="pair">
                <label>
                  Gym owner name *
                  <input
                    name="owner_name"
                    placeholder="Owner full name"
                    required
                  />
                </label>
                <label>
                  Gym owner mobile number *
                  <input
                    name="owner_phone"
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]{10}"
                    maxLength={10}
                    title="Enter a 10-digit mobile number"
                    placeholder="10-digit owner number"
                    required
                  />
                </label>
              </div>
              <label>
                Gym complete address *
                <textarea
                  name="address"
                  rows={2}
                  placeholder="Building, street, area, city, pincode"
                  required
                />
              </label>
            </>
          )}
          <label>
            Email {signup ? "*" : ""}
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label>
            Password {signup ? "*" : ""}
            <input
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete={signup ? "new-password" : "current-password"}
              placeholder="At least 8 characters"
            />
          </label>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          {notice && <p>{notice}</p>}
          <button className="primary" disabled={busy}>
            {busy ? "Please wait…" : signup ? "Sign up" : "Sign in"}{" "}
            <ArrowRight size={17} />
          </button>
          <button
            type="button"
            onClick={() => {
              setSignup(!signup);
              setError("");
              setNotice("");
            }}
          >
            {signup ? "Have an account? Sign in" : "New gym? Create an account"}
          </button>
          {!sb && (
            <button
              type="button"
              className="outline"
              onClick={() => save({ action: "demo" })}
            >
              Open sample gym
            </button>
          )}
        </form>
      </main>
    );
  return (
    <>
      <header>
        <div className="wrap top">
          <button onClick={() => navigate(0)} aria-label="RepGrid dashboard">
            <Logo />
          </button>
          <nav>
            {tabs.map((s, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={s}
                  className={tab === i ? "selected" : ""}
                  onClick={() => navigate(i)}
                >
                  <Icon size={18} />
                  {s}
                </button>
              );
            })}
          </nav>
          <div className="relative ml-auto">
            <button
              className="gym"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              <span className="avatar">
                {data.gym.name
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((x) => x[0])
                  .join("")
                  .toUpperCase()}
              </span>
              <span className="truncate">{data.gym.name}</span>
              <ChevronDown size={15} />
            </button>
            {menu && (
              <>
                <button
                  className="dismiss"
                  aria-label="Close account menu"
                  onClick={() => setMenu(false)}
                />
                <div className="dropdown box">
                  <p>{data.email}</p>
                  <button onClick={() => navigate(4)}>
                    <Settings size={16} />
                    Settings
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => {
                      setMenu(false);
                      save({ action: "logout" });
                    }}
                  >
                    <LogOut size={16} />
                    Sign out
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="pageTitle">
          <div className="flex items-center titleGroup">
            <h1>{tabs[tab]}</h1>
            {tab === 0 && (
              <span className="today">
                <CalendarDays size={16} />
                {new Date(now).toLocaleDateString("en-GB", {
                  weekday: "short",
                  timeZone: "UTC",
                })}
                , {date(now)}
              </span>
            )}
          </div>
          {actions[tab] && (
            <button className="primary" onClick={() => open(actions[tab])}>
              <Plus size={19} />
              {actions[tab]}
            </button>
          )}
        </div>
        {error && !panel.title && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <Views
          key={tab + filter}
          {...{ data, tab, now, open, navigate, filter, save, busy }}
        />
      </main>
      {panel.title && (
        <Panel
          key={panel.title + panel.id}
          {...{ ...panel, data, now, open, close, save, busy, error }}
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
