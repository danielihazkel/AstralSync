"use client";

import { apiError } from "@/lib/connectivity";
import { useRouter } from "next/navigation";
import { useEffect, useReducer, useState } from "react";
import type { HouseSystem } from "@astralsync/astro-core";
import { loadChartSettings } from "@/lib/chartSettings";
import { profileInputSchema } from "@/lib/validation";
import {
  HOUSE_SYSTEM_NAMES,
  TIME_CERTAINTY_LABELS,
  formatBirthDate,
  formatOffset,
} from "@/components/format";
import CitySearch from "./CitySearch";
import OffsetReview from "./OffsetReview";
import { detectScript, type WizardDraft, type WizardInitial } from "./types";
import { useT } from "@/components/i18n/useT";
import type { TFunction } from "@/lib/i18n/translate";
import styles from "./wizard.module.css";
import { useRefreshView } from "@/components/view/useView";

const STEPS = ["Date", "Time", "Birthplace", "Time zone", "Name", "Review"];

const EMPTY_DRAFT: WizardDraft = {
  birthDate: "",
  timeCertainty: "exact",
  birthTime: "",
  city: null,
  offsetOverridden: false,
  overrideOffsetMinutes: null,
  displayName: "",
  fullBirthName: "",
  hebrewBirthName: "",
  transliteration: "",
};

type Action = { kind: "patch"; patch: Partial<WizardDraft> };

function reducer(draft: WizardDraft, action: Action): WizardDraft {
  return { ...draft, ...action.patch };
}

function isRealDate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

/** Draft → API payload (the shape `profileInputSchema` validates). */
function buildPayload(draft: WizardDraft, houseSystem: HouseSystem) {
  const script = detectScript(draft.fullBirthName);
  let fullBirthName: string | null = draft.fullBirthName.trim() || null;
  let hebrewBirthName: string | null = draft.hebrewBirthName.trim() || null;
  if (script === "hebrew") {
    // Hebrew typed into the main field auto-routes to the dedicated Hebrew
    // name (stepError blocks the case where both fields hold Hebrew).
    hebrewBirthName = hebrewBirthName ?? fullBirthName;
    fullBirthName = null;
  } else if (script === "other") {
    // Non-Latin, non-Hebrew names go through the transliteration path —
    // Pythagorean numerology needs Latin letters. Empty transliteration
    // means the user skipped name numbers.
    fullBirthName = draft.transliteration.trim() || null;
  }
  return {
    displayName: draft.displayName.trim(),
    fullBirthName,
    hebrewBirthName,
    birthDate: draft.birthDate,
    birthTime: draft.timeCertainty === "unknown" ? null : draft.birthTime,
    timeCertainty: draft.timeCertainty,
    birthCityGeonameId: draft.city?.geonameId ?? null,
    birthLat: draft.city?.lat,
    birthLng: draft.city?.lng,
    tzIana: draft.city?.tzIana,
    utcOffsetMinutes: draft.offsetOverridden
      ? (draft.overrideOffsetMinutes ?? undefined)
      : undefined,
    offsetOverridden: draft.offsetOverridden,
    houseSystem,
  };
}

function stepError(step: number, draft: WizardDraft, t: TFunction): string | null {
  switch (step) {
    case 0:
      return isRealDate(draft.birthDate)
        ? null
        : t("Enter a valid birth date (YYYY-MM-DD).");
    case 1:
      if (draft.timeCertainty === "unknown") return null;
      return /^([01]\d|2[0-3]):[0-5]\d$/.test(draft.birthTime)
        ? null
        : t("Enter the birth time as HH:MM (24-hour).");
    case 2:
      return draft.city ? null : t("Select the birth city.");
    case 3:
      if (draft.offsetOverridden && draft.overrideOffsetMinutes === null) {
        return t("Set the override offset, or turn the override off.");
      }
      return null;
    case 4: {
      if (!draft.displayName.trim()) {
        return t("Enter a display name for this profile.");
      }
      const hebrew = draft.hebrewBirthName.trim();
      if (hebrew && !/[֐-׿]/.test(hebrew)) {
        return t("The Hebrew name must contain Hebrew letters.");
      }
      if (hebrew && detectScript(draft.fullBirthName) === "hebrew") {
        return t(
          "Hebrew appears in both name fields — keep it in the Hebrew name field only.",
        );
      }
      return null;
    }
    default:
      return null;
  }
}

