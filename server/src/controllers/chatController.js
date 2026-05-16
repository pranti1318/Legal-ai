const {
  chatWithDocument,
  getProviderInfo,
} = require("../services/chatgptService");

/**
 * Chat with document
 * POST /api/chat/document
 */
const chatWithDoc = async (req, res) => {
  try {
    const { documentAnalysis, message, conversationHistory } = req.body;

    // Validation
    if (!message || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: "Message is required",
      });
    }

    if (!documentAnalysis) {
      return res.status(400).json({
        success: false,
        message: "Document analysis data is required",
      });
    }

    // Get AI response
    const aiResponse = await chatWithDocument({
      documentAnalysis,
      userMessage: message,
      conversationHistory: conversationHistory || [],
    });

    res.json({
      success: true,
      data: {
        message: aiResponse,
        timestamp: new Date(),
        provider: getProviderInfo().provider,
      },
    });
  } catch (error) {
    console.error("Chat Error:", error.message);

    // AI not configured — return a helpful message instead of crashing
    if (error.message === "AI_NOT_CONFIGURED") {
      return res.status(503).json({
        success: false,
        message:
          "AI service not configured. Please set GROQ_API_KEY in server/.env",
        useMockMode: true,
      });
    }

    // Rate limit
    if (error.status === 429 || error.code === "rate_limit_exceeded") {
      return res.status(429).json({
        success: false,
        message: "AI rate limit reached. Please wait a moment and try again.",
        useMockMode: true,
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to get AI response",
      error: error.message,
    });
  }
};

module.exports = {
  chatWithDoc,
};
