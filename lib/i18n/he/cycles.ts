/** Hebrew UI strings — cycles area. Keys are the exact English source text
 *  passed to t(); see lib/i18n/translate.ts. */
export const cycles: Record<string, string> = {
  // Zodiacal releasing lists
  "1st from the lot": "הראשון מהחלק",
  "4th from the lot": "הרביעי מהחלק",
  "7th from the lot": "השביעי מהחלק",
  peak: "שיא",
  "loosing of the bond": "התרת הקשר",
  now: "עכשיו",
  "The pattern this activates": "הדפוס שזה מפעיל",

  // Panel chrome
  "Computing progressions and solar return…": "מחשב פרוגרסיות והחזרה סולארית…",
  "Cycles need a live connection — progressions and the solar return are computed fresh for the current moment and never stored. Your saved charts and readings still work offline.":
    "מחזורים דורשים חיבור לרשת — הפרוגרסיות וההחזרה הסולארית מחושבות מחדש לרגע הנוכחי ולעולם אינן נשמרות. המפות והפרשנויות השמורות זמינות גם ללא חיבור.",
  "Could not compute cycles right now.": "לא ניתן לחשב את המחזורים כרגע.",
  "The natal Moon sign is uncertain.": "מזל הירח הלידתי אינו ודאי.",
  "Cycles as of": "מחזורים נכון לתאריך",
  "As of {date}": "נכון ל־{date}",
  "Cycles — returns and periods": "מחזורים — החזרות ותקופות",
  "Returns, and where the profection year and firdaria periods end":
    "החזרות, ומתי מסתיימות שנת הפרופקציה ותקופות הפירדריה",
  "Dates (.ics)": "תאריכים (.ics)",
  Refresh: "רענון",
  Profection: "פרופקציה",
  Firdaria: "פירדריה",
  Releasing: "שחרור",
  Progressions: "פרוגרסיות",
  Tertiary: "שלישוניות",
  "Solar arc": "קשת השמש",
  "Lunar return": "החזרה ירחית",
  "Solar return": "החזרה סולארית",
  "{planet} return": "החזרת {planet}",
  "Cycles are computed against the current chart version, not the historical version you are viewing.":
    "המחזורים מחושבים מול גרסת המפה הנוכחית, לא מול הגרסה ההיסטורית שאתם צופים בה.",

  // Profection
  "Annual profection": "פרופקציה שנתית",
  "Annual profection — {house}-house year": "פרופקציה שנתית — שנת הבית ה־{house}",
  "At age {age} the year counts to the {house} house from your Ascendant: {sign}, making {lord} lord of the year until your next birthday ({date}). Watch how {lord} fares in the solar return below — traditional practice reads the two together.":
    "בגיל {age} השנה נספרת לבית ה־{house} מהאופק העולה שלכם: {sign}, ולכן שליט השנה הוא {lord} עד יום ההולדת הבא שלכם ({date}). שימו לב למצבו של {lord} בהחזרה הסולארית שלמטה — המסורת קוראת את השתיים יחד.",

  // Firdaria
  "Firdaria — {lord} period": "פירדריה — תקופת {lord}",
  "{lord} sub-period": "תת־תקופת {lord}",
  "The Persian time-lord wheel: a fixed 75-year sequence of planetary periods, its order set once by sect":
    "גלגל שליטי הזמן הפרסי: רצף קבוע של 75 שנה של תקופות פלנטריות, שסדרן נקבע פעם אחת לפי הכת (יום או לילה)",
  "yours is a day chart": "המפה שלכם היא מפת יום",
  "yours is a night chart": "המפה שלכם היא מפת לילה",
  ", second time around the wheel": ", בסיבוב השני של הגלגל",
  "{lord} rules {range}": "תקופת {lord}: {range}",
  "; within it the {lord} sub-period colors {range}.":
    "; בתוכה תת־תקופת {lord} צובעת את {range}.",
  ". The node periods run undivided — no sub-lords.":
    ". תקופות הצמתים אינן מחולקות — אין להן תת־שליטים.",
  "The {lord} sub-period": "תת־תקופת {lord}",

  // Zodiacal releasing
  "Zodiacal releasing": "שחרור זודיאקלי",
  "{sign} period": "תקופת {sign}",
  "before birth": "לפני הלידה",
  "Releasing lot": "חלק השחרור",
  "From Fortune": "מחלק המזל",
  "From Spirit": "מחלק הרוח",
  "The Hellenistic time-lord procedure released from the Lot of Fortune (circumstances, the body, what befalls you), in {sign}. Each sign rules a period of its planetary years (360-day years, 30-day months — other software may differ by days); periods in signs angular to the lot are active, the 10th sign the peak.":
    "שיטת שליטי הזמן ההלניסטית, משוחררת מחלק המזל (נסיבות, הגוף, מה שקורה לכם), ב{sign}. כל מזל שולט בתקופה באורך השנים הפלנטריות שלו (שנים של 360 יום, חודשים של 30 יום — תוכנות אחרות עשויות להיות שונות בכמה ימים); תקופות במזלות זוויתיים לחלק הן פעילות, והמזל העשירי הוא השיא.",
  "The Hellenistic time-lord procedure released from the Lot of Spirit (action, career, what you set in motion), in {sign}. Each sign rules a period of its planetary years (360-day years, 30-day months — other software may differ by days); periods in signs angular to the lot are active, the 10th sign the peak.":
    "שיטת שליטי הזמן ההלניסטית, משוחררת מחלק הרוח (פעולה, קריירה, מה שאתם מניעים), ב{sign}. כל מזל שולט בתקופה באורך השנים הפלנטריות שלו (שנים של 360 יום, חודשים של 30 יום — תוכנות אחרות עשויות להיות שונות בכמה ימים); תקופות במזלות זוויתיים לחלק הן פעילות, והמזל העשירי הוא השיא.",
  "{sign} general period": "התקופה הכללית של {sign}",
  "({lord} as lord), {range} · within it the": "({lord} כשליט), {range} · ובתוכה",
  "sub-period, {range}": "כתת־תקופה, {range}",
  "a peak period": "תקופת שיא",
  "begun by a loosing of the bond": "נפתחה בהתרת הקשר",
  "General periods since birth ({count})": "תקופות כלליות מאז הלידה ({count})",
  "Sub-periods of the current general period ({count})":
    "תת־התקופות של התקופה הכללית הנוכחית ({count})",

  // Secondary progressions
  "Secondary progressions": "פרוגרסיות משניות",
  "Secondary progressions — age {age}": "פרוגרסיות משניות — גיל {age}",
  "The day-for-a-year chart: your natal sky advanced one ephemeris day per year of life (progressed date {date}). Slow inner shifts — the progressed Moon changes sign roughly every 2½ years.":
    "מפת יום־תמורת־שנה: שמי הלידה שלכם מקודמים ביום אפמריס אחד לכל שנת חיים (תאריך מתקדם {date}). שינויים פנימיים איטיים — הירח המתקדם מחליף מזל בערך כל שנתיים וחצי.",
  "Progressions view": "תצוגת הפרוגרסיות",
  "Vs. natal": "מול מפת הלידה",
  "Progressed wheel": "גלגל מתקדם",
  Progressed: "מתקדם",
  "The progressed chart in its own right: progressed Ascendant {asc}, Midheaven {mc}. The angles advance by the Sun's arc in right ascension, about a degree a year, and the houses are cast from them at the birth place.":
    "המפה המתקדמת כשלעצמה: אופק עולה מתקדם {asc}, רום שמיים {mc}. הזוויות מתקדמות לפי קשת השמש בעלייה ישרה, בערך מעלה בשנה, והבתים נבנים מהן במקום הלידה.",
  "The progressed chart in its own right. Without a birth time it is a solar chart — no progressed houses or Ascendant.":
    "המפה המתקדמת כשלעצמה. בלי שעת לידה זו מפה סולארית — אין בתים או אופק עולה מתקדמים.",
  "Progressed position": "מיקום מתקדם",
  "Progressed lunation phase": "שלב הירח המתקדם",
  "({deg}° of the progressed Sun–Moon cycle, waxing).":
    "({deg}° ממחזור השמש–ירח המתקדם, בעלייה).",
  "({deg}° of the progressed Sun–Moon cycle, waning).":
    "({deg}° ממחזור השמש–ירח המתקדם, בירידה).",
  "This ~29½-year cycle began at the progressed New Moon of {date}; the next progressed Full Moon falls around {next}, the next New Moon around {after}.":
    "המחזור הזה, של כ־29.5 שנים, התחיל במולד המתקדם של {date}; הירח המלא המתקדם הבא יחול בסביבות {next}, והמולד הבא בסביבות {after}.",
  "This ~29½-year cycle began at the progressed New Moon of {date}; the next progressed New Moon falls around {next}.":
    "המחזור הזה, של כ־29.5 שנים, התחיל במולד המתקדם של {date}; המולד המתקדם הבא יחול בסביבות {next}.",
  "New Moon phases seed a chapter, Full Moons bring it to light, the waning half digests it.":
    "שלבי המולד זורעים פרק חדש, הירח המלא מביא אותו לאור, והחצי המתמעט מעכל אותו.",
  "The natal Moon is uncertain (birth time), so these dates are approximate.":
    "הירח הלידתי אינו ודאי (שעת הלידה), ולכן התאריכים האלה משוערים.",
  "Progressed aspects to the natal chart": "היבטים מתקדמים למפת הלידה",
  "No progressed planet is within orb of a natal placement right now (current orbs: {luminary}° for the luminaries, {other}° otherwise).":
    "כרגע אף כוכב מתקדם אינו באורב של מיקום לידתי (אורבים נוכחיים: {luminary}° למאורות, {other}° לשאר).",
  "Progressed {planet} {aspect} natal": "{planet} בפרוגרסיה ב{aspect} עם",
  "orb {orb}°": "אורב {orb}°",

  // Tertiary progressions
  "Tertiary progressions": "פרוגרסיות שלישוניות",
  "Tertiary progressions — lunar month {month}": "פרוגרסיות שלישוניות — חודש ירחי {month}",
  "A day for each lunar month of life (progressed date {date}): the tertiary Moon covers about a degree a day, so this layer times the weeks and months where the secondary progressions time the years.":
    "יום לכל חודש ירחי של חיים (תאריך מתקדם {date}): הירח השלישוני עובר בערך מעלה ביום, כך שהשכבה הזו מתזמנת שבועות וחודשים, כשהפרוגרסיות המשניות מתזמנות שנים.",
  "Tertiary position": "מיקום שלישוני",
  "No tertiary planet is within orb of a natal placement right now (current orbs: {luminary}° for the luminaries, {other}° otherwise).":
    "כרגע אף כוכב שלישוני אינו באורב של מיקום לידתי (אורבים נוכחיים: {luminary}° למאורות, {other}° לשאר).",
  "Tertiary {planet} {aspect} natal": "{planet} בפרוגרסיה שלישונית ב{aspect} עם",

  // Solar arc
  "Solar arc directions": "כיווני קשת השמש",
  "Solar arc directions — arc {arc}°": "כיווני קשת השמש — קשת {arc}°",
  "Every natal point pushed forward by the progressed Sun’s motion, about a degree per year of life. A symbolic timing overlay rather than a chart of its own — contacts to the natal chart are listed at a fixed 1° orb (the directions convention; orb settings don’t apply here).":
    "כל נקודה לידתית מוזזת קדימה לפי תנועת השמש המתקדמת, בערך מעלה לכל שנת חיים. שכבת תזמון סמלית ולא מפה בפני עצמה — מגעים למפת הלידה מוצגים באורב קבוע של 1° (המוסכמה של שיטת הכיוונים; הגדרות האורב לא חלות כאן).",
  "Directed position": "מיקום מכוון",
  "No directed point is within 1° of a natal placement or angle right now — the next contact arrives as the arc advances.":
    "כרגע אף נקודה מכוונת אינה בטווח 1° ממיקום לידתי או מזווית — המגע הבא יגיע עם התקדמות הקשת.",
  "No directed point is within 1° of a natal placement right now — the next contact arrives as the arc advances.":
    "כרגע אף נקודה מכוונת אינה בטווח 1° ממיקום לידתי — המגע הבא יגיע עם התקדמות הקשת.",
  "Directed {planet} {aspect} natal": "{planet} בקשת השמש ב{aspect} עם",
  "Directed {planet} {aspect} natal {angle}": "{planet} בקשת השמש ב{aspect} עם {angle} הלידתי",

  // Returns
  "Lunar return location": "מיקום ההחזרה הירחית",
  "Birth location": "מקום הלידה",
  "The chart for the month: cast for the moment the Moon last returned to its natal position ({date}),":
    "המפה של החודש: נבנתה לרגע שבו הירח חזר לאחרונה למיקומו הלידתי ({date}),",
  "relocated to {place} — same moment, different horizon: the planets hold their degrees while the houses and Ascendant shift.":
    "בהעתקה אל {place} — אותו רגע, אופק אחר: הכוכבים שומרים על מעלותיהם, והבתים והאופק העולה זזים.",
  "at the birth location.": "במקום הלידה.",
  "Returns recur every ~27.3 days — this chart colors the lunar month until {date}.":
    "ההחזרות חוזרות בערך כל 27.3 ימים — המפה הזו צובעת את החודש הירחי עד {date}.",
  "The natal Moon position is uncertain (birth time), so the return moment is approximate.":
    "מיקום הירח הלידתי אינו ודאי (שעת הלידה), ולכן רגע ההחזרה משוער.",
  "No home location set — pick the city you live in to cast the return there. It is remembered in this browser (the same setting the calendar uses), never stored server-side.":
    "לא הוגדר מקום מגורים — בחרו את העיר שבה אתם גרים כדי לבנות שם את ההחזרה. הבחירה נשמרת בדפדפן הזה (אותה הגדרה שבה משתמש לוח השנה) ולעולם לא בשרת.",
  "Solar return {year}": "החזרה סולארית {year}",
  "Solar return location": "מיקום ההחזרה הסולארית",
  "The chart for the year: cast for the exact moment the Sun returned to its natal position ({date}),":
    "המפה של השנה: נבנתה לרגע המדויק שבו השמש חזרה למיקומה הלידתי ({date}),",
  "The birth time is unknown, so the natal Sun is a noon estimate — the return moment (and this chart's houses) shift with it.":
    "שעת הלידה אינה ידועה, ולכן השמש הלידתית מוערכת לפי הצהריים — רגע ההחזרה (והבתים של המפה הזו) זזים בהתאם.",
  "Your birth chart relocated to {place}, with its map": "מפת הלידה שלכם בהעתקה אל {place}, עם מפה גאוגרפית",
  "{planet} circles the zodiac about every {years} years.":
    "{planet} מקיף את גלגל המזלות בערך כל {years} שנים.",
  "Last exact return {date}": "ההחזרה המדויקת האחרונה: {date}",
  "next around {date}": "הבאה בסביבות {date}",
  "Your first {planet} return arrives around {date}.":
    "החזרת {planet} הראשונה שלכם תגיע בסביבות {date}.",
  "A retrograde loop makes {count} exact pass over the natal degree in this window — the theme repeats.|one":
    "לולאת נסיגה יוצרת {count} מעבר מדויק מעל המעלה הלידתית בחלון הזה — הנושא חוזר.",
  "A retrograde loop makes {count} exact pass over the natal degree in this window — the theme repeats.|other":
    "לולאת נסיגה יוצרת {count} מעברים מדויקים מעל המעלה הלידתית בחלון הזה — הנושא חוזר.",
  "The chart below is cast for the last exact return, at the birth location — it colors the whole ~12-year cycle it opened.":
    "המפה שלמטה נבנתה להחזרה המדויקת האחרונה, במקום הלידה — היא צובעת את כל המחזור של כ־12 שנים שהיא פתחה.",
  "The chart below is cast for the last exact return, at the birth location — it colors the whole ~29-year cycle it opened.":
    "המפה שלמטה נבנתה להחזרה המדויקת האחרונה, במקום הלידה — היא צובעת את כל המחזור של כ־29 שנים שהיא פתחה.",

  // Calendar export (cyclesIcs)
  "(pass {n} of {total})": "(מעבר {n} מתוך {total})",
  "Profection year ends ({lord} year)": "סוף שנת הפרופקציה (שנת {lord})",
  "{lord} firdaria ends": "סוף תקופת הפירדריה של {lord}",
  "{lord} firdaria sub-period ends": "סוף תת־תקופת הפירדריה של {lord}",
};
