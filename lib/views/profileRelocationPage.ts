import { contentIndexForUi } from "@/lib/localizedContent";
import { resolveRelocationProse } from "@/lib/relocationProse";
import { getProfileView } from "@/lib/snapshots";
import { toWheelChart } from "@/lib/view-types";

/**
 * The relocation page's stored natal chart and line/angle prose. Formerly
 * the body of the server page app/profiles/[id]/relocation/page.tsx; the
 * client page now fetches it from GET /api/views/profile-relocation.
 * Null ⇔ no such profile.
 */
export async function loadProfileRelocationPage(id: number) {
  const view = await getProfileView(id);
  if (!view) return null;
  return {
    id: view.profile.id,
    displayName: view.profile.displayName,
    chart: toWheelChart(view.astro),
    prose: resolveRelocationProse(await contentIndexForUi()),
  };
}

export type ProfileRelocationPageData = NonNullable<
  Awaited<ReturnType<typeof loadProfileRelocationPage>>
>;
