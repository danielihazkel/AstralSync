import { describe, expect, it } from "vitest";
import {
  ANGLE_GLYPH_LABELS,
  ANGLE_NAMES,
  ANTISCIA_NAMES,
  ASPECT_NAMES,
  CLASSICAL_PLANET_LABELS,
  DECLINATION_ASPECT_NAMES,
  DIGNITY_NAMES,
  HEBREW_MONTH_LABELS,
  HEBREW_WEEKDAY_LABELS,
  HOUSE_SYSTEM_NAMES,
  MAJOR_ANGLE_NAMES,
  PLANET_NAMES,
  POINT_NAMES,
  SIGN_NAMES,
  SOLAR_CONDITION_NAMES,
  TIME_CERTAINTY_LABELS,
  TZ_WARNING_COPY,
} from "@/components/format";
import { MOOD_LABELS } from "@/components/journal/moodLabels";
import { LIFE_EVENT_CATEGORY_LABELS } from "@/lib/lifeEventMeta";
import { RELATIONSHIP_KIND_LABELS } from "@/lib/relationshipMeta";
import { HE } from "./he";

/** Label maps stay English and callers render `t(MAP[x])`, so every value
 *  must have a Hebrew entry or it silently shows in English. */
const MAPS: Record<string, Record<string | number, string> | readonly string[]> = {
  SIGN_NAMES,
  PLANET_NAMES,
  ANGLE_NAMES,
  ANGLE_GLYPH_LABELS,
  DIGNITY_NAMES,
  SOLAR_CONDITION_NAMES,
  DECLINATION_ASPECT_NAMES,
  ANTISCIA_NAMES,
  POINT_NAMES,
  CLASSICAL_PLANET_LABELS,
  HEBREW_MONTH_LABELS,
  HEBREW_WEEKDAY_LABELS,
  ASPECT_NAMES,
  MAJOR_ANGLE_NAMES,
  HOUSE_SYSTEM_NAMES,
  TZ_WARNING_COPY,
  TIME_CERTAINTY_LABELS,
  LIFE_EVENT_CATEGORY_LABELS,
  RELATIONSHIP_KIND_LABELS,
  MOOD_LABELS,
};

describe("label maps", () => {
  for (const [name, map] of Object.entries(MAPS)) {
    it(`${name} has a Hebrew entry for every value`, () => {
      const values = Array.isArray(map) ? map : Object.values(map);
      expect(values.filter((v) => !(v in HE))).toEqual([]);
    });
  }

  it("uses the Hebrew month names for the Hebrew calendar", () => {
    expect(HE[HEBREW_MONTH_LABELS.tishrei]).toBe("תשרי");
    expect(HE[HEBREW_MONTH_LABELS.cheshvan]).toBe("חשוון");
  });
});
