/**
 * Clerk Webhook Routes
 * Handles Clerk authentication webhook events
 */
const express = require('express');
const router = express.Router();
const {
    handleUserCreated,
    handleUserUpdated,
    handleUserDeleted
} = require('../controllers/clerkWebhookController');

// Clerk webhook endpoints
router.post('/user-created', handleUserCreated);
router.post('/user-updated', handleUserUpdated);
router.post('/user-deleted', handleUserDeleted);

// Generic webhook handler (routes based on event type)
router.post('/', (req, res) => {
    const eventType = req.body?.type;
    
    switch (eventType) {
        case 'user.created':
            return handleUserCreated(req, res);
        case 'user.updated':
            return handleUserUpdated(req, res);
        case 'user.deleted':
            return handleUserDeleted(req, res);
        default:
            return res.status(200).json({ 
                success: true, 
                message: `Event type '${eventType}' acknowledged` 
            });
    }
});

module.exports = router;
