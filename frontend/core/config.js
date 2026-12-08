// Supabase public configuration. Publishable key is safe for browser use when RLS/auth is enforced.
window.IPSRS_SUPABASE_URL = 'https://tcrmlhfsroyhaxdfwyll.supabase.co';
window.IPSRS_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_TtDuzNo7h_668fq_7x4Sog_ZvYcFgmq';
window.IPSRS_SUPABASE_API_URL = window.IPSRS_SUPABASE_URL + '/functions/v1/ipsrs-api';
// Login petugas lewat server (09-12-2026): nama login dicari di database, bukan di tampilan.
window.IPSRS_LOGIN_URL = window.IPSRS_SUPABASE_URL + '/functions/v1/ipsrs-login';
