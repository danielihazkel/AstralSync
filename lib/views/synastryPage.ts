import { loadUiLanguage } from "@/lib/appSettings";
import {
  getEntry,
  natalAngleAspectKey,
  natalAspectKey,
} from "@/lib/content";
import { contentIndexForUi } from "@/lib/localizedContent";
import { synastryAngleAspectKey } from "@/lib/contentKeys";
import { llmClient } from "@/lib/llmConfig";
import {
  getRelationship,
  listRelationships,
} from "@/lib/relationships";
import { listProfiles } from "@/lib/snapshots";
import {
  getSynastryReading,
  getSynastryView,
  normalizePair,
  synastryAspectKey,
} from "@/lib/synastry";
import { synastryQuerySchema } from "@/lib/validation";
import {
  RELATIONSHIP_SIGN_PLANETS,
  compositeInSignKey,
} from "@/components/synastry/RelationshipSignProse";
import type { AspectProse } from "@/components/synastry/CrossAspectList";

/**
 * Everything the synastry page renders. Formerly the body of the server
 * page app/synastry/page.tsx; the client page now fetches it from
 * GET /api/views/synastry. Synastry is an ephemeral read — recomputed from
 * the two stored charts on every view, never persisted, so the URL is
 * shareable and always current.
 *
 * Without a pair (both params absent — e.g. the header link) it returns the
 * picker's data instead of a 404. Null ⇔ present-but-invalid ids, or a
 * missing profile/snapshot.
 */
export async function loadSynastryPage(params: {
  a?: string;
  b?: string;
}) {
  if (params.a === undefined && params.b === undefined) {
    const [profiles, relationships] = await Promise.all([
      listProfiles(),
      listRelationships(),
    ]);
    return {
      mode: "picker" as const,
      profiles: profiles.map((p) => ({
        id: p.id,
        displayName: p.displayName,
        isPrimary: p.isPrimary,
      })),
      relationships,
    };
  }
  const query = synastryQuerySchema.safeParse(params);
  if (!query.success) return null;
  const view = await getSynastryView(query.data.a, query.data.b);
  if (!view) return null;
  const { a, b, aspects, angleContacts, composite, davison } = view;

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
  const index = await contentIndexForUi();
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

  return {
    mode: "pair" as const,
    pair: { a: query.data.a, b: query.data.b },
    view,
    storedReading,
    readingStale,
    relationship,
    llmEnabled,
    prose,
    angleProse,
    compositeProse,
    signProse,
  };
}

export type SynastryPageData = NonNullable<
  Awaited<ReturnType<typeof loadSynastryPage>>
>;
export type SynastryPairData = Extract<SynastryPageData, { mode: "pair" }>;
export type SynastryPickerData = Extract<SynastryPageData, { mode: "picker" }>;
