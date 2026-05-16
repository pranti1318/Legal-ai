const supabase = require('../config/supabase');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

/**
 * Upload and analyze document
 * @route POST /api/documents/upload
 */
exports.uploadDocument = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'Please upload a file'
            });
        }

        if (!supabase) {
            return res.status(500).json({
                success: false,
                message: 'Database not configured'
            });
        }

        const { originalname, filename, path: filePath, mimetype, size } = req.file;
        
        // Determine file type
        let fileType = 'pdf';
        if (mimetype.startsWith('image/')) {
            fileType = 'image';
        } else if (mimetype.includes('word') || mimetype.includes('document')) {
            fileType = 'doc';
        }

        // Create document record
        const { data: document, error: docError } = await supabase
            .from('documents')
            .insert({
                user_id: req.user.id,
                original_name: originalname,
                file_name: filename,
                file_path: filePath,
                file_type: fileType,
                file_size: size,
                status: 'processing'
            })
            .select()
            .single();

        if (docError) throw docError;

        // Emit socket event
        const io = req.app.get('io');
        if (io) {
            io.to(req.user.id).emit('documentUploaded', {
                documentId: document.id,
                fileName: originalname
            });
        }

        // Send to AI service for analysis (async)
        analyzeDocumentAsync(document, filePath, req.app);

        res.status(201).json({
            success: true,
            data: document,
            message: 'Document uploaded successfully. Analysis in progress...'
        });

    } catch (error) {
        console.error('Upload error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to upload document',
            error: error.message
        });
    }
};

/**
 * Analyze document asynchronously
 */
async function analyzeDocumentAsync(document, filePath, app) {
    try {
        // Read file
        const fileBuffer = fs.readFileSync(filePath);
        const base64File = fileBuffer.toString('base64');

        // Call AI service
        const aiServiceUrl = process.env.AI_SERVICE_URL || 'http://localhost:8000';
        const response = await axios.post(`${aiServiceUrl}/analyze`, {
            file: base64File,
            fileName: document.original_name,
            fileType: document.file_type
        }, {
            timeout: 60000 // 60 seconds
        });

        const { ocrText, analysis } = response.data;

        // Update document with analysis
        const { error: updateError } = await supabase
            .from('documents')
            .update({
                status: 'analyzed',
                ocr_text: ocrText,
                analysis: analysis,
                analyzed_at: new Date().toISOString()
            })
            .eq('id', document.id);

        if (updateError) throw updateError;

        // Emit socket event
        const io = app.get('io');
        if (io) {
            io.to(document.user_id).emit('documentAnalysisComplete', {
                documentId: document.id,
                analysis
            });
        }

        console.log(`✅ Document ${document.id} analyzed successfully`);

    } catch (error) {
        console.error('Analysis error:', error);

        // Update document with error
        await supabase
            .from('documents')
            .update({
                status: 'failed',
                processing_error: error.message
            })
            .eq('id', document.id);

        // Emit error event
        const io = app.get('io');
        if (io) {
            io.to(document.user_id).emit('documentAnalysisFailed', {
                documentId: document.id,
                error: error.message
            });
        }
    }
}

/**
 * Get all user documents
 * @route GET /api/documents
 */
exports.getDocuments = async (req, res) => {
    try {
        if (!supabase) {
            return res.status(500).json({
                success: false,
                message: 'Database not configured'
            });
        }

        const { data: documents, error } = await supabase
            .from('documents')
            .select('*')
            .eq('user_id', req.user.id)
            .order('created_at', { ascending: false });

        if (error) throw error;

        res.json({
            success: true,
            count: documents.length,
            data: documents
        });

    } catch (error) {
        console.error('Get documents error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get documents',
            error: error.message
        });
    }
};

/**
 * Get single document
 * @route GET /api/documents/:id
 */
exports.getDocument = async (req, res) => {
    try {
        if (!supabase) {
            return res.status(500).json({
                success: false,
                message: 'Database not configured'
            });
        }

        const { data: document, error } = await supabase
            .from('documents')
            .select('*')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (error || !document) {
            return res.status(404).json({
                success: false,
                message: 'Document not found'
            });
        }

        res.json({
            success: true,
            data: document
        });

    } catch (error) {
        console.error('Get document error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get document',
            error: error.message
        });
    }
};

/**
 * Delete document
 * @route DELETE /api/documents/:id
 */
exports.deleteDocument = async (req, res) => {
    try {
        if (!supabase) {
            return res.status(500).json({
                success: false,
                message: 'Database not configured'
            });
        }

        // Get document first
        const { data: document, error: getError } = await supabase
            .from('documents')
            .select('*')
            .eq('id', req.params.id)
            .eq('user_id', req.user.id)
            .single();

        if (getError || !document) {
            return res.status(404).json({
                success: false,
                message: 'Document not found'
            });
        }

        // Delete file from filesystem
        if (document.file_path && fs.existsSync(document.file_path)) {
            fs.unlinkSync(document.file_path);
        }

        // Delete from database
        const { error: deleteError } = await supabase
            .from('documents')
            .delete()
            .eq('id', req.params.id);

        if (deleteError) throw deleteError;

        // Notify client in real-time
        const io = req.app.get('io');
        if (io) {
            io.to(req.user.id).emit('documentDeleted', { documentId: req.params.id });
        }

        res.json({
            success: true,
            message: 'Document deleted successfully'
        });

    } catch (error) {
        console.error('Delete document error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to delete document',
            error: error.message
        });
    }
};

exports.getLlamaIndexAgent = async (req, res) => {
    try {
        const { documentId } = req.params;
        
        const { data: document, error } = await supabase
            .from('documents')
            .select('*')
            .eq('id', documentId)
            .eq('user_id', req.user.id)
            .single();
        
        if (error || !document) {
            return res.status(404).json({
                success: false,
                message: 'Document not found'
            });
        }
        
        const aiServiceUrl = process.env.AI_SERVICE_URL || 'http://localhost:8000';
        
        const FormData = require('form-data');
        
        const form = new FormData();
        form.append('file', fs.createReadStream(document.file_path));
        
        const response = await axios.post(
            `${aiServiceUrl}/llamaindex/upload-and-analyze`,
            form,
            {
                headers: form.getHeaders(),
                timeout: 120000
            }
        );
        
        res.json({
            success: true,
            handler_id: response.data.handler_id,
            file_id: response.data.file_id
        });
        
    } catch (error) {
        console.error('LlamaIndex agent error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to initialize agent',
            error: error.message
        });
    }
};

exports.chatWithLlamaIndexAgent = async (req, res) => {
    try {
        const { documentId } = req.params;
        const { handler_id, message, events } = req.body;
        
        if (!handler_id || !message) {
            return res.status(400).json({
                success: false,
                message: 'handler_id and message are required'
            });
        }
        
        const aiServiceUrl = process.env.AI_SERVICE_URL || 'http://localhost:8000';
        
        const response = await axios.post(
            `${aiServiceUrl}/llamaindex/chat/${handler_id}`,
            { message, events },
            { timeout: 60000 }
        );
        
        res.json({
            success: true,
            response: response.data.response
        });
        
    } catch (error) {
        console.error('Chat error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to send message',
            error: error.message
        });
    }
};

module.exports = exports;
