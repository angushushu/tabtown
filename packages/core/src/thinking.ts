/**
 * Shared Chain-of-Thought (CoT) extractor for all engines and output parsers.
 * Separates inline `<think>...</think>` blocks (including truncated unclosed
 * `<think>...` tails and stray `</think>` boundaries) and optional backend
 * `reasoning_content` / `reasoning` fields so thinking never leaks into public
 * chat bubbles, bulletin notes, SemanticArtifact text, or JSON parsing.
 */
export interface ThinkingResult {
  thought: string | null;
  answer: string;
}

const CLOSED_THINK_RE = /<think\b[^>]*>([\s\S]*?)<\/think>/gi;
const OPEN_THINK_RE = /<think\b[^>]*>/i;
const CLOSE_THINK_RE = /<\/think>/i;
const ANY_THINK_TAG_RE = /<\/?think\b[^>]*>/gi;

const cleanPart = (text: string): string => text.replace(ANY_THINK_TAG_RE, '').trim();

export const extractThinking = (raw: string, extraThought?: string | null): ThinkingResult => {
  const thoughts: string[] = [];
  if (typeof extraThought === 'string') {
    const cleaned = cleanPart(extraThought);
    if (cleaned) thoughts.push(cleaned);
  }

  let rest = typeof raw === 'string' ? raw : '';

  // 1. Extract all closed <think>...</think> blocks.
  rest = rest.replace(CLOSED_THINK_RE, (_, inner: string) => {
    const cleaned = inner.trim();
    if (cleaned) thoughts.push(cleaned);
    return '';
  });

  // 2. Handle stray closing </think> (when prompt template opened <think> outside content).
  const closeMatches = [...rest.matchAll(/<\/think>/gi)];
  const lastClose = closeMatches.at(-1);
  if (lastClose && lastClose.index !== undefined) {
    const before = cleanPart(rest.slice(0, lastClose.index));
    if (before) thoughts.push(before);
    rest = rest.slice(lastClose.index + lastClose[0].length);
  }

  // 3. Handle truncated unclosed <think>... tail safely (never leak into answer).
  const openMatch = OPEN_THINK_RE.exec(rest);
  if (openMatch && openMatch.index !== undefined) {
    const after = cleanPart(rest.slice(openMatch.index + openMatch[0].length));
    if (after) thoughts.push(after);
    rest = rest.slice(0, openMatch.index);
  }

  // 4. Final guard if any stray tag remains.
  if (CLOSE_THINK_RE.test(rest) || OPEN_THINK_RE.test(rest)) {
    rest = rest.replace(ANY_THINK_TAG_RE, '');
  }

  return {
    thought: thoughts.length ? thoughts.join('\n\n') : null,
    answer: rest.trim(),
  };
};

export const stripThinking = (raw: string): string => extractThinking(raw).answer;

/** 线上 `thought_trace.summary` 的上限（与 validator 一致）。 */
export const TRACE_SUMMARY_WIRE_CHARS = 280;
/** 新连上的人会收到的近期轨迹条数（连同名片须低于 `RATE_RULES.meta`）。 */
export const TRACE_REPLAY_COUNT = 8;
/** 只留在本机面板里的思考上限。 */
export const TRACE_SUMMARY_LOCAL_CHARS = 4000;

/** 超长时退到最后一个句末；找不到像样的句末才硬截并加省略号。 */
export const clipAtSentence = (text: string, max: number): string => {
  if (text.length <= max) return text;
  const head = text.slice(0, max);
  // 英文句点后须跟空白，免得把小数点当句末。
  let end = 0;
  for (const m of head.matchAll(/[。！？!?]|\.(?=\s)|\n/g)) end = m.index + 1;
  return end >= max / 2 ? head.slice(0, end).trimEnd() : `${head.slice(0, max - 1)}…`;
};
