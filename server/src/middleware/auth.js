const jwt = require('jsonwebtoken');
const supabase = require('../config/supabase');

const CLERK_SECRET_KEY = process.env.CLERK_SECRET_KEY;

const verifyClerkToken = async (token) => {
    try {
        const { createRemoteJWKSVerifier } = await import('@clerk/backend');
        const verifier = createRemoteJWKSVerifier({
            issuer: 'https://civil-donkey-36.clerk.accounts.dev',
            audience: 'legal-ai-platform'
        });
        const payload = await verifier.verify(token);
        return payload;
    } catch (error) {
        console.error('Clerk token verification failed:', error.message);
        return null;
    }
};

exports.protect = async (req, res, next) => {
    let token;
    let clerkUserId = req.headers['x-user-id'];

    if (
        req.headers.authorization &&
        req.headers.authorization.startsWith('Bearer')
    ) {
        token = req.headers.authorization.split(' ')[1];
    }

    try {
        if (clerkUserId) {
            if (!supabase) {
                return res.status(500).json({
                    success: false,
                    message: 'Database not configured'
                });
            }

            const { data: user, error } = await supabase
                .from('users')
                .select('id, name, email, role, is_active, clerk_user_id')
                .eq('clerk_user_id', clerkUserId)
                .single();

            if (error || !user) {
                return res.status(401).json({
                    success: false,
                    message: 'User not found. Please register first.'
                });
            }

            if (!user.is_active) {
                return res.status(401).json({
                    success: false,
                    message: 'User account is deactivated'
                });
            }

            req.user = user;
            req.user.clerkUserId = clerkUserId;
            return next();
        }

        if (!token) {
            return res.status(401).json({
                success: false,
                message: 'Not authorized to access this route'
            });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        
        if (!supabase) {
            return res.status(500).json({
                success: false,
                message: 'Database not configured'
            });
        }

        const { data: user, error } = await supabase
            .from('users')
            .select('id, name, email, role, is_active')
            .eq('id', decoded.id)
            .single();

        if (error || !user) {
            return res.status(401).json({
                success: false,
                message: 'User not found'
            });
        }

        if (!user.is_active) {
            return res.status(401).json({
                success: false,
                message: 'User account is deactivated'
            });
        }

        req.user = user;
        next();
    } catch (err) {
        return res.status(401).json({
            success: false,
            message: 'Not authorized to access this route'
        });
    }
};

exports.authorize = (...roles) => {
    return (req, res, next) => {
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: `User role '${req.user.role}' is not authorized to access this route`
            });
        }
        next();
    };
};

exports.generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRE
    });
};
