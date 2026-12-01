import type { HouseSystem } from "@astralsync/astro-core";
import type { WizardInitial } from "@/components/onboarding/types";
import { getProfileView } from "@/lib/snapshots";

/**
 * The edit wizard's starting values for a profile. Formerly the body of the
 * server page app/profiles/[id]/edit/page.tsx; the client page now fetches
 * it from GET /api/views/profile-edit. Null ⇔ no such profile.
 */
export async function loadProfileEditPage(id: number) {
  const view = await getProfileView(id);
  if (!view) return null;
  const { profile } = view;

  const initial: WizardInitial = {
    birthDate: profile.birthDate,
    timeCertainty: profile.timeCertainty,
    birthTime: profile.birthTime ?? "",
    city: {
      geonameId: profile.birthCity?.geonameId ?? null,
      label: profile.birthCity
        ? [
            profile.birthCity.name,
            profile.birthCity.admin1,
            profile.birthCity.countryCode,
          ]
            .filter(Boolean)
            .join(", ")
        : `${profile.birthLat.toFixed(2)}°, ${profile.birthLng.toFixed(2)}°`,
      lat: profile.birthLat,
      lng: profile.birthLng,
      tzIana: profile.tzIana,
    },
    offsetOverridden: profile.offsetOverridden,
    overrideOffsetMinutes: profile.offsetOverridden
      ? profile.utcOffsetMinutes
      : null,
    displayName: profile.displayName,
    fullBirthName: profile.fullBirthName ?? "",
    hebrewBirthName: profile.hebrewBirthName ?? "",
    transliteration: "",
    houseSystem: view.astro.houseSystem as HouseSystem,
  };

  return { id: profile.id, displayName: profile.displayName, initial };
}

export type ProfileEditPageData = NonNullable<
  Awaited<ReturnType<typeof loadProfileEditPage>>
>;
