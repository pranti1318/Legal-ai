/**
 * Clerk Authentication Middleware
 * Provides Clerk JWT verification for protected routes
 */

let clerkMiddleware = null;
let clerkClient = null;
let CLERK_CONFIGURED = false;

try {
    const clerkExpress = require('@clerk/express');
    
    const secretKey = process.env.CLERK_SECRET_KEY;
    
    if (secretKey && !secretKey.includes('your_clerk') && !secretKey.includes('sk_test_your')) {
        clerkMiddleware = clerkExpress.clerkMiddleware;
        clerkClient = clerkExpress.clerkClient;
        CLERK_CONFIGURED = true;
        console.log('✅ Clerk authentication configured');
    } else {
        console.log('ℹ️  Clerk not configured - using custom JWT auth or x-user-id header');
    }
} catch (err) {
    console.log('ℹ️  Clerk SDK not available - using custom JWT auth');
}

/**
 * Protect routes with Clerk authentication
 */
const protectWithClerk = (req, res, next) => {
    if (CLERK_CONFIGURED && clerkMiddleware) {
        return clerkMiddleware()(req, res, async () => {
            try {
                const { userId } = req.auth || {};
                
                if (!userId) {
                    return res.status(401).json({
                        success: false,
                        message: 'Not authenticated via Clerk'
                    });
                }

                const supabase = require('../config/supabase');
                if (supabase) {
                    const { data: user } = await supabase
                        .from('users')
                        .select('id, name, email, role, is_active')
                        .eq('clerk_user_id', userId)
                        .single();

                    if (user) {
                        req.user = user;
                    } else {
                        req.user = { id: userId, role: 'user', clerk_user_id: userId };
                    }
                }

                next();
            } catch (err) {
                console.error('Clerk auth error:', err);
                return res.status(401).json({
                    success: false,
                    message: 'Authentication failed'
                });
            }
        });
    }
    
    const { protect } = require('./auth');
    return protect(req, res, next);
};

module.exports = {
    protectWithClerk,
    CLERK_CONFIGURED,
    clerkMiddleware: clerkMiddleware ? clerkMiddleware() : null
};
