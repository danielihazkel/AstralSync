/** Hebrew UI strings — nav area. Keys are the exact English source text
 *  passed to t(); see lib/i18n/translate.ts. */
export const nav: Record<string, string> = {
  // SiteNav (labels from NAV_LINKS; Profiles, Synastry, Journal, Ephemeris,
  // New profile and Settings live in common.ts)
  Main: "ראשי",
  Menu: "תפריט",
  Calendar: "לוח שנה",
  "Sky now": "השמיים עכשיו",

  // lib/shortcuts.ts — GO_TARGETS, EXTRA_PAGES, PROFILE_PAGES
  "Home (profiles)": "בית (פרופילים)",
  "Sky now (chart of the moment)": "השמיים עכשיו (מפת הרגע)",
  "Group synastry grid": "טבלת סינסטרי קבוצתית",
  "Relocation & astrocartography": "רילוקיישן ואסטרוקרטוגרפיה",
  "Birth time (sensitivity & rectification)": "שעת לידה (רגישות ותיקון)",
  "Printable report": "דוח להדפסה",
  "Year-ahead report": "דוח לשנה הקרובה",
  "Edit birth data": "עריכת נתוני הלידה",

  // lib/shortcuts.ts — SHORTCUT_HELP (GlobalShortcuts)
  "Keyboard shortcuts": "קיצורי מקלדת",
  "Command palette": "לוח הפקודות",
  "This overlay": "החלון הזה",
  "Focus the search field on the page": "מעבר לשדה החיפוש בדף",
  "Go to {page}": "מעבר אל {page}",
  "Profile tabs (on a profile page)": "לשוניות הפרופיל (בדף פרופיל)",
  "Previous / next month (calendar pages)": "החודש הקודם / הבא (בדפי לוח שנה)",
  "Close palette or overlay": "סגירת לוח הפקודות או החלון",

  // CommandPalette
  "Command palette search": "חיפוש בלוח הפקודות",
  "Jump to a page, tab or profile…": "מעבר לדף, ללשונית או לפרופיל…",
  "Nothing matches “{query}”.": "אין תוצאות עבור „{query}”.",
  "{tab} tab": "לשונית {tab}",
  Pages: "דפים",
  "This profile": "הפרופיל הזה",
};
