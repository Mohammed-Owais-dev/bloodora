import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });
const canGive: Record<string, string[]> = {
  'O-':['O-'], 'O+':['O-','O+'], 'A-':['O-','A-'], 'A+':['O-','O+','A-','A+'],
  'B-':['O-','B-'], 'B+':['O-','O+','B-','B+'],
  'AB-':['O-','A-','B-','AB-'], 'AB+':['O-','O+','A-','A+','B-','B+','AB-','AB+']
};

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply({ error: 'Method not allowed' }, 405);
  const service = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const token = req.headers.get('Authorization')?.replace('Bearer ', '') ?? '';
  if (!token) return reply({ error: 'Authentication required' }, 401);
  const { data: { user }, error: authError } = await service.auth.getUser(token);
  if (authError || !user) return reply({ error: 'Invalid session' }, 401);

  const body = await req.json().catch(() => ({}));
  if (typeof body.requestId !== 'string') return reply({ error: 'requestId is required' }, 400);
  const { data: request, error: requestError } = await service.from('requests')
    .select('id,user_id,blood_group,hospital,units,contact,city,status').eq('id', body.requestId).maybeSingle();
  if (requestError || !request) return reply({ error: 'Request not found' }, 404);
  const { data: profile } = await service.from('profiles').select('role').eq('id', user.id).maybeSingle();
  if (profile?.role !== 'admin') return reply({ error: 'Admins only' }, 403);
  if (request.status !== 'verified') return reply({ error: 'Approve the request before notifying donors' }, 409);

  const compatible = canGive[request.blood_group] ?? [];
  let offset = 0, notified = 0;
  while (true) {
    const { data: donors, error } = await service.from('donors').select('user_id')
      .eq('available', true).in('blood_group', compatible).neq('user_id', request.user_id)
      .order('user_id').range(offset, offset + 499);
    if (error) return reply({ error: 'Could not find compatible donors' }, 500);
    const rows = (donors ?? []).map(d => ({
      user_id: d.user_id, request_id: request.id, blood_group: request.blood_group,
      hospital: request.hospital, city: request.city, units: request.units, contact: request.contact
    }));
    if (rows.length) {
      const { error: insertError } = await service.from('notifications').upsert(rows, {
        onConflict: 'user_id,request_id', ignoreDuplicates: true
      });
      if (insertError) return reply({ error: 'Could not create donor notifications' }, 500);
      notified += rows.length;
    }
    if (!donors || donors.length < 500) break;
    offset += 500;
  }
  return reply({ notified, compatibleGroups: compatible });
});