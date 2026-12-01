/** Hebrew UI strings — the reading's own wording: the provenance line under
 *  each section (lib/content.ts resolveReading) and the synthesis paragraph
 *  (lib/synthesis.ts). Keys are the exact English source text passed to
 *  t(); see lib/i18n/translate.ts.
 *
 *  The synthesis sentences end on an entry's `essence` clause. Each sets it
 *  off with a colon or dash, so a Hebrew essence is a plain noun phrase —
 *  no preposition to fuse onto its first word. */
export const reading: Record<string, string> = {
  // --- resolveReading: provenance lines ---
  "{planet} in {sign}": "{planet} ב{sign}",
  "orb {orb}": "אורב {orb}",
  "Rising in {sign}": "אופק עולה ב{sign}",
  "Midheaven in {sign}": "רום שמיים ב{sign}",
  "{count} of {total} planets in fire signs": "{count} מתוך {total} כוכבי לכת במזלות האש",
  "{count} of {total} planets in earth signs": "{count} מתוך {total} כוכבי לכת במזלות האדמה",
  "{count} of {total} planets in air signs": "{count} מתוך {total} כוכבי לכת במזלות האוויר",
  "{count} of {total} planets in water signs": "{count} מתוך {total} כוכבי לכת במזלות המים",
  "{count} of {total} planets in cardinal signs":
    "{count} מתוך {total} כוכבי לכת במזלות קרדינליים",
  "{count} of {total} planets in fixed signs": "{count} מתוך {total} כוכבי לכת במזלות קבועים",
  "{count} of {total} planets in mutable signs": "{count} מתוך {total} כוכבי לכת במזלות משתנים",
  "Stellium in {sign}": "סטליום ב{sign}",
  "apex {planet}": "קודקוד: {planet}",
  "{planet} retrograde in {sign}": "{planet} בנסיגה ב{sign}",
  "{planets} out of bounds": "{planets} מחוץ לגבולות",
  "{planet} in the {ordinal} house": "{planet} בבית ה־{ordinal}",
  "(true node)": "(צומת אמיתי)",
  "(mean node)": "(צומת ממוצע)",
  "Destiny {value}": "גורל {value}",
  "Soul Urge {value}": "דחף הנשמה {value}",

  // --- resolveReading: the synthesis section's heading and source ---
  "Putting it together": "התמונה השלמה",
  "Dominant element × modality × Life Path": "היסוד הדומיננטי × האיכות × שביל החיים",

  // --- synthesizeReading: the elemental opening ---
  "Your chart runs hot — most of its weight sits in fire signs, showing up as {essence}.":
    "המפה שלכם בוערת — רוב המשקל שלה נמצא במזלות האש, וזה מתבטא כך: {essence}.",
  "Your chart is built on solid ground — the balance of its planets sit in earth signs, giving you {essence}.":
    "המפה שלכם בנויה על קרקע יציבה — רוב כוכבי הלכת שלה נמצאים במזלות האדמה, וזה מעניק לכם: {essence}.",
  "Your chart lives in motion — with its planets clustered in air signs, you lead with {essence}.":
    "המפה שלכם חיה בתנועה — כוכבי הלכת שלה מתקבצים במזלות האוויר, ומה שמוביל אתכם הוא: {essence}.",
  "Your chart runs deep — its planets gather in water signs, giving you {essence}.":
    "המפה שלכם עמוקה — כוכבי הלכת שלה מתכנסים במזלות המים, וזה מעניק לכם: {essence}.",

  // --- synthesizeReading: the modality weave ---
  "Layered over that is a cardinal rhythm — this chart starts things — bringing {essence}.":
    "על כל זה מונח מקצב קרדינלי — המפה הזאת מתחילה דברים — והוא מביא איתו: {essence}.",
  "Layered over that is a fixed rhythm — this chart holds its ground — bringing {essence}.":
    "על כל זה מונח מקצב קבוע — המפה הזאת עומדת על שלה — והוא מביא איתו: {essence}.",
  "Layered over that is a mutable rhythm — this chart bends without breaking — bringing {essence}.":
    "על כל זה מונח מקצב משתנה — המפה הזאת מתגמשת בלי להישבר — והוא מביא איתו: {essence}.",

  // --- synthesizeReading: the turn to the Life Path ---
  "Heat like that needs a direction, and your Life Path points one out: **{title}** — {essence}.":
    "חום כזה צריך כיוון, ושביל החיים שלכם מצביע על אחד: **{title}** — {essence}.",
  "Steadiness turns purposeful when it has a road, and your Life Path names it: **{title}** — {essence}.":
    "יציבות נעשית תכליתית כשיש לה דרך, ושביל החיים שלכם נוקב בשמה: **{title}** — {essence}.",
  "All that mental motion wants an anchor, and your Life Path provides one: **{title}** — {essence}.":
    "כל התנועה המחשבתית הזאת מבקשת עוגן, ושביל החיים שלכם מספק אותו: **{title}** — {essence}.",
  "Feeling that strong needs a channel, and your Life Path carves one: **{title}** — {essence}.":
    "רגש חזק כל כך צריך ערוץ, ושביל החיים שלכם חוצב אותו: **{title}** — {essence}.",

  // --- synthesizeReading: the closing ---
  "Read the fire emphasis as your default weather and the path as the road it travels — the pairing is the point.":
    "קראו את הדגש על האש כמזג האוויר הקבוע שלכם, ואת השביל כדרך שבה הוא נע — העיקר הוא הצירוף ביניהם.",
  "Read the earth emphasis as your default weather and the path as the road it travels — the pairing is the point.":
    "קראו את הדגש על האדמה כמזג האוויר הקבוע שלכם, ואת השביל כדרך שבה הוא נע — העיקר הוא הצירוף ביניהם.",
  "Read the air emphasis as your default weather and the path as the road it travels — the pairing is the point.":
    "קראו את הדגש על האוויר כמזג האוויר הקבוע שלכם, ואת השביל כדרך שבה הוא נע — העיקר הוא הצירוף ביניהם.",
  "Read the water emphasis as your default weather and the path as the road it travels — the pairing is the point.":
    "קראו את הדגש על המים כמזג האוויר הקבוע שלכם, ואת השביל כדרך שבה הוא נע — העיקר הוא הצירוף ביניהם.",
  "With no Life Path on record, let the elemental balance carry this reading on its own.":
    "מאחר ששביל החיים אינו רשום, תנו לאיזון היסודות לשאת את הקריאה הזאת בכוחות עצמו.",
  "{value} is a master number: its themes arrive louder, mature later, and reward more deliberate handling than a single-digit path.":
    "{value} הוא מספר מאסטר: הנושאים שלו מגיעים בעוצמה רבה יותר, מבשילים מאוחר יותר ודורשים יחס מכוון יותר משביל חד־ספרתי.",

  // --- lib/content.ts: degree-level dignities, decans and fixed stars ---
  "Triplicity": "שלישות",
  "Own term": "בגבול שלו",
  "Own face": "בפנים שלו",
  "Peregrine": "נודד",
  "{body}: decan {n} of {sign}, the face of {planet}":
    "{body}: דקאן {n} של {sign}, הפנים של {planet}",
  "Conjunct {targets}": "בצמידות ל{targets}",

  "{body}: {nakshatra}, pada {pada}": "{body}: {nakshatra}, פאדה {pada}",
};
