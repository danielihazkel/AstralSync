import type { Metadata } from "next";
import PageTitle from "@/components/i18n/PageTitle";
import SettingsPanel, { SettingsHeading } from "@/components/settings/SettingsPanel";

export const metadata: Metadata = {
  title: "Settings",
  description: "Theme, orbs, home location and chart preferences.",
};

export default function SettingsPage() {
  return (
    <main>
      <PageTitle title="Settings" />
      <SettingsHeading />
      <SettingsPanel />
    </main>
  );
}
