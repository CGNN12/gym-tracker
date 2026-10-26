import { createClient } from '@supabase/supabase-js'

// Both are public by design: the publishable key only allows what the RLS policies allow
// (each signed-in user sees their own rows), see supabase/migrations.
const SUPABASE_URL = 'https://ijitnikoymrtyxkxdoku.supabase.co'
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_pWMzx2VZxxFGt2tyLWTcJA_j1vksmW5'

/** The cloud copy. The sign-in is remembered (localStorage) and refreshed automatically. */
export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)
