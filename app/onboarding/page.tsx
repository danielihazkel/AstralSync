"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import OnboardingWizard from "@/components/onboarding/OnboardingWizard";
import type { WizardDraft } from "@/components/onboarding/types";
import { momentFromQuery } from "@/lib/momentQuery";
import { useT } from "@/components/i18n/useT";

function Onboarding() {
  // A moment handed over from /chart (?date=&time=&lat=&lng=&tz=&label=)
  // prefills the date, time and place; anything malformed is just dropped.
  const params = useSearchParams();
  const moment = momentFromQuery({ get: (name) => params.get(name) });
  const prefill: Partial<WizardDraft> = {
    ...(moment.date ? { birthDate: moment.date } : {}),
    ...(moment.time ? { birthTime: moment.time, timeCertainty: "exact" as const } : {}),
    ...(moment.place ? { city: { geonameId: null, ...moment.place } } : {}),
  };
  return <OnboardingWizard mode="create" prefill={prefill} />;
}

export default function OnboardingPage() {
  const t = useT();
  const heading = t("New profile");
  useEffect(() => {
    document.title = `${heading} · AstralSync`;
  }, [heading]);
  return (
    <main>
      <h1>{heading}</h1>
      <p style={{ color: "var(--text-muted)", margin: "0.35rem 0 1.5rem" }}>
        {t("A few questions, one calculation, stored forever.")}
      </p>
      <Suspense>
        <Onboarding />
      </Suspense>
    </main>
  );
}
