import type { Metadata } from "next";
import MoreMenu from "@/components/nav/MoreMenu";
import PageTitle from "@/components/i18n/PageTitle";

export const metadata: Metadata = {
  title: "More",
  description: "Synastry, the sky now, the ephemeris, a new profile and settings.",
};

/** The phone tab bar's fifth tab: every section without a tab of its own. */
export default function MorePage() {
  return (
    <main>
      <PageTitle title="More" />
      <MoreMenu />
    </main>
  );
}
