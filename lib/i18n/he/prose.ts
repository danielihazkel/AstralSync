/** Hebrew UI strings — sentences the app composes itself outside the
 *  reading: the electional day picker's factor labels (lib/electional.ts)
 *  and the "considerations before judgment" on the Sky now page
 *  (lib/horary.ts). Keys are the exact English source text passed to t();
 *  see lib/i18n/translate.ts.
 *
 *  Planet and sign names arrive already translated, and their grammatical
 *  gender varies (שמש, ונוס feminine; most others masculine), so the
 *  sentences are built to need no agreement with them. */
export const prose: Record<string, string> = {
  // --- lib/electional.ts: factor labels ---
  "Transiting {transiter} in a {aspect} to your natal {target}":
    "{transiter} במעבר, ב{aspect} ל{target} במפת הלידה שלכם",
  "Moon applying to a {aspect} with {planet}": "הירח מתקרב ל{aspect} עם {planet}",
  "Moon void of course": "ירח ריק ממהלך",
  "{planet} rules this hour": "השעה הזאת בשליטת {planet}",
  "Waxing Moon (growth over consolidation)": "ירח מתמלא (צמיחה ולא ביסוס)",
  "Waning Moon suits consolidation": "ירח מתמעט מתאים לביסוס",
  "Waxing Moon favors beginnings": "ירח מתמלא מיטיב עם התחלות",
  "Waning Moon (better for release than launch)": "ירח מתמעט (מתאים לשחרור יותר מלהשקה)",
  "Moon in mansion {index}, {name} ({nature})": "הירח באחוזה {index}, {name} ({nature})",
  fortunate: "מיטיבה",
  unfortunate: "קשה",
  "{planet} is cazimi — in the heart of the Sun": "{planet} בקאזימי — בלב השמש",
  "{planet} is combust": "{planet} במצב שרוף",
  "{planet} is under the Sun's beams": "{planet} תחת קרני השמש",
  "{sign} rises; ruler {ruler} in {rulerSign} ({dignity})":
    "מזל {sign} עולה; השליט {ruler} ב{rulerSign} ({dignity})",
  "Ascendant ruler {planet} is combust": "שליט האופק העולה, {planet}, במצב שרוף",
  "Hour ruler {planet} in {sign} ({dignity})": "שליט השעה, {planet}, ב{sign} ({dignity})",
  "Moon perfects a {aspect} to your natal {target}":
    "הירח משלים {aspect} ל{target} במפת הלידה שלכם",
  "Mercury is retrograde": "מרקורי בנסיגה",
  "Mercury is retrograde (caution)": "מרקורי בנסיגה (זהירות)",

  // --- calendar files (.ics): components/calendar/calendarIcsEvents.ts,
  //     components/transits/transitIcsEvents.ts ---
  "Moon void of course (then {sign})": "ירח ריק ממהלך (ואז {sign})",
  "The Moon perfects no further major aspect before leaving its sign.":
    "הירח לא משלים עוד היבט מרכזי לפני שהוא עוזב את המזל שלו.",
  "Good window": "חלון טוב",
  "Mixed window": "חלון מעורב",
  "Score {score}": "ציון {score}",
  "Falls {contacts}.": "הליקוי נופל {contacts}.",

  // --- lib/eclipseContacts.ts ---
  "on natal {point} ({orb}°)": "על {point} במפת הלידה ({orb}°)",
  "opposite natal {point} ({orb}°)": "מול {point} במפת הלידה ({orb}°)",

  // --- lib/notifications.ts: transit notifications ---
  "Exact {when}": "מדויק {when}",
  "Peak {when}": "שיא {when}",
  "Solar eclipse {contacts}": "ליקוי חמה {contacts}",
  "Lunar eclipse {contacts}": "ליקוי ירח {contacts}",

  // --- lib/journalInsights.ts: highlights ---
  "{label}: {share} of your notes vs {baseline} of days.":
    "{label}: {share} מהרשומות שלכם לעומת {baseline} מהימים.",
  "Moon in fire signs": "הירח במזלות האש",
  "Moon in earth signs": "הירח במזלות האדמה",
  "Moon in air signs": "הירח במזלות האוויר",
  "Moon in water signs": "הירח במזלות המים",
  "Transiting {planet} touching your chart": "{planet} במעבר נוגע במפה שלכם",

  // --- lib/horary.ts: considerations before judgment ---
  "The Ascendant is only {degree}° into its sign — traditionally the matter is not yet ripe, or the question comes too soon.":
    "האופק העולה נמצא רק {degree}° בתוך המזל שלו — לפי המסורת העניין עוד לא הבשיל, או שהשאלה נשאלת מוקדם מדי.",
  "The Ascendant is {degree}° into its sign — traditionally the matter is already decided, or the question comes too late to change it.":
    "האופק העולה נמצא {degree}° בתוך המזל שלו — לפי המסורת העניין כבר הוכרע, או שהשאלה נשאלת מאוחר מכדי לשנות אותו.",
  "The Moon is void of course — it perfects no further major aspect before leaving its sign: traditionally, nothing much will come of the matter.":
    "הירח ריק ממהלך — הוא לא משלים עוד היבט מרכזי לפני שהוא עוזב את המזל שלו: לפי המסורת, לא ייצא מהעניין הרבה.",
  "Saturn is in the 1st house — the tradition warns that the question, or the one asking, is burdened or not entirely candid.":
    "שבתאי בבית הראשון — המסורת מזהירה שהשאלה, או מי ששואל אותה, נושאים משא כבד או אינם גלויי לב לגמרי.",
  "Saturn is in the 7th house — the tradition warns that the astrologer's own judgment may be clouded.":
    "שבתאי בבית השביעי — המסורת מזהירה ששיקול הדעת של האסטרולוג עצמו עלול להיות מעורפל.",
  "The Moon is in the via combusta (15° Libra – 15° Scorpio) — traditionally a disturbed, unreliable stretch of the zodiac.":
    "הירח נמצא בדרך השרופה (15° מאזניים – 15° עקרב) — לפי המסורת זהו קטע מופרע ולא אמין של גלגל המזלות.",

  // --- lib/notifications.ts: the Android app's morning summary ---
  "Today’s transits — {name}": "הטרנזיטים של היום — {name}",
  "Today’s transits": "הטרנזיטים של היום",
};
