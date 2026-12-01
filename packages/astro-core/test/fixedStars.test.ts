import { describe, expect, it } from "vitest";
import {
  FIXED_STARS,
  fixedStarContacts,
  fixedStarOrb,
  fixedStarPosition,
  fixedStarPositions,
  type FixedStarId,
} from "../src/fixedStars";

const star = (id: FixedStarId) => FIXED_STARS.find((s) => s.id === id)!;
const J2000 = new Date("2000-01-01T12:00:00Z");

/** Degrees of longitude from a sign index, degrees and minutes. */
const dm = (signIndex: number, deg: number, min: number) => signIndex * 30 + deg + min / 60;

describe("the catalogue", () => {
  it("holds 52 distinct stars with sane coordinates", () => {
    expect(FIXED_STARS).toHaveLength(52);
    expect(new Set(FIXED_STARS.map((s) => s.id)).size).toBe(52);
    expect(new Set(FIXED_STARS.map((s) => s.hip)).size).toBe(52);
    for (const s of FIXED_STARS) {
      expect(s.ra).toBeGreaterThanOrEqual(0);
      expect(s.ra).toBeLessThan(360);
      expect(Math.abs(s.dec)).toBeLessThanOrEqual(90);
      expect(s.mag).toBeLessThan(3.5);
      expect(s.id).toBe(s.name.toLowerCase().replace(/ /g, "_"));
    }
  });
});

describe("fixedStarPosition", () => {
  it("lands on the longitudes the star tables print for 2000", () => {
    // The tropical positions every astrological star list gives for the
    // year 2000, to the minute. A second witness, independent of the
    // catalogue the coordinates came from.
    const published: Array<[FixedStarId, number]> = [
      ["algol", dm(1, 26, 10)],
      ["aldebaran", dm(2, 9, 47)],
      ["sirius", dm(3, 14, 5)],
      ["regulus", dm(4, 29, 50)],
      ["spica", dm(6, 23, 50)],
      ["antares", dm(8, 9, 46)],
      ["fomalhaut", dm(11, 3, 52)],
    ];
    for (const [id, lon] of published) {
      // Printed to the minute; allow two.
      expect(Math.abs(fixedStarPosition(star(id), J2000).longitude - lon)).toBeLessThan(2 / 60);
    }
  });

  it("keeps a star on the ecliptic near zero latitude, and one far off it far off", () => {
    expect(Math.abs(fixedStarPosition(star("regulus"), J2000).latitude)).toBeLessThan(0.5);
    expect(fixedStarPosition(star("polaris"), J2000).latitude).toBeGreaterThan(60);
    expect(fixedStarPosition(star("canopus"), J2000).latitude).toBeLessThan(-70);
  });

  it("moves with precession — about a degree in 72 years", () => {
    const then = fixedStarPosition(star("spica"), new Date("1928-01-01T12:00:00Z")).longitude;
    const now = fixedStarPosition(star("spica"), J2000).longitude;
    expect(now - then).toBeGreaterThan(0.97);
    expect(now - then).toBeLessThan(1.03);
  });

  it("carries Regulus out of Leo into Virgo around 2011", () => {
    expect(fixedStarPosition(star("regulus"), new Date("2010-01-01T00:00:00Z")).sign).toBe("leo");
    expect(fixedStarPosition(star("regulus"), new Date("2013-01-01T00:00:00Z")).sign).toBe("virgo");
  });

  it("lists every star in zodiacal order", () => {
    const all = fixedStarPositions(J2000);
    expect(all).toHaveLength(52);
    for (let i = 1; i < all.length; i += 1) {
      expect(all[i].longitude).toBeGreaterThanOrEqual(all[i - 1].longitude);
    }
    for (const p of all) {
      expect(p.degreeInSign).toBeGreaterThanOrEqual(0);
      expect(p.degreeInSign).toBeLessThan(30);
    }
  });
});

describe("fixedStarContacts", () => {
  it("finds a star within its orb and nothing outside it", () => {
    const regulus = fixedStarPosition(star("regulus"), J2000).longitude;
    const contacts = fixedStarContacts(
      [
        { key: "sun", longitude: regulus + 0.4 },
        { key: "moon", longitude: regulus + 1.2 }, // outside Regulus's 1°
        { key: "mars", longitude: 100 }, // 10° Cancer: no star of the catalogue near
      ],
      J2000,
    );
    expect(contacts.map((c) => [c.target, c.star.id])).toEqual([["sun", "regulus"]]);
    expect(contacts[0].orb).toBeCloseTo(0.4, 5);
  });

  it("gives the first-magnitude stars a wider orb", () => {
    expect(fixedStarOrb(star("regulus"))).toBe(1); // magnitude 1.36
    expect(fixedStarOrb(star("spica"))).toBe(1.5); // 0.98
    expect(fixedStarOrb(star("sirius"))).toBe(1.5);
    const spica = fixedStarPosition(star("spica"), J2000).longitude;
    const ids = fixedStarContacts([{ key: "asc", longitude: spica - 1.3 }], J2000).map(
      (c) => c.star.id,
    );
    expect(ids).toContain("spica");
  });

  it("measures across the 0° wrap and sorts tightest first", () => {
    // Scheat (29°22′ Pisces) from just past 0° Aries.
    const scheat = fixedStarPosition(star("scheat"), J2000).longitude;
    expect(scheat).toBeGreaterThan(359);
    const hits = fixedStarContacts([{ key: "x", longitude: 0.2 }], J2000);
    expect(hits.map((c) => c.star.id)).toContain("scheat");
    for (let i = 1; i < hits.length; i += 1) {
      expect(hits[i].orb).toBeGreaterThanOrEqual(hits[i - 1].orb);
    }
  });
});
