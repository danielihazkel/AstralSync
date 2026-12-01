"use client";

import { useEffect, useId, useState } from "react";
import {
  DEFAULT_BASE_URL,
  DEFAULT_MODEL,
  SUGGESTED_MODELS,
  needsBaseUrl,
  requiresApiKey,
  type LlmProvider,
  type PublicAiSettings,
} from "@/lib/appSettingsMeta";
import { isDeviceBuild } from "@/lib/connectivity";
import { useT } from "@/components/i18n/useT";
import styles from "./settings.module.css";

const PROVIDER_OPTIONS: Array<{ value: LlmProvider; label: string }> = [
  { value: "anthropic", label: "Anthropic (Claude)" },
  { value: "openai", label: "OpenAI (GPT)" },
  { value: "custom", label: "OpenAI-compatible server" },
  { value: "ollama", label: "Ollama (local)" },
  { value: "off", label: "Off" },
];

const KEY_PLACEHOLDER: Record<Exclude<LlmProvider, "off">, string> = {
  anthropic: "sk-ant-…",
  openai: "sk-…",
  custom: "",
  ollama: "",
};

type Status =
  | { kind: "idle" }
  | { kind: "busy"; text: string }
  | { kind: "ok"; text: string }
  | { kind: "error"; text: string };

/**
 * Provider, model and API key for every AI feature (readings, Mazal, Life
 * Story, forecasts, synastry, chat). Stored in the app's own database, so
 * the generation routes can read it; the key is never sent back to the
 * browser once saved — the form shows only its last four characters.
 */
