// Token counts from an OpenAI reply, for PostHog. Numbers only: the reply's text never goes through here.
export function tokenCounts(usage) {
  if (!Number.isFinite(usage?.input_tokens) || !Number.isFinite(usage.output_tokens)) return null;
  return {
    input_tokens: usage.input_tokens,
    // Part of input_tokens: the repeated beginning that OpenAI reused.
    cached_tokens: usage.input_tokens_details?.cached_tokens ?? 0,
    output_tokens: usage.output_tokens,
  };
}
