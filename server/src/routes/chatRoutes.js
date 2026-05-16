const express = require('express');
const router = express.Router();
const { chatWithDoc } = require('../controllers/chatController');
const { asyncHandler } = require('../middleware/errorHandler');

/**
 * @route   POST /api/chat/document
 * @desc    Chat with document using AI
 * @access  Public (can add auth later)
 */
router.post('/document', asyncHandler(chatWithDoc));

module.exports = router;
