"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import OnboardingWizard from "@/components/onboarding/OnboardingWizard";
import { useView } from "@/components/view/useView";
import { useT } from "@/components/i18n/useT";
import ViewShell from "@/components/view/ViewShell";
import { positiveIntParam } from "@/lib/viewCodec";
import type { ProfileEditPageData } from "@/lib/views/profileEditPage";

function EditProfileView() {
  const t = useT();
  const params = useSearchParams();
  const id = positiveIntParam(params.get("id"));
  const { state, refresh } = useView<ProfileEditPageData>(
    id === null ? null : `/api/views/profile-edit?id=${id}`,
  );
  return (
    <ViewShell state={state} refresh={refresh} title={() => t("Edit profile")}>
      {(d) => (
        <main>
          <h1>{t("Edit {name}", { name: d.displayName })}</h1>
          <p style={{ color: "var(--text-muted)", margin: "0.35rem 0 1.5rem" }}>
            {t(
              "Changing birth data recomputes once and saves a new chart version — earlier versions stay readable.",
            )}
          </p>
          <OnboardingWizard mode="edit" profileId={d.id} initial={d.initial} />
        </main>
      )}
    </ViewShell>
  );
}

export default function EditProfilePage() {
  return (
    <Suspense>
      <EditProfileView />
    </Suspense>
  );
}
