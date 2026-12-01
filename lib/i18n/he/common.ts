/** Hebrew UI strings — common area. Keys are the exact English source text
 *  passed to t(); see lib/i18n/translate.ts. Holds every shared label map
 *  value (components/format.ts, lib/lifeEventMeta.ts, lib/relationshipMeta.ts,
 *  components/journal/moodLabels.ts) plus generic UI words; other areas
 *  reuse these keys rather than redefining them. */
export const common: Record<string, string> = {
  // --- SIGN_NAMES ---
  Aries: "טלה",
  Taurus: "שור",
  Gemini: "תאומים",
  Cancer: "סרטן",
  Leo: "אריה",
  Virgo: "בתולה",
  Libra: "מאזניים",
  Scorpio: "עקרב",
  Sagittarius: "קשת",
  Capricorn: "גדי",
  Aquarius: "דלי",
  Pisces: "דגים",

  // --- PLANET_NAMES / CLASSICAL_PLANET_LABELS ---
  Sun: "שמש",
  Moon: "ירח",
  Mercury: "מרקורי",
  Venus: "ונוס",
  Mars: "מאדים",
  Jupiter: "צדק",
  Saturn: "שבתאי",
  Uranus: "אורנוס",
  Neptune: "נפטון",
  Pluto: "פלוטו",

  // --- ANGLE_NAMES / ANGLE_GLYPH_LABELS ---
  Ascendant: "אופק עולה",
  Midheaven: "רום שמיים",
  ASC: "אופק",
  MC: "MC",

  // --- DIGNITY_NAMES ---
  Domicile: "שליטה",
  Exaltation: "רוממות",
  Detriment: "גלות",
  Fall: "נפילה",

  // --- SOLAR_CONDITION_NAMES ---
  Cazimi: "קאזימי",
  Combust: "שרוף",
  "Under beams": "תחת קרני השמש",

  // --- DECLINATION_ASPECT_NAMES ---
  Parallel: "מקבילה",
  Contraparallel: "מקבילה נגדית",

  // --- ANTISCIA_NAMES ---
  Antiscia: "אנטיסיה",
  "Contra-antiscia": "אנטיסיה נגדית",

  // --- POINT_NAMES ---
  "North Node": "הצומת הצפוני",
  "South Node": "הצומת הדרומי",
  Lilith: "לילית",
  "Part of Fortune": "חלק המזל",
  "Part of Spirit": "חלק הרוח",
  Vertex: "ורטקס",
  "East Point": "הנקודה המזרחית",

  // --- HEBREW_MONTH_LABELS ---
  Nisan: "ניסן",
  Iyyar: "אייר",
  Sivan: "סיוון",
  Tamuz: "תמוז",
  Av: "אב",
  Elul: "אלול",
  Tishrei: "תשרי",
  Cheshvan: "חשוון",
  Kislev: "כסלו",
  Tevet: "טבת",
  Shvat: "שבט",
  Adar: "אדר",

  // --- HEBREW_WEEKDAY_LABELS ---
  Sunday: "יום ראשון",
  Monday: "יום שני",
  Tuesday: "יום שלישי",
  Wednesday: "יום רביעי",
  Thursday: "יום חמישי",
  Friday: "יום שישי",
  Shabbat: "שבת",

  // --- ASPECT_NAMES ---
  Conjunction: "צמידות",
  Sextile: "סקסטייל",
  Square: "ריבוע",
  Trine: "טריגון",
  Opposition: "אופוזיציה",
  Quincunx: "קווינקונקס",
  Semisextile: "חצי סקסטייל",
  Semisquare: "חצי ריבוע",
  Sesquiquadrate: "ריבוע וחצי",
  Quintile: "קווינטייל",

  // --- MAJOR_ANGLE_NAMES ("Venus trine Jupiter") ---
  conjunct: "בצמידות עם",
  sextile: "בסקסטייל עם",
  square: "בריבוע עם",
  trine: "בטריגון עם",
  opposite: "באופוזיציה עם",

  // --- HOUSE_SYSTEM_NAMES ---
  Placidus: "פלאסידוס",
  "Whole Sign": "מזל שלם",
  "Equal House": "בתים שווים",
  Porphyry: "פורפיריוס",
  Koch: "קוך",
  Regiomontanus: "רגיומונטנוס",
  Campanus: "קמפנוס",
  Alcabitius: "אלקביטיוס",

  // --- TZ_WARNING_COPY ---
  "Timezone records before 1970 are imperfect in every available database. Please verify this offset against the birth record, or override it manually.":
    "רישומי אזורי הזמן שלפני 1970 אינם מדויקים בכל מאגרי הנתונים הזמינים. כדאי לבדוק את ההפרש הזה מול תעודת הלידה, או לעקוף אותו ידנית.",
  "This wall-clock time falls in a daylight-saving gap (clocks sprang forward past it). The moment just after the gap was used.":
    "השעה הזו נופלת בפער של שעון הקיץ (השעונים הוקדמו ודילגו עליה). נעשה שימוש ברגע שמיד אחרי הפער.",
  "This wall-clock time occurred twice (clocks fell back across it). The earlier of the two moments was used.":
    "השעה הזו התרחשה פעמיים (השעונים הוחזרו לאחור). נעשה שימוש ברגע המוקדם מבין השניים.",

  // --- TIME_CERTAINTY_LABELS ---
  "Exact time": "שעה מדויקת",
  "Approximate time": "שעה משוערת",
  "Unknown time": "שעה לא ידועה",

  // --- LIFE_EVENT_CATEGORY_LABELS ---
  "Marriage & partnership": "נישואים וזוגיות",
  Children: "ילדים",
  "Career & work": "קריירה ועבודה",
  Relocation: "מעבר מגורים",
  Loss: "אובדן",
  Health: "בריאות",
  Education: "השכלה",
  Other: "אחר",

  // --- RELATIONSHIP_KIND_LABELS ---
  Partner: "בן/בת זוג",
  Family: "משפחה",
  Friend: "חבר/ה",
  Colleague: "עמית/ה",

  // --- MOOD_LABELS ---
  Rough: "קשה",
  Low: "ירוד",
  Even: "מאוזן",
  Good: "טוב",
  Great: "מצוין",

  // --- generic UI words (reuse these; don't redefine in other areas) ---
  Cancel: "ביטול",
  Save: "שמירה",
  "Saving…": "שומר…",
  Saved: "נשמר",
  Delete: "מחיקה",
  Remove: "הסרה",
  Edit: "עריכה",
  Close: "סגירה",
  Back: "חזרה",
  Next: "הבא",
  Undo: "ביטול פעולה",
  Retry: "ניסיון חוזר",
  "Try again": "נסו שוב",
  "Loading…": "טוען…",
  Settings: "הגדרות",
  Journal: "יומן",
  Synastry: "סינסטרי",
  "Sky Calendar": "לוח השמיים",
  Ephemeris: "אפמריס",
  Profiles: "פרופילים",
  "Life events": "אירועי חיים",
  "New profile": "פרופיל חדש",

  // --- components/print/PrintButton.tsx ---
  "Printing isn't available on this device.": "ההדפסה אינה זמינה במכשיר הזה.",

  // --- lib/connectivity.ts: failures on the device build (no server) ---
  "Could not save — try again.": "השמירה נכשלה — נסו שוב.",
  "Could not update — try again.": "העדכון נכשל — נסו שוב.",
  "Delete failed — try again.": "המחיקה נכשלה — נסו שוב.",
  "Discard failed — try again.": "המחיקה נכשלה — נסו שוב.",
  "Could not remove — try again.": "ההסרה נכשלה — נסו שוב.",
  "Import failed — try again.": "הייבוא נכשל — נסו שוב.",
  "Export failed — try again.": "הייצוא נכשל — נסו שוב.",
  "Request failed — try again.": "הבקשה נכשלה — נסו שוב.",
};
