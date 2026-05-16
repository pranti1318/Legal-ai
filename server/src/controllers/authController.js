const supabase = require('../config/supabase');
const bcrypt = require('bcryptjs');
const { generateToken } = require('../middleware/auth');
const { validationResult } = require('express-validator');

/**
 * Register new user
 * @route POST /api/auth/register
 */
exports.register = async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ success: false, errors: errors.array() });
        }

        const { name, email, password, role, phone } = req.body;

        if (!supabase) {
            return res.status(500).json({
                success: false,
                message: 'Database not configured. Please add Supabase credentials to .env'
            });
        }

        // Check if user exists
        const { data: existingUser } = await supabase
            .from('users')
            .select('id')
            .eq('email', email.toLowerCase())
            .single();

        if (existingUser) {
            return res.status(400).json({
                success: false,
                message: 'User already exists with this email'
            });
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Create user
        const { data: user, error: userError } = await supabase
            .from('users')
            .insert({
                name,
                email: email.toLowerCase(),
                password: hashedPassword,
                role: role || 'user',
                phone
            })
            .select()
            .single();

        if (userError) throw userError;

        // If registering as lawyer, create lawyer profile
        if (role === 'lawyer') {
            const { error: lawyerError } = await supabase
                .from('lawyers')
                .insert({
                    user_id: user.id,
                    bar_number: 'PENDING',
                    experience: 0,
                    hourly_rate: 0,
                    specializations: [],
                    languages: []
                });

            if (lawyerError) {
                console.error('Error creating lawyer profile:', lawyerError);
            }
        }

        const token = generateToken(user.id);

        res.status(201).json({
            success: true,
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Server error during registration'
        });
    }
};

/**
 * Login user
 * @route POST /api/auth/login
 */
exports.login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please provide an email and password'
            });
        }

        if (!supabase) {
            return res.status(500).json({
                success: false,
                message: 'Database not configured'
            });
        }

        // Get user with password
        const { data: user, error } = await supabase
            .from('users')
            .select('*')
            .eq('email', email.toLowerCase())
            .single();

        if (error || !user) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials'
            });
        }

        // Check password
        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials'
            });
        }

        if (!user.is_active) {
            return res.status(401).json({
                success: false,
                message: 'Account is deactivated. Please contact support.'
            });
        }

        const token = generateToken(user.id);

        // Get lawyer profile if user is a lawyer
        let lawyerProfile = null;
        if (user.role === 'lawyer') {
            const { data: lawyer } = await supabase
                .from('lawyers')
                .select('id, is_verified')
                .eq('user_id', user.id)
                .single();
            
            lawyerProfile = lawyer;
        }

        res.status(200).json({
            success: true,
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                lawyerProfile
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error during login'
        });
    }
};

/**
 * Get current logged in user
 * @route GET /api/auth/me
 */
exports.getMe = async (req, res) => {
    try {
        if (!supabase) {
            return res.status(500).json({
                success: false,
                message: 'Database not configured'
            });
        }

        const { data: user, error } = await supabase
            .from('users')
            .select('id, name, email, role, phone, avatar, is_active, created_at')
            .eq('id', req.user.id)
            .single();

        if (error || !user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        let lawyerProfile = null;
        if (user.role === 'lawyer') {
            const { data: lawyer } = await supabase
                .from('lawyers')
                .select('*')
                .eq('user_id', user.id)
                .single();
            
            lawyerProfile = lawyer;
        }

        res.status(200).json({
            success: true,
            data: {
                ...user,
                lawyerProfile
            }
        });
    } catch (error) {
        console.error('Get me error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

/**
 * Update user details
 * @route PUT /api/auth/updatedetails
 */
exports.updateDetails = async (req, res) => {
    try {
        const fieldsToUpdate = {};
        
        if (req.body.name) fieldsToUpdate.name = req.body.name;
        if (req.body.phone) fieldsToUpdate.phone = req.body.phone;

        if (Object.keys(fieldsToUpdate).length === 0) {
            return res.status(400).json({
                success: false,
                message: 'No fields to update'
            });
        }

        const { data: user, error } = await supabase
            .from('users')
            .update(fieldsToUpdate)
            .eq('id', req.user.id)
            .select()
            .single();

        if (error) throw error;

        res.status(200).json({
            success: true,
            data: user
        });
    } catch (error) {
        console.error('Update details error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

/**
 * Update password
 * @route PUT /api/auth/updatepassword
 */
exports.updatePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;

        if (!currentPassword || !newPassword) {
            return res.status(400).json({
                success: false,
                message: 'Please provide current and new password'
            });
        }

        // Get user with password
        const { data: user, error } = await supabase
            .from('users')
            .select('password')
            .eq('id', req.user.id)
            .single();

        if (error || !user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        // Check current password
        const isMatch = await bcrypt.compare(currentPassword, user.password);

        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: 'Current password is incorrect'
            });
        }

        // Hash new password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(newPassword, salt);

        // Update password
        const { error: updateError } = await supabase
            .from('users')
            .update({ password: hashedPassword })
            .eq('id', req.user.id);

        if (updateError) throw updateError;

        const token = generateToken(req.user.id);

        res.status(200).json({
            success: true,
            token,
            message: 'Password updated successfully'
        });
    } catch (error) {
        console.error('Update password error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

module.exports = exports;
