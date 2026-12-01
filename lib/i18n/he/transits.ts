/** Hebrew UI strings — transits area. Keys are the exact English source text
 *  passed to t(); see lib/i18n/translate.ts. */
export const transits: Record<string, string> = {
  // --- TransitsPanel ---
  "Transits view": "תצוגת הטרנזיטים",
  Graph: "גרף",
  Search: "חיפוש",
  "Computing today’s transits…": "מחשב את הטרנזיטים של היום…",
  "Transits need a live connection — they are computed fresh for the current moment and never stored. Your saved charts and readings still work offline.":
    "טרנזיטים דורשים חיבור פעיל — הם מחושבים מחדש לרגע הנוכחי ואינם נשמרים. המפות והקריאות השמורות שלכם עדיין עובדות במצב לא מקוון.",
  "Could not compute transits right now.": "לא ניתן לחשב טרנזיטים כרגע.",
  "Sky as of": "השמיים נכון ל־",
  "As of {time}": "נכון ל־{time}",
  "Transits are computed against the current chart version, not the historical version you are viewing.":
    "הטרנזיטים מחושבים מול הגרסה הנוכחית של המפה, לא מול הגרסה ההיסטורית שאתם צופים בה.",
  "Transiting positions": "מיקומי הטרנזיטים",
  "Positions that day": "המיקומים באותו יום",
  "Positions now": "המיקומים עכשיו",
  "Natal house placements are not shown — the birth time is unknown, so this profile has a solar chart without houses.":
    "מיקומי הבתים במפת הלידה אינם מוצגים — שעת הלידה אינה ידועה, ולכן לפרופיל הזה יש מפה סולארית ללא בתים.",
  "Transit aspects": "היבטי טרנזיט",
  "No transiting planet is within orb of a natal placement right now (current orbs: {luminary}° for the luminaries, {other}° otherwise).":
    "אף כוכב לכת בטרנזיט אינו בטווח האורב של מיקום במפת הלידה כרגע (האורבים הנוכחיים: {luminary}° למאורות, {other}° לשאר).",
  "AI reading of today’s transits": "קריאת AI של הטרנזיטים של היום",

  // --- TransitTables / TransitWheel / TransitDetail ---
  Transiting: "בטרנזיט",
  "Natal house": "בית במפת הלידה",
  "Natal {planet}": "{planet} במפת הלידה",
  "natal {planet}": "{planet} במפת הלידה",
  "Transiting {a} {aspect} natal {b}": "{a} בטרנזיט ב{aspect} עם {b} במפת הלידה",
  "{a} {aspect} natal {b}": "{a} ב{aspect} עם {b} במפת הלידה",
  "{prefix} {a} {aspect} natal {b}": "{a} {prefix} ב{aspect} עם {b} במפת הלידה",
  "{prefix} {a} {aspect} natal {b}, orb {orb} degrees":
    "{a} {prefix} ב{aspect} עם {b} במפת הלידה, אורב {orb} מעלות",
  "{prefix} planets around the natal chart": "כוכבי הלכת {prefix} סביב מפת הלידה",
  "Cross aspects": "היבטים צולבים",

  // --- TransitCalendarView ---
  "Total solar eclipse at {position}": "ליקוי חמה מלא ב־{position}",
  "Partial solar eclipse at {position}": "ליקוי חמה חלקי ב־{position}",
  "Annular solar eclipse at {position}": "ליקוי חמה טבעתי ב־{position}",
  "Penumbral solar eclipse at {position}": "ליקוי חמה חצי־צל ב־{position}",
  "Total lunar eclipse at {position}": "ליקוי ירח מלא ב־{position}",
  "Partial lunar eclipse at {position}": "ליקוי ירח חלקי ב־{position}",
  "Annular lunar eclipse at {position}": "ליקוי ירח טבעתי ב־{position}",
  "Penumbral lunar eclipse at {position}": "ליקוי ירח חצי־צל ב־{position}",
  "{planet} ℞ re-enters {sign}": "כניסה חוזרת של {planet} ℞ ל{sign}",
  "{planet} enters {sign}": "כניסת {planet} ל{sign}",
  "Export .ics": "ייצוא ‎.ics",
  "Scanning the month’s transits…": "סורק את הטרנזיטים של החודש…",
  "The transit calendar needs a live connection — it is scanned fresh and never stored.":
    "לוח הטרנזיטים דורש חיבור פעיל — הוא נסרק מחדש ואינו נשמר.",
  "Could not scan this month right now.": "לא ניתן לסרוק את החודש הזה כרגע.",
  "No exact transit events this month (the transiting Moon is not tracked here).":
    "אין החודש אירועי טרנזיט מדויקים (הירח בטרנזיט אינו נעקב כאן).",
  "Events involving the natal Moon are approximate — the birth time is not exact.":
    "אירועים הקשורים לירח במפת הלידה הם משוערים — שעת הלידה אינה מדויקת.",
  "Open this day's journal notes": "פתיחת רשומות היומן של היום הזה",
  "Write a journal note about this day": "כתיבת רשומת יומן על היום הזה",
  "✎ note": "✎ רשומה",
  "✎ {count} note|one": "✎ רשומה אחת",
  "✎ {count} note|other": "✎ {count} רשומות",

  // --- TransitGraph ---
  "{entry} → exact {exact} → {exit}": "{entry} ← מדויק ב־{exact} ← {exit}",
  "before {date}": "לפני {date}",
  "{date} or later": "{date} או מאוחר יותר",
  "Tracing the month’s transit windows…": "משרטט את חלונות הטרנזיט של החודש…",
  "The transit graph needs a live connection — it is traced fresh and never stored.":
    "גרף הטרנזיטים דורש חיבור פעיל — הוא משורטט מחדש ואינו נשמר.",
  "Could not trace this month right now.": "לא ניתן לשרטט את החודש הזה כרגע.",
  "Windows to the natal Moon are approximate — the birth time is not exact.":
    "החלונות לירח במפת הלידה הם משוערים — שעת הלידה אינה מדויקת.",
  "Transit windows for the month: {count} contacts": "חלונות הטרנזיט לחודש: {count} מגעים",
  "Aspect colours": "צבעי ההיבטים",
  "Each bar is one contact’s in-orb window ({luminary}° for the luminaries, {other}° otherwise — the same per-browser orbs as the Now view); the tick is the exact hit, ℞ a retrograde pass. The transiting Moon is left out. Hover a bar for its dates.":
    "כל פס הוא חלון הזמן שבו מגע אחד נמצא בטווח האורב ({luminary}° למאורות, {other}° לשאר — אותם אורבים של הדפדפן כמו בתצוגת ״עכשיו״); הסימון הוא הפגיעה המדויקת, ו־℞ מסמן מעבר בנסיגה. הירח בטרנזיט אינו נכלל. רחפו מעל פס כדי לראות את התאריכים שלו.",
  "No transiting contact is within orb of a natal placement this month.":
    "אף מגע של טרנזיט אינו בטווח האורב של מיקום במפת הלידה החודש.",

  // --- TransitSearchView ---
  "Natal point": "נקודה במפת הלידה",
  "Find next 5": "מציאת 5 הבאים",
  "Pick a transit and a natal point to find its next exact dates — retrograde loops list every pass.":
    "בחרו טרנזיט ונקודה במפת הלידה כדי למצוא את התאריכים המדויקים הבאים — בלולאות נסיגה מופיע כל מעבר.",
  "Scanning ahead…": "סורק קדימה…",
  "The search needs a live connection — it is scanned fresh and never stored.":
    "החיפוש דורש חיבור פעיל — הוא נסרק מחדש ואינו נשמר.",
  "Could not run this search right now.": "לא ניתן להריץ את החיפוש הזה כרגע.",
  "No exact {aspect} before 2200 — for an outer planet a lifetime can miss a given aspect entirely.":
    "אין {aspect} מדויק לפני 2200 — אצל כוכב לכת חיצוני, חיים שלמים יכולים לחלוף בלי היבט מסוים כלל.",
  "Search results": "תוצאות החיפוש",
  "Next {aspect}": "הפעמים הבאות: {aspect}",
  "Fewer than {count} hits exist before 2200, where the ephemeris model ends.":
    "יש פחות מ־{count} פגיעות לפני 2200, שם מסתיים מודל האפמריס.",
  "Dates involving the natal Moon are approximate — the birth time is not exact.":
    "תאריכים הקשורים לירח במפת הלידה הם משוערים — שעת הלידה אינה מדויקת.",
};
