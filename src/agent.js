'use strict';

const { lookupProductPrice, TOOL_DECLARATION } = require('./tools');

const MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview',
  'gemini-2.5-flash'
];

const SYSTEM_INSTRUCTION =
  'You are a concise, helpful product price assistant. Always use the lookup_product_price tool when the user asks about product prices, comparisons, availability, specs, or catalog items—never guess prices from memory. When comparing multiple products, you may call lookup_product_price for each product or pass "all". Mention clearly that prices come from the local data/products.json file.';

async function callGemini(contents, apiKey) {
  let lastError = null;

  for (const model of MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          signal: AbortSignal.timeout(15000),
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: SYSTEM_INSTRUCTION }]
            },
            contents,
            tools: [
              {
                functionDeclarations: [TOOL_DECLARATION]
              }
            ]
          })
        }
      );

      if (!res.ok) {
        lastError = `${model} HTTP ${res.status}`;
        if (res.status === 503 || res.status === 429 || res.status === 404) continue;
        throw new Error(lastError);
      }

      const data = await res.json();
      const candidate = data?.candidates?.[0];
      if (!candidate || !candidate.content) {
        lastError = `${model} returned empty candidate`;
        continue;
      }

      return { model, content: candidate.content };
    } catch (err) {
      lastError = `${model}: ${err && err.message ? err.message : 'request failed'}`;
    }
  }

  throw new Error(lastError || 'All Gemini models failed');
}

function offlineFallback(userPrompt) {
  const result = lookupProductPrice({ query: userPrompt });
  const steps = [
    {
      step: 1,
      phase: 'Prompt + Tool Schema',
      title: 'Received user prompt with lookup_product_price schema',
      detail: { prompt: userPrompt, toolDeclared: TOOL_DECLARATION.name }
    },
    {
      step: 2,
      phase: 'Function Call Decision',
      title: 'Offline fallback selected lookup_product_price',
      detail: { name: 'lookup_product_price', args: { query: userPrompt } }
    },
    {
      step: 3,
      phase: 'Local Tool Execution',
      title: `Read data/products.json (${result.matchCount} match${result.matchCount === 1 ? '' : 'es'})`,
      detail: result
    }
  ];

  const answer = result.found
    ? `Offline fallback (no GEMINI_API_KEY configured). Found in data/products.json: ` +
      result.matches
        .map((m) => `${m.name} ($${m.priceUsd}, ${m.inStock ? 'in stock' : 'out of stock'})`)
        .join('; ') +
      '.'
    : `Offline fallback: no product matched "${userPrompt}" in data/products.json.`;

  steps.push({
    step: 4,
    phase: 'Final Answer',
    title: 'Generated local fallback response',
    detail: { answer }
  });

  return {
    answer,
    model: 'offline-fallback',
    toolCallsCount: 1,
    steps
  };
}

/**
 * Executes the complete tool-use loop for a user prompt and returns the final
 * answer alongside a structured trace of every step.
 */
async function runToolUseLoop(userPrompt, options = {}) {
  const startedAt = Date.now();
  const prompt = (userPrompt || '').trim();
  if (!prompt) {
    throw new Error('Please enter a product question.');
  }

  const apiKey = options.apiKey || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const fb = offlineFallback(prompt);
    return { ...fb, durationMs: Date.now() - startedAt };
  }

  const steps = [];
  const contents = [
    {
      role: 'user',
      parts: [{ text: prompt }]
    }
  ];

  steps.push({
    step: 1,
    phase: 'Prompt + Tool Schema',
    title: 'Sent user question & lookup_product_price tool declaration to Gemini',
    detail: {
      prompt,
      declaredTool: TOOL_DECLARATION.name,
      parameters: TOOL_DECLARATION.parameters
    }
  });

  let activeModel = MODELS[0];
  let toolCallsCount = 0;
  let finalAnswer = '';
  const maxTurns = 4;

  for (let turn = 0; turn < maxTurns; turn++) {
    const { model, content } = await callGemini(contents, apiKey);
    activeModel = model;
    contents.push(content);

    const parts = Array.isArray(content.parts) ? content.parts : [];
    const functionCalls = parts.filter((p) => p.functionCall);

    if (functionCalls.length > 0) {
      const responseParts = [];

      for (const part of functionCalls) {
        const { name, args } = part.functionCall;
        toolCallsCount += 1;

        steps.push({
          step: steps.length + 1,
          phase: 'AI Function Call',
          title: `Gemini requested ${name}(${JSON.stringify(args || {})})`,
          detail: { model, functionName: name, args: args || {} }
        });

        let toolResult;
        if (name === 'lookup_product_price') {
          toolResult = lookupProductPrice(args || {});
        } else {
          toolResult = { error: `Unknown tool: ${name}` };
        }

        steps.push({
          step: steps.length + 1,
          phase: 'Local Tool Execution',
          title: `Executed ${name} locally (${toolResult.matchCount ?? 0} match${toolResult.matchCount === 1 ? '' : 'es'} from data/products.json)`,
          detail: toolResult
        });

        responseParts.push({
          functionResponse: {
            name,
            response: toolResult
          }
        });
      }

      contents.push({
        role: 'user',
        parts: responseParts
      });
      continue;
    }

    finalAnswer = parts
      .map((p) => p.text || '')
      .join('')
      .trim();

    steps.push({
      step: steps.length + 1,
      phase: 'Final Grounded Answer',
      title: `Gemini (${model}) produced the final answer using the returned tool result`,
      detail: { model, answer: finalAnswer }
    });
    break;
  }

  return {
    answer: finalAnswer || 'The model completed without text output.',
    model: activeModel,
    toolCallsCount,
    durationMs: Date.now() - startedAt,
    steps
  };
}

module.exports = {
  runToolUseLoop
};