export default function AiSettingsPanel() {
  const t = useT();
  const listId = useId();
  const [saved, setSaved] = useState<PublicAiSettings | null>(null);
  const [provider, setProvider] = useState<LlmProvider>("anthropic");
  const [model, setModel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/settings/ai")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((s: PublicAiSettings) => {
        if (cancelled) return;
        setSaved(s);
        const p = s.provider ?? "anthropic";
        setProvider(p);
        setModel(s.model || (p === "off" ? "" : DEFAULT_MODEL[p]));
        setBaseUrl(s.baseUrl || (needsBaseUrl(p) ? DEFAULT_BASE_URL[p] : ""));
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function changeProvider(next: LlmProvider) {
    setProvider(next);
    setStatus({ kind: "idle" });
    if (next === "off") return;
    // Switching provider: a model name from the other provider never works.
    const known = SUGGESTED_MODELS[next];
    if (!known.includes(model)) setModel(DEFAULT_MODEL[next]);
    if (needsBaseUrl(next)) {
      setBaseUrl(saved?.provider === next && saved.baseUrl ? saved.baseUrl : DEFAULT_BASE_URL[next]);
    }
  }

  async function save() {
    setStatus({ kind: "busy", text: t("Saving…") });
    const body: Record<string, unknown> = { provider, model };
    if (apiKey.trim() !== "") body.apiKey = apiKey.trim();
    if (needsBaseUrl(provider)) body.baseUrl = baseUrl.trim();
    const res = await fetch("/api/settings/ai", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    if (!res?.ok) {
      setStatus({
        kind: "error",
        text: needsBaseUrl(provider)
          ? t("Couldn't save — check the model name and the server address.")
          : t("Couldn't save — check the model name."),
      });
      return;
    }
    setSaved(await res.json());
    setApiKey("");
    setShowKey(false);
    setStatus({ kind: "ok", text: t("Saved.") });
  }

  async function clearKey() {
    setStatus({ kind: "busy", text: t("Removing the key…") });
    const res = await fetch("/api/settings/ai", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ provider, model, apiKey: null }),
    }).catch(() => null);
    if (!res?.ok) {
      setStatus({ kind: "error", text: t("Couldn't remove the key.") });
      return;
    }
    setSaved(await res.json());
    setStatus({ kind: "ok", text: t("Key removed.") });
  }

  async function test() {
    if (provider === "off") return;
    setStatus({ kind: "busy", text: t("Testing the connection…") });
    const body: Record<string, unknown> = { provider, model };
    if (apiKey.trim() !== "") body.apiKey = apiKey.trim();
    if (needsBaseUrl(provider)) body.baseUrl = baseUrl.trim();
    const res = await fetch("/api/settings/ai/test", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    const json = (await res?.json().catch(() => null)) as
      | { ok: boolean; message?: string }
      | null;
    if (json?.ok) {
      setStatus({ kind: "ok", text: t("Connected — {model} answered.", { model }) });
    } else {
      setStatus({
        kind: "error",
        text: json?.message ?? t("The test request failed."),
      });
    }
  }

  if (saved === null && !loadFailed) return null;

  const shown: Status =
    status.kind === "idle" && loadFailed
      ? { kind: "error", text: t("Couldn't load the AI settings.") }
      : status;

  const active = provider !== "off";
  const hasStoredKey = saved?.hasKey ?? false;
  const canTest =
    active &&
    model.trim() !== "" &&
    (!requiresApiKey(provider) || apiKey.trim() !== "" || hasStoredKey);
  // A server on the home network is reachable from the web app; the phone
  // app cannot call plain-http addresses, so it does not offer them (a
  // choice already saved still shows).
  const options = PROVIDER_OPTIONS.filter(
    (o) => !needsBaseUrl(o.value) || !isDeviceBuild() || o.value === provider,
  );

  return (
    <div>
      <p className={styles.note}>
        {t(
          "Readings, forecasts and chat are written by the provider you choose here, using your own API key. Without one, everything else in the app still works.",
        )}
      </p>
      <div className={styles.fields} role="radiogroup" aria-label={t("AI provider")}>
        {options.map((o) => (
          <label key={o.value} className={styles.field}>
            <input
              type="radio"
              name="ai-provider"
              value={o.value}
              checked={provider === o.value}
              onChange={() => changeProvider(o.value)}
            />{" "}
            {o.value === "off" || needsBaseUrl(o.value) ? t(o.label) : o.label}
          </label>
        ))}
      </div>

      {active && (
        <div className={styles.aiForm}>
          <label className={styles.stacked}>
            <span>{t("Model")}</span>
            <input
              className={styles.textInput}
              list={listId}
              value={model}
              onChange={(e) => setModel(e.target.value)}
              spellCheck={false}
              autoComplete="off"
              dir="ltr"
            />
            <datalist id={listId}>
              {SUGGESTED_MODELS[provider].map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </label>

          {needsBaseUrl(provider) && (
            <label className={styles.stacked}>
              <span>{t("Server address")}</span>
              <input
                className={styles.textInput}
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder={provider === "ollama" ? DEFAULT_BASE_URL.ollama : "https://…"}
                spellCheck={false}
                autoComplete="off"
                inputMode="url"
                dir="ltr"
              />
            </label>
          )}

          {provider !== "ollama" && (
          <label className={styles.stacked}>
            <span>
              {provider === "custom" ? t("API key (if the server needs one)") : t("API key")}
              {hasStoredKey && saved?.provider === provider && (
                <span className={styles.note}>
                  {" "}
                  {saved.keyHint
                    ? t("— saved (ends in {hint}); leave blank to keep it", {
                        hint: saved.keyHint,
                      })
                    : t("— saved; leave blank to keep it")}
                </span>
              )}
            </span>
            <span className={styles.keyRow}>
              <input
                className={styles.textInput}
                type={showKey ? "text" : "password"}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={KEY_PLACEHOLDER[provider]}
                spellCheck={false}
                autoComplete="off"
                dir="ltr"
              />
              <button
                type="button"
                className={styles.reset}
                onClick={() => setShowKey((v) => !v)}
                aria-pressed={showKey}
              >
                {showKey ? t("Hide") : t("Show")}
              </button>
            </span>
          </label>
          )}
        </div>
      )}

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.reset}
          onClick={save}
          disabled={status.kind === "busy" || (active && model.trim() === "")}
        >
          {t("Save")}
        </button>
        {active && (
          <button
            type="button"
            className={styles.reset}
            onClick={test}
            disabled={status.kind === "busy" || !canTest}
          >
            {t("Test connection")}
          </button>
        )}
        {hasStoredKey && (
          <button
            type="button"
            className={styles.danger}
            onClick={clearKey}
            disabled={status.kind === "busy"}
          >
            {t("Remove saved key")}
          </button>
        )}
        {shown.kind !== "idle" && (
          <span
            role="status"
            className={
              shown.kind === "error"
                ? styles.statusError
                : shown.kind === "ok"
                  ? styles.statusOk
                  : styles.note
            }
          >
            {shown.text}
          </span>
        )}
      </div>
      <p className={styles.note}>
        {t(
          "The key is stored only on this device and is never included in exports. In the Android app it is encrypted and left out of the phone’s cloud backup. Personal readings send the profile’s birth data, chart and life events to the chosen provider.",
        )}
      </p>
    </div>
  );
}
