"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useT } from "@/components/i18n/useT";
import { effectivePrices, type ModelPrice } from "@/lib/llmPrices";
import {
  monthKey,
  monthRows,
  totalsOf,
  type UsageFeature,
  type UsageLedger,
} from "@/lib/llmUsage";
import styles from "./settings.module.css";

const FEATURE_LABELS: Record<UsageFeature, string> = {
  reading: "Natal reading",
  chat: "Reading chat",
  forecast: "Forecasts",
  hebrew_reading: "Mazal reading",
  life_story: "Life story",
  synastry: "Synastry reading",
  other: "Other",
};

interface UsageData {
  ledger: UsageLedger;
  overrides: Record<string, ModelPrice>;
  defaults: Record<string, ModelPrice>;
  pricesAsOf: string;
}

function tokens(n: number, lang: string): string {
  return new Intl.NumberFormat(lang === "he" ? "he-IL" : "en-US").format(n);
}

function dollars(n: number): string {
  return n < 0.01 && n > 0 ? "<$0.01" : `$${n.toFixed(2)}`;
}

/**
 * What the AI features have used: tokens by feature and model for a month,
 * with an estimated cost from a price table the reader can correct. The
 * tallies are the app's own (counted from each provider reply) and never
 * leave the device or the local database.
 */
export default function UsagePanel() {
  const t = useT();
  const [data, setData] = useState<UsageData | null>(null);
  const [month, setMonth] = useState(() => monthKey(new Date()));
  const [draft, setDraft] = useState<Record<string, { input: string; output: string }>>({});
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");

  const load = useCallback(() => {
    fetch("/api/settings/usage")
      .then((r) => (r.ok ? r.json() : null))
      .then((json: UsageData | null) => {
        if (json) setData(json);
      })
      .catch(() => {});
  }, []);
  useEffect(load, [load]);

  const prices = useMemo(
    () => (data ? { ...data.defaults, ...effectivePrices(data.overrides) } : {}),
    [data],
  );
  const months = useMemo(() => {
    const seen = new Set(Object.keys(data?.ledger ?? {}));
    seen.add(monthKey(new Date()));
    return [...seen].sort().reverse();
  }, [data]);
  const rows = useMemo(
    () => (data ? monthRows(data.ledger, month, prices) : []),
    [data, month, prices],
  );
  const totals = useMemo(() => totalsOf(rows), [rows]);
  const models = useMemo(() => [...new Set(rows.map((r) => r.model))].sort(), [rows]);

  if (!data) return null;

  async function savePrices() {
    if (!data) return;
    const next: Record<string, ModelPrice> = { ...data.overrides };
    for (const [model, d] of Object.entries(draft)) {
      const input = Number(d.input);
      const output = Number(d.output);
      if (d.input.trim() === "" || d.output.trim() === "" || !(input >= 0) || !(output >= 0)) {
        continue;
      }
      next[model] = { ...prices[model], input, output };
    }
    const res = await fetch("/api/settings/usage", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ prices: next }),
    }).catch(() => null);
    if (!res?.ok) {
      setStatus("error");
      return;
    }
    setDraft({});
    setStatus("saved");
    load();
  }

  async function reset() {
    const res = await fetch("/api/settings/usage", { method: "DELETE" }).catch(() => null);
    if (!res?.ok) {
      setStatus("error");
      return;
    }
    setStatus("idle");
    load();
  }

  const field = (model: string, key: "input" | "output") =>
    draft[model]?.[key] ?? (prices[model] ? String(prices[model][key]) : "");
  const edit = (model: string, key: "input" | "output", value: string) => {
    setStatus("idle");
    setDraft((d) => ({
      ...d,
      [model]: { input: field(model, "input"), output: field(model, "output"), [key]: value },
    }));
  };

  return (
    <div>
      <label className={styles.field}>
        {t("Month")}{" "}
        <select value={month} onChange={(e) => setMonth(e.target.value)}>
          {months.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </label>

      {rows.length === 0 ? (
        <p className={styles.note}>{t("Nothing was generated in this month.")}</p>
      ) : (
        <>
          <div className="tableWrap">
            <table className={styles.usageTable} aria-label={t("AI usage")}>
              <thead>
                <tr>
                  <th scope="col">{t("Feature")}</th>
                  <th scope="col">{t("Model")}</th>
                  <th scope="col">{t("Calls")}</th>
                  <th scope="col">{t("Tokens in")}</th>
                  <th scope="col">{t("Tokens out")}</th>
                  <th scope="col">{t("Est. cost")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={`${r.feature}|${r.model}`}>
                    <td>{t(FEATURE_LABELS[r.feature])}</td>
                    <td dir="ltr">{r.model}</td>
                    <td>{r.calls}</td>
                    <td>{tokens(r.input + r.cacheRead + r.cacheWrite, t.lang)}</td>
                    <td>{tokens(r.output, t.lang)}</td>
                    <td dir="ltr">{r.cost === null ? "—" : dollars(r.cost)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row" colSpan={2}>
                    {t("Total")}
                  </th>
                  <td>{totals.calls}</td>
                  <td>{tokens(totals.input + totals.cacheRead + totals.cacheWrite, t.lang)}</td>
                  <td>{tokens(totals.output, t.lang)}</td>
                  <td dir="ltr">
                    {dollars(totals.cost)}
                    {totals.partial && "+"}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <h3 className={styles.usageSub}>{t("Prices (US dollars per million tokens)")}</h3>
          <div className={styles.fields}>
            {models.map((model) => (
              <div key={model} className={styles.priceRow}>
                <span dir="ltr" className={styles.priceModel}>
                  {model}
                </span>
                <label>
                  {t("In")}{" "}
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    className={styles.priceInput}
                    value={field(model, "input")}
                    onChange={(e) => edit(model, "input", e.target.value)}
                  />
                </label>
                <label>
                  {t("Out")}{" "}
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    className={styles.priceInput}
                    value={field(model, "output")}
                    onChange={(e) => edit(model, "output", e.target.value)}
                  />
                </label>
              </div>
            ))}
          </div>
          <p>
            <button
              type="button"
              onClick={() => void savePrices()}
              disabled={Object.keys(draft).length === 0}
            >
              {t("Save prices")}
            </button>{" "}
            <button type="button" onClick={() => void reset()}>
              {t("Reset the usage count")}
            </button>
          </p>
        </>
      )}
      {status === "saved" && (
        <p className={styles.note} role="status">
          {t("Prices saved.")}
        </p>
      )}
      {status === "error" && (
        <p className={styles.statusError} role="alert">
          {t("Couldn’t save — try again.")}
        </p>
      )}
      <p className={styles.note}>
        {t(
          "Counted by the app from each reply, and kept only here. The cost is an estimate: built-in prices are as of {date}, a model without a price shows “—” (a “+” after the total means some rows are not priced), and your provider’s invoice is the real figure.",
          { date: data.pricesAsOf },
        )}
      </p>
    </div>
  );
}
