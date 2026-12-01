"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import type { GroupPairSummary } from "@/lib/synastry";
import {
  RELATIONSHIP_KINDS,
  RELATIONSHIP_KIND_LABELS,
  type RelationshipKind,
} from "@/lib/relationshipMeta";
import { ASPECT_NAMES, PLANET_NAMES } from "@/components/format";
import { PLANET_GLYPH_CHARS } from "@/components/chart/glyphs";
import { useView } from "@/components/view/useView";
import ViewShell from "@/components/view/ViewShell";
import type { SynastryGroupPageData } from "@/lib/views/synastryGroupPage";
import { useT } from "@/components/i18n/useT";
import styles from "@/components/synastry/synastry.module.css";

function StrongestCell({ pair }: { pair: GroupPairSummary }) {
  const t = useT();
  if (!pair.strongest) {
    return <span className={styles.muted}>{t("no contacts in orb")}</span>;
  }
  const s = pair.strongest;
  return (
    <>
      <span className={styles.glyph} aria-hidden="true">
        {PLANET_GLYPH_CHARS[s.a] + "︎"}
      </span>
      {t(PLANET_NAMES[s.a])} {t(ASPECT_NAMES[s.type]).toLowerCase()}{" "}
      <span className={styles.glyph} aria-hidden="true">
        {PLANET_GLYPH_CHARS[s.b] + "︎"}
      </span>
      {t(PLANET_NAMES[s.b])}
      <span className={styles.orb}> {s.orb.toFixed(1)}°</span>
      <br />
      <span className={styles.muted}>
        {t.n(pair.count, "{count} contact", "{count} contacts")}
      </span>
    </>
  );
}

/**
 * The group grid: every unordered pair of saved charts, summarized as its
 * contact count and single tightest cross aspect (natal orbs). Deliberately
 * not a compatibility score — the doctrine for ranking whole relationships
 * is contested, so the grid shows the raw structure and links each cell to
 * the full pair page.
 */
export default function GroupSynastryPage() {
  return (
    <Suspense>
      <GroupSynastryView />
    </Suspense>
  );
}

function GroupSynastryView() {
  const t = useT();
  const rawKind = useSearchParams().get("kind");
  const kind = (RELATIONSHIP_KINDS as readonly string[]).includes(rawKind ?? "")
    ? (rawKind as RelationshipKind)
    : null;
  const { state, refresh } = useView<SynastryGroupPageData>(
    "/api/views/synastry-group",
  );
  return (
    <ViewShell
      state={state}
      refresh={refresh}
      loadingText={t("Comparing every pair of charts…")}
      title={() => t("Group synastry")}
    >
      {(d) => <GroupSynastryBody d={d} kind={kind} />}
    </ViewShell>
  );
}

