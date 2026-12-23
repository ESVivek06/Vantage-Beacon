/**
 * ExplainabilityService — LLM-generated match explanations via Claude API.
 *
 * Uses prompt caching (cache_control: ephemeral) on the static system prompt
 * to minimise per-match token cost. Falls back to rule-based text when
 * ANTHROPIC_API_KEY is absent or the API call fails.
 */
import type { MatchResult, RolePair } from './types';
import { buildAiRationale, deriveRolePair } from './matchDisplayService';

const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages';
const CLAUDE_MODEL = 'claude-sonnet-4-6';
const MAX_WORDS = 90;

// ─── System prompt (cached) ───────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are the explainability engine for Vantage Beacon, a professional matchmaking platform.

Your task: given structured match data, write a 2-3 sentence explanation of WHY two parties are matched.

Rules:
- Cover exactly three things in order: (1) why skills/profile align, (2) what specific criteria drove the score, (3) what gap or complementary factor exists.
- Never include raw numeric scores (no "0.87", no "91%").
- Never use promotional or superlative language ("perfect", "amazing", "you'll love").
- Maximum ${MAX_WORDS} words. Be direct and factual.
- Write in third-person neutral ("This opportunity…", "The candidate…", "This investor…").
- Output only the explanation text — no preamble, no JSON, no labels.`;

// ─── Types ────────────────────────────────────────────────────────────────────

interface ClaudeMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface ClaudeRequest {
  model: string;
  max_tokens: number;
  system: Array<{ type: 'text'; text: string; cache_control?: { type: 'ephemeral' } }>;
  messages: ClaudeMessage[];
}

// ─── Service ──────────────────────────────────────────────────────────────────

export class ExplainabilityService {
  private readonly apiKey: string | undefined;

  constructor(apiKey?: string) {
    this.apiKey = apiKey ?? process.env.ANTHROPIC_API_KEY;
  }

  /**
   * Generates a 2-3 sentence explainability string for a single match.
   * Returns null when the API is unavailable; callers should fall back to
   * the rule-based rationale from buildAiRationale().
   */
  async explain(
    result: MatchResult,
    callerRole: string,
  ): Promise<string | null> {
    if (!this.apiKey) return null;

    const rolePair = deriveRolePair(callerRole, result.metadata.role, result.targetType);
    const prompt = buildExplainabilityPrompt(rolePair, result);

    try {
      const body: ClaudeRequest = {
        model: CLAUDE_MODEL,
        max_tokens: 200,
        system: [
          {
            type: 'text',
            text: SYSTEM_PROMPT,
            cache_control: { type: 'ephemeral' },
          },
        ],
        messages: [{ role: 'user', content: prompt }],
      };

      const res = await fetch(ANTHROPIC_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-beta': 'prompt-caching-2024-07-31',
        },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        return null;
      }

      const data = (await res.json()) as {
        content: Array<{ type: string; text: string }>;
      };

      const text = data.content.find((c) => c.type === 'text')?.text?.trim() ?? null;
      if (!text) return null;

      return enforceWordLimit(text, MAX_WORDS);
    } catch {
      return null;
    }
  }

  /**
   * Batch-generates explanations for multiple matches in parallel.
   * Falls back per-match — a single API failure does not affect others.
   */
  async explainBatch(
    results: MatchResult[],
    callerRole: string,
  ): Promise<(string | null)[]> {
    return Promise.all(results.map((r) => this.explain(r, callerRole)));
  }
}

// ─── Prompt builder ───────────────────────────────────────────────────────────

function buildExplainabilityPrompt(rolePair: RolePair, result: MatchResult): string {
  const { skillOverlap, regionMatch, topReasons, semanticScore } = result.explanation;
  const { displayName, region, role } = result.metadata;

  const contextLines = [
    `Match type: ${rolePair}`,
    `Target: ${displayName ?? 'Unknown'} (${role ?? result.targetType}, region: ${region ?? 'unspecified'})`,
    `Shared skills/domain: ${skillOverlap.length > 0 ? skillOverlap.join(', ') : 'none identified'}`,
    `Region match: ${regionMatch ? 'yes' : 'no'}`,
    `Profile alignment: ${semanticScore > 0.85 ? 'strong' : semanticScore > 0.65 ? 'good' : 'moderate'}`,
    `Key match signals: ${topReasons.slice(0, 3).join('; ')}`,
  ];

  // Add gap/complement context
  if (skillOverlap.length === 0) {
    contextLines.push('Gap factor: no direct skill overlap — match is based on complementary profiles');
  } else if (!regionMatch) {
    contextLines.push('Gap factor: different regions — cross-region collaboration required');
  } else {
    contextLines.push('Complementary factor: both region and domain align');
  }

  return contextLines.join('\n') + '\n\nWrite the 2-3 sentence explanation:';
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function enforceWordLimit(text: string, maxWords: number): string {
  const words = text.trim().split(/\s+/);
  if (words.length <= maxWords) return text.trim();
  return words.slice(0, maxWords).join(' ').replace(/[,;]$/, '') + '.';
}

// ─── Fallback builder (rule-based, no API needed) ─────────────────────────────

/**
 * Rule-based 3-part explainability text covering:
 *   1. Skills/profile alignment
 *   2. Specific scoring criteria
 *   3. Gap or complementary factor
 *
 * Used when ANTHROPIC_API_KEY is absent or Claude API fails.
 * More structured than buildAiRationale() — always has all three parts.
 */
export function buildStructuredExplanation(
  result: MatchResult,
  callerRole: string,
): string {
  const { skillOverlap, regionMatch, topReasons, semanticScore } = result.explanation;
  const name = result.metadata.displayName ?? 'This match';
  const rolePair = deriveRolePair(callerRole, result.metadata.role, result.targetType);

  // Part 1: alignment
  const alignmentStrength = semanticScore > 0.85 ? 'strongly aligns' : semanticScore > 0.65 ? 'aligns well' : 'partially aligns';
  const skillText = skillOverlap.length > 0
    ? `with shared expertise in ${skillOverlap.slice(0, 2).join(' and ')}`
    : 'based on complementary profile signals';
  const part1 = `${name} ${alignmentStrength} with your profile ${skillText}.`;

  // Part 2: specific criteria
  const criteriaReason = topReasons.find((r) =>
    r.toLowerCase().includes('semantic') || r.toLowerCase().includes('skill') || r.toLowerCase().includes('thesis'),
  ) ?? topReasons[0] ?? 'Strong overall match';
  const regionNote = regionMatch ? ' Region proximity is also a factor.' : '';
  const part2 = `${criteriaReason}.${regionNote}`;

  // Part 3: gap or complement
  let part3: string;
  if (skillOverlap.length === 0 && !regionMatch) {
    part3 = 'Profiles are complementary across domain and geography — cross-region collaboration may be required.';
  } else if (skillOverlap.length === 0) {
    part3 = 'No direct skill overlap detected; the match is driven by broader domain and context fit.';
  } else if (!regionMatch) {
    part3 = `Skill alignment is strong, though cross-region working would be needed.`;
  } else if (rolePair === 'founder_investor' || rolePair === 'investor') {
    part3 = 'Investment thesis and sector focus are well-aligned with no significant gaps identified.';
  } else {
    part3 = `Skills and region are both matched — a strong candidate for next steps.`;
  }

  return enforceWordLimit(`${part1} ${part2} ${part3}`, MAX_WORDS);
}
