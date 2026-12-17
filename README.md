# BloodLink
HTML, CSS, JavaScript, Supabase and OpenStreetMap.

## Setup
1. In the Supabase SQL Editor run migrations 001 to 004 in order, then seed.sql (optional).
2. Put the project URL and anon key in js/config/supabase.js.
3. Open index.html with VS Code Live Server.

## Email alerts
    supabase login
    supabase link --project-ref YOUR-PROJECT-REF
    supabase secrets set RESEND_API_KEY=your-key
    supabase functions deploy notify-donors
