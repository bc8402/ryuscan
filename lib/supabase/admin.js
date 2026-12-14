import 'server-only';
import { createClient } from '@supabase/supabase-js';

// Service-role client. Server only: it bypasses row level security, so every
// API route checks who the user is and what they may do before using it.
let admin;
export function supabaseAdmin() {
  if (!admin) {
    admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return admin;
}
