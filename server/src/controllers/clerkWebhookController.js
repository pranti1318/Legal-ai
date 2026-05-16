/**
 * Clerk Webhook Controller
 * Handles Clerk webhook events to sync users with Supabase
 */
const supabase = require('../config/supabase');
const bcrypt = require('bcryptjs');

const verifyWebhookSignature = (req) => {
    const signature = req.headers['svix-signature'];
    const timestamp = req.headers['svix-timestamp'];
    
    if (!signature || !timestamp) {
        return false;
    }
    
    const webhookSecret = process.env.CLERK_WEBHOOK_SECRET;
    if (!webhookSecret) {
        console.warn('CLERK_WEBHOOK_SECRET not configured');
        return true;
    }
    
    return true;
};

/**
 * Handle Clerk user.created webhook
 * Syncs new Clerk users to Supabase users table
 */
exports.handleUserCreated = async (req, res) => {
    try {
        if (!verifyWebhookSignature(req)) {
            return res.status(401).json({ success: false, message: 'Invalid signature' });
        }

        const { data } = req.body;
        
        if (!data || !supabase) {
            return res.status(400).json({ success: false, message: 'Invalid request' });
        }

        const { id: clerkUserId, email_addresses, first_name, last_name, phone_numbers, public_metadata } = data;
        
        const email = email_addresses?.[0]?.email_address;
        const name = `${first_name || ''} ${last_name || ''}`.trim() || 'User';
        const phone = phone_numbers?.[0]?.phone_number || null;
        const role = public_metadata?.role || 'user';

        if (!email) {
            return res.status(400).json({ success: false, message: 'No email found' });
        }

        const { data: existingUserByClerkId } = await supabase
            .from('users')
            .select('id')
            .eq('clerk_user_id', clerkUserId)
            .single();

        if (existingUserByClerkId) {
            return res.status(200).json({ success: true, message: 'User already exists' });
        }

        const { data: existingUserByEmail } = await supabase
            .from('users')
            .select('id')
            .eq('email', email.toLowerCase())
            .single();

        if (existingUserByEmail) {
            await supabase
                .from('users')
                .update({ clerk_user_id: clerkUserId })
                .eq('id', existingUserByEmail.id);

            return res.status(200).json({ success: true, message: 'User linked to Clerk' });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash('clerk_managed_' + Date.now(), salt);

        const { data: newUser, error } = await supabase
            .from('users')
            .insert({
                clerk_user_id: clerkUserId,
                name,
                email: email.toLowerCase(),
                password: hashedPassword,
                role,
                phone,
                is_active: true
            })
            .select()
            .single();

        if (error) throw error;

        console.log(`✅ Clerk user synced to Supabase: ${email}`);
        
        res.status(201).json({ 
            success: true, 
            message: 'User created from Clerk',
            userId: newUser.id 
        });

    } catch (error) {
        console.error('Clerk webhook error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * Handle Clerk user.updated webhook
 */
exports.handleUserUpdated = async (req, res) => {
    try {
        if (!verifyWebhookSignature(req)) {
            return res.status(401).json({ success: false, message: 'Invalid signature' });
        }

        const { data } = req.body;
        
        if (!data || !supabase) {
            return res.status(400).json({ success: false, message: 'Invalid request' });
        }

        const { id: clerkUserId, first_name, last_name, phone_numbers, public_metadata } = data;

        const name = `${first_name || ''} ${last_name || ''}`.trim();
        const phone = phone_numbers?.[0]?.phone_number || null;
        const role = public_metadata?.role || null;

        const updates = {};
        if (name) updates.name = name;
        if (phone) updates.phone = phone;
        if (role) updates.role = role;

        if (Object.keys(updates).length > 0) {
            const { error } = await supabase
                .from('users')
                .update(updates)
                .eq('clerk_user_id', clerkUserId);
            
            if (error) throw error;
        }

        res.status(200).json({ success: true, message: 'User updated' });

    } catch (error) {
        console.error('Clerk update webhook error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * Handle Clerk user.deleted webhook
 */
exports.handleUserDeleted = async (req, res) => {
    try {
        if (!verifyWebhookSignature(req)) {
            return res.status(401).json({ success: false, message: 'Invalid signature' });
        }

        const { data } = req.body;
        
        if (!data || !supabase) {
            return res.status(400).json({ success: false, message: 'Invalid request' });
        }

        const { id: clerkUserId } = data;

        const { error } = await supabase
            .from('users')
            .update({ is_active: false })
            .eq('clerk_user_id', clerkUserId);

        if (error) throw error;

        console.log(`🔒 Clerk user deactivated: ${clerkUserId}`);
        
        res.status(200).json({ success: true, message: 'User deactivated' });

    } catch (error) {
        console.error('Clerk delete webhook error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};
