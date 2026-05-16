const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.warn('⚠️  Supabase credentials not configured');
    console.warn('   Add SUPABASE_URL and SUPABASE_SERVICE_KEY to .env');
}

const supabase = supabaseUrl && supabaseKey 
    ? createClient(supabaseUrl, supabaseKey, {
        auth: {
            autoRefreshToken: false,
            persistSession: false
        },
        global: {
            headers: {
                'X-Client-Info': 'legal-ai-server'
            }
        },
        db: {
            schema: 'public'
        }
    })
    : null;

module.exports = supabase;
