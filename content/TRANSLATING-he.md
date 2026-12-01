# Translating the library into Hebrew

`content/he/` mirrors `content/en/` key for key: the Hebrew translation of
`content/en/<category>/<file>.md` is `content/he/<category>/<file>.md`, with
the same `key`. A reader whose interface is Hebrew gets the Hebrew entry
where it exists and the English one where it does not
(`loadLocalizedIndex` in `lib/content.ts`), so entries can land one at a
time. `lib/content.lint.test.ts` checks every translation against its
English original.

(The Mazal categories — `mazal_month`, `day_planet`, `hour_planet`,
`sefer_yetzirah`, `hebrew_date_gematria`, `name_gematria` — are written in
Hebrew only and are not translations; see the README's Hebrew authoring
notes.)

## Rules

1. **Translate the meaning, in natural modern Hebrew.** Not word for word.
   Keep the concrete images and the dry humour; replace an idiom that does
   not travel with a Hebrew one that does the same job. No English words,
   no niqqud.
2. **Second person plural**: אתם, שלכם, אתכם; imperatives in the plural
   (נסו, בחרו, אמרו). It is the interface's own voice and is not gendered
   the way the singular is. Never את/אתה.
3. **Same shape as the English entry.** The same number of paragraphs and
   list blocks, in the same order; the same number of list items; bold and
   italics on the corresponding words. Do not add, drop or merge
   sentences. The lint requires an identical paragraph count and a word
   count between 55% and 125% of the English (Hebrew naturally runs
   shorter).
4. **Frontmatter.** `key:` exactly as in English. `title:` in Hebrew,
   following the patterns below. `essence:` is translated if and only if
   the English entry has one — as a plain noun phrase that reads after a
   colon ("…וזה מתבטא כך: <essence>"), lowercase in spirit: no opening
   capital-style flourish, no final full stop.
5. **Typography.** Keep the em dash (—). Use the maqaf in "ה־7". Plain
   double quotes for quoted speech. Digits for numbers.
6. **Files** are UTF-8 without a BOM and end with a newline.

## Terms

Use the interface's terms (`lib/i18n/he/common.ts`) so a word reads the
same in a reading as on the chart.

| English | Hebrew |
| --- | --- |
| Aries … Pisces | טלה, שור, תאומים, סרטן, אריה, בתולה, מאזניים, עקרב, קשת, גדי, דלי, דגים |
| Sun, Moon | שמש, ירח |
| Mercury, Venus, Mars | מרקורי, ונוס, מאדים |
| Jupiter, Saturn | צדק, שבתאי |
| Uranus, Neptune, Pluto | אורנוס, נפטון, פלוטו |
| Ascendant / rising | אופק עולה |
| Midheaven | רום שמיים |
| aspect | היבט |
| conjunction, sextile, square, trine, opposition | צמידות, סקסטייל, ריבוע, טריגון, אופוזיציה |
| North Node, South Node | הצומת הצפוני, הצומת הדרומי |
| Lilith | לילית |
| Part of Fortune, Part of Spirit | חלק המזל, חלק הרוח |
| chart, birth chart | מפה, מפת לידה |
| sign | מזל |
| house | בית |
| element; fire, earth, air, water | יסוד; אש, אדמה, אוויר, מים |
| modality; cardinal, fixed, mutable | איכות; קרדינלי, קבוע, משתנה |
| domicile, exaltation, detriment, fall | שליטה (בביתו), רוממות, גלות, נפילה |
| Descendant, IC | האופק היורד, תחתית השמיים |
| retrograde | נסיגה (בנסיגה) |
| transit; transiting Saturn | טרנזיט; שבתאי בטרנזיט (the interface's word) |
| natal Sun (in a transit entry) | השמש במפת הלידה, השמש הלידתית |
| a planet's return (Saturn return) | החזרה (החזרת שבתאי) |
| station; stations retrograde / direct | תחנה; מתחיל נסיגה / חוזר לתנועה ישירה |
| ruler | שליט |
| generation, cohort | דור |
| Life Path | שביל החיים |
| master number | מספר מאסטר |
| friction (the entry's "friction point") | חיכוך |
| triplicity; triplicity lord | שלישות; שליט השלישות |
| day lord, night lord, participating lord | שליט היום, שליט הלילה, השליט המשתתף |
| day chart, night chart | מפת יום, מפת לילה |
| term (bound); in its own term | גבול; בגבול שלו |
| face; in its own face | פנים; בפנים שלו |
| decan | דקאן |
| peregrine | נודד |
| fixed star | כוכב שבת |
| constellation | קבוצת כוכבים |
| Ptolemy | תלמי |

## Title patterns

| Category | English title | Hebrew title |
| --- | --- | --- |
| `planet_in_sign` | Sun in Aries | שמש בטלה |
| `point_in_sign` | North Node in Aries | הצומת הצפוני בטלה |
| `ascendant_sign` | (as in English) | אופק עולה בטלה |
| `mc_sign` | (as in English) | רום שמיים בטלה |
| `planet_in_house` | Mars in the 7th House | מאדים בבית ה־7 |
| `aspect` | Sun square Moon | שמש בריבוע לירח |
| `angle_aspect` | Venus trine Midheaven | ונוס בטריגון לרום השמיים |
| `angle_aspect` | Mars square Ascendant | מאדים בריבוע לאופק העולה |
| `element_dominance` | Fire Dominant | דומיננטיות של אש |
| `modality_dominance` | Cardinal Dominant | דומיננטיות קרדינלית |
| `life_path` | Life Path 7 | שביל החיים 7 |
| `transit_aspect` | Transiting Saturn square natal Sun | שבתאי בטרנזיט בריבוע לשמש במפת הלידה |
| `transit_angle_aspect` | Transiting Saturn square natal Ascendant | שבתאי בטרנזיט בריבוע לאופק העולה במפת הלידה |
| `dignity` | Sun in its triplicity | שמש בשלישות |
| `dignity` | Mercury in its own term | מרקורי בגבול שלו |
| `dignity` | Mars in its own face | מאדים בפנים שלו |
| `dignity` | Venus peregrine | ונוס נודדת |
| `decan` | First / Second / Third decan of Aries | הדקאן הראשון / השני / השלישי של טלה |
| `fixed_star` | Regulus — the Lion's heart | רגולוס — לב האריה |

The Sun and Venus are feminine in Hebrew (שמש נודדת, ונוס בגבול שלה); the
Moon, Mercury, Mars, Jupiter and Saturn are masculine. A star's name is
written as the interface writes it — the list is in `lib/i18n/he/chart.ts`
("Regulus": "רגולוס", "Polaris": "כוכב הצפון", …).

In aspect titles the aspect takes ב and the second body takes ל:
בצמידות ל…, בסקסטייל ל…, בריבוע ל…, בטריגון ל…, באופוזיציה ל….

## Transit entries

A transit entry describes a stretch of time, not a trait, and says how
long it lasts — "for a few hours" (the Moon), "for a few days" (Sun,
Mercury, Venus), "a week or two" (Mars), "for several months, with a
retrograde revisit" (the slow planets). Keep the duration exactly as the
English gives it, and keep the tense: this is happening now ("בשעות
הקרובות", "במשך כמה חודשים", "בתקופה הזאת"). An entry where a planet meets
its own natal position is that planet's return (החזרת שבתאי) and keeps the
ages the English names.

## Reference translations

`planet_in_sign/sun-aries.md`, `planet_in_sign/moon-cancer.md` and
`element_dominance/fire.md` were translated first and set the voice;
`transit_aspect/saturn-sun-square.md` does the same for the transit
entries.
