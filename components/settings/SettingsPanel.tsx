"use client";

import { useEffect, useState } from "react";
import {
  applyTheme,
  loadThemePreference,
  resolveTheme,
  saveThemePreference,
  type ThemePreference,
} from "@/lib/themeSettings";
import {
  loadOrbSettings,
  saveOrbSettings,
  type OrbSettings,
} from "@/lib/orbSettings";
import {
  loadChartSettings,
  saveChartSettings,
  type ChartDisplaySettings,
} from "@/lib/chartSettings";
import { loadHomeLocation } from "@/lib/homeLocation";
import type { HomeLocation } from "@/lib/today";
import type { HouseSystem } from "@astralsync/astro-core";
import { HOUSE_SYSTEM_NAMES } from "@/components/format";
import OrbSettingsControl from "./OrbSettingsControl";
import HomeLocationPicker from "./HomeLocationPicker";
import DataPanel from "./DataPanel";
import NotificationsPanel from "./NotificationsPanel";
import TrashPanel from "./TrashPanel";
import AiSettingsPanel from "./AiSettingsPanel";
import LanguagePanel from "./LanguagePanel";
import ZodiacPanel from "./ZodiacPanel";
import { APP_VERSION } from "@/lib/appVersion";
import UsagePanel from "./UsagePanel";
import {
  browserTimeZone,
  loadHolidaySchedule,
  resolveIsraelSchedule,
  saveHolidaySchedule,
  type HolidaySchedule,
} from "@/lib/holidaySchedule";
import { useT } from "@/components/i18n/useT";
import styles from "./settings.module.css";

const SCHEDULE_OPTIONS: Array<{ value: HolidaySchedule; label: string }> = [
  { value: "auto", label: "Auto (follow the home location)" },
  { value: "israel", label: "Israel" },
  { value: "diaspora", label: "Diaspora" },
];

const THEME_OPTIONS: Array<{ value: ThemePreference; label: string }> = [
  { value: "dark", label: "Dark" },
  { value: "light", label: "Light" },
  { value: "system", label: "Auto (follow the system)" },
];

/** The page's h1 (app/settings/page.tsx is a server module for its
 *  metadata, so the translated heading lives here). */
export function SettingsHeading() {
  const t = useT();
  return <h1>{t("Settings")}</h1>;
}

/**
 * Every per-browser preference in one place. Each store keeps its own
 * localStorage key (theme, orbs, home location, chart-wheel display); this
 * page just loads them on mount and saves on change — the pages that
 * consume them re-read on navigation, so no change signal is needed beyond
 * the theme's same-tab event (the header toggle never remounts).
 */
