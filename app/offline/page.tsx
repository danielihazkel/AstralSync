import OfflineNotice from "@/components/pwa/OfflineNotice";

export const metadata = {
  title: "Offline — AstralSync",
};

// Static (no force-dynamic): precached by the service worker at install and
// shown when a never-visited route is requested while offline.
export default function OfflinePage() {
  return (
    <main style={{ textAlign: "center", padding: "6rem 1.5rem" }}>
      <p
        aria-hidden
        style={{
          fontSize: "3rem",
          color: "var(--accent-bright)",
          marginBottom: "1rem",
        }}
      >
        ✶
      </p>
      <OfflineNotice />
    </main>
  );
}
