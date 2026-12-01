/** Hebrew UI strings — chart area. Keys are the exact English source text
 *  passed to t(); see lib/i18n/translate.ts. */
export const chart: Record<string, string> = {
  // --- Generic words used across the chart, ephemeris, moment and relocation views ---
  Download: "הורדה",
  Share: "שיתוף",
  "Previous month": "החודש הקודם",
  "Next month": "החודש הבא",
  "This month": "החודש",
  Body: "גוף",
  Aspect: "היבט",
  Declination: "דקלינציה",
  "Minor aspects": "היבטים משניים",

  // --- ChartWheel ---
  "Chart display": "תצוגת המפה",
  "house {n}": "בית {n}",
  "sign uncertain": "המזל אינו ודאי",
  "Solar chart wheel (no houses — birth time unknown)":
    "גלגל מפה סולארית (ללא בתים — שעת הלידה אינה ידועה)",
  "Natal chart wheel": "גלגל מפת הלידה",
  "House placements uncertain": "מיקומי הבתים אינם ודאיים",
  "Whole wheel": "הגלגל כולו",
  "Ascendant uncertain": "האופק העולה אינו ודאי",
  "{a} {aspect} {b}, orb {orb}°": "{a} ב{aspect} עם {b}, אורב {orb}°",
  "{a} {aspect} {b}, orb {orb} degrees":
    "{a} ב{aspect} עם {b}, אורב {orb} מעלות",
  "Points (nodes, Lilith, the lots)": "נקודות (צמתים, לילית, החלקים)",
  "Minor aspects ({count})": "היבטים משניים ({count})",
  "Whole Sign houses shown — Placidus is undefined at this latitude.":
    "מוצגים בתי מזל שלם — שיטת פלאסידוס אינה מוגדרת בקו רוחב זה.",

  // --- ChartTables ---
  OOB: "חריגה",
  "{left} and {right} positions": "מיקומי {left} ו{right}",
  applying: "מתקרב",
  separating: "מתרחק",
  Motion: "תנועה",

  // --- PlacementDetail ---
  "Hover or tap a planet or aspect line to inspect it.":
    "רחפו מעל כוכב לכת או קו היבט, או הקישו עליו, כדי לראות פרטים.",
  "Solar condition": "מצב ביחס לשמש",
  "out of bounds": "מחוץ לגבולות",
  "{aspect} {planet}": "{aspect} עם {planet}",
  "Click to pin this selection.": "לחצו כדי לנעוץ את הבחירה.",
  "Exact angle": "זווית מדויקת",
  "{orb}° from exact": "{orb}° מהמדויק",

  // --- SolarChartNotice / UncertaintyBadge / WheelSkeleton / DownloadChartButton ---
  "This is a solar chart": "זוהי מפה סולארית",
  "The birth time is unknown, so the chart shows planets in signs and the aspects between them — computed for local noon. Left out rather than guessed:":
    "שעת הלידה אינה ידועה, ולכן המפה מציגה את כוכבי הלכת במזלות ואת ההיבטים ביניהם — מחושבים לצהרי היום המקומיים. מה שהושמט במקום לנחש:",
  "Placidus is undefined at this latitude; Whole Sign houses were used instead.":
    "שיטת פלאסידוס אינה מוגדרת בקו רוחב זה; נעשה שימוש בבתי מזל שלם במקומה.",
  "Birth time unknown: the Ascendant cannot be computed.":
    "שעת הלידה אינה ידועה: אי אפשר לחשב את האופק העולה.",
  "Birth time unknown: house placements cannot be computed.":
    "שעת הלידה אינה ידועה: אי אפשר לחשב את מיקומי הבתים.",
  "Birth time unknown and the noon Moon is near a sign boundary: the Moon sign is uncertain.":
    "שעת הלידה אינה ידועה והירח של הצהריים קרוב לגבול בין מזלות: מזל הירח אינו ודאי.",
  "Birth time approximate: the Ascendant moves ~1° every 4 minutes.":
    "שעת הלידה משוערת: האופק העולה נע כמעלה אחת בכל 4 דקות.",
  "Birth time approximate: house placements may shift.":
    "שעת הלידה משוערת: מיקומי הבתים עשויים להשתנות.",
  "Birth time approximate and the Moon is near a sign boundary: the Moon sign is uncertain.":
    "שעת הלידה משוערת והירח קרוב לגבול בין מזלות: מזל הירח אינו ודאי.",
  "Uncertain: {reason}": "לא ודאי: {reason}",
  "Loading chart wheel": "טוען את גלגל המפה",
  "Download failed — try the other format.": "ההורדה נכשלה — נסו את הפורמט האחר.",
  "Sharing failed — download the PNG instead.": "השיתוף נכשל — הורידו את קובץ ה־PNG במקום.",

  // --- ChartPatterns ---
  "(apex)": "(קודקוד)",
  "in {sign}": "ב{sign}",
  "Detected with standard orbs (7° legs, 3° yod quincunxes) — other software may draw the line differently.":
    "זוהו באורבים מקובלים (7° לכל צלע, 3° לקווינקנקסים של יוד) — תוכנות אחרות עשויות למתוח את הגבול אחרת.",
  Stellium: "סטליום",
  "Grand trine": "טריגון גדול",
  "T-square": "ריבוע T",
  "Grand cross": "צלב גדול",
  "Three or more planets bundled in one sign — that sign's style runs through everything the group touches.":
    "שלושה כוכבי לכת או יותר צפופים במזל אחד — הסגנון של המזל הזה עובר דרך כל מה שהקבוצה נוגעת בו.",
  "Three planets in mutual trine, a closed circuit of ease — gifts that flow so naturally they can go unexamined.":
    "שלושה כוכבי לכת בטריגון הדדי, מעגל סגור של קלות — מתנות שזורמות בטבעיות כזו שאפשר לא לשים לב אליהן.",
  "An opposition squared from a third planet — the apex takes the tension of both ends and becomes the chart's engine room.":
    "אופוזיציה שכוכב לכת שלישי יוצר איתה ריבוע — הקודקוד סופג את המתח משני הקצוות והופך לחדר המכונות של המפה.",
  "Two oppositions locked in four squares — pressure from every direction, and unusual capacity built by holding it.":
    "שתי אופוזיציות הנעולות בארבעה ריבועים — לחץ מכל כיוון, ויכולת יוצאת דופן שנבנית מהעמידה בו.",
  "Two quincunxes converging from a sextile onto one apex — an itch that keeps redirecting life toward a single point of adjustment.":
    "שני קווינקנקסים המתכנסים מסקסטייל אל קודקוד אחד — גירוד שמפנה את החיים שוב ושוב אל נקודת התאמה אחת.",

  // --- ChartStats ---
  "no fire": "אין אש",
  "no earth": "אין אדמה",
  "no air": "אין אוויר",
  "no water": "אין מים",
  "only one planet in fire": "רק כוכב לכת אחד באש",
  "only one planet in earth": "רק כוכב לכת אחד באדמה",
  "only one planet in air": "רק כוכב לכת אחד באוויר",
  "only one planet in water": "רק כוכב לכת אחד במים",
  "no cardinal": "אין קרדינלי",
  "no fixed": "אין קבוע",
  "no mutable": "אין משתנה",
  "only one cardinal planet": "רק כוכב לכת קרדינלי אחד",
  "only one fixed planet": "רק כוכב לכת קבוע אחד",
  "only one mutable planet": "רק כוכב לכת משתנה אחד",
  "Eastern ({n} of 10)": "דגש מזרחי ({n} מתוך 10)",
  "Western ({n} of 10)": "דגש מערבי ({n} מתוך 10)",
  "Northern ({n} of 10)": "דגש צפוני ({n} מתוך 10)",
  "Southern ({n} of 10)": "דגש דרומי ({n} מתוך 10)",
  "Chart shape and balance": "צורת המפה והאיזון שלה",
  "Shape & balance": "צורה ואיזון",
  handle: "ידית",
  "led by": "בהובלת",
  "(largest empty arc {deg}°)": "(הקשת הריקה הגדולה ביותר {deg}°)",
  Bundle: "צרור",
  Bowl: "קערה",
  Bucket: "דלי",
  Locomotive: "קטר",
  Seesaw: "נדנדה",
  Splay: "מניפה",
  Splash: "פיזור",
  "All ten planets within a third of the wheel — concentrated, specialised, self-contained.":
    "כל עשרת כוכבי הלכת בתוך שליש מהגלגל — מרוכז, ממוקד, עצמאי.",
  "Everything in one half of the wheel — a life lived from one side, always aware of the empty half it faces.":
    "הכול בחצי אחד של הגלגל — חיים הנחווים מצד אחד, תמיד מודעים לחצי הריק שמולם.",
  "A bowl with one planet alone opposite — the handle channels the whole chart's energy into a single outlet.":
    "קערה עם כוכב לכת בודד מולה — הידית מתעלת את כל האנרגיה של המפה למוצא אחד.",
  "Two-thirds occupied, one-third empty — driven, with the leading planet as the engine pulling the rest.":
    "שני שלישים מאוכלסים, שליש ריק — מונע קדימה, כשכוכב הלכת המוביל הוא הקטר שמושך את השאר.",
  "Two groups facing each other — a life of balancing acts, seeing both sides, weighing and re-weighing.":
    "שתי קבוצות זו מול זו — חיים של מלאכת איזון, ראיית שני הצדדים, שקילה ושקילה מחדש.",
  "Three or more distinct clumps — strong individual interests that resist being organised into one line.":
    "שלושה גושים נפרדים או יותר — תחומי עניין חזקים ועצמאיים שמסרבים להתארגן לקו אחד.",
  "Spread around the whole wheel — wide-ranging, many-sided, at the risk of scattering.":
    "פרוש סביב כל הגלגל — רחב היקף, רב־גוני, עם סכנה להתפזר.",
  Hemispheres: "חצאי המפה",
  "East and West balanced": "מזרח ומערב מאוזנים",
  "above and below the horizon balanced": "מעל ומתחת לאופק מאוזנים",
  "East (houses 10–3) leans toward self-direction, West (4–9) toward what others bring; North (1–6, below the horizon) toward the private life, South (7–12) toward the public one.":
    "המזרח (בתים 10–3) נוטה להכוונה עצמית, המערב (4–9) למה שאחרים מביאים; הצפון (1–6, מתחת לאופק) לחיים הפרטיים, הדרום (7–12) לחיים הציבוריים.",
  Balance: "איזון",
  "every element and modality has at least two planets":
    "בכל יסוד ובכל איכות יש לפחות שני כוכבי לכת",
  "A missing element or mode is felt as a hunger — sought in others, in work, in place — as much as a lack.":
    "יסוד או איכות חסרים מורגשים כרעב — שמחפשים באחרים, בעבודה, במקום — לא פחות מאשר כחוסר.",
  Dispositors: "שליטים (דיספוזיטורים)",
  "final dispositor": "שליט סופי",
  "no single final dispositor —": "אין שליט סופי יחיד —",
  "each dispose their own chains": "שולטים כל אחד בשרשרת שלו",
  "no final dispositor — the chains close in a loop":
    "אין שליט סופי — השרשראות נסגרות במעגל",
  "mutual reception:": "קבלה הדדית:",
  "Each planet is disposed by the traditional ruler of its sign; a chart that funnels to one planet in its own sign puts that planet in charge of the whole story.":
    "כל כוכב לכת נשלט בידי השליט המסורתי של המזל שבו הוא נמצא; מפה שמתנקזת לכוכב לכת אחד במזל שלו מפקידה בידיו את הסיפור כולו.",
  "House rulers": "שליטי הבתים",
  Cusp: "קודקוד",
  Ruler: "שליט",
  "Placed in": "ממוקם ב",
  "(modern {planet})": "(מודרני: {planet})",
  "{house} house, {sign}": "בית {house}, {sign}",
  "Where a house’s ruler sits tells where that house’s affairs get worked out — the 7th ruler in the 10th brings partnership into career, and so on.":
    "המקום שבו יושב שליט הבית מראה היכן מתנהלים ענייני הבית — שליט הבית ה־7 בבית ה־10 מכניס את השותפות לקריירה, וכן הלאה.",
  "Shape by Jones’s conventional rules (60° group gaps, 120°/180°/240° thresholds); rulerships traditional, modern co-rulers noted.":
    "הצורה לפי הכללים המקובלים של ג׳ונס (מרווחים של 60° בין קבוצות, ספים של 120°/180°/240°); שליטות מסורתית, שליטים משותפים מודרניים מצוינים.",

  // --- Ephemeris ---
  "Go to": "מעבר אל",
  "Download CSV": "הורדת CSV",
  "This month could not be computed.": "לא ניתן היה לחשב את החודש הזה.",
  "Computing the month…": "מחשב את החודש…",
  "True North Node": "צומת צפוני אמיתי",
  Events: "אירועים",
  "This day's almanac": "האלמנך של היום הזה",
  "Positions at 0h UT, tropical longitudes of date; ℞ marks retrograde motion; the node is the true node. Computed here in the browser by {engine}.":
    "מיקומים בשעה 0 UT, אורכים טרופיים לתאריך; ℞ מסמן תנועה בנסיגה; הצומת הוא הצומת האמיתי. חושב כאן בדפדפן באמצעות {engine}.",
  "the bundled engine": "המנוע המובנה",

  // --- Chart of the moment ---
  "Chart of the moment": "מפת הרגע",
  "Reading the clock…": "קורא את השעון…",
  "Search a place for the chart": "חיפוש מקום עבור המפה",
  "Can’t find the place? Enter coordinates": "לא מוצאים את המקום? הזינו קואורדינטות",
  "At {place}": "ב־{place}",
  "change place": "שינוי מקום",
  "Pick a place to cast the chart — the houses need one.":
    "בחרו מקום כדי להפיק את המפה — הבתים זקוקים לו.",
  "Casting…": "מפיק את המפה…",
  "This moment could not be cast.": "לא ניתן היה להפיק מפה לרגע הזה.",
  "{utc} UTC · {offset} at the place": "{utc} UTC · {offset} במקום",
  "that clock time never happened (the clocks went forward); cast for the moment just after":
    "השעה הזו מעולם לא התקיימה (השעונים הוקדמו); המפה הופקה לרגע שמיד אחריה",
  "that clock time happened twice (the clocks went back); cast for the first":
    "השעה הזו התקיימה פעמיים (השעונים הוחזרו לאחור); המפה הופקה לראשונה מביניהן",
  "Moon in mansion {index}, {name} ({meaning}) — the tradition gives it to {goodFor}.":
    "הירח בתחנה {index}, {name} ({meaning}) — המסורת מייעדת אותה ל: {goodFor}.",
  "Considerations before judgment": "שיקולים לפני שיפוט",
  "None of the traditional cautions apply: the Ascendant is mid-sign, the Moon is not void or in the via combusta, and Saturn is off the 1st–7th axis.":
    "אף אחת מהאזהרות המסורתיות אינה חלה: האופק העולה באמצע המזל, הירח אינו ריק ממהלך ואינו ב״דרך הבוערת״, ושבתאי מחוץ לציר הבתים 1–7.",
  "The horary tradition’s warnings that a chart may be unfit to judge — read them as cautions, not verdicts.":
    "אזהרות מסורת השאלה (הוררי) שמפה עלולה שלא להתאים לשיפוט — קראו אותן כהסתייגויות, לא כפסקי דין.",
  "Save this moment as a profile →": "שמירת הרגע הזה כפרופיל ←",

  // --- Relocation / astrocartography ---
  "culminating (on the MC)": "בשיא (על ה־MC)",
  "anti-culminating (on the IC)": "בשפל (על ה־IC)",
  "rising (on the Ascendant)": "בעלייה (על האופק העולה)",
  "setting (on the Descendant)": "בשקיעה (על האופק השוקע)",
  "Where on Earth each planet was on an angle at your birth — rising, setting, culminating or anti-culminating. Near a line, that planet comes to the fore; the recast chart below shows how.":
    "היכן על פני כדור הארץ עמד כל כוכב לכת על אחת הזוויות ברגע לידתכם — בעלייה, בשקיעה, בשיא או בשפל. בקרבת קו, כוכב הלכת הזה עולה לקדמת הבמה; המפה המחושבת מחדש למטה מראה כיצד.",
  Highlight: "הדגשה",
  "Drawing the lines…": "משרטט את הקווים…",
  "Astrocartography map with {planet}'s lines highlighted; {place} marked. Click to choose a place.":
    "מפת אסטרוקרטוגרפיה שבה מודגשים הקווים של {planet}; {place} מסומן. לחצו כדי לבחור מקום.",
  "Astrocartography map with {planet}'s lines highlighted. Click to choose a place.":
    "מפת אסטרוקרטוגרפיה שבה מודגשים הקווים של {planet}. לחצו כדי לבחור מקום.",
  "Highlighted: {planet} · 75°S–75°N · lines drawn in mundo":
    "מודגש: {planet} · 75° ד׳–75° צ׳ · הקווים משורטטים in mundo (במרחב)",
  "Choose a place": "בחירת מקום",
  "Search a place to relocate to": "חיפוש מקום לרילוקיישן",
  "Can’t find it? Enter coordinates": "לא מוצאים? הזינו קואורדינטות",
  "Choose another place": "בחירת מקום אחר",
  "Lines within 700 km": "קווים בטווח 700 ק״מ",
  "{place} lies beyond the map’s {max}° edge, so it is not marked there; the distances below still hold.":
    "{place} נמצא מעבר לשוליים של {max}° במפה, ולכן אינו מסומן בה; המרחקים שלמטה עדיין תקפים.",
  "No line passes within 700 km of here.": "אף קו אינו עובר בטווח 700 ק״מ מכאן.",
  Line: "קו",
  Distance: "מרחק",
  "right here": "ממש כאן",
  "{km} km east": "{km} ק״מ מזרחה",
  "{km} km west": "{km} ק״מ מערבה",
  "Under a line, its planet sits on that angle here — the same as having it there in a birth chart, so the natal reading applies.":
    "מתחת לקו, כוכב הלכת שלו יושב כאן על הזווית הזו — בדיוק כמו במפת לידה, ולכן הפרשנות הלידתית חלה.",
  "The chart recast here": "המפה מחושבת מחדש כאן",
  "Ascendant {natal} → {here}": "אופק עולה {natal} ← {here}",
  "Midheaven {natal} → {here}": "רום שמיים {natal} ← {here}",
  "{planet} {angle} — within {orb}°": "{planet} {angle} — בטווח {orb}°",
  "{planet}: {natal} house → {here}": "{planet}: בית {natal} ← בית {here}",
  "{title} — the face this place brings out": "{title} — הפנים שהמקום הזה מוציא",
  "{title} — the work and standing it favours": "{title} — העבודה והמעמד שהוא מעדיף",
  "The same birth instant cast for {place}: the planets are where they were; the angles and houses are this place’s.":
    "אותו רגע לידה, מחושב עבור {place}: כוכבי הלכת נמצאים היכן שהיו; הזוויות והבתים הם של המקום הזה.",
  "The Cycles tab can relocate the solar and lunar returns too.":
    "גם לשונית המחזורים יכולה להעביר את החזרות השמש והירח למקום אחר.",

  // --- components/chart/DegreeLore.tsx: the degree block and dignity table ---
  "Term": "גבול",
  "Decan": "דקאן",
  "Face": "פנים",
  "Score": "ניקוד",
  "{n} of {sign}, the face of {planet}": "{n} של {sign}, הפנים של {planet}",
  "Fixed stars": "כוכבי שבת",
  "Essential dignities": "מעמדות הכוכבים",
  "{star} on {target}": "{star} על {target}",
  "Each cell names the lord of the planet’s degree; bold where the planet is its own lord. Without a birth time the chart’s sect is unknown, so all three triplicity lords are listed.":
    "כל תא מציין את שליט המעלה שבה עומד כוכב הלכת; בהדגשה — כשהכוכב הוא השליט של עצמו. בלי שעת לידה לא ידוע אם זו מפת יום או לילה, ולכן מופיעים כל שלושת שליטי השלישות.",
  "Each cell names the lord of the planet’s degree; bold where the planet is its own lord. A day chart: the triplicity column lists the day lord and the participating lord.":
    "כל תא מציין את שליט המעלה שבה עומד כוכב הלכת; בהדגשה — כשהכוכב הוא השליט של עצמו. מפת יום: בעמודת השלישות מופיעים שליט היום והשליט המשתתף.",
  "Each cell names the lord of the planet’s degree; bold where the planet is its own lord. A night chart: the triplicity column lists the night lord and the participating lord.":
    "כל תא מציין את שליט המעלה שבה עומד כוכב הלכת; בהדגשה — כשהכוכב הוא השליט של עצמו. מפת לילה: בעמודת השלישות מופיעים שליט הלילה והשליט המשתתף.",
  // The stars' names (FixedStar.name in astro-core), in the spelling Hebrew
  // astronomy uses where it has one.
  "Algenib": "אלגניב",
  "Alpheratz": "אלפרץ",
  "Mirach": "מיראך",
  "Hamal": "חמל",
  "Almach": "אלמאך",
  "Menkar": "מנקר",
  "Algol": "אלגול",
  "Alcyone": "אלקיונה",
  "Mirfak": "מירפק",
  "Aldebaran": "אלדברן",
  "Rigel": "ריגל",
  "Bellatrix": "בלטריקס",
  "Capella": "קפלה",
  "Elnath": "אלנת",
  "Alnilam": "אלנילם",
  "Polaris": "כוכב הצפון",
  "Betelgeuse": "ביטלג׳וז",
  "Sirius": "סיריוס",
  "Canopus": "קנופוס",
  "Castor": "קסטור",
  "Pollux": "פולוקס",
  "Procyon": "פרוקיון",
  "Dubhe": "דובהה",
  "Alphard": "אלפרד",
  "Regulus": "רגולוס",
  "Denebola": "דנבולה",
  "Alkaid": "אלקאיד",
  "Vindemiatrix": "וינדמיאטריקס",
  "Algorab": "אלגוראב",
  "Spica": "ספיקה",
  "Arcturus": "ארקטורוס",
  "Acrux": "אקרוקס",
  "Alphecca": "אלפקה",
  "Zubenelgenubi": "זובן אלגנובי",
  "Zubeneschamali": "זובן אלשמאלי",
  "Unukalhai": "אונוק אלחי",
  "Hadar": "הדר",
  "Rigil Kentaurus": "ריגיל קנטאורוס",
  "Antares": "אנטארס",
  "Rasalgethi": "ראס אלגתי",
  "Rasalhague": "ראס אלחג",
  "Nunki": "נונקי",
  "Vega": "וגה",
  "Altair": "אלטאיר",
  "Sadalsuud": "סעד אלסועוד",
  "Deneb Algedi": "דנב אלגדי",
  "Sadalmelik": "סעד אלמלכ",
  "Fomalhaut": "פומלהאוט",
  "Deneb": "דנב",
  "Achernar": "אכרנר",
  "Markab": "מרכב",
  "Scheat": "שיאט",

  // --- components/chart/ZodiacNote.tsx: the sidereal zodiac and the nakshatras ---
  "This tab is reckoned in the tropical zodiac; the sidereal setting applies to the Chart and Reading tabs.":
    "הלשונית הזאת מחושבת בגלגל המזלות הטרופי; ההגדרה הסידרית חלה על הלשוניות מפה וקריאה.",
  "Sidereal zodiac, {ayanamsa} ayanamsa — signs and degrees are counted from the stars.":
    "גלגל מזלות סידרי, איאנמשה {ayanamsa} — המזלות והמעלות נספרים מן הכוכבים.",
  "Nakshatras": "נקשטרות",
  "Nakshatra": "נקשטרה",
  "Pada": "פאדה",
  "Lord": "שליט",
  "The 27 lunar mansions of the sidereal zodiac, 13°20′ each, in four quarters (padas). The Moon’s is the one the tradition reads first.":
    "27 תחנות הירח של גלגל המזלות הסידרי, 13°20′ כל אחת, בארבעה רבעים (פאדות). המסורת קוראת קודם כול את זו של הירח.",
  "Lahiri": "להירי",
  "Fagan–Bradley": "פייגן–ברדלי",
  "Krishnamurti (KP)": "קרישנמורטי (KP)",
  "Ketu": "קטו",
  "Rahu": "ראהו",
  "Ashwini": "אשוויני",
  "Bharani": "בהרני",
  "Krittika": "קריטיקה",
  "Rohini": "רוהיני",
  "Mrigashira": "מריגשירה",
  "Ardra": "ארדרה",
  "Punarvasu": "פונרווסו",
  "Pushya": "פושיה",
  "Ashlesha": "אשלשה",
  "Magha": "מגהא",
  "Purva Phalguni": "פורווה פלגוני",
  "Uttara Phalguni": "אוטרה פלגוני",
  "Hasta": "הסטה",
  "Chitra": "צ׳יטרה",
  "Swati": "סוואטי",
  "Vishakha": "וישאקה",
  "Anuradha": "אנורדהה",
  "Jyeshtha": "ג׳יישטה",
  "Mula": "מולה",
  "Purva Ashadha": "פורווה אשדהה",
  "Uttara Ashadha": "אוטרה אשדהה",
  "Shravana": "שרוונה",
  "Dhanishta": "דנישטה",
  "Shatabhisha": "שטבהישה",
  "Purva Bhadrapada": "פורווה בהדרפדה",
  "Uttara Bhadrapada": "אוטרה בהדרפדה",
  "Revati": "רוואטי",
};