export default function SettingsPanel() {
  const t = useT();
  const [loaded, setLoaded] = useState(false);
  const [theme, setTheme] = useState<ThemePreference>("dark");
  const [orbs, setOrbs] = useState<OrbSettings | null>(null);
  const [chart, setChart] = useState<ChartDisplaySettings | null>(null);
  const [location, setLocation] = useState<HomeLocation | null>(null);
  const [picking, setPicking] = useState(false);
  const [schedule, setSchedule] = useState<HolidaySchedule>("auto");

  useEffect(() => {
    setTheme(loadThemePreference());
    setOrbs(loadOrbSettings());
    setChart(loadChartSettings());
    setLocation(loadHomeLocation());
    setSchedule(loadHolidaySchedule());
    setLoaded(true);
  }, []);

  function changeTheme(next: ThemePreference) {
    setTheme(next);
    saveThemePreference(next);
    applyTheme(
      resolveTheme(next, matchMedia("(prefers-color-scheme: light)").matches),
    );
  }

  function changeChart(patch: Partial<ChartDisplaySettings>) {
    setChart((cur) => {
      if (cur === null) return cur;
      const next = { ...cur, ...patch };
      saveChartSettings(next);
      return next;
    });
  }

  if (!loaded) return null;

  return (
    <div className={styles.sections}>
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>{t("Theme")}</h2>
        <div
          className={styles.fields}
          role="radiogroup"
          aria-label={t("Color theme")}
        >
          {THEME_OPTIONS.map((o) => (
            <label key={o.value} className={styles.field}>
              <input
                type="radio"
                name="theme"
                value={o.value}
                checked={theme === o.value}
                onChange={() => changeTheme(o.value)}
              />{" "}
              {t(o.label)}
            </label>
          ))}
        </div>
      </section>

      <section className={styles.section} id="language">
        <h2 className={styles.sectionTitle}>{t("Language")}</h2>
        <LanguagePanel />
      </section>

      <section className={styles.section} id="zodiac">
        <h2 className={styles.sectionTitle}>{t("Zodiac")}</h2>
        <ZodiacPanel />
      </section>

      <section className={styles.section} id="ai">
        <h2 className={styles.sectionTitle}>{t("AI interpretations")}</h2>
        <AiSettingsPanel />
      </section>

      <section className={styles.section} id="usage">
        <h2 className={styles.sectionTitle}>{t("AI usage")}</h2>
        <UsagePanel />
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>{t("Aspect orbs")}</h2>
        {orbs && (
          <OrbSettingsControl
            value={orbs}
            onChange={(next) => {
              saveOrbSettings(next);
              setOrbs(next);
            }}
          />
        )}
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>{t("Home location")}</h2>
        <p className={styles.note}>
          {t(
            "Used for planetary hours on the Today strip, the electional day picker, and candle-lighting times. Birth cities are never assumed.",
          )}
        </p>
        {picking ? (
          <HomeLocationPicker
            onPick={(loc) => {
              setLocation(loc);
              setPicking(false);
            }}
            onCancel={() => setPicking(false)}
          />
        ) : (
          <p>
            {location ? (
              <>
                <strong>{location.label}</strong>{" "}
                <span className={styles.note}>({location.tzIana})</span>{" "}
              </>
            ) : (
              `${t("No home location set.")} `
            )}
            <button className={styles.reset} onClick={() => setPicking(true)}>
              {location ? t("Change") : t("Set location")}
            </button>
          </p>
        )}
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>{t("Jewish calendar")}</h2>
        <p className={styles.note}>
          {t(
            "Israel and the Diaspora keep different holiday schedules (one day of Yom Tov or two) and, for part of most years, read different weekly parashiot. Candle-lighting and havdalah times use the home location.",
          )}
        </p>
        <div
          className={styles.fields}
          role="radiogroup"
          aria-label={t("Holiday schedule")}
        >
          {SCHEDULE_OPTIONS.map((o) => (
            <label key={o.value} className={styles.field}>
              <input
                type="radio"
                name="holidaySchedule"
                value={o.value}
                checked={schedule === o.value}
                onChange={() => {
                  setSchedule(o.value);
                  saveHolidaySchedule(o.value);
                }}
              />{" "}
              {t(o.label)}
            </label>
          ))}
        </div>
        {schedule === "auto" && (
          <p className={styles.note}>
            {t("Currently: {schedule}.", {
              schedule: resolveIsraelSchedule(
                "auto",
                location?.tzIana ?? null,
                browserTimeZone(),
              )
                ? t("Israel")
                : t("Diaspora"),
            })}
          </p>
        )}
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>{t("Chart wheel")}</h2>
        {chart && (
          <div className={styles.fields}>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={chart.showPoints}
                onChange={(e) => changeChart({ showPoints: e.target.checked })}
              />{" "}
              {t("Show points (nodes, Lilith, Fortune)")}
            </label>
            <label className={styles.field}>
              {t("Node:")}{" "}
              <select
                value={chart.nodeVariant}
                onChange={(e) =>
                  changeChart({
                    nodeVariant: e.target.value === "mean" ? "mean" : "true",
                  })
                }
              >
                <option value="true">{t("True")}</option>
                <option value="mean">{t("Mean")}</option>
              </select>
            </label>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={chart.showMinorAspects}
                onChange={(e) =>
                  changeChart({ showMinorAspects: e.target.checked })
                }
              />{" "}
              {t("Show minor aspects when available")}
            </label>
            <label className={styles.field}>
              {t("Default chart view:")}{" "}
              <select
                value={chart.chartView}
                onChange={(e) =>
                  changeChart({
                    chartView: e.target.value === "table" ? "table" : "wheel",
                  })
                }
              >
                <option value="wheel">{t("Wheel")}</option>
                <option value="table">{t("Table")}</option>
              </select>
            </label>
            <label className={styles.field}>
              {t("House system for new profiles:")}{" "}
              <select
                value={chart.defaultHouseSystem}
                onChange={(e) =>
                  changeChart({
                    defaultHouseSystem: e.target.value as HouseSystem,
                  })
                }
              >
                {(Object.keys(HOUSE_SYSTEM_NAMES) as HouseSystem[]).map((h) => (
                  <option key={h} value={h}>
                    {t(HOUSE_SYSTEM_NAMES[h])}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
        <p className={styles.note}>
          {t(
            "The house system is otherwise a per-profile choice: the wizard starts from this default, and a profile’s Details tab can switch it later (which recomputes a new chart version).",
          )}
        </p>
      </section>

      <section className={styles.section} id="notifications">
        <h2 className={styles.sectionTitle}>{t("Notifications")}</h2>
        <NotificationsPanel />
      </section>

      <section className={styles.section} id="data">
        <h2 className={styles.sectionTitle}>{t("Your data")}</h2>
        <DataPanel />
      </section>

      <section className={styles.section} id="trash">
        <h2 className={styles.sectionTitle}>{t("Trash")}</h2>
        <TrashPanel />
      </section>

      <p className={styles.note}>
        {t(
          "Preferences are stored in this browser only — use “Export settings” above to carry them to another device.",
        )}
      </p>
      <p className={styles.note}>
        {t("Version {version}", { version: APP_VERSION })}
      </p>
    </div>
  );
}
