// Project Settings > API. Use only the anon/publishable key, never service_role.
const SUPABASE_URL = 'https://lpzmbspvagjlggpsijyh.supabase.co';
const SUPABASE_KEY = 'sb_publishable_7__RXrbCdbO0g0tw_C_otw_t2JgwChy';
const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
