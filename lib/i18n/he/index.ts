/**
 * Every Hebrew UI dictionary, merged. One file per area so parallel
 * translation work never edits the same file; a key defined twice is a
 * test failure (lib/i18n/i18n.test.ts), not a silent override.
 */
import { common } from "./common";
import { nav } from "./nav";
import { profile } from "./profile";
import { chart } from "./chart";
import { numerology } from "./numerology";
import { mazal } from "./mazal";
import { transits } from "./transits";
import { forecast } from "./forecast";
import { cycles } from "./cycles";
import { journal } from "./journal";
import { lifeEvents } from "./lifeEvents";
import { synastry } from "./synastry";
import { calendar } from "./calendar";
import { settings } from "./settings";
import { onboarding } from "./onboarding";
import { today } from "./today";
import { misc } from "./misc";
import { reading } from "./reading";
import { prose } from "./prose";

export const HE_AREAS: Record<string, Record<string, string>> = {
  common,
  nav,
  profile,
  chart,
  numerology,
  mazal,
  transits,
  forecast,
  cycles,
  journal,
  lifeEvents,
  synastry,
  calendar,
  settings,
  onboarding,
  today,
  misc,
  reading,
  prose,
};

export const HE: Readonly<Record<string, string>> = Object.assign(
  {},
  ...Object.values(HE_AREAS),
);
