import type { Metadata } from "next";
import SettingsPanel, { SettingsHeading } from "@/components/settings/SettingsPanel";

export const metadata: Metadata = {
  title: "Settings",
  description: "Theme, orbs, home location and chart preferences.",
};

export default function SettingsPage() {
  return (
    <main>
      <SettingsHeading />
      <SettingsPanel />
    </main>
  );
}
