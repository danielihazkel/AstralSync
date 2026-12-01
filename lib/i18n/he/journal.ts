/** Hebrew UI strings — journal area. Keys are the exact English source text
 *  passed to t(); see lib/i18n/translate.ts. */
export const journal: Record<string, string> = {
  // JournalPanel
  "Could not save the note.": "לא ניתן היה לשמור את הרשומה.",
  "Could not save the note — check your connection.":
    "לא ניתן היה לשמור את הרשומה — בדקו את החיבור לרשת.",
  "Journal view": "תצוגת היומן",
  Notes: "רשומות",
  Insights: "תובנות",
  "Loading notes…": "טוען רשומות…",
  "Insights needs the notes list, which could not load.":
    "התובנות צריכות את רשימת הרשומות, ולא ניתן היה לטעון אותה.",
  "The sky is computed against the current chart version, not the historical version you are viewing.":
    "השמיים מחושבים מול גרסת המפה הנוכחית, לא מול הגרסה ההיסטורית שאתם צופים בה.",
  "Sky on the selected date": "השמיים בתאריך שנבחר",
  "Sky on {date}": "השמיים ב־{date}",
  "Computing the sky for {date}…": "מחשב את השמיים ל־{date}…",
  "The sky view needs a live connection — it is computed fresh for the picked date and never stored. Your notes below may also be unavailable offline.":
    "תצוגת השמיים דורשת חיבור לרשת — היא מחושבת מחדש לתאריך שנבחר ולעולם אינה נשמרת. ייתכן שגם הרשומות שלמטה לא יהיו זמינות ללא חיבור.",
  "Could not compute the sky for that date.": "לא ניתן היה לחשב את השמיים לתאריך הזה.",
  "Aspects to the natal chart": "היבטים למפת הלידה",
  "No transiting planet was within orb of a natal placement on this date (transits use tight orbs: 3° for the luminaries, 2° otherwise).":
    "אף כוכב בטרנזיט לא היה באורב של מיקום לידתי בתאריך הזה (בטרנזיטים האורבים הדוקים: 3° למאורות, 2° לשאר).",
  "New note for {date}": "רשומה חדשה ל־{date}",
  "What happened, how it felt, what you noticed…": "מה קרה, איך זה הרגיש, מה שמתם לב…",
  "Tags, comma-separated (work, dreams…)": "תגיות, מופרדות בפסיקים (עבודה, חלומות…)",
  "Add note": "הוספת רשומה",
  "Notes need a connection to load.": "טעינת הרשומות דורשת חיבור לרשת.",
  "Could not load notes.": "לא ניתן היה לטעון את הרשומות.",
  "No notes yet. Pick a date, see its sky, and write down what it looked like on the ground.":
    "אין עדיין רשומות. בחרו תאריך, ראו את השמיים שלו, וכתבו איך הוא נראה בפועל.",
  Mood: "מצב רוח",
  "Sky filter": "סינון לפי השמיים",
  "Any transiting planet": "כל כוכב בטרנזיט",
  "Aspect filter": "סינון לפי היבט",
  "Any aspect": "כל היבט",
  "Mood filter": "סינון לפי מצב רוח",
  "Any mood": "כל מצב רוח",
  "Tag filter": "סינון לפי תגית",
  "Any tag": "כל תגית",
  "{shown} of {total} notes match": "{shown} מתוך {total} רשומות תואמות",
  "(notes without a stored sky never match sky filters)":
    "(רשומות בלי שמיים שמורים אף פעם לא תואמות לסינון לפי השמיים)",
  "Note from {date} moved to the Trash.": "הרשומה מ־{date} הועברה לסל המחזור.",
  "Show this date's sky": "הצגת השמיים של התאריך הזה",
  "Open this day on the Transits tab": "פתיחת היום הזה בלשונית הטרנזיטים",
  "Cast the full chart for noon that day": "בניית המפה המלאה לצהרי אותו יום",
  Sky: "שמיים",
  "Deleting…": "מוחק…",
  "Confirm delete": "אישור מחיקה",
  "Edit note": "עריכת הרשומה",
  "Mood and tags": "מצב רוח ותגיות",
  "Mood: {mood}": "מצב רוח: {mood}",
  "Filter notes by this tag": "סינון הרשומות לפי התגית הזו",
  "Sky at this entry": "השמיים ברשומה הזו",
  "Saved against chart v{version} ({engine} {engineVersion}). The date button above shows the live recompute.":
    "נשמר מול גרסה {version} של המפה ({engine} {engineVersion}). כפתור התאריך שלמעלה מציג חישוב עדכני.",
  "No transiting planet was within orb of a natal placement.":
    "אף כוכב בטרנזיט לא היה באורב של מיקום לידתי.",
  Edited: "נערך",

  // InsightsView
  "No notes yet — Insights needs a journal to correlate. Write a few notes in the Notes view first.":
    "אין עדיין רשומות — לתובנות דרוש יומן כדי למצוא קשרים. כתבו קודם כמה רשומות בתצוגת הרשומות.",
  "Sampling the sky for every day your journal covers ({done} of {total} days)…":
    "דוגם את השמיים לכל יום שהיומן שלכם מכסה ({done} מתוך {total} ימים)…",
  "Sampling the sky for every day your journal covers…":
    "דוגם את השמיים לכל יום שהיומן שלכם מכסה…",
  "Keep journaling — patterns need at least {min} notes with a stored sky before differences from the baseline mean much (this tag has fewer).":
    "המשיכו לכתוב — דפוסים דורשים לפחות {min} רשומות עם שמיים שמורים לפני שלהבדלים מקו הבסיס יש משמעות של ממש (לתגית הזו יש פחות).",
  "Keep journaling — patterns need at least {min} notes with a stored sky before differences from the baseline mean much.":
    "המשיכו לכתוב — דפוסים דורשים לפחות {min} רשומות עם שמיים שמורים לפני שלהבדלים מקו הבסיס יש משמעות של ממש.",
  "Slice by tag": "פילוח לפי תגית",
  "All notes": "כל הרשומות",
  Highlights: "עיקרי הדברים",
  "Moon sign on note days": "מזל הירח בימי הרשומות",
  "Moon element": "יסוד הירח",
  "Moon phase": "מופע הירח",
  "Retrogrades in effect": "נסיגות פעילות",
  "{planet} retrograde": "{planet} בנסיגה",
  "Transits touching your chart": "טרנזיטים שנוגעים במפה שלכם",
  "No moods recorded yet — set a mood when adding a note to see how it moves with the sky.":
    "עדיין לא נרשמו מצבי רוח — בחרו מצב רוח כשאתם מוסיפים רשומה כדי לראות איך הוא נע עם השמיים.",
  "Average mood {average} of 5 across {count} rated notes ({moods}).":
    "מצב רוח ממוצע {average} מתוך 5 על פני {count} רשומות מדורגות ({moods}).",
  "By Moon element": "לפי יסוד הירח",
  "By Moon phase": "לפי מופע הירח",
  "Baseline: the sky at local noon of each of the {days} days from {from} to {to}, at the same orbs as the stored skies.":
    "קו בסיס: השמיים בצהריים המקומיים של כל אחד מ־{days} הימים מ־{from} עד {to}, באותם אורבים כמו בשמיים השמורים.",
  "{count} note without a stored sky is excluded from the sky distributions.|one":
    "{count} רשומה בלי שמיים שמורים אינה נכללת בהתפלגויות השמיים.",
  "{count} note without a stored sky is excluded from the sky distributions.|other":
    "{count} רשומות בלי שמיים שמורים אינן נכללות בהתפלגויות השמיים.",
  "Baseline aspects use the current chart; each note’s stored aspects used the chart version active when it was saved.":
    "ההיבטים בקו הבסיס משתמשים במפה הנוכחית; ההיבטים השמורים של כל רשומה השתמשו בגרסת המפה שהייתה פעילה כשהיא נשמרה.",
  "The span is still short — highlights appear once it covers at least a month.":
    "טווח הזמן עדיין קצר — עיקרי הדברים יופיעו כשהוא יכסה לפחות חודש.",
  "{entry} vs {baseline}": "{entry} לעומת {baseline}",
  "{count} note|one": "{count} רשומה",
  "{count} note|other": "{count} רשומות",

  // JournalTimeline + /journal page
  "No journal entries yet": "אין עדיין רשומות ביומן",
  "Notes live on each profile's Journal tab — every entry also remembers what was in the sky that day.":
    "הרשומות נמצאות בלשונית היומן של כל פרופיל — כל רשומה זוכרת גם מה היה בשמיים באותו יום.",
  "Open a profile": "פתיחת פרופיל",
  "Filter entries": "סינון רשומות",
  "Search notes and tags…": "חיפוש ברשומות ובתגיות…",
  "Search text": "טקסט לחיפוש",
  "All profiles": "כל הפרופילים",
  Tag: "תגית",
  "No entries match these filters.": "אין רשומות שתואמות לסינון הזה.",
  "{shown} of {total} entries": "{shown} מתוך {total} רשומות",
  "Load older entries": "טעינת רשומות ישנות יותר",
  "Could not load more.": "לא ניתן היה לטעון עוד.",
};
