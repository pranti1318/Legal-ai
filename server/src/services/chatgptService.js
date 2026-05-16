/**
 * AI Chat Service — powered by Groq (llama-3.3-70b)
 * Uses the OpenAI-compatible Groq API endpoint.
 * Key prefix "gsk_" → routed to https://api.groq.com/openai/v1
 */

const OpenAI = require("openai");

// ── Detect provider from key prefix ──────────────────────────────────────────
const RAW_KEY =
  process.env.GROQ_API_KEY ||
  process.env.XAI_API_KEY ||
  process.env.OPENAI_API_KEY ||
  "";

function detectProvider(key) {
  if (!key) return null;
  if (key.startsWith("gsk_")) {
    return {
      baseURL: "https://api.groq.com/openai/v1",
      model: "llama-3.3-70b-versatile",
      name: "Groq (LLaMA 3.3 70B)",
    };
  }
  if (key.startsWith("xai-")) {
    return {
      baseURL: "https://api.x.ai/v1",
      model: "grok-3-latest",
      name: "xAI Grok",
    };
  }
  if (key.startsWith("sk-")) {
    return {
      baseURL: "https://api.openai.com/v1",
      model: "gpt-3.5-turbo",
      name: "OpenAI ChatGPT",
    };
  }
  return null;
}

const PROVIDER = detectProvider(RAW_KEY);

// Initialize AI client
let aiClient = null;
if (PROVIDER && RAW_KEY) {
  try {
    aiClient = new OpenAI({
      apiKey: RAW_KEY,
      baseURL: PROVIDER.baseURL,
    });
    console.log(
      `[AI Chat] Initialized: ${PROVIDER.name} (model: ${PROVIDER.model})`,
    );
  } catch (e) {
    console.error("[AI Chat] Failed to initialize client:", e.message);
  }
} else {
  console.warn(
    "[AI Chat] No valid AI API key found. Set GROQ_API_KEY in server/.env",
  );
}

// ── Chat with document ────────────────────────────────────────────────────────

/**
 * Chat with document using AI (Groq / xAI / OpenAI)
 * @param {Object} params
 * @param {Object} params.documentAnalysis - The analyzed document data
 * @param {string} params.userMessage       - User's question
 * @param {Array}  params.conversationHistory - Previous messages
 * @returns {Promise<string>} AI response text
 */
const chatWithDocument = async ({
  documentAnalysis,
  userMessage,
  conversationHistory = [],
}) => {
  if (!aiClient) {
    throw new Error("AI_NOT_CONFIGURED");
  }

  const analysis = documentAnalysis || {};

  const systemPrompt = `You are an expert legal AI assistant analyzing a legal document for a client.

Document Type: ${analysis.documentType || "Legal Document"}
Summary: ${analysis.summary || "Not available"}
Overall Risk Score: ${analysis.overallRiskScore ?? "N/A"}/100

Key Clauses:
${
  (analysis.clauses || [])
    .slice(0, 6)
    .map(
      (c) =>
        `  - [${(c.riskLevel || "?").toUpperCase()}] ${c.type}: ${c.explanation || c.content || ""}`,
    )
    .join("\n") || "  No clauses available"
}

Parties:
${(analysis.parties || []).map((p) => `  - ${p.role}: ${p.name}`).join("\n") || "  Not identified"}

Recommendations:
${
  (analysis.recommendations || [])
    .slice(0, 4)
    .map((r) => `  - ${r}`)
    .join("\n") || "  None"
}

Your role:
- Answer questions about this specific document clearly and concisely
- Explain legal terms in plain English
- Highlight risks and suggest actions
- Recommend what type of lawyer to consult when needed
- Use bullet points and emojis for readability
- Base all answers on the document context above
- If asked about something not in the document, say so politely`;

  const messages = [
    { role: "system", content: systemPrompt },
    ...conversationHistory.slice(-10).map((msg) => ({
      role: msg.role === "assistant" ? "assistant" : "user",
      content: String(msg.content || ""),
    })),
    { role: "user", content: userMessage },
  ];

  const completion = await aiClient.chat.completions.create({
    model: PROVIDER.model,
    messages,
    temperature: 0.3,
    max_tokens: 800,
  });

  return completion.choices[0].message.content;
};

// ── Analyze document ──────────────────────────────────────────────────────────

/**
 * Analyze document text with AI
 * @param {string} documentText - Extracted document text
 * @returns {Promise<Object>} Structured analysis
 */
const analyzeDocument = async (documentText) => {
  if (!aiClient) {
    throw new Error("AI_NOT_CONFIGURED");
  }

  const systemPrompt = `You are an expert legal document analyzer. Analyze the provided legal document and return ONLY a valid JSON object (no markdown) with:
- documentType: string
- legalCategory: string
- summary: string (2-3 sentences)
- overallRiskScore: number 0-100
- keyRisks: array of strings
- recommendedLawyers: array of {type: string, priority: string}`;

  const completion = await aiClient.chat.completions.create({
    model: PROVIDER.model,
    messages: [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: `Analyze this legal document:\n\n${documentText.substring(0, 4000)}`,
      },
    ],
    temperature: 0.2,
    max_tokens: 800,
  });

  const raw = completion.choices[0].message.content.trim();
  // Strip markdown fences if present
  const cleaned = raw
    .replace(/^```(?:json)?\s*/m, "")
    .replace(/\s*```\s*$/m, "");
  return JSON.parse(cleaned);
};

// ── Provider info ─────────────────────────────────────────────────────────────
const getProviderInfo = () => ({
  available: !!aiClient,
  provider: PROVIDER ? PROVIDER.name : "None",
  model: PROVIDER ? PROVIDER.model : null,
  keySet: !!RAW_KEY,
});

module.exports = {
  chatWithDocument,
  analyzeDocument,
  getProviderInfo,
};
