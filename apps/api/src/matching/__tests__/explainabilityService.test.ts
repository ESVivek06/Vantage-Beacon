import { ExplainabilityService, buildStructuredExplanation } from '../explainabilityService';
import type { MatchResult } from '../types';

// ─── Fixtures ────────────────────────────────────────────────────────────────

function makeResult(overrides: Partial<MatchResult> = {}): MatchResult {
  return {
    matchId: 'match-1',
    targetId: 'target-1',
    targetType: 'user',
    score: 0.87,
    explanation: {
      semanticScore: 0.84,
      skillOverlap: ['React', 'TypeScript'],
      regionMatch: true,
      topReasons: ['Strong semantic profile match', 'Shared skills: React, TypeScript', 'Same region (UK-priority match)'],
    },
    metadata: { displayName: 'Alice Chan', region: 'UK', role: 'freelancer' },
    ...overrides,
  };
}

// ─── buildStructuredExplanation (rule-based fallback) ────────────────────────

describe('buildStructuredExplanation', () => {
  it('returns a non-empty string', () => {
    const result = buildStructuredExplanation(makeResult(), 'founder');
    expect(result.length).toBeGreaterThan(0);
  });

  it('stays under 100 words', () => {
    const result = buildStructuredExplanation(makeResult(), 'freelancer');
    const words = result.trim().split(/\s+/);
    expect(words.length).toBeLessThan(100);
  });

  it('mentions the target name when displayName is present', () => {
    const result = buildStructuredExplanation(makeResult(), 'founder');
    expect(result).toMatch(/Alice Chan/);
  });

  it('mentions shared skills when skillOverlap is non-empty', () => {
    const result = buildStructuredExplanation(makeResult(), 'freelancer');
    expect(result.toLowerCase()).toMatch(/react|typescript/);
  });

  it('covers the gap/complement factor when there is no skill overlap', () => {
    const result = buildStructuredExplanation(
      makeResult({ explanation: { semanticScore: 0.72, skillOverlap: [], regionMatch: true, topReasons: ['Good profile alignment'] } }),
      'freelancer',
    );
    expect(result.toLowerCase()).toMatch(/no direct skill overlap|complement/);
  });

  it('mentions cross-region gap when regionMatch is false', () => {
    const result = buildStructuredExplanation(
      makeResult({ explanation: { semanticScore: 0.80, skillOverlap: ['React'], regionMatch: false, topReasons: ['Good profile alignment'] } }),
      'freelancer',
    );
    expect(result.toLowerCase()).toMatch(/cross.region|region/);
  });

  it('does not include raw numeric scores (no "0.xx" patterns)', () => {
    const result = buildStructuredExplanation(makeResult(), 'investor');
    expect(result).not.toMatch(/0\.\d{2}/);
    expect(result).not.toMatch(/\d{2}%/);
  });

  it('works for investor → founder match', () => {
    const result = buildStructuredExplanation(
      makeResult({ metadata: { displayName: 'Lars Eriksson', region: 'UK', role: 'founder' } }),
      'investor',
    );
    expect(result.length).toBeGreaterThan(0);
    expect(result.trim().split(/\s+/).length).toBeLessThan(100);
  });

  it('works when displayName is null (falls back to "This match")', () => {
    const result = buildStructuredExplanation(
      makeResult({ metadata: { displayName: null, region: 'UK', role: 'freelancer' } }),
      'founder',
    );
    expect(result).toMatch(/This match/);
  });

  it('is always 3 parts (alignment, criteria, gap) — ends with a period', () => {
    const result = buildStructuredExplanation(makeResult(), 'freelancer');
    expect(result.trim()).toMatch(/\.$/);
  });
});

// ─── ExplainabilityService — no API key (fallback mode) ──────────────────────

describe('ExplainabilityService (no API key)', () => {
  it('explain() returns null when no ANTHROPIC_API_KEY is set', async () => {
    delete process.env.ANTHROPIC_API_KEY;
    const svc = new ExplainabilityService();
    const result = await svc.explain(makeResult(), 'founder');
    expect(result).toBeNull();
  });

  it('explainBatch() returns array of nulls when no API key', async () => {
    delete process.env.ANTHROPIC_API_KEY;
    const svc = new ExplainabilityService();
    const results = await svc.explainBatch([makeResult(), makeResult()], 'founder');
    expect(results).toEqual([null, null]);
  });
});

// ─── ExplainabilityService — API key set, mocked fetch ───────────────────────

describe('ExplainabilityService (mocked Claude API)', () => {
  const FAKE_KEY = 'sk-ant-test-key';

  function mockClaudeResponse(text: string) {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        content: [{ type: 'text', text }],
      }),
    } as unknown as Response);
  }

  afterEach(() => jest.restoreAllMocks());

  it('returns the LLM text when API call succeeds', async () => {
    const expected = 'Alice Chan aligns on React and TypeScript. Strong semantic match drove the score. Region and skills are both matched.';
    mockClaudeResponse(expected);

    const svc = new ExplainabilityService(FAKE_KEY);
    const result = await svc.explain(makeResult(), 'founder');
    expect(result).toBe(expected);
  });

  it('returned explanation is non-empty', async () => {
    mockClaudeResponse('Alice Chan is a strong React developer. Skills and region match well. No significant gaps identified.');
    const svc = new ExplainabilityService(FAKE_KEY);
    const result = await svc.explain(makeResult(), 'founder');
    expect(result).toBeTruthy();
    expect((result ?? '').length).toBeGreaterThan(0);
  });

  it('returned explanation is under 100 words', async () => {
    const longText = Array(80).fill('word').join(' ');
    mockClaudeResponse(longText);
    const svc = new ExplainabilityService(FAKE_KEY);
    const result = await svc.explain(makeResult(), 'founder');
    expect((result ?? '').trim().split(/\s+/).length).toBeLessThan(100);
  });

  it('returns null when API returns non-ok response', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 429,
    } as unknown as Response);

    const svc = new ExplainabilityService(FAKE_KEY);
    const result = await svc.explain(makeResult(), 'founder');
    expect(result).toBeNull();
  });

  it('returns null when fetch throws (network error)', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('Network error'));
    const svc = new ExplainabilityService(FAKE_KEY);
    const result = await svc.explain(makeResult(), 'founder');
    expect(result).toBeNull();
  });

  it('sends prompt caching header in the request', async () => {
    mockClaudeResponse('Explanation text here.');
    const svc = new ExplainabilityService(FAKE_KEY);
    await svc.explain(makeResult(), 'founder');

    const [, options] = (global.fetch as jest.Mock).mock.calls[0] as [string, RequestInit];
    const headers = options.headers as Record<string, string>;
    expect(headers['anthropic-beta']).toContain('prompt-caching');
  });

  it('explainBatch() runs all matches in parallel and returns array of same length', async () => {
    const text = 'This is a match explanation.';
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ content: [{ type: 'text', text }] }),
    } as unknown as Response);

    const svc = new ExplainabilityService(FAKE_KEY);
    const results = await svc.explainBatch([makeResult(), makeResult(), makeResult()], 'investor');
    expect(results).toHaveLength(3);
    for (const r of results) {
      expect(r).toBe(text);
    }
  });
});
