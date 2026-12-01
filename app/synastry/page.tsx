"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { RELATIONSHIP_KIND_LABELS } from "@/lib/relationshipMeta";
import SaveRelationshipPanel from "@/components/synastry/SaveRelationshipPanel";
import PairPicker from "@/components/synastry/PairPicker";
import PrintButton from "@/components/print/PrintButton";
import { PLANET_NAMES, SIGN_NAMES, formatDegreeInSign } from "@/components/format";
import { PLANET_GLYPH_CHARS } from "@/components/chart/glyphs";
import UncertaintyBadge from "@/components/chart/UncertaintyBadge";
import BiWheel from "@/components/synastry/LazyBiWheel";
import CompositePanel from "@/components/synastry/CompositePanel";
import DavisonPanel from "@/components/synastry/DavisonPanel";
import AngleContactList from "@/components/synastry/AngleContactList";
import CrossAspectList from "@/components/synastry/CrossAspectList";
import SynastryReadingPanel from "@/components/synastry/SynastryReadingPanel";
import type { SynastrySide } from "@/lib/synastry";
import OnThisPage, { type PageSection } from "@/components/OnThisPage";
import { useView } from "@/components/view/useView";
import ViewShell from "@/components/view/ViewShell";
import { profileHref } from "@/lib/routes";
import type {
  SynastryPageData,
  SynastryPairData,
  SynastryPickerData,
} from "@/lib/views/synastryPage";
import { useT } from "@/components/i18n/useT";
import type { TFunction } from "@/lib/i18n/translate";
import styles from "@/components/synastry/synastry.module.css";

function moonReason(side: SynastrySide, t: TFunction): string | null {
  if (!side.moonUncertain) return null;
  return (
    side.chart.uncertainties.find((u) => u.field === "moon_sign")?.reason ??
    t("The natal Moon sign is uncertain.")
  );
}

