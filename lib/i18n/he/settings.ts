/** Hebrew UI strings — settings area. Keys are the exact English source text
 *  passed to t(); see lib/i18n/translate.ts. */
export const settings: Record<string, string> = {
  // SettingsPanel
  Theme: "ערכת נושא",
  "Color theme": "ערכת צבעים",
  Dark: "כהה",
  Light: "בהירה",
  "Auto (follow the system)": "אוטומטי (לפי המערכת)",
  Language: "שפה",
  "AI interpretations": "פרשנויות AI",
  "Aspect orbs": "אורבים של היבטים",
  "Home location": "מיקום הבית",
  "Used for planetary hours on the Today strip, the electional day picker, and candle-lighting times. Birth cities are never assumed.":
    "משמש לשעות הפלנטריות ברצועת „היום”, לבורר הימים האלקטיביים ולזמני הדלקת נרות. עיר הלידה אף פעם אינה נלקחת כברירת מחדל.",
  "No home location set.": "לא הוגדר מיקום בית.",
  Change: "שינוי",
  "Set location": "הגדרת מיקום",
  "Jewish calendar": "לוח שנה עברי",
  "Israel and the Diaspora keep different holiday schedules (one day of Yom Tov or two) and, for part of most years, read different weekly parashiot. Candle-lighting and havdalah times use the home location.":
    "בארץ ובחוץ לארץ נוהגים בלוחות חגים שונים (יום טוב אחד או שניים), ובחלק מרוב השנים גם קוראים פרשות שבוע שונות. זמני הדלקת הנרות וההבדלה מחושבים לפי מיקום הבית.",
  "Holiday schedule": "לוח החגים",
  "Auto (follow the home location)": "אוטומטי (לפי מיקום הבית)",
  Israel: "ארץ ישראל",
  Diaspora: "חוץ לארץ",
  "Currently: {schedule}.": "כרגע: {schedule}.",
  "Chart wheel": "גלגל המפה",
  "Show points (nodes, Lilith, Fortune)": "הצגת נקודות (צמתים, לילית, חלק המזל)",
  "Node:": "צומת:",
  True: "אמיתי",
  Mean: "ממוצע",
  "Show minor aspects when available": "הצגת היבטים משניים כשהם זמינים",
  "Default chart view:": "תצוגת מפה כברירת מחדל:",
  Wheel: "גלגל",
  Table: "טבלה",
  "House system for new profiles:": "שיטת בתים לפרופילים חדשים:",
  "The house system is otherwise a per-profile choice: the wizard starts from this default, and a profile’s Details tab can switch it later (which recomputes a new chart version).":
    "מעבר לכך, שיטת הבתים נבחרת לכל פרופיל בנפרד: אשף היצירה מתחיל מברירת המחדל הזו, ואפשר להחליף אותה בהמשך בלשונית „פרטים” של הפרופיל (מה שמחשב גרסת מפה חדשה).",
  Notifications: "התראות",
  "Your data": "הנתונים שלך",
  Trash: "סל המחזור",
  "Preferences are stored in this browser only — use “Export settings” above to carry them to another device.":
    "ההעדפות נשמרות בדפדפן הזה בלבד — השתמשו ב„ייצוא הגדרות” למעלה כדי להעביר אותן למכשיר אחר.",

  // LanguagePanel
  English: "אנגלית",
  Hebrew: "עברית",
  "Couldn’t save the language.": "לא ניתן היה לשמור את השפה.",
  "AI readings, forecasts and chat are written in this language. Text already generated in another language stays available when you switch back.":
    "פרשנויות AI, תחזיות וצ׳אט נכתבים בשפה הזו. טקסט שכבר נוצר בשפה אחרת יישאר זמין כשתחזרו אליה.",

  // AiSettingsPanel
  "Couldn't load the AI settings.": "לא ניתן היה לטעון את הגדרות ה־AI.",
  "Couldn't save — check the model name.": "השמירה נכשלה — בדקו את שם המודל.",
  "Saved.": "נשמר.",
  "Removing the key…": "מסיר את המפתח…",
  "Couldn't remove the key.": "לא ניתן היה להסיר את המפתח.",
  "Key removed.": "המפתח הוסר.",
  "Testing the connection…": "בודק את החיבור…",
  "Connected — {model} answered.": "מחובר — {model} ענה.",
  "The test request failed.": "בקשת הבדיקה נכשלה.",
  "Readings, forecasts and chat are written by the provider you choose here, using your own API key. Without one, everything else in the app still works.":
    "פרשנויות, תחזיות וצ׳אט נכתבים על ידי הספק שתבחרו כאן, עם מפתח ה־API שלכם. גם בלעדיו, כל שאר האפליקציה ממשיכה לעבוד.",
  "AI provider": "ספק AI",
  Off: "כבוי",
  Model: "מודל",
  "API key": "מפתח API",
  "— saved (ends in {hint}); leave blank to keep it": "— נשמר (מסתיים ב־{hint}); השאירו ריק כדי לשמור אותו",
  "— saved; leave blank to keep it": "— נשמר; השאירו ריק כדי לשמור אותו",
  Hide: "הסתרה",
  Show: "הצגה",
  "Test connection": "בדיקת חיבור",
  "Remove saved key": "הסרת המפתח השמור",
  "The key is stored only on this device and is never included in exports. In the Android app it is encrypted and left out of the phone’s cloud backup. Personal readings send the profile’s birth data, chart and life events to the chosen provider.":
    "המפתח נשמר רק במכשיר הזה ולעולם אינו נכלל בייצוא. באפליקציית האנדרואיד הוא מוצפן ואינו נכלל בגיבוי הענן של הטלפון. פרשנויות אישיות שולחות לספק שנבחר את נתוני הלידה, המפה ואירועי החיים של הפרופיל.",

  // OrbSettingsControl
  "Aspect & orb settings": "הגדרות היבטים ואורבים",
  custom: "מותאם",
  "Luminary orb": "אורב למאורות",
  "Max orb in degrees when the Sun or Moon is involved": "אורב מרבי במעלות כשהשמש או הירח מעורבים",
  "Planet orb": "אורב לכוכבי לכת",
  "Max orb in degrees for other pairs": "אורב מרבי במעלות לשאר הזוגות",
  "Minor-aspect orb": "אורב להיבטים משניים",
  "Max orb in degrees for minor aspects": "אורב מרבי במעלות להיבטים משניים",
  "Include minor aspects (quincunx, semisextile, semisquare, sesquiquadrate, quintile)":
    "לכלול היבטים משניים (קווינקונקס, חצי סקסטייל, חצי ריבוע, ריבוע וחצי, קווינטייל)",
  "Reset to defaults": "איפוס לברירות המחדל",
  "Applies to live reads (transits, progressed aspects, the Today strip) in this browser only. Stored AI forecasts keep the default orbs so their cached text stays consistent with the sky summary that produced it. Minor aspects have no authored prose — they list positions and orbs only.":
    "חל על חישובים חיים (טרנזיטים, היבטים מתקדמים, רצועת „היום”) בדפדפן הזה בלבד. תחזיות AI שמורות נשארות עם האורבים של ברירת המחדל, כדי שהטקסט השמור יתאים לסיכום השמיים שממנו נוצר. להיבטים משניים אין טקסט כתוב — מוצגים רק מיקומים ואורבים.",

  // HomeLocationPicker
  "Search home city": "חיפוש עיר מגורים",
  "Can’t find your city? Enter coordinates": "לא מוצאים את העיר? הזינו קואורדינטות",

  // NotificationsPanel
  "This browser doesn’t support notifications.": "הדפדפן הזה אינו תומך בהתראות.",
  "Notify me about exact transits in the next 24 hours": "להתריע לי על טרנזיטים מדויקים ב־24 השעות הקרובות",
  "Notifications are blocked for this site — allow them in the browser settings, then come back here.":
    "ההתראות חסומות לאתר הזה — אפשרו אותן בהגדרות הדפדפן וחזרו לכאן.",
  "Charts to notify about": "מפות שעליהן להתריע",
  "No charts picked — the primary chart (or, with none marked, the first chart) is notified by default.":
    "לא נבחרו מפות — כברירת מחדל מתקבלות התראות על המפה הראשית (או, אם לא סומנה כזו, על המפה הראשונה).",
  "At least one chart stays picked while notifications are on — to stop them, switch notifications off above.":
    "כל עוד ההתראות פעילות, לפחות מפה אחת נשארת מסומנת — כדי להפסיק אותן, כבו את ההתראות למעלה.",
  "Fully local: the app scans the coming day’s transits from its own engine when you open it (and periodically in the background where the browser allows). Nothing is sent anywhere, and the Moon’s fast transits are left out so the volume stays civil.":
    "מקומי לגמרי: האפליקציה סורקת את הטרנזיטים של היום הקרוב במנוע שלה בכל פעם שפותחים אותה (ומדי פעם ברקע, כשהדפדפן מאפשר). שום דבר לא נשלח לשום מקום, והטרנזיטים המהירים של הירח מושמטים כדי שכמות ההתראות תישאר סבירה.",

  // DataPanel
  "Export failed — is the server running?": "הייצוא נכשל — האם השרת פועל?",
  "That file isn't valid JSON.": "הקובץ הזה אינו JSON תקין.",
  "Settings applied — reload the page to see every change.": "ההגדרות הוחלו — טענו מחדש את הדף כדי לראות את כל השינויים.",
  "That doesn't look like an AstralSync settings file.": "זה לא נראה כמו קובץ הגדרות של AstralSync.",
  "Exporting…": "מייצא…",
  "Export all profiles": "ייצוא כל הפרופילים",
  "include this browser’s settings": "כולל ההגדרות של הדפדפן הזה",
  "Every profile with all its chart versions, readings, journal notes (with their mood, tags and pinned sky) and life events, plus your saved relationships and the AI text you paid for: cached forecasts, synastry readings, and discarded readings still in the Trash.":
    "כל פרופיל עם כל גרסאות המפה, הפרשנויות, רשומות היומן (כולל מצב רוח, תגיות ושמיים מוצמדים) ואירועי החיים שלו, וגם הקשרים השמורים שלכם וטקסט ה־AI ששילמתם עליו: תחזיות שמורות, פרשנויות סינסטרי ופרשנויות שנמחקו ועדיין נמצאות בסל המחזור.",
  "Last backup from this browser: {date}.": "הגיבוי האחרון מהדפדפן הזה: {date}.",
  "No backup from this browser yet.": "עדיין לא בוצע גיבוי מהדפדפן הזה.",
  "Remind me on the home page": "להזכיר לי בדף הבית",
  never: "אף פעם",
  "every {count} day|one": "כל {count} יום",
  "every {count} day|other": "כל {count} ימים",
  "Restore a profile or a whole export:": "שחזור פרופיל או ייצוא מלא:",
  "Export settings only": "ייצוא הגדרות בלבד",
  "Import settings": "ייבוא הגדרות",
  "Every profile export holds every chart version, reading and note — nothing held back. Settings (theme, orbs, home location, chart preferences) live in this browser only and travel through these files.":
    "כל ייצוא של פרופיל כולל את כל גרסאות המפה, הפרשנויות והרשומות — בלי לחסוך דבר. ההגדרות (ערכת נושא, אורבים, מיקום הבית, העדפות מפה) נשמרות בדפדפן הזה בלבד ועוברות באמצעות הקבצים האלה.",

  // BackupReminder
  "Backup reminder": "תזכורת גיבוי",
  "Your last backup from this browser was {count} day ago.|one": "הגיבוי האחרון מהדפדפן הזה היה לפני {count} יום.",
  "Your last backup from this browser was {count} day ago.|other": "הגיבוי האחרון מהדפדפן הזה היה לפני {count} ימים.",
  "Your charts, notes and readings have not been backed up from this browser yet.":
    "המפות, הרשומות והפרשנויות שלכם עדיין לא גובו מהדפדפן הזה.",
  "One file holds everything.": "קובץ אחד מכיל הכול.",
  "Back up now": "גיבוי עכשיו",
  Tomorrow: "מחר",

  // TrashPanel
  "AI reading": "פרשנות AI",
  "Mazal AI reading": "פרשנות AI של המזל",
  "Life Story reading": "פרשנות סיפור החיים",
  reading: "פרשנות",
  "Could not reach the server.": "לא ניתן היה להתחבר לשרת.",
  "That profile has reached the life-event limit — delete an event there first to restore this one.":
    "הפרופיל הזה הגיע למגבלת אירועי החיים — מחקו שם אירוע קודם כדי לשחזר את זה.",
  "A new reading has been generated for that chart version since — discard it first to restore this one.":
    "מאז נוצרה פרשנות חדשה לגרסת המפה הזו — מחקו אותה קודם כדי לשחזר את זו.",
  "That didn't work — try again.": "זה לא הצליח — נסו שוב.",
  "Could not empty the Trash.": "לא ניתן היה לרוקן את סל המחזור.",
  "Loading the Trash…": "טוען את סל המחזור…",
  "Could not load the Trash.": "לא ניתן היה לטעון את סל המחזור.",
  "The Trash is empty. Deleted profiles, notes, life events and discarded AI readings wait here until you restore them or delete them for good.":
    "סל המחזור ריק. פרופילים, רשומות, אירועי חיים ופרשנויות AI שנמחקו ממתינים כאן עד שתשחזרו אותם או תמחקו אותם לצמיתות.",
  Restore: "שחזור",
  "Delete forever": "מחיקה לצמיתות",
  "· born {date} · deleted {when}": "· נולד/ה {date} · נמחק {when}",
  "Journal notes": "רשומות יומן",
  "· deleted {when}": "· נמחק {when}",
  "Discarded AI readings": "פרשנויות AI שנמחקו",
  "· discarded {when}": "· נמחק {when}",
  "Delete the {count} item forever?|one": "למחוק לצמיתות {count} פריט?",
  "Delete the {count} item forever?|other": "למחוק את כל {count} הפריטים לצמיתות?",
  "Emptying…": "מרוקן…",
  "Empty trash": "ריקון סל המחזור",

  // --- NotificationsPanel: the Android app's morning summary ---
  "Send me a morning summary of the day’s exact transits":
    "שלחו לי בבוקר סיכום של הטרנזיטים המדויקים של היום",
  "Send it at": "שעת השליחה",
  "Notifications are switched off for AstralSync — allow them in the phone’s settings, then come back here.":
    "ההתראות של AstralSync כבויות — אפשרו אותן בהגדרות הטלפון, ואז חזרו לכאן.",
  "Planned on this phone: each time you open the app it schedules a summary for every day in the next two weeks that has an exact transit, and they arrive with the app closed. Nothing is sent anywhere, and the Moon’s fast transits are left out so the volume stays civil.":
    "מתוכנן בטלפון הזה: בכל פתיחה של האפליקציה היא מתזמנת סיכום לכל יום בשבועיים הקרובים שיש בו טרנזיט מדויק, והסיכומים מגיעים גם כשהאפליקציה סגורה. דבר לא נשלח לשום מקום, והטרנזיטים המהירים של הירח נשארים בחוץ כדי שהכמות תישאר סבירה.",

  // --- ZodiacPanel ---
  "Zodiac": "גלגל המזלות",
  "Ayanamsa": "איאנמשה",
  "Tropical — counted from the spring equinox": "טרופי — נספר מנקודת השוויון האביבית",
  "Sidereal — counted from the stars": "סידרי — נספר מן הכוכבים",
  "Couldn’t save the zodiac.": "לא ניתן היה לשמור את גלגל המזלות.",
  "The sidereal zodiac moves every position back by the ayanamsa — about 24° today — and adds the nakshatras. It applies to a profile’s Chart and Reading and to the AI reading; transits, cycles, forecasts and the calendar stay tropical and say so.":
    "גלגל המזלות הסידרי מסיט כל מיקום לאחור בשיעור האיאנמשה — כ־24° כיום — ומוסיף את הנקשטרות. הוא חל על המפה ועל הקריאה של פרופיל ועל קריאת הבינה המלאכותית; טרנזיטים, מחזורים, תחזיות ולוח השנה נשארים טרופיים, והדבר מצוין בהם.",

  // --- UsagePanel ---
  "AI usage": "שימוש בבינה מלאכותית",
  "Nothing was generated in this month.": "בחודש הזה לא נוצר דבר.",
  "Feature": "תכונה",
  "Calls": "קריאות",
  "Tokens in": "טוקנים נכנסים",
  "Tokens out": "טוקנים יוצאים",
  "Est. cost": "עלות משוערת",
  "Total": "סך הכול",
  "Prices (US dollars per million tokens)": "מחירים (דולר ארה״ב למיליון טוקנים)",
  "Out": "פלט",
  "Save prices": "שמירת מחירים",
  "Reset the usage count": "איפוס ספירת השימוש",
  "Prices saved.": "המחירים נשמרו.",
  "Couldn’t save — try again.": "השמירה נכשלה — נסו שוב.",
  "Counted by the app from each reply, and kept only here. The cost is an estimate: built-in prices are as of {date}, a model without a price shows “—” (a “+” after the total means some rows are not priced), and your provider’s invoice is the real figure.":
    "נספר בידי האפליקציה מתוך כל תשובה, ונשמר רק כאן. העלות היא הערכה: המחירים המובנים נכונים ל־{date}, מודל בלי מחיר מוצג כ„—” („+” אחרי הסכום פירושו שחלק מהשורות לא תומחרו), והחשבונית של הספק היא המספר האמיתי.",
  "Natal reading": "קריאת מפת הלידה",
  "Reading chat": "שיחה על הקריאה",
  "Forecasts": "תחזיות",
  "Mazal reading": "קריאת מזל",
  "Life story": "סיפור חיים",
  "Synastry reading": "קריאת סינסטריה",

  // --- AiSettingsPanel: custom and local providers ---
  "OpenAI-compatible server": "שרת תואם OpenAI",
  "Ollama (local)": "Ollama (מקומי)",
  "Server address": "כתובת השרת",
  "API key (if the server needs one)": "מפתח API (אם השרת דורש)",
  "Couldn't save — check the model name and the server address.":
    "השמירה נכשלה — בדקו את שם המודל ואת כתובת השרת.",

  "Version {version}": "גרסה {version}",
};
