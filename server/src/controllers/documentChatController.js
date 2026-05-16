const axios = require('axios');
const supabase = require('../config/supabase');

/**
 * Chat with document using AI
 * Real-time document Q&A
 */
exports.chatWithDocument = async (req, res) => {
    try {
        const { documentId, message } = req.body;
        const userId = req.user.id;

        if (!message || !documentId) {
            return res.status(400).json({
                success: false,
                message: 'Document ID and message are required'
            });
        }

        // Get document from Supabase
        const { data: document, error: docError } = await supabase
            .from('documents')
            .select('*')
            .eq('id', documentId)
            .eq('user_id', userId)
            .single();

        if (docError || !document) {
            return res.status(404).json({
                success: false,
                message: 'Document not found'
            });
        }

        // Get chat history
        const { data: chatHistory } = await supabase
            .from('chat_messages')
            .select('*')
            .eq('document_id', documentId)
            .order('created_at', { ascending: true })
            .limit(20);

        // Save user message
        const { data: userMessage } = await supabase
            .from('chat_messages')
            .insert({
                document_id: documentId,
                user_id: userId,
                role: 'user',
                content: message
            })
            .select()
            .single();

        // Prepare context for AI
        const documentContext = {
            ocrText: document.ocr_text,
            analysis: document.analysis,
            documentType: document.analysis?.documentType || 'Legal Document'
        };

        // Call AI service for response
        const aiServiceUrl = process.env.AI_SERVICE_URL || 'http://localhost:8000';
        
        try {
            const aiResponse = await axios.post(`${aiServiceUrl}/chat`, {
                documentContext,
                message,
                chatHistory: chatHistory || []
            }, {
                timeout: 30000
            });

            const aiAnswer = aiResponse.data.response;

            // Save AI response
            const { data: assistantMessage } = await supabase
                .from('chat_messages')
                .insert({
                    document_id: documentId,
                    user_id: userId,
                    role: 'assistant',
                    content: aiAnswer
                })
                .select()
                .single();

            // Emit socket event for real-time update
            const io = req.app.get('io');
            if (io) {
                io.to(userId).emit('chatMessage', {
                    documentId,
                    message: assistantMessage
                });
            }

            res.json({
                success: true,
                data: {
                    userMessage,
                    assistantMessage
                }
            });

        } catch (aiError) {
            console.error('AI Service Error:', aiError.message);
            
            // Fallback response
            const fallbackResponse = generateFallbackResponse(message, document.analysis);
            
            const { data: assistantMessage } = await supabase
                .from('chat_messages')
                .insert({
                    document_id: documentId,
                    user_id: userId,
                    role: 'assistant',
                    content: fallbackResponse
                })
                .select()
                .single();

            res.json({
                success: true,
                data: {
                    userMessage,
                    assistantMessage
                },
                fallback: true
            });
        }

    } catch (error) {
        console.error('Chat Error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to process chat message',
            error: error.message
        });
    }
};

/**
 * Get chat history for a document
 */
exports.getChatHistory = async (req, res) => {
    try {
        const { documentId } = req.params;
        const userId = req.user.id;

        // Verify document ownership
        const { data: document, error: docError } = await supabase
            .from('documents')
            .select('id')
            .eq('id', documentId)
            .eq('user_id', userId)
            .single();

        if (docError || !document) {
            return res.status(404).json({
                success: false,
                message: 'Document not found'
            });
        }

        // Get chat history
        const { data: messages, error } = await supabase
            .from('chat_messages')
            .select('*')
            .eq('document_id', documentId)
            .order('created_at', { ascending: true });

        if (error) throw error;

        res.json({
            success: true,
            data: messages || []
        });

    } catch (error) {
        console.error('Get Chat History Error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get chat history',
            error: error.message
        });
    }
};

/**
 * Clear chat history for a document
 */
exports.clearChatHistory = async (req, res) => {
    try {
        const { documentId } = req.params;
        const userId = req.user.id;

        // Verify document ownership
        const { data: document, error: docError } = await supabase
            .from('documents')
            .select('id')
            .eq('id', documentId)
            .eq('user_id', userId)
            .single();

        if (docError || !document) {
            return res.status(404).json({
                success: false,
                message: 'Document not found'
            });
        }

        // Delete all messages
        const { error } = await supabase
            .from('chat_messages')
            .delete()
            .eq('document_id', documentId);

        if (error) throw error;

        res.json({
            success: true,
            message: 'Chat history cleared'
        });

    } catch (error) {
        console.error('Clear Chat History Error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to clear chat history',
            error: error.message
        });
    }
};

/**
 * Generate fallback response when AI service is unavailable
 */
function generateFallbackResponse(message, analysis) {
    const messageLower = message.toLowerCase();

    // Check for common questions
    if (messageLower.includes('risk') || messageLower.includes('dangerous')) {
        return `Based on the analysis, this document has a risk score of ${analysis?.overallRiskScore || 'N/A'}/100. ${
            analysis?.overallRiskScore > 60 
                ? 'This is considered high risk. I recommend reviewing the highlighted clauses carefully.' 
                : 'This appears to be a standard document with moderate risk.'
        }`;
    }

    if (messageLower.includes('clause') || messageLower.includes('section')) {
        const clauseCount = analysis?.clauses?.length || 0;
        return `This document contains ${clauseCount} identified clauses. The main ones include: ${
            analysis?.clauses?.slice(0, 3).map(c => c.type).join(', ') || 'various legal provisions'
        }. Would you like me to explain any specific clause?`;
    }

    if (messageLower.includes('party') || messageLower.includes('who')) {
        const parties = analysis?.parties || [];
        if (parties.length > 0) {
            return `The parties involved are: ${parties.map(p => `${p.role} (${p.name})`).join(' and ')}`;
        }
        return 'The parties are not clearly identified in the document analysis.';
    }

    if (messageLower.includes('date') || messageLower.includes('when')) {
        const dates = analysis?.dates;
        if (dates?.effective) {
            return `The effective date is ${dates.effective}. ${dates.expiry ? `The expiry date is ${dates.expiry}.` : ''}`;
        }
        return 'No specific dates were identified in the document.';
    }

    if (messageLower.includes('recommend') || messageLower.includes('advice')) {
        const recommendations = analysis?.recommendations || [];
        if (recommendations.length > 0) {
            return `Here are my recommendations:\n\n${recommendations.map((r, i) => `${i + 1}. ${r}`).join('\n')}`;
        }
        return 'I recommend having a lawyer review this document before signing.';
    }

    // Default response
    return `I understand you're asking about: "${message}". Based on the document analysis, this is a ${
        analysis?.documentType || 'legal document'
    }. Could you please be more specific about what aspect you'd like to know more about? You can ask about risks, clauses, parties, dates, or recommendations.`;
}

module.exports = exports;
