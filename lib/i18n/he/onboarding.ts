/** Hebrew UI strings — onboarding area. Keys are the exact English source text
 *  passed to t(); see lib/i18n/translate.ts. */
export const onboarding: Record<string, string> = {
  // app/onboarding/page.tsx
  "A few questions, one calculation, stored forever.": "כמה שאלות, חישוב אחד, נשמר לתמיד.",

  // OnboardingWizard — steps
  Time: "שעה",
  Birthplace: "מקום לידה",
  "Time zone": "אזור זמן",
  Name: "שם",
  Review: "סיכום",
  "Onboarding steps": "שלבי ההרשמה",

  // OnboardingWizard — validation and submit errors
  "Enter a valid birth date (YYYY-MM-DD).": "הזינו תאריך לידה תקין (YYYY-MM-DD).",
  "Enter the birth time as HH:MM (24-hour).": "הזינו את שעת הלידה בתבנית HH:MM (שעון 24 שעות).",
  "Select the birth city.": "בחרו את עיר הלידה.",
  "Set the override offset, or turn the override off.": "הגדירו את ההפרש הידני, או בטלו את העקיפה.",
  "Enter a display name for this profile.": "הזינו שם תצוגה לפרופיל הזה.",
  "The Hebrew name must contain Hebrew letters.": "השם העברי חייב להכיל אותיות עבריות.",
  "Hebrew appears in both name fields — keep it in the Hebrew name field only.":
    "עברית מופיעה בשני שדות השם — השאירו אותה רק בשדה השם העברי.",
  "Request failed — is the server running?": "הבקשה נכשלה — האם השרת פועל?",
  "That city no longer exists in the local dataset — pick again.": "העיר הזו כבר לא קיימת במאגר המקומי — בחרו שוב.",
  "This profile was edited elsewhere at the same time. Reload the page and try again.":
    "הפרופיל הזה נערך במקום אחר באותו זמן. טענו מחדש את הדף ונסו שוב.",
  "Invalid input.": "קלט לא תקין.",
  "Something went wrong saving the profile.": "משהו השתבש בשמירת הפרופיל.",

  // OnboardingWizard — steps' content
  "When were you born?": "מתי נולדתם?",
  "Birth date": "תאריך לידה",
  "What time?": "באיזו שעה?",
  "Birth time certainty": "ודאות שעת הלידה",
  "Birth time (24-hour)": "שעת לידה (24 שעות)",
  "Time-sensitive placements (Ascendant, houses, a Moon near a sign boundary) will be marked as uncertain.":
    "מיקומים שתלויים בשעה (האופק העולה, הבתים, ירח שקרוב לגבול בין מזלות) יסומנו כלא ודאיים.",
  "No problem — you’ll get a solar chart: planets in signs and the aspects between them. The Ascendant, the twelve houses, and exact Moon degrees depend on the time of day, so they’ll be left out rather than guessed.":
    "אין בעיה — תקבלו מפה סולארית: כוכבי הלכת במזלות וההיבטים ביניהם. האופק העולה, שנים־עשר הבתים והמעלה המדויקת של הירח תלויים בשעה ביום, ולכן הם יושמטו במקום שננחש אותם.",
  "Where were you born?": "איפה נולדתם?",
  "Check the UTC offset": "בדיקת ההפרש מ־UTC",
  "Who is this chart for?": "בשביל מי המפה הזו?",
  "Display name": "שם תצוגה",
  "e.g. Mom, Daniel, D.": "למשל אמא, דניאל, ד׳",
  "Full birth name": "שם לידה מלא",
  optional: "רשות",
  "Name exactly as on the birth certificate": "השם בדיוק כפי שהוא מופיע בתעודת הלידה",
  "Why we ask: the full birth name is only used to calculate the Destiny/Expression and Soul Urge numbers, and is stored only in your local database. If you later generate an AI reading with an external provider, the name’s letter-value derivation is part of the prompt sent to it (with a local model, nothing leaves this machine). You can skip it — the Life Path number comes from the birth date alone.":
    "למה אנחנו שואלים: שם הלידה המלא משמש רק לחישוב מספר הגורל/הביטוי ומספר דחף הנשמה, והוא נשמר רק במסד הנתונים המקומי שלכם. אם תפיקו בהמשך פרשנות AI אצל ספק חיצוני, פירוט ערכי האותיות של השם יהיה חלק מההנחיה שנשלחת אליו (עם מודל מקומי, שום דבר לא יוצא מהמחשב הזה). אפשר לדלג — מספר נתיב החיים מחושב מתאריך הלידה בלבד.",
  "Hebrew name": "שם עברי",
  "Why we ask: the Hebrew name is used natively for the gematria Destiny number (standard letter values, final forms handled) and the mispar-katan name reading on the Mazal tab. It can accompany the Latin name — you get both systems. Soul Urge is not offered for unvocalized Hebrew. Like the birth name, its gematria derivation is included in AI-reading prompts if you use an external provider.":
    "למה אנחנו שואלים: השם העברי משמש כמו שהוא למספר הגורל בגימטריה (ערכי אותיות רגילים, כולל אותיות סופיות) ולקריאת השם במספר קטן בלשונית „מזל”. אפשר למלא אותו לצד השם הלועזי — ותקבלו את שתי השיטות. מספר דחף הנשמה אינו מוצע לעברית ללא ניקוד. כמו שם הלידה, פירוט הגימטריה שלו נכלל בהנחיות לפרשנות AI אם אתם משתמשים בספק חיצוני.",
  "Hebrew detected in the birth-name field — it will be used as the Hebrew name (gematria). Add a Latin name above as well if you also want Pythagorean numerology.":
    "זוהתה עברית בשדה שם הלידה — היא תשמש כשם העברי (גימטריה). הוסיפו למעלה גם שם באותיות לטיניות אם אתם רוצים גם נומרולוגיה פיתגוראית.",
  "This name has no Latin or Hebrew letters. Pythagorean numerology works on Latin letters, so add a Latin transliteration below — or leave it empty to skip the name numbers.":
    "בשם הזה אין אותיות לטיניות או עבריות. נומרולוגיה פיתגוראית עובדת על אותיות לטיניות, לכן הוסיפו תעתיק לטיני למטה — או השאירו ריק כדי לדלג על מספרי השם.",
  "Latin transliteration": "תעתיק לטיני",
  "e.g. Ivan Petrov": "למשל Ivan Petrov",

  // OnboardingWizard — review
  "Birth time": "שעת לידה",
  "Unknown — solar chart": "לא ידועה — מפה סולארית",
  "UTC offset": "הפרש מ־UTC",
  "{offset} (manual override)": "{offset} (עקיפה ידנית)",
  "resolved automatically": "נקבע אוטומטית",
  "Birth name": "שם לידה",
  "not provided": "לא צוין",
  Pythagorean: "פיתגוראי",
  gematria: "גימטריה",
  "House system": "שיטת בתים",
  "Placidus falls back to Whole Sign at extreme latitudes. The default for new profiles is set in Settings; a profile can switch later from its Details tab.":
    "בקווי רוחב קיצוניים פלאסידוס עובר לשיטת המזל השלם. ברירת המחדל לפרופילים חדשים נקבעת בהגדרות; אפשר להחליף אותה בהמשך בלשונית „פרטים” של הפרופיל.",
  "Changing birth data creates a new chart version — earlier versions stay readable in the history.":
    "שינוי נתוני הלידה יוצר גרסת מפה חדשה — הגרסאות הקודמות נשארות זמינות בהיסטוריה.",
  "Computing chart…": "מחשב את המפה…",
  "Save changes": "שמירת השינויים",
  "Create chart": "יצירת המפה",

  // CitySearch
  "Birthplace:": "מקום לידה:",
  "Back to city search": "חזרה לחיפוש עיר",
  "Search for a city (min. 2 letters)…": "חיפוש עיר (לפחות 2 אותיות)…",
  "Search birth city": "חיפוש עיר לידה",
  "Searching…": "מחפש…",
  "No matching city. The offline dataset covers cities with 15,000+ inhabitants — try the nearest larger town, or enter coordinates below.":
    "לא נמצאה עיר מתאימה. המאגר המקומי כולל ערים עם 15,000 תושבים ומעלה — נסו את העיר הגדולה הקרובה, או הזינו קואורדינטות למטה.",
  "Can’t find your birthplace? Enter coordinates": "לא מוצאים את מקום הלידה? הזינו קואורדינטות",

  // ManualLocation
  "Latitude (−90 to 90, north positive)": "קו רוחב (‎−90 עד 90, צפון חיובי)",
  "Longitude (−180 to 180, east positive)": "קו אורך (‎−180 עד 180, מזרח חיובי)",
  "e.g. {value}": "למשל {value}",
  "Suggesting from coordinates…": "מציע לפי הקואורדינטות…",
  "Enter coordinates or pick a zone": "הזינו קואורדינטות או בחרו אזור",
  "These coordinates fall outside every timezone region (open ocean?) — pick the zone that applied at the birthplace.":
    "הקואורדינטות האלה נמצאות מחוץ לכל אזור זמן (לב ים?) — בחרו את האזור שהיה נהוג במקום הלידה.",
  "Tip: an online map shows coordinates for any village — copy them here. The timezone is suggested automatically and rarely needs changing.":
    "טיפ: כל מפה מקוונת מציגה קואורדינטות של כל כפר — העתיקו אותן לכאן. אזור הזמן מוצע אוטומטית ולעיתים רחוקות צריך לשנות אותו.",
  "Custom location ({lat}°, {lng}°)": "מיקום מותאם ({lat}°, {lng}°)",
  "Use this location": "שימוש במיקום הזה",

  // OffsetReview
  "Time zone for the birthplace:": "אזור הזמן של מקום הלידה:",
  "offset shown for local noon (unknown birth time)": "ההפרש מוצג לשעה 12:00 בצהריים (שעת לידה לא ידועה)",
  "Could not resolve the offset automatically — you can set it manually below, or continue and let the server resolve it on save.":
    "לא ניתן היה לקבוע את ההפרש אוטומטית — אפשר להגדיר אותו ידנית למטה, או להמשיך ולתת לשרת לקבוע אותו בשמירה.",
  "Resolving offset…": "קובע את ההפרש…",
  "Resolved UTC offset:": "ההפרש מ־UTC שנקבע:",
  "Override the offset manually": "עקיפה ידנית של ההפרש",
  Hours: "שעות",
  Minutes: "דקות",
};