function GroupSynastryBody({
  d,
  kind,
}: {
  d: SynastryGroupPageData;
  kind: RelationshipKind | null;
}) {
  const t = useT();
  const { group, relationships } = d;
  const { profiles, pairs } = group;
  const byPair = new Map(pairs.map((p) => [`${p.aId}|${p.bId}`, p]));
  const pairOf = (x: number, y: number) =>
    byPair.get(`${x}|${y}`) ?? byPair.get(`${y}|${x}`) ?? null;
  const relByPair = new Map(relationships.map((r) => [`${r.aId}|${r.bId}`, r]));
  const relOf = (x: number, y: number) =>
    relByPair.get(`${x}|${y}`) ?? relByPair.get(`${y}|${x}`) ?? null;
  // ?kind= narrows the grid to profiles in a relationship of that kind and
  // the pair list to exactly those pairs.
  const kindIds = kind
    ? new Set(
        relationships
          .filter((r) => r.kind === kind)
          .flatMap((r) => [r.aId, r.bId]),
      )
    : null;
  const gridProfiles = kindIds
    ? profiles.filter((p) => kindIds.has(p.id))
    : profiles;
  const shownPairs = kind
    ? pairs.filter((p) => relOf(p.aId, p.bId)?.kind === kind)
    : pairs;
  const presentKinds = RELATIONSHIP_KINDS.filter((k) =>
    relationships.some((r) => r.kind === k),
  );

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1>{t("Group synastry")}</h1>
      </header>

      {profiles.length < 3 ? (
        <p className={styles.muted}>
          {t("The group grid needs at least three charts —")}{" "}
          {profiles.length === 2 ? (
            <>
              {t("with two, use the")}{" "}
              <Link
                href={`/synastry?a=${profiles[0].id}&b=${profiles[1].id}`}
              >
                {t("pair page")}
              </Link>
              .
            </>
          ) : (
            <>
              <Link href="/onboarding">{t("create more charts")}</Link>{" "}
              {t("to compare.")}
            </>
          )}
        </p>
      ) : (
        <>
          <p className={styles.muted}>
            {t(
              "Each cell holds a pair’s tightest cross aspect and how many contacts sit within natal orbs — click through for the full comparison. Deliberately not a score: the grid shows structure, not a verdict.",
            )}
          </p>
          {presentKinds.length > 0 && (
            <p className={styles.muted}>
              {t("Filter by relationship:")}{" "}
              {kind === null ? (
                <strong>{t("All")}</strong>
              ) : (
                <Link href="/synastry/group">{t("All")}</Link>
              )}
              {presentKinds.map((k) => (
                <span key={k}>
                  {" · "}
                  {kind === k ? (
                    <strong>{t(RELATIONSHIP_KIND_LABELS[k])}</strong>
                  ) : (
                    <Link href={`/synastry/group?kind=${k}`}>
                      {t(RELATIONSHIP_KIND_LABELS[k])}
                    </Link>
                  )}
                </span>
              ))}
            </p>
          )}
          <div className="tableWrap">
            <table className={styles.table} aria-label={t("Pairwise synastry")}>
              <thead>
                <tr>
                  <th scope="col" aria-label={t("Profile")} />
                  {gridProfiles.map((p) => (
                    <th key={p.id} scope="col">
                      {p.displayName}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {gridProfiles.map((row) => (
                  <tr key={row.id}>
                    <th scope="row">{row.displayName}</th>
                    {gridProfiles.map((col) => {
                      if (row.id === col.id) {
                        return <td key={col.id}>—</td>;
                      }
                      const pair = pairOf(row.id, col.id);
                      if (!pair) return <td key={col.id}>—</td>;
                      return (
                        <td key={col.id}>
                          <Link
                            className={styles.cellLink}
                            href={`/synastry?a=${row.id}&b=${col.id}`}
                          >
                            <StrongestCell pair={pair} />
                          </Link>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <section aria-label={t("Pairs by contact count")}>
            <h2 className={styles.sectionTitle}>{t("Most contact first")}</h2>
            <ul className={styles.aspectList}>
              {[...shownPairs]
                .sort((x, y) => y.count - x.count)
                .map((pair) => {
                  const a = profiles.find((p) => p.id === pair.aId)!;
                  const b = profiles.find((p) => p.id === pair.bId)!;
                  return (
                    <li key={`${pair.aId}-${pair.bId}`}>
                      <Link href={`/synastry?a=${pair.aId}&b=${pair.bId}`}>
                        {a.displayName} × {b.displayName}
                      </Link>{" "}
                      · {t.n(pair.count, "{count} contact", "{count} contacts")}
                      {relOf(pair.aId, pair.bId) && (
                        <span className={styles.tag}>
                          {" "}
                          {t(
                            RELATIONSHIP_KIND_LABELS[
                              relOf(pair.aId, pair.bId)!.kind
                            ],
                          )}
                        </span>
                      )}
                      {pair.strongest && (
                        <span className={styles.muted}>
                          {" "}
                          ·{" "}
                          {t("tightest: {a} {aspect} {b} ({orb}°)", {
                            a: t(PLANET_NAMES[pair.strongest.a]),
                            aspect: t(
                              ASPECT_NAMES[pair.strongest.type],
                            ).toLowerCase(),
                            b: t(PLANET_NAMES[pair.strongest.b]),
                            orb: pair.strongest.orb.toFixed(1),
                          })}
                        </span>
                      )}
                    </li>
                  );
                })}
            </ul>
          </section>
        </>
      )}

      <p className={styles.muted}>
        <Link href="/synastry">{t("← Synastry")}</Link> ·{" "}
        <Link href="/profiles">{t("All profiles")}</Link>
      </p>
    </main>
  );
}
