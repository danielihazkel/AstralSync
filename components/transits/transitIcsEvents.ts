import { SIGNS } from "@astralsync/astro-core";
// Type-only import: the module itself is server-only (it imports prisma).
import type { TransitCalendarData } from "@/lib/transitCalendar";
import type { IcsEvent } from "@/lib/ics";
import { icsUtcStamp } from "@/lib/ics";
import { describeEclipseContacts } from "@/lib/eclipseContacts";
import { makeT, type TFunction } from "@/lib/i18n/translate";
import { eclipseLabel } from "@/components/eclipseLabel";
import {
  ASPECT_NAMES,
  PLANET_NAMES,
  SIGN_NAMES,
  formatDegreeInSign,
} from "@/components/format";

/** "Mars ℞ square natal Sun" in the language of `t`. English keeps the
 *  lowercase aspect word; other languages use the translated aspect name. */
export function natalAspectSummary(
  t: TFunction,
  a: string,
  aspect: keyof typeof ASPECT_NAMES,
  b: string,
): string {
  return t("{a} {aspect} natal {b}", {
    a,
    aspect: t.lang === "en" ? ASPECT_NAMES[aspect].toLowerCase() : t(ASPECT_NAMES[aspect]),
    b,
  });
}

/**
 * TransitCalendarData → IcsEvent mapper for the Transits tab's calendar
 * export. Summaries mirror TransitCalendarView's event lines, in the
 * language of `t` (English by default), so the imported calendar reads
 * like the app.
 */
export function transitMonthIcsEvents(
  data: TransitCalendarData,
  t: TFunction = makeT("en"),
): IcsEvent[] {
  return data.events.map((e): IcsEvent => {
    const stamp = icsUtcStamp(e.utc);
    switch (e.kind) {
      case "aspect": {
        const retro = e.retrograde ? " ℞" : "";
        const pass =
          e.pass.of > 1 ? ` ${t("(pass {n} of {of})", { n: e.pass.n, of: e.pass.of })}` : "";
        return {
          uid: `transit-aspect-${stamp}-${e.a}-${e.type}-${e.b}`,
          summary: `${natalAspectSummary(t, `${t(PLANET_NAMES[e.a])}${retro}`, e.type, t(PLANET_NAMES[e.b]))}${pass}`,
          start: e.utc,
        };
      }
      case "ingress": {
        const vars = {
          planet: t(PLANET_NAMES[e.planet]),
          sign: t(SIGN_NAMES[SIGNS[e.signIndex]]),
        };
        return {
          uid: `transit-ingress-${stamp}-${e.planet}`,
          summary: e.retrograde
            ? t("{planet} ℞ re-enters {sign}", vars)
            : t("{planet} enters {sign}", vars),
          start: e.utc,
        };
      }
      case "station": {
        const planet = t(PLANET_NAMES[e.planet]);
        return {
          uid: `station-${stamp}-${e.planet}`,
          summary:
            e.direction === "retrograde"
              ? t("{planet} stations retrograde", { planet })
              : t("{planet} stations direct", { planet }),
          start: e.utc,
        };
      }
      case "eclipse": {
        const ec = e.eclipse;
        return {
          // Same uid shape as the Sky Calendar export — the two calendars
          // agree on the event rather than duplicating it.
          uid: `eclipse-${icsUtcStamp(ec.peakUtc)}`,
          summary: eclipseLabel(
            ec.kind,
            ec.type,
            `${formatDegreeInSign(ec.degreeInSign)} ${t(SIGN_NAMES[ec.sign])}`,
            t,
          ),
          start: ec.peakUtc,
          ...(e.contacts.length > 0
            ? {
                description: t("Falls {contacts}.", {
                  contacts: describeEclipseContacts(e.contacts, t),
                }),
              }
            : {}),
        };
      }
    }
  });
}
