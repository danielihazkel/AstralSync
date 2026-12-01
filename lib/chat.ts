import {
  HEBREW_OUTPUT_INSTRUCTION,
  renderPersonalSections,
  type ChatMessage,
  type OutputLanguage,
  type PersonalContext,
} from "./llm";
import { renderChartData, renderEventLords, renderMazalData } from "./promptData";
import type { EventLords } from "./eventLords";
import type {
  StoredHebrewGematria,
  StoredMazal,
  WheelChart,
} from "./view-types";

/**
 * The ephemeral "ask about your chart" chat (PRD §5 extension). Nothing is
 * ever persisted — history lives in the client and rides along with each
 * request, bounded server-side so a hostile client can't inflate prompts.
 * The personal-data policy of the reading prompts carries over verbatim
 * (lib/promptData.ts header): the system prompt is composed from the
 * promptData renderers — including the person's birth data, numerology,
 * and recorded life events — plus the stored reading text.
 */

/** Max user turns per conversation — the 9th question is rejected. */
export const CHAT_MAX_TURNS = 8;
/** Max characters per history message after server-side clamping. */
export const CHAT_MAX_MESSAGE_CHARS = 1_000;
/** Abuse backstop: questions per profile per rolling hour, enforced
 *  server-side (the turn cap above lives in client-held history and resets
 *  with it). Three full conversations an hour is generous for real use. */
export const CHAT_HOURLY_LIMIT = 3 * CHAT_MAX_TURNS;
export const CHAT_LIMIT_WINDOW_MS = 60 * 60 * 1000;

/**
 * What is going on in the sky and in the person's time-lord periods on the
 * day of the conversation — so "what is this month about?" can be answered
 * from data instead of declined. Assembled by the chat route from the same
 * helpers the Transits tab and the life-event skies use.
 */
export interface ChatTiming {
  /** The civil date of the conversation, YYYY-MM-DD. */
  date: string;
  /** The day's transits to the natal chart, tightest first. */
  transits: Array<{ a: string; b: string; type: string; orb: number }>;
  /** The sign the transiting Moon is in. */
  moonSign: string | null;
  /** Profection year, firdaria and releasing; null on a solar chart. */
  lords: EventLords | null;
}

/** How many of the day's transits the chat is told about. */
export const CHAT_TIMING_TRANSITS = 8;

const capWord = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The timing block as prompt text. Transits are angles between bodies and
 *  hold in any zodiac; the signs named by the time-lord line are tropical. */
export function renderChatTiming(timing: ChatTiming): string {
  const lines: string[] = [`Date: ${timing.date}.`];
  if (timing.moonSign) lines.push(`Transiting Moon in ${capWord(timing.moonSign)}.`);
  if (timing.transits.length > 0) {
    lines.push("Transits to the natal chart today (transiting planet first, orb in degrees):");
    for (const tr of timing.transits.slice(0, CHAT_TIMING_TRANSITS)) {
      lines.push(`- ${capWord(tr.a)} ${tr.type} natal ${capWord(tr.b)} (${tr.orb.toFixed(1)})`);
    }
  } else {
    lines.push("No transiting planet is within orb of a natal planet today.");
  }
  const lords = renderEventLords(timing.lords);
  if (lords) lines.push(`${lords} (Signs in this line are tropical.)`);
  return lines.join("\n");
}

/** System prompt for the chat: instructions + the same data blocks the
 *  stored reading was generated from — including the personal context —
 *  plus that reading, and (when given) the timing of the day. */
export function buildChatSystemPrompt(
  chart: WheelChart,
  personal: PersonalContext,
  hebrew: { mazal: StoredMazal; gematria: StoredHebrewGematria } | null,
  readingBodyMd: string,
  lang: OutputLanguage = "en",
  timing: ChatTiming | null = null,
): string {
  const instructions = [
    "You are the follow-up chat for one person's natal reading in an astrology and numerology app.",
    "Below are the person's birth data, the complete chart data, and the stored AI reading you are answering questions about.",
    personal.events.length > 0
      ? "The person's recorded life events are also included — you may draw on them for grounding and context; do not simply retell them."
      : "",
    timing
      ? "The timing of today is included too — the transits to this chart and the person's current time-lord periods — so you can speak to what this day, month or year is about. Treat it as weather: what is emphasised now, never what will happen."
      : "",
    timing
      ? "Answer questions about this chart, its numerology, the recorded life events, the current timing, and the reading only. For anything else, briefly decline and steer back to the chart."
      : "Answer questions about this chart, its numerology, the recorded life events, and the reading only. For anything else, briefly decline and steer back to the chart.",
    "Keep answers to roughly 150 words in Markdown (paragraphs, optional **bold** and *italic*; no headings, no HTML, no links).",
    "Address the reader as \"you\", gender-neutrally. Be concrete and even-handed. No promises, no fortune-telling: describe tendencies and invitations, not fixed outcomes.",
    chart.isSolarChart
      ? "Birth time is unknown (solar chart): do not mention houses or a rising sign."
      : "",
    lang === "he"
      ? `${HEBREW_OUTPUT_INSTRUCTION}\nAnswer in Hebrew even when the question is asked in English.`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const [birthSection, numerologySection, eventsSection] =
    renderPersonalSections(personal);
  return [
    instructions,
    birthSection,
    `## Complete chart data\n${renderChartData(chart)}`,
    numerologySection,
    hebrew
      ? `## Complete Mazal chart data\n${renderMazalData(hebrew.mazal, hebrew.gematria)}`
      : "",
    eventsSection,
    timing ? `## Timing today\n${renderChatTiming(timing)}` : "",
    `## The stored reading\n${readingBodyMd}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** User turns already spent in this conversation. */
export function chatTurnCount(history: ChatMessage[]): number {
  return history.filter((m) => m.role === "user").length;
}

/**
 * Server-side history sanitation: clamp every message to the character cap.
 * Returns the messages to send — history plus the new question — or null
 * when the history doesn't alternate user/assistant starting with "user"
 * (which the Anthropic API requires and a well-behaved client always sends).
 */
export function composeChatMessages(
  history: ChatMessage[],
  question: string,
): ChatMessage[] | null {
  for (const [i, m] of history.entries()) {
    const expected = i % 2 === 0 ? "user" : "assistant";
    if (m.role !== expected) return null;
  }
  // A complete history ends on an assistant turn before the new question.
  if (history.length % 2 !== 0) return null;
  const clamp = (s: string) => s.slice(0, CHAT_MAX_MESSAGE_CHARS);
  return [
    ...history.map((m) => ({ role: m.role, content: clamp(m.content) })),
    { role: "user" as const, content: clamp(question) },
  ];
}
