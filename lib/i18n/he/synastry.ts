/** Hebrew UI strings — synastry area. Keys are the exact English source text
 *  passed to t(); see lib/i18n/translate.ts. */
export const synastry: Record<string, string> = {
  "{owner}’s planets on {host}’s angles":
    "כוכבי הלכת של {owner} על הזוויות של {host}",
  "{owner}’s {planet} {aspect} {host}’s {target}":
    "{planet} של {owner} ב{aspect} ל{target} של {host}",
  "{owner}’s {planet} {aspect} {host}’s {target}, orb {orb} degrees":
    "{planet} של {owner} ב{aspect} ל{target} של {host}, אורב {orb} מעלות",
  "Composite chart": "מפת קומפוזיט",
  "The relationship’s own chart: each planet sits at the midpoint of {a}’s and {b}’s positions. Composites have no houses or birth moment — read the signs and aspects.":
    "המפה של הקשר עצמו: כל כוכב לכת ממוקם בנקודת האמצע בין המיקומים של {a} ושל {b}. למפת קומפוזיט אין בתים ואין רגע לידה — קראו את המזלות וההיבטים.",
  "One birth time is unknown, so midpoints use noon-estimate positions.":
    "אחת משעות הלידה אינה ידועה, ולכן נקודות האמצע מחושבות לפי הערכת צהריים.",
  "The composite Moon inherits a natal Moon-sign uncertainty.":
    "ירח הקומפוזיט יורש אי־ודאות במזל הירח הלידתי.",
  "Composite placements": "מיקומי הקומפוזיט",
  "Midpoint position": "מיקום נקודת האמצע",
  "Composite": "קומפוזיט",
  "Composite aspects": "היבטי הקומפוזיט",
  "Natal archetype for this pair — read it as the relationship’s own dynamic:":
    "הארכיטיפ הלידתי של הצמד הזה — קראו אותו כדינמיקה של הקשר עצמו:",
  "N": "צ׳",
  "S": "ד׳",
  "E": "מז׳",
  "W": "מע׳",
  "Davison chart": "מפת דייוויסון",
  "The real sky halfway between {a} and {b}: cast for {moment} at {lat}, {lng} — the midpoint of the two births in time and place.":
    "השמיים האמיתיים באמצע הדרך בין {a} ל{b}: המפה הופקה ל־{moment} ב־{lat}, {lng} — נקודת האמצע של שתי הלידות בזמן ובמקום.",
  "Unlike the composite’s averaged positions, this moment actually occurred, so the chart has real houses, angles and retrogrades.":
    "בניגוד למיקומים הממוצעים של הקומפוזיט, הרגע הזה באמת התרחש, ולכן למפה יש בתים, זוויות ונסיגות אמיתיים.",
  "Unlike the composite’s averaged positions, this moment actually occurred, so the chart has real placements and retrogrades.":
    "בניגוד למיקומים הממוצעים של הקומפוזיט, הרגע הזה באמת התרחש, ולכן למפה יש מיקומים ונסיגות אמיתיים.",
  "One birth time is unknown, so the midpoint inherits a noon estimate and the chart is solar (no houses).":
    "אחת משעות הלידה אינה ידועה, ולכן נקודת האמצע יורשת הערכת צהריים והמפה סולארית (ללא בתים).",
  "The Davison Moon inherits a natal Moon-sign uncertainty.":
    "ירח הדייוויסון יורש אי־ודאות במזל הירח הלידתי.",
  "Davison": "דייוויסון",
  "Davison aspects": "היבטי הדייוויסון",
  "No cross aspects within orb (synastry uses natal orbs: 8° for the luminaries, 6° otherwise).":
    "אין היבטים צולבים בתוך האורב (בסינסטרי משתמשים באורבים לידתיים: 8° למאורות, 6° לשאר).",
  "{label} {planet} in {sign}": "{planet} ב{sign} ({label})",
  "Synastry — compare two charts": "סינסטרי — השוואת שתי מפות",
  "First person (inner wheel)": "האדם הראשון (הגלגל הפנימי)",
  "First person…": "האדם הראשון…",
  "Second person (outer ring)": "האדם השני (הטבעת החיצונית)",
  "Second person…": "האדם השני…",
  "Compare": "השוואה",
  "Could not remove — is the server running?": "ההסרה נכשלה — האם השרת פועל?",
  "Save this pair as a relationship…": "שמירת הצמד הזה כקשר…",
  "Save relationship": "שמירת קשר",
  "Kind": "סוג",
  "Label": "כינוי",
  "optional — “us”, “my parents”…": "לא חובה — „אנחנו”, „ההורים שלי”…",
  "Note": "הערה",
  "{name}’s {planet}": "{planet} של {name}",
  "retrograde": "בנסיגה",
  "Own house": "בית משלו",
  "Overlay": "שכבת־על",
  "In {name}’s {house} house": "בבית {house} של {name}",
  "Longitude": "קו אורך",
  "{aspect} {name}’s {planet}": "{aspect} ל{planet} של {name}",
  "Orb": "אורב",
  "Synastry bi-wheel: {b}’s planets around {a}’s chart":
    "גלגל כפול של סינסטרי: כוכבי הלכת של {b} סביב המפה של {a}",
  "{name} (inner)": "{name} (פנימי)",
  "{name} (outer)": "{name} (חיצוני)",
  "AI relationship reading": "פרשנות AI לקשר",
  "Generated once by {model} on {date} — stored for this pair.":
    "הופקה פעם אחת על ידי {model} ב־{date} — שמורה עבור הצמד הזה.",
  "One of these charts has changed since this reading was generated — discard and regenerate to reflect the current versions.":
    "אחת המפות השתנתה מאז שהפרשנות הזו הופקה — מחקו והפיקו מחדש כדי לשקף את הגרסאות הנוכחיות.",
  "Generate AI relationship reading": "הפקת פרשנות AI לקשר",
  "Stored for this pair until you discard it.":
    "נשמרת עבור הצמד הזה עד שתמחקו אותה.",
  "{owner}’s planets in {host}’s houses":
    "כוכבי הלכת של {owner} בבתים של {host}",
  "Comparing the two charts…": "משווה את שתי המפות…",
  "Compare two charts side by side: cross aspects at natal orbs and mutual house overlays, always recomputed from the stored snapshots.":
    "השוו שתי מפות זו לצד זו: היבטים צולבים באורבים לידתיים ושכבות בתים הדדיות, המחושבים תמיד מחדש מתוך התמונות השמורות.",
  "Synastry needs two profiles —": "לסינסטרי נדרשים שני פרופילים —",
  "create another chart": "צרו מפה נוספת",
  "to compare.": "כדי להשוות.",
  "Saved relationships": "קשרים שמורים",
  "Or see": "או צפו",
  "every pair at once": "בכל הצמדים בבת אחת",
  "in the group grid.": "בטבלת הקבוצה.",
  "chart version {version}": "גרסת מפה {version}",
  "Solar chart": "מפה סולארית",
  "Both birth times are unknown, so both charts are solar.":
    "שתי שעות הלידה אינן ידועות, ולכן שתי המפות סולאריות.",
  "{name}’s birth time is unknown, so their chart is solar.":
    "שעת הלידה של {name} אינה ידועה, ולכן המפה שלו/ה סולארית.",
  "Sign-to-sign aspects are unaffected, but house overlays into a solar chart are omitted — a solar chart has no houses.":
    "היבטים בין מזלות אינם מושפעים, אבל שכבות בתים לתוך מפה סולארית מושמטות — למפה סולארית אין בתים.",
  "Angle contacts": "מגעים בזוויות",
  "Vertex contacts": "מגעים בוורטקס",
  "House overlays": "שכבות בתים",
  "Major aspects to the other person’s Ascendant and Midheaven (6° orb) — a Descendant contact shows as the Ascendant opposition.":
    "היבטים מרכזיים לאופק העולה ולרום השמיים של האדם השני (אורב 6°) — מגע בדיסנדנט מופיע כאופוזיציה לאופק העולה.",
  "Planets on the other person’s Vertex axis — where the ecliptic crosses the prime vertical in the west, the point the tradition gives to fated encounters. A conjunction sits on the Vertex itself, an opposition on the Anti-Vertex (6° orb).":
    "כוכבי לכת על ציר הוורטקס של האדם השני — המקום שבו המילקה חוצה את האנך הראשי במערב, הנקודה שהמסורת מייחסת לה מפגשים גורליים. צמידות יושבת על הוורטקס עצמו, אופוזיציה על האנטי־ורטקס (אורב 6°).",
  "{owner}’s planets on {host}’s Vertex":
    "כוכבי הלכת של {owner} על הוורטקס של {host}",
  "{planet} conjunct the Vertex": "{planet} בצמידות לוורטקס",
  "{planet} on the Anti-Vertex": "{planet} על האנטי־ורטקס",
  "no contacts in orb": "אין מגעים בתוך האורב",
  "{count} contact|one": "{count} מגע",
  "{count} contact|other": "{count} מגעים",
  "Comparing every pair of charts…": "משווה כל צמד מפות…",
  "Group synastry": "סינסטרי קבוצתי",
  "The group grid needs at least three charts —":
    "טבלת הקבוצה דורשת לפחות שלוש מפות —",
  "with two, use the": "כשיש שתיים, עברו אל",
  "pair page": "עמוד הצמד",
  "create more charts": "צרו מפות נוספות",
  "Each cell holds a pair’s tightest cross aspect and how many contacts sit within natal orbs — click through for the full comparison. Deliberately not a score: the grid shows structure, not a verdict.":
    "כל תא מציג את ההיבט הצולב ההדוק ביותר של הצמד ואת מספר המגעים בתוך האורבים הלידתיים — לחצו למעבר להשוואה המלאה. זה בכוונה לא ציון: הטבלה מציגה מבנה, לא פסק דין.",
  "Filter by relationship:": "סינון לפי קשר:",
  "All": "הכול",
  "Pairwise synastry": "סינסטרי לפי צמדים",
  "Profile": "פרופיל",
  "Pairs by contact count": "צמדים לפי מספר המגעים",
  "Most contact first": "הכי הרבה מגעים קודם",
  "tightest: {a} {aspect} {b} ({orb}°)":
    "ההדוק ביותר: {a} {aspect} {b} ({orb}°)",
  "← Synastry": "→ סינסטרי",
};
