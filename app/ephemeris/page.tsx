import type { Metadata } from "next";
import PageTitle from "@/components/i18n/PageTitle";
import EphemerisTable, {
  EphemerisTitle,
} from "@/components/ephemeris/EphemerisTable";

export const metadata: Metadata = {
  title: "Ephemeris",
  description:
    "Daily planetary positions at 0h UT, with ingresses and stations, month by month.",
};

/**
 * Profile-independent ephemeris table: a static shell around a client
 * component that computes everything in-browser from the bundled engine
 * (the Sky Calendar pattern), so this page works offline.
 */
export default function EphemerisPage() {
  return (
    <main>
      <PageTitle title="Ephemeris" />
      <EphemerisTitle />
      <EphemerisTable />
    </main>
  );
}