function OverlayTable({
  owner,
  host,
}: {
  owner: SynastrySide;
  host: SynastrySide;
}) {
  const t = useT();
  return (
    <div>
      <h3 className={styles.sectionTitle}>
        {t("{owner}’s planets in {host}’s houses", {
          owner: owner.displayName,
          host: host.displayName,
        })}
      </h3>
      <div className="tableWrap">
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">{t("Planet")}</th>
            <th scope="col">{t("Position")}</th>
            <th scope="col">{t("House")}</th>
          </tr>
        </thead>
        <tbody>
          {owner.overlayPlacements.map((p) => (
            <tr key={p.planet}>
              <td>
                <span className={styles.glyph} aria-hidden="true">
                  {PLANET_GLYPH_CHARS[p.planet] + "︎"}
                </span>
                {t(PLANET_NAMES[p.planet])}
                {p.retrograde && (
                  <span className={styles.retro} title={t("Retrograde")}>
                    {" "}
                    ℞
                  </span>
                )}
              </td>
              <td>
                {formatDegreeInSign(p.degreeInSign)} {t(SIGN_NAMES[p.sign])}
              </td>
              <td>{p.house}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}

function SynastryView() {
  const t = useT();
  const params = useSearchParams();
  const rawA = params.get("a");
  const rawB = params.get("b");
  // Reached without a pair (e.g. the header link): the view returns the
  // picker instead of a 404. Present-but-invalid ids 404 in the loader.
  const q = new URLSearchParams();
  if (rawA !== null) q.set("a", rawA);
  if (rawB !== null) q.set("b", rawB);
  const qs = q.toString();
  const url = `/api/views/synastry${qs ? `?${qs}` : ""}`;
  const { state, refresh } = useView<SynastryPageData>(url);
  return (
    <ViewShell
      state={state}
      refresh={refresh}
      loadingText={t("Comparing the two charts…")}
    >
      {(d) =>
        d.mode === "picker" ? <SynastryPicker d={d} /> : <SynastryPair d={d} />
      }
    </ViewShell>
  );
}

function SynastryPicker({ d }: { d: SynastryPickerData }) {
  const t = useT();
  const { profiles, relationships } = d;
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1>{t("Synastry")}</h1>
      </header>
      <p className={styles.muted}>
        {t(
          "Compare two charts side by side: cross aspects at natal orbs and mutual house overlays, always recomputed from the stored snapshots.",
        )}
      </p>
      {profiles.length >= 2 ? (
        <PairPicker
          profiles={profiles.map((p) => ({
            id: p.id,
            displayName: p.displayName,
          }))}
          defaultA={profiles.find((p) => p.isPrimary)?.id ?? null}
        />
      ) : (
        <p className={styles.muted}>
          {t("Synastry needs two profiles —")}{" "}
          <Link href="/onboarding">{t("create another chart")}</Link>{" "}
          {t("to compare.")}
        </p>
      )}
      {relationships.length > 0 && (
        <section aria-label={t("Saved relationships")}>
          <h2 className={styles.sectionTitle}>{t("Saved relationships")}</h2>
          <ul className={styles.aspectList}>
            {relationships.map((r) => (
              <li key={r.id}>
                <Link href={`/synastry?a=${r.aId}&b=${r.bId}`}>
                  {r.label ?? `${r.aName} × ${r.bName}`}
                </Link>{" "}
                <span className={styles.muted}>
                  {t(RELATIONSHIP_KIND_LABELS[r.kind])}
                  {r.label ? ` · ${r.aName} × ${r.bName}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {profiles.length >= 3 && (
        <p className={styles.muted}>
          {t("Or see")}{" "}
          <Link href="/synastry/group">{t("every pair at once")}</Link>{" "}
          {t("in the group grid.")}
        </p>
      )}
      <p className={styles.muted}>
        <Link href="/profiles">{t("← All profiles")}</Link>
      </p>
    </main>
  );
}

function SynastryPair({ d }: { d: SynastryPairData }) {
  const {
    pair,
    view,
    storedReading,
    readingStale,
    relationship,
    llmEnabled,
    prose,
    angleProse,
    compositeProse,
    signProse,
  } = d;
  const t = useT();
  const { a, b, aspects, angleContacts, vertexContacts, composite, davison } =
    view;

  const eitherSolar = a.isSolarChart || b.isSolarChart;

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.titleRow}>
          <h1>
            {a.displayName} × {b.displayName}
          </h1>
          <PrintButton className={styles.printButton} />
        </div>
        {[a, b].map((side) => (
          <p key={side.profileId} className={styles.subline}>
            <Link href={profileHref(side.profileId)}>
              {side.displayName}
            </Link>
            <span>{t("chart version {version}", { version: side.version })}</span>
            {side.isSolarChart && (
              <span className={styles.tag}>{t("Solar chart")}</span>
            )}
            {moonReason(side, t) && (
              <UncertaintyBadge reason={moonReason(side, t)!} />
            )}
          </p>
        ))}
      </header>

      <SaveRelationshipPanel
        a={pair.a}
        b={pair.b}
        existing={relationship}
      />

      {eitherSolar && (
        <p className={styles.notice} role="note">
          {a.isSolarChart && b.isSolarChart
            ? t("Both birth times are unknown, so both charts are solar.")
            : t("{name}’s birth time is unknown, so their chart is solar.", {
                name: (a.isSolarChart ? a : b).displayName,
              })}{" "}
          {t(
            "Sign-to-sign aspects are unaffected, but house overlays into a solar chart are omitted — a solar chart has no houses.",
          )}
        </p>
      )}

      <OnThisPage
        sections={[
          { id: "synastry-aspects", label: t("Cross aspects") },
          (angleContacts.aOnB.length > 0 || angleContacts.bOnA.length > 0) && {
            id: "synastry-angles",
            label: t("Angle contacts"),
          },
          (vertexContacts.aOnB.length > 0 || vertexContacts.bOnA.length > 0) && {
            id: "synastry-vertex",
            label: t("Vertex contacts"),
          },
          !(a.isSolarChart && b.isSolarChart) && {
            id: "synastry-overlays",
            label: t("House overlays"),
          },
          { id: "synastry-composite", label: t("Composite") },
          { id: "synastry-davison", label: t("Davison") },
          { id: "synastry-reading", label: t("AI reading") },
        ].filter((s): s is PageSection => Boolean(s))}
      />

      <BiWheel a={a} b={b} aspects={aspects} />

      <section id="synastry-aspects" aria-label={t("Cross aspects")}>
        <h2 className={styles.sectionTitle}>{t("Cross aspects")}</h2>
        <CrossAspectList
          aName={a.displayName}
          bName={b.displayName}
          aspects={aspects}
          aMoonReason={moonReason(a, t)}
          bMoonReason={moonReason(b, t)}
          prose={prose}
        />
      </section>

      {(angleContacts.aOnB.length > 0 || angleContacts.bOnA.length > 0) && (
        <section id="synastry-angles" aria-label={t("Angle contacts")}>
          <h2 className={styles.sectionTitle}>{t("Angle contacts")}</h2>
          <p className={styles.muted}>
            {t(
              "Major aspects to the other person’s Ascendant and Midheaven (6° orb) — a Descendant contact shows as the Ascendant opposition.",
            )}
          </p>
          <AngleContactList
            ownerName={a.displayName}
            hostName={b.displayName}
            contacts={angleContacts.aOnB}
            prose={angleProse}
          />
          <AngleContactList
            ownerName={b.displayName}
            hostName={a.displayName}
            contacts={angleContacts.bOnA}
            prose={angleProse}
          />
        </section>
      )}

      {(vertexContacts.aOnB.length > 0 || vertexContacts.bOnA.length > 0) && (
        <section id="synastry-vertex" aria-label={t("Vertex contacts")}>
          <h2 className={styles.sectionTitle}>{t("Vertex contacts")}</h2>
          <p className={styles.muted}>
            {t(
              "Planets on the other person’s Vertex axis — where the ecliptic crosses the prime vertical in the west, the point the tradition gives to fated encounters. A conjunction sits on the Vertex itself, an opposition on the Anti-Vertex (6° orb).",
            )}
          </p>
          {(
            [
              [a.displayName, b.displayName, vertexContacts.aOnB],
              [b.displayName, a.displayName, vertexContacts.bOnA],
            ] as const
          ).map(
            ([ownerName, hostName, contacts]) =>
              contacts.length > 0 && (
                <div key={ownerName}>
                  <h4 className={styles.groupTitle}>
                    {t("{owner}’s planets on {host}’s Vertex", {
                      owner: ownerName,
                      host: hostName,
                    })}
                  </h4>
                  <ul className={styles.aspectList}>
                    {contacts.map((c) => (
                      <li key={`${c.planet}-${c.type}`}>
                        <span className={styles.glyph} aria-hidden="true">
                          {PLANET_GLYPH_CHARS[c.planet] + "︎"}
                        </span>
                        {c.type === "conjunction"
                          ? t("{planet} conjunct the Vertex", {
                              planet: t(PLANET_NAMES[c.planet]),
                            })
                          : t("{planet} on the Anti-Vertex", {
                              planet: t(PLANET_NAMES[c.planet]),
                            })}
                        <span className={styles.orb}>
                          {" "}
                          {t("orb {orb}°", { orb: c.orb.toFixed(1) })}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ),
          )}
        </section>
      )}

      <section
        id="synastry-overlays"
        aria-label={t("House overlays")}
        className={styles.overlayTables}
      >
        {!b.isSolarChart && <OverlayTable owner={a} host={b} />}
        {!a.isSolarChart && <OverlayTable owner={b} host={a} />}
      </section>

      <div id="synastry-composite">
        <CompositePanel
          composite={composite}
          aName={a.displayName}
          bName={b.displayName}
          prose={compositeProse}
          signProse={signProse}
        />
      </div>

      <div id="synastry-davison">
        <DavisonPanel
          davison={davison}
          aName={a.displayName}
          bName={b.displayName}
          prose={compositeProse}
          signProse={signProse}
        />
      </div>

      <div id="synastry-reading">
        <SynastryReadingPanel
          a={pair.a}
          b={pair.b}
          reading={storedReading}
          stale={readingStale}
          llmEnabled={llmEnabled}
        />
      </div>

      <p className={styles.muted}>
        <Link href="/profiles">{t("← All profiles")}</Link>
      </p>
    </main>
  );
}

export default function SynastryPage() {
  return (
    <Suspense>
      <SynastryView />
    </Suspense>
  );
}
