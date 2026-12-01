/** Hebrew UI strings — misc area. Keys are the exact English source text
 *  passed to t(); see lib/i18n/translate.ts. */
export const misc: Record<string, string> = {
  // app/layout.tsx (SkipLink)
  "Skip to content": "דילוג לתוכן",

  // ThemeToggle
  Auto: "אוטומטי",
  "Theme: {theme}. Activate to change.": "ערכת נושא: {theme}. הפעילו כדי לשנות.",
  "Theme: {theme}": "ערכת נושא: {theme}",

  // UndoToast
  "Could not restore it — try Settings → Trash.": "לא ניתן היה לשחזר — נסו דרך הגדרות ← סל המחזור.",
  "Open Trash": "פתיחת סל המחזור",
  "Restoring…": "משחזר…",
  Dismiss: "סגירה",

  // LlmDisclosure (+ lib/llmDisclosure.ts DISCLOSURE_POINTS)
  "Before the first AI reading": "לפני פרשנות ה־AI הראשונה",
  "Generating a reading sends the following to whichever model this install is pointed at:":
    "יצירת פרשנות שולחת את הפרטים הבאים למודל שההתקנה הזו מחוברת אליו:",
  "your birth date, time and place, exactly as you entered them": "תאריך, שעת ומקום הלידה שלכם, בדיוק כפי שהזנתם אותם",
  "your full chart and numerology derivations": "המפה המלאה שלכם וחישובי הנומרולוגיה",
  "any life events you have recorded for this profile": "כל אירועי החיים שתיעדתם לפרופיל הזה",
  "That is deliberate — the reading is meant to be about you, not an anonymous chart. But it is also enough to identify you, so it is worth knowing where it goes: it is sent to the AI provider chosen in Settings (Anthropic or OpenAI), so it leaves your device. Synastry readings are the exception and never include birth details for either person.":
    "זה מכוון — הפרשנות אמורה לעסוק בכם, לא במפה אנונימית. אבל המידע הזה גם מספיק כדי לזהות אתכם, ולכן כדאי לדעת לאן הוא הולך: הוא נשלח לספק ה־AI שנבחר בהגדרות (Anthropic או OpenAI), כלומר הוא יוצא מהמכשיר שלכם. פרשנויות סינסטרי הן החריג, ולעולם אינן כוללות פרטי לידה של אף אחד מהשניים.",
  "Everything else in AstralSync works offline and sends nothing. You’ll only see this once.":
    "כל השאר ב־AstralSync עובד בלי חיבור לרשת ולא שולח דבר. ההודעה הזו תוצג רק פעם אחת.",
  "Not now": "לא עכשיו",
  "Got it — generate": "הבנתי — ליצור",

  // ViewShell / NotFoundBody / error pages
  "Nothing here": "אין כאן כלום",
  "That page doesn’t exist — it may have been deleted.": "הדף הזה לא קיים — ייתכן שהוא נמחק.",
  "That page doesn’t exist. Ctrl+K opens the command palette — every page and profile is one search away.":
    "הדף הזה לא קיים. Ctrl+K פותח את לוח הפקודות — כל דף וכל פרופיל נמצאים במרחק חיפוש אחד.",
  "Back to profiles": "חזרה לפרופילים",
  "Something went wrong": "משהו השתבש",
  "The page failed to load ({status}).": "טעינת הדף נכשלה ({status}).",
  "The page failed to load.": "טעינת הדף נכשלה.",
  "An unexpected error occurred.": "אירעה שגיאה לא צפויה.",
  "(reference {digest})": "(מזהה {digest})",
  "AstralSync — something went wrong": "AstralSync — משהו השתבש",
  "AstralSync could not load": "לא ניתן היה לטעון את AstralSync",
  "The app hit an error before it could draw the page.": "האפליקציה נתקלה בשגיאה לפני שהספיקה להציג את הדף.",
  "Reference {digest}.": "מזהה {digest}.",
  "Your data is untouched.": "הנתונים שלכם לא נפגעו.",

  // OfflineNotice
  "You’re offline": "אין חיבור לרשת",
  "This page hasn’t been loaded yet, but previously viewed profiles and charts are still available.":
    "הדף הזה עדיין לא נטען, אבל פרופילים ומפות שכבר צפיתם בהם עדיין זמינים.",
  "Back to your profiles": "חזרה לפרופילים שלכם",

  // AtInstantPicker
  Now: "עכשיו",
  "{label} — a specific day": "{label} — יום מסוים",
  "Computing…": "מחשב…",
  pinned: "מוצמד",

  // MoonPhaseProse / OnThisPage
  "{title}: what this phase favors": "{title}: למה המופע הזה מתאים",
  "On this page": "בדף הזה",
  "On this page:": "בדף הזה:",
};
