import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getEntry,
  loadContentIndex,
  natalAngleAspectKey,
  natalAspectKey,
} from "@/lib/content";
import { synastryAngleAspectKey } from "@/lib/contentKeys";
import { listProfiles } from "@/lib/snapshots";
import {
  getSynastryReading,
  getSynastryView,
  normalizePair,
  synastryAspectKey,
} from "@/lib/synastry";
import { synastryQuerySchema } from "@/lib/validation";
import { getRelationship, listRelationships } from "@/lib/relationships";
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
import {
  RELATIONSHIP_SIGN_PLANETS,
  compositeInSignKey,
} from "@/components/synastry/RelationshipSignProse";
import AngleContactList from "@/components/synastry/AngleContactList";
import CrossAspectList, {
  type AspectProse,
} from "@/components/synastry/CrossAspectList";
import SynastryReadingPanel from "@/components/synastry/SynastryReadingPanel";
import type { SynastrySide } from "@/lib/synastry";
import OnThisPage, { type PageSection } from "@/components/OnThisPage";
import styles from "@/components/synastry/synastry.module.css";
import { llmClient } from "@/lib/llmConfig";
import { loadUiLanguage } from "@/lib/appSettings";

// Snapshot data lives in the local DB; render per-request. Synastry is an
// ephemeral read — recomputed from the two stored charts on every view,
// never persisted, so the URL is shareable and always current.
export const dynamic = "force-dynamic";

function moonReason(side: SynastrySide): string | null {
  if (!side.moonUncertain) return null;
  return (
    side.chart.uncertainties.find((u) => u.field === "moon_sign")?.reason ??
    "The natal Moon sign is uncertain."
  );
}

