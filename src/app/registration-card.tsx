"use client";
import { useState, useSyncExternalStore } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  PenLine,
  Plus,
} from "lucide-react";
import { type Data, slugifyGymName } from "./model";
import type { Fields } from "./page";

const emptySubscribe = () => () => {};

export default function RegistrationCard({
  data,
  busy,
  save,
}: {
  data: Data;
  busy: boolean;
  save: (b: Fields, msg: string) => Promise<boolean>;
}) {
  const { gym, plans, form, formReady } = data;
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const origin = useSyncExternalStore(
    emptySubscribe,
    () => window.location.origin,
    () => "",
  );
  const [slug, setSlug] = useState(form?.slug || slugifyGymName(gym.name));
  const [heading, setHeading] = useState(
    form?.heading || "Start the membership",
  );
  const [subheading, setSubheading] = useState(
    form?.subheading ||
      "Fill in your details below and we'll get your membership activated at the front desk.",
  );
  const [notesLabel, setNotesLabel] = useState(form?.notes_label || "Notes");
  const [notesPlaceholder, setNotesPlaceholder] = useState(
    form?.notes_placeholder ||
      "Fitness goals, preferred timing, or injuries (optional)",
  );
  const [submitLabel, setSubmitLabel] = useState(
    form?.submit_label || "Start membership",
  );
  const [successMessage, setSuccessMessage] = useState(
    form?.success_message ||
      "You're registered! Visit the front desk to complete payment and start training.",
  );
  const [requireEmail, setRequireEmail] = useState(
    form?.require_email ?? false,
  );
  const [requireDob, setRequireDob] = useState(form?.require_dob ?? false);
  const [enabled, setEnabled] = useState(form?.enabled ?? true);

  function syncDraft() {
    setSlug(form?.slug || slugifyGymName(gym.name));
    setHeading(form?.heading || "Start the membership");
    setSubheading(
      form?.subheading ||
        "Fill in your details below and we'll get your membership activated at the front desk.",
    );
    setNotesLabel(form?.notes_label || "Notes");
    setNotesPlaceholder(
      form?.notes_placeholder ||
        "Fitness goals, preferred timing, or injuries (optional)",
    );
    setSubmitLabel(form?.submit_label || "Start membership");
    setSuccessMessage(
      form?.success_message ||
        "You're registered! Visit the front desk to complete payment and start training.",
    );
    setRequireEmail(form?.require_email ?? false);
    setRequireDob(form?.require_dob ?? false);
    setEnabled(form?.enabled ?? true);
  }

  const formPath = form ? `/join/${form.slug}` : "";
  const fullUrl = form ? (origin ? `${origin}${formPath}` : formPath) : "";

  async function copyLink() {
    if (!fullUrl) return;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors on restricted contexts
    }
  }

  async function submitForm(e: React.FormEvent) {
    e.preventDefault();
    const ok = await save(
      {
        action: "form",
        slug: slugifyGymName(slug || gym.name),
        heading,
        subheading,
        notes_label: notesLabel,
        notes_placeholder: notesPlaceholder,
        submit_label: submitLabel,
        success_message: successMessage,
        require_email: String(requireEmail),
        require_dob: String(requireDob),
        enabled: String(enabled),
      },
      form ? "Registration form updated" : "Registration form created",
    );
    if (ok) setEditing(false);
  }

  async function quickCreate() {
    await save(
      {
        action: "form",
        slug: "",
        heading: "Start the membership",
        subheading:
          "Fill in your details below and we'll get your membership activated at the front desk.",
        notes_label: "Notes",
        notes_placeholder:
          "Fitness goals, preferred timing, or injuries (optional)",
        submit_label: "Start membership",
        success_message:
          "You're registered! Visit the front desk to complete payment and start training.",
        require_email: "false",
        require_dob: "false",
        enabled: "true",
      },
      "Registration form created",
    );
  }

  return (
    <section className="box stack pad regCard">
      <div className="regCardHead">
        <div>
          <h2>Registration form</h2>
          <p className="muted mt-1">
            Share a unique signup link with new members. Submissions sync
            straight to your Members page.
          </p>
        </div>
        {form && !editing && (
          <span className={`regBadge ${form.enabled ? "live" : "paused"}`}>
            <i className={`dot ${form.enabled ? "Active" : "Expiring"}`} />
            {form.enabled ? "Live" : "Paused"}
          </span>
        )}
      </div>

      {formReady === false && (
        <p className="error">
          Database update needed: run <code>supabase-registration-form.sql</code>{" "}
          once in Supabase SQL Editor to enable registration forms.
        </p>
      )}

      {!form && !editing && (
        <div className="regEmpty">
          <p>
            No registration form yet for <strong>{gym.name}</strong>. Your link
            will look like{" "}
            <span className="num">/join/{slugifyGymName(gym.name)}</span> and
            automatically shows your saved plans ({plans.length}).
          </p>
          <div className="flex gap-2 flex-wrap">
            <button
              type="button"
              className="primary"
              disabled={busy || formReady === false}
              onClick={quickCreate}
            >
              <Plus size={17} />
              {busy ? "Creating…" : "Create registration form"}
            </button>
            <button
              type="button"
              className="outline"
              disabled={busy || formReady === false}
              onClick={() => {
                syncDraft();
                setEditing(true);
              }}
            >
              Customize first
            </button>
          </div>
        </div>
      )}

      {form && !editing && (
        <div className="stack">
          <div className="regLinkBox">
            <Link2 size={16} className="shrink-0" />
            <code className="regLinkText">{fullUrl}</code>
          </div>
          <div className="flex gap-2 flex-wrap">
            <button type="button" className="primary" onClick={copyLink}>
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? "Copied link" : "Copy link"}
            </button>
            <a
              className="outline"
              href={formPath}
              target="_blank"
              rel="noreferrer"
            >
              <ExternalLink size={16} />
              Open form
            </a>
            <button
              type="button"
              className="outline"
              disabled={busy}
              onClick={() => {
                syncDraft();
                setEditing(true);
              }}
            >
              <PenLine size={15} />
              Edit form
            </button>
          </div>
          <p className="muted">
            Includes: Name, Mobile number, Gender, Address, Email
            {form.require_email ? " (required)" : " (optional)"}, DOB
            {form.require_dob ? " (required)" : " (optional)"}, Plan (
            {plans.length} saved), Months, and {form.notes_label}.
          </p>
          {!plans.length && (
            <p className="error">
              Add at least one plan in the Plans tab so new members can pick a
              plan on your form.
            </p>
          )}
        </div>
      )}

      {editing && (
        <form className="stack" onSubmit={submitForm}>
          <label>
            Unique form link
            <div className="regSlugInput">
              <span>/join/</span>
              <input
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                onBlur={() => setSlug(slugifyGymName(slug || gym.name))}
                placeholder={slugifyGymName(gym.name)}
                required
              />
            </div>
          </label>
          <p className="muted">
            Lowercase letters, numbers, and hyphens only. Each gym gets its own
            unique URL.
          </p>
          <label>
            Form heading
            <input
              value={heading}
              onChange={(e) => setHeading(e.target.value)}
              placeholder="Start the membership"
              required
            />
          </label>
          <label>
            Subheading
            <textarea
              rows={2}
              value={subheading}
              onChange={(e) => setSubheading(e.target.value)}
            />
          </label>
          <div className="pair">
            <label>
              Notes field label
              <input
                value={notesLabel}
                onChange={(e) => setNotesLabel(e.target.value)}
                placeholder="Notes"
                required
              />
            </label>
            <label>
              Submit button label
              <input
                value={submitLabel}
                onChange={(e) => setSubmitLabel(e.target.value)}
                placeholder="Start membership"
                required
              />
            </label>
          </div>
          <label>
            Notes placeholder
            <input
              value={notesPlaceholder}
              onChange={(e) => setNotesPlaceholder(e.target.value)}
              placeholder="Fitness goals, preferred timing, or injuries (optional)"
            />
          </label>
          <label>
            Confirmation message
            <textarea
              rows={2}
              value={successMessage}
              onChange={(e) => setSuccessMessage(e.target.value)}
            />
          </label>
          <div className="regChecks">
            <label className="checkPaid">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
              />
              Accepting new registrations
            </label>
            <label className="checkPaid">
              <input
                type="checkbox"
                checked={requireEmail}
                onChange={(e) => setRequireEmail(e.target.checked)}
              />
              Require email address
            </label>
            <label className="checkPaid">
              <input
                type="checkbox"
                checked={requireDob}
                onChange={(e) => setRequireDob(e.target.checked)}
              />
              Require date of birth
            </label>
          </div>
          <div className="flex gap-2 flex-wrap">
            <button className="primary" disabled={busy}>
              {busy ? "Saving…" : form ? "Save form" : "Create form"}
            </button>
            <button
              type="button"
              className="outline"
              disabled={busy}
              onClick={() => {
                syncDraft();
                setEditing(false);
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
