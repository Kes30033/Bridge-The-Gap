/* Bridge The Gap · Supabase connection.
   Both values are public by design. What a visitor can see or change is
   decided by the database rules in supabase/migrations.
   Never put a secret key or the database password in this repo. */
window.btgCreateClient = (auth) => window.supabase.createClient(
  "https://vejsmpjimfeyugsvruor.supabase.co",
  "sb_publishable_-qR8U9NPFLfAn-hcL_uO6g_NkS0taa8",
  { auth }
);
window.btgSupabase = window.btgCreateClient({});