function OverlayTable({
  owner,
  host,
}: {
  owner: SynastrySide;
  host: SynastrySide;
}) {
  return (
    <div>
      <h3 className={styles.sectionTitle}>
        {owner.displayName}&rsquo;s planets in {host.displayName}&rsquo;s houses
      </h3>
      <div className="tableWrap">
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Planet</th>
            <th scope="col">Position</th>
            <th scope="col">House</th>
          </tr>
        </thead>
        <tbody>
          {owner.overlayPlacements.map((p) => (
            <tr key={p.planet}>
              <td>
                <span className={styles.glyph} aria-hidden="true">
                  {PLANET_GLYPH_CHARS[p.planet] + "︎"}
                </span>
                {PLANET_NAMES[p.planet]}
                {p.retrograde && (
                  <span className={styles.retro} title="Retrograde">
                    {" "}
                    ℞
                  </span>
                )}
              </td>
              <td>
                {formatDegreeInSign(p.degreeInSign)} {SIGN_NAMES[p.sign]}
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

export default async function SynastryPage({
  searchParams,
}: {
  searchParams: Promise<{ a?: string; b?: string }>;
}) {
  const params = await searchParams;
  // Reached without a pair (e.g. the header link): offer the picker instead
  // of a 404. Present-but-invalid ids still 404 below.
  if (params.a === undefined && params.b === undefined) {
    const [profiles, relationships] = await Promise.all([
      listProfiles(),
      listRelationships(),
    ]);
    return (
      <main className={styles.page}>
        <header className={styles.header}>
          <h1>Synastry</h1>
        </header>
        <p className={styles.muted}>
          Compare two charts side by side: cross aspects at natal orbs and
          mutual house overlays, always recomputed from the stored snapshots.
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
            Synastry needs two profiles —{" "}
            <Link href="/onboarding">create another chart</Link> to compare.
          </p>
        )}
        {relationships.length > 0 && (
          <section aria-label="Saved relationships">
            <h2 className={styles.sectionTitle}>Saved relationships</h2>
            <ul className={styles.aspectList}>
              {relationships.map((r) => (
                <li key={r.id}>
                  <Link href={`/synastry?a=${r.aId}&b=${r.bId}`}>
                    {r.label ?? `${r.aName} × ${r.bName}`}
                  </Link>{" "}
                  <span className={styles.muted}>
                    {RELATIONSHIP_KIND_LABELS[r.kind]}
                    {r.label ? ` · ${r.aName} × ${r.bName}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {profiles.length >= 3 && (
          <p className={styles.muted}>
            Or see <Link href="/synastry/group">every pair at once</Link> in
            the group grid.
          </p>
        )}
        <p className={styles.muted}>
          <Link href="/">← All profiles</Link>
        </p>
      </main>
    );
  }
  const query = synastryQuerySchema.safeParse(params);
  if (!query.success) notFound();
  const view = await getSynastryView(query.data.a, query.data.b);
  if (!view) notFound();
  const { a, b, aspects, angleContacts, vertexContacts, composite, davison } =
    view;

  // The pair's stored AI reading (order-insensitive slot) + staleness.
  const storedReading = await getSynastryReading(
    query.data.a,
    query.data.b,
    await loadUiLanguage(),
  );
  const relationship = await getRelationship(query.data.a, query.data.b);
  const [pairA] = normalizePair(query.data.a, query.data.b);
  const currentA = a.profileId === pairA ? a.version : b.version;
  const currentB = a.profileId === pairA ? b.version : a.version;
  const readingStale =
    storedReading !== null &&
    (storedReading.aVersion !== currentA || storedReading.bVersion !== currentB);
  const llmEnabled = (await llmClient()) !== null;

  // Optional pair prose from the content library (3d Tier 6) — absent keys
  // simply render nothing, same degradation as the reading resolvers.
  const index = loadContentIndex();
  const prose: Record<string, AspectProse> = {};
  for (const c of aspects) {
    const key = synastryAspectKey(c.a, c.b, c.type);
    const entry = getEntry(index, key);
    if (entry) prose[key] = { title: entry.title, bodyMd: entry.bodyMd };
  }
  // Angle contacts: the authored synastry_angle_aspect entry, else the
  // natal angle_aspect archetype — the transit list's chain, one register
  // over. Both directions share one map (keys are direction-agnostic).
  const angleProse: Record<string, AspectProse> = {};
  for (const c of [...angleContacts.aOnB, ...angleContacts.bOnA]) {
    const key = synastryAngleAspectKey(c.planet, c.target, c.type);
    if (angleProse[key]) continue;
    const entry =
      getEntry(index, key) ??
      getEntry(index, natalAngleAspectKey(c.planet, c.target, c.type));
    if (entry) angleProse[key] = { title: entry.title, bodyMd: entry.bodyMd };
  }
  // Composite and Davison aspects reuse natal pair prose as archetypal
  // context, the same degradation path the forecast route uses — the keys
  // are identical, so one map serves both panels.
  const compositeProse: Record<string, AspectProse> = {};
  for (const c of [...composite.chart.aspects, ...davison.chart.aspects]) {
    const key = natalAspectKey(c.a, c.b, c.type);
    if (compositeProse[key]) continue;
    const entry = getEntry(index, key);
    if (entry) compositeProse[key] = { title: entry.title, bodyMd: entry.bodyMd };
  }
  // Relationship-chart sign prose (composite_in_sign) — authored for the
  // bond's Sun/Moon/Venus/Mars; one map serves both panels, which re-label
  // the heading for their own register.
  const signProse: Record<string, AspectProse> = {};
  for (const chart of [composite.chart, davison.chart]) {
    for (const planet of RELATIONSHIP_SIGN_PLANETS) {
      const p = chart.placements.find((pl) => pl.planet === planet);
      if (!p) continue;
      const key = compositeInSignKey(planet, p.sign);
      if (signProse[key]) continue;
      const entry = getEntry(index, key);
      if (entry) signProse[key] = { title: entry.title, bodyMd: entry.bodyMd };
    }
  }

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
            <Link href={`/profiles/${side.profileId}`}>
              {side.displayName}
            </Link>
            <span>chart version {side.version}</span>
            {side.isSolarChart && (
              <span className={styles.tag}>Solar chart</span>
            )}
            {moonReason(side) && (
              <UncertaintyBadge reason={moonReason(side)!} />
            )}
          </p>
        ))}
      </header>

      <SaveRelationshipPanel
        a={query.data.a}
        b={query.data.b}
        existing={relationship}
      />

      {eitherSolar && (
        <p className={styles.notice} role="note">
          {a.isSolarChart && b.isSolarChart
            ? "Both birth times are unknown, so both charts are solar."
            : `${(a.isSolarChart ? a : b).displayName}'s birth time is unknown, so their chart is solar.`}{" "}
          Sign-to-sign aspects are unaffected, but house overlays into a solar
          chart are omitted — a solar chart has no houses.
        </p>
      )}

      <OnThisPage
        sections={[
          { id: "synastry-aspects", label: "Cross aspects" },
          (angleContacts.aOnB.length > 0 || angleContacts.bOnA.length > 0) && {
            id: "synastry-angles",
            label: "Angle contacts",
          },
          (vertexContacts.aOnB.length > 0 || vertexContacts.bOnA.length > 0) && {
            id: "synastry-vertex",
            label: "Vertex contacts",
          },
          !(a.isSolarChart && b.isSolarChart) && {
            id: "synastry-overlays",
            label: "House overlays",
          },
          { id: "synastry-composite", label: "Composite" },
          { id: "synastry-davison", label: "Davison" },
          { id: "synastry-reading", label: "AI reading" },
        ].filter((s): s is PageSection => Boolean(s))}
      />

      <BiWheel a={a} b={b} aspects={aspects} />

      <section id="synastry-aspects" aria-label="Cross aspects">
        <h2 className={styles.sectionTitle}>Cross aspects</h2>
        <CrossAspectList
          aName={a.displayName}
          bName={b.displayName}
          aspects={aspects}
          aMoonReason={moonReason(a)}
          bMoonReason={moonReason(b)}
          prose={prose}
        />
      </section>

      {(angleContacts.aOnB.length > 0 || angleContacts.bOnA.length > 0) && (
        <section id="synastry-angles" aria-label="Angle contacts">
          <h2 className={styles.sectionTitle}>Angle contacts</h2>
          <p className={styles.muted}>
            Major aspects to the other person&rsquo;s Ascendant and Midheaven
            (6° orb) — a Descendant contact shows as the Ascendant opposition.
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
        <section id="synastry-vertex" aria-label="Vertex contacts">
          <h2 className={styles.sectionTitle}>Vertex contacts</h2>
          <p className={styles.muted}>
            Planets on the other person&rsquo;s Vertex axis — where the
            ecliptic crosses the prime vertical in the west, the point the
            tradition gives to fated encounters. A conjunction sits on the
            Vertex itself, an opposition on the Anti-Vertex (6° orb).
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
                    {ownerName}&rsquo;s planets on {hostName}&rsquo;s Vertex
                  </h4>
                  <ul className={styles.aspectList}>
                    {contacts.map((c) => (
                      <li key={`${c.planet}-${c.type}`}>
                        <span className={styles.glyph} aria-hidden="true">
                          {PLANET_GLYPH_CHARS[c.planet] + "︎"}
                        </span>
                        {PLANET_NAMES[c.planet]}{" "}
                        {c.type === "conjunction"
                          ? "conjunct the Vertex"
                          : "on the Anti-Vertex"}
                        <span className={styles.orb}>
                          {" "}
                          orb {c.orb.toFixed(1)}°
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
        aria-label="House overlays"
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
          a={query.data.a}
          b={query.data.b}
          reading={storedReading}
          stale={readingStale}
          llmEnabled={llmEnabled}
        />
      </div>

      <p className={styles.muted}>
        <Link href="/">← All profiles</Link>
      </p>
    </main>
  );
}