export default function OnboardingWizard({
  mode,
  profileId,
  initial,
  prefill,
}: {
  mode: "create" | "edit";
  profileId?: number;
  initial?: WizardInitial;
  /** Create mode: fields carried in from elsewhere (the moment chart's
   *  "Save as a profile") — the rest start empty. */
  prefill?: Partial<WizardDraft>;
}) {
  const t = useT();
  const router = useRouter();
  const refreshView = useRefreshView();
  const [draft, dispatch] = useReducer(
    reducer,
    initial ?? { ...EMPTY_DRAFT, ...prefill },
  );
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Edit mode carries the profile's own system; a new profile starts from
  // the per-browser default (read after mount — localStorage is client-only
  // and the server render must match).
  const [houseSystem, setHouseSystem] = useState<HouseSystem>(
    initial?.houseSystem ?? "placidus",
  );
  useEffect(() => {
    if (mode === "create" && !initial?.houseSystem) {
      setHouseSystem(loadChartSettings().defaultHouseSystem);
    }
  }, [mode, initial?.houseSystem]);

  const patch = (p: Partial<WizardDraft>) => {
    dispatch({ kind: "patch", patch: p });
    setError(null);
  };

  function next() {
    const err = stepError(step, draft, t);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  }

  function back() {
    setError(null);
    setSubmitError(null);
    setStep((s) => Math.max(s - 1, 0));
  }

  async function submit() {
    const payload = buildPayload(draft, houseSystem);
    const parsed = profileInputSchema.safeParse(payload);
    if (!parsed.success) {
      setSubmitError(
        parsed.error.issues
          .map((i) => `${i.path.join(".") || "input"}: ${i.message}`)
          .join(" · "),
      );
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    const url =
      mode === "edit" ? `/api/profiles/${profileId}` : "/api/profiles";
    const res = await fetch(url, {
      method: mode === "edit" ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).catch(() => null);

    if (!res) {
      setSubmitting(false);
      setSubmitError(apiError(t, "request"));
      return;
    }
    if (res.ok) {
      const view = await res.json();
      router.push(
        mode === "edit"
          ? `/profile?id=${view.profile.id}`
          : `/profile?id=${view.profile.id}&welcome=1`,
      );
      refreshView();
      return;
    }
    setSubmitting(false);
    const body = await res.json().catch(() => null);
    if (body?.error === "unknown_city") {
      setStep(2);
      setError(t("That city no longer exists in the local dataset — pick again."));
    } else if (body?.error === "conflict") {
      setSubmitError(
        t(
          "This profile was edited elsewhere at the same time. Reload the page and try again.",
        ),
      );
    } else if (body?.error === "invalid_input") {
      setSubmitError(
        (body.issues ?? [])
          .map(
            (i: { path: (string | number)[]; message: string }) =>
              `${i.path.join(".") || "input"}: ${i.message}`,
          )
          .join(" · ") || t("Invalid input."),
      );
    } else {
      setSubmitError(t("Something went wrong saving the profile."));
    }
  }

  const script = detectScript(draft.fullBirthName);
  const payloadPreview = buildPayload(draft, houseSystem);

  return (
    <div className={styles.wizard}>
      <ol className={styles.steps} aria-label={t("Onboarding steps")}>
        {STEPS.map((label, i) => (
          <li
            key={label}
            className={i === step ? styles.stepActive : styles.step}
            aria-current={i === step ? "step" : undefined}
          >
            {t(label)}
          </li>
        ))}
      </ol>

      <section className={styles.panel}>
        {step === 0 && (
          <>
            <h2>{t("When were you born?")}</h2>
            <label className={styles.field}>
              {t("Birth date")}
              <input
                type="date"
                value={draft.birthDate}
                onChange={(e) => patch({ birthDate: e.target.value })}
              />
            </label>
          </>
        )}

        {step === 1 && (
          <>
            <h2>{t("What time?")}</h2>
            <div role="radiogroup" aria-label={t("Birth time certainty")}>
              {(["exact", "approx", "unknown"] as const).map((c) => (
                <label key={c} className={styles.radioRow}>
                  <input
                    type="radio"
                    name="timeCertainty"
                    checked={draft.timeCertainty === c}
                    onChange={() => patch({ timeCertainty: c })}
                  />
                  {t(TIME_CERTAINTY_LABELS[c])}
                </label>
              ))}
            </div>
            {draft.timeCertainty !== "unknown" && (
              <label className={styles.field}>
                {t("Birth time (24-hour)")}
                <input
                  type="time"
                  value={draft.birthTime}
                  onChange={(e) => patch({ birthTime: e.target.value })}
                />
              </label>
            )}
            {draft.timeCertainty === "approx" && (
              <p className={styles.hint}>
                {t(
                  "Time-sensitive placements (Ascendant, houses, a Moon near a sign boundary) will be marked as uncertain.",
                )}
              </p>
            )}
            {draft.timeCertainty === "unknown" && (
              <p className={styles.notice}>
                {t(
                  "No problem — you’ll get a solar chart: planets in signs and the aspects between them. The Ascendant, the twelve houses, and exact Moon degrees depend on the time of day, so they’ll be left out rather than guessed.",
                )}
              </p>
            )}
          </>
        )}

        {step === 2 && (
          <>
            <h2>{t("Where were you born?")}</h2>
            <CitySearch
              selected={draft.city}
              onSelect={(city) =>
                patch({
                  city,
                  // A new place invalidates a manual offset from the old one.
                  offsetOverridden: false,
                  overrideOffsetMinutes: null,
                })
              }
            />
          </>
        )}

        {step === 3 && draft.city && (
          <>
            <h2>{t("Check the UTC offset")}</h2>
            <OffsetReview
              tz={draft.city.tzIana}
              date={draft.birthDate}
              time={draft.timeCertainty === "unknown" ? null : draft.birthTime}
              unknownTime={draft.timeCertainty === "unknown"}
              overridden={draft.offsetOverridden}
              overrideMinutes={draft.overrideOffsetMinutes}
              onOverrideChange={(overridden, minutes) =>
                patch({
                  offsetOverridden: overridden,
                  overrideOffsetMinutes: minutes,
                })
              }
            />
          </>
        )}

        {step === 4 && (
          <>
            <h2>{t("Who is this chart for?")}</h2>
            <label className={styles.field}>
              {t("Display name")}
              <input
                type="text"
                value={draft.displayName}
                onChange={(e) => patch({ displayName: e.target.value })}
                placeholder={t("e.g. Mom, Daniel, D.")}
                maxLength={100}
              />
            </label>
            <label className={styles.field}>
              {t("Full birth name")}{" "}
              <span className={styles.optional}>{t("optional")}</span>
              <input
                type="text"
                value={draft.fullBirthName}
                onChange={(e) => patch({ fullBirthName: e.target.value })}
                placeholder={t("Name exactly as on the birth certificate")}
                maxLength={200}
              />
            </label>
            <p className={styles.hint}>
              {t(
                "Why we ask: the full birth name is only used to calculate the Destiny/Expression and Soul Urge numbers, and is stored only in your local database. If you later generate an AI reading with an external provider, the name’s letter-value derivation is part of the prompt sent to it (with a local model, nothing leaves this machine). You can skip it — the Life Path number comes from the birth date alone.",
              )}
            </p>
            <label className={styles.field}>
              {t("Hebrew name")}{" "}
              <span className={styles.optional}>{t("optional")}</span>
              <input
                type="text"
                dir="rtl"
                lang="he"
                value={draft.hebrewBirthName}
                onChange={(e) => patch({ hebrewBirthName: e.target.value })}
                placeholder="למשל דניאל בן יעקב"
                maxLength={200}
              />
            </label>
            <p className={styles.hint}>
              {t(
                "Why we ask: the Hebrew name is used natively for the gematria Destiny number (standard letter values, final forms handled) and the mispar-katan name reading on the Mazal tab. It can accompany the Latin name — you get both systems. Soul Urge is not offered for unvocalized Hebrew. Like the birth name, its gematria derivation is included in AI-reading prompts if you use an external provider.",
              )}
            </p>
            {script === "hebrew" && (
              <p className={styles.notice}>
                {t(
                  "Hebrew detected in the birth-name field — it will be used as the Hebrew name (gematria). Add a Latin name above as well if you also want Pythagorean numerology.",
                )}
              </p>
            )}
            {script === "other" && (
              <>
                <p className={styles.notice}>
                  {t(
                    "This name has no Latin or Hebrew letters. Pythagorean numerology works on Latin letters, so add a Latin transliteration below — or leave it empty to skip the name numbers.",
                  )}
                </p>
                <label className={styles.field}>
                  {t("Latin transliteration")}
                  <input
                    type="text"
                    value={draft.transliteration}
                    onChange={(e) => patch({ transliteration: e.target.value })}
                    placeholder={t("e.g. Ivan Petrov")}
                    maxLength={200}
                  />
                </label>
              </>
            )}
          </>
        )}

        {step === 5 && (
          <>
            <h2>{t("Review")}</h2>
            <dl className={styles.review}>
              <dt>{t("Display name")}</dt>
              <dd>{draft.displayName || "—"}</dd>
              <dt>{t("Birth date")}</dt>
              <dd>{draft.birthDate ? formatBirthDate(draft.birthDate, t.lang) : "—"}</dd>
              <dt>{t("Birth time")}</dt>
              <dd>
                {draft.timeCertainty === "unknown"
                  ? t("Unknown — solar chart")
                  : `${draft.birthTime} (${t(TIME_CERTAINTY_LABELS[draft.timeCertainty]).toLowerCase()})`}
              </dd>
              <dt>{t("Birthplace")}</dt>
              <dd>{draft.city?.label ?? "—"}</dd>
              <dt>{t("UTC offset")}</dt>
              <dd>
                {draft.offsetOverridden && draft.overrideOffsetMinutes !== null
                  ? t("{offset} (manual override)", {
                      offset: formatOffset(draft.overrideOffsetMinutes),
                    })
                  : t("resolved automatically")}
              </dd>
              <dt>{t("Birth name")}</dt>
              <dd>
                {payloadPreview.fullBirthName ?? t("not provided")}
                {payloadPreview.fullBirthName && ` (${t("Pythagorean")})`}
              </dd>
              <dt>{t("Hebrew name")}</dt>
              <dd>
                {payloadPreview.hebrewBirthName ? (
                  <>
                    <span lang="he" dir="rtl">
                      {payloadPreview.hebrewBirthName}
                    </span>{" "}
                    ({t("gematria")})
                  </>
                ) : (
                  t("not provided")
                )}
              </dd>
            </dl>
            {draft.timeCertainty !== "unknown" && (
              <div role="radiogroup" aria-label={t("House system")}>
                <p className={styles.hint}>{t("House system")}</p>
                {(Object.keys(HOUSE_SYSTEM_NAMES) as HouseSystem[]).map((h) => (
                  <label key={h} className={styles.radioRow}>
                    <input
                      type="radio"
                      name="houseSystem"
                      checked={houseSystem === h}
                      onChange={() => setHouseSystem(h)}
                    />
                    {t(HOUSE_SYSTEM_NAMES[h])}
                  </label>
                ))}
                <p className={styles.hint}>
                  {t(
                    "Placidus falls back to Whole Sign at extreme latitudes. The default for new profiles is set in Settings; a profile can switch later from its Details tab.",
                  )}
                </p>
              </div>
            )}
            {mode === "edit" && (
              <p className={styles.hint}>
                {t(
                  "Changing birth data creates a new chart version — earlier versions stay readable in the history.",
                )}
              </p>
            )}
            {submitError && <p className={styles.error}>{submitError}</p>}
          </>
        )}

        {error && <p className={styles.error}>{error}</p>}
      </section>

      <div className={styles.nav}>
        {step > 0 && (
          <button type="button" className={styles.backBtn} onClick={back}>
            {t("Back")}
          </button>
        )}
        {step < STEPS.length - 1 ? (
          <button type="button" className={styles.nextBtn} onClick={next}>
            {t("Next")}
          </button>
        ) : (
          <button
            type="button"
            className={styles.nextBtn}
            onClick={submit}
            disabled={submitting}
          >
            {submitting
              ? t("Computing chart…")
              : mode === "edit"
                ? t("Save changes")
                : t("Create chart")}
          </button>
        )}
      </div>
    </div>
  );
}
