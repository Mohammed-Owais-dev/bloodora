import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type'
};
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });
const canGive: Record<string, string[]> = {
  'O-': ['O-'], 'O+': ['O-','O+'], 'A-': ['O-','A-'], 'A+': ['O-','O+','A-','A+'],
  'B-': ['O-','B-'], 'B+': ['O-','O+','B-','B+'], 'AB-': ['O-','A-','B-','AB-'],
  'AB+': ['O-','O+','A-','A+','B-','B+','AB-','AB+']
};

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const token = req.headers.get('Authorization')?.replace('Bearer ', '') ?? '';
  const { data: { user } } = await db.auth.getUser(token);
  const { data: me } = await db.from('profiles').select('role').eq('id', user?.id ?? null).maybeSingle();
  if (me?.role !== 'admin') return reply({ error: 'Admins only' }, 403);

  const { requestId } = await req.json();
  const { data: r } = await db.from('requests').select().eq('id', requestId).eq('status', 'verified').single();
  if (!r) return reply({ error: 'Verified request not found' }, 404);
  const { data: donors } = await db.from('donors').select('user_id')
    .eq('available', true).ilike('city', r.city).in('blood_group', canGive[r.blood_group] ?? []).limit(50);

  let sent = 0;
  for (const d of donors ?? []) {
    const { data } = await db.auth.admin.getUserById(d.user_id);
    if (!data.user?.email) continue;
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: Deno.env.get('FROM_EMAIL') ?? 'onboarding@resend.dev',
        to: data.user.email,
        subject: `${r.blood_group} blood needed in ${r.city}`,
        text: `${r.hospital} needs ${r.units} unit(s). If you can help, contact ${r.contact}. If not, ignore this email, or turn off donor alerts in My account.`
      })
    });
    if (res.ok) sent++;
  }
  return reply({ sent });
});
