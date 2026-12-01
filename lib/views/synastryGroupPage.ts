import { listRelationships } from "@/lib/relationships";
import { getGroupSynastry } from "@/lib/synastry";

/**
 * Everything the group synastry page renders: every pairwise summary plus
 * the saved relationships (for the ?kind= filter and pair tags). Formerly
 * the data half of the server page app/synastry/group/page.tsx; the client
 * page now fetches it from GET /api/views/synastry-group and does the
 * filtering itself (pure, cheap, and keyed on the URL it already has).
 */
export async function loadSynastryGroupPage() {
  const [group, relationships] = await Promise.all([
    getGroupSynastry(),
    listRelationships(),
  ]);
  return { group, relationships };
}

export type SynastryGroupPageData = Awaited<
  ReturnType<typeof loadSynastryGroupPage>
>;
