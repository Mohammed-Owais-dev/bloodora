(async () => {
  const root = document.querySelector('#admin-content');
  const status = document.querySelector('#msg');
  const message = s => { status.textContent = s; };
  root.hidden = true;
  try {
    const {data:{user},error} = await db.auth.getUser();
    if(error || !user){ location.replace('login.html?next=admin-dashboard.html'); return; }
    const {data:profile,error:pe} = await db.from('profiles').select('role').eq('id',user.id).maybeSingle();
    if(pe || profile?.role !== 'admin'){ message('Admin access required.'); return; }
    root.hidden = false;
    let active = 'Requests', data = {};
    const el = (tag,txt,cls) => { const n=document.createElement(tag); if(txt!=null)n.textContent=txt; if(cls)n.className=cls; return n; };
    async function load(){
      message('Loading dashboard…');
      const queries = {
        Requests: db.from('requests').select('id,blood_group,units,hospital,status,created_at').order('created_at',{ascending:false}).limit(500),
        Banks: db.from('blood_banks').select('id,name,city,verified').limit(500),
        Donors: db.from('donors').select('blood_group,city,available').limit(500),
        Inventory: db.from('inventory').select('bank_id,blood_group,available,updated_at').limit(1000)
      };
      const results = await Promise.all(Object.entries(queries).map(async ([k,q])=>[k,await q]));
      const errors=[];
      for(const [k,r] of results){data[k]=r.data || []; if(r.error) errors.push(k+': '+r.error.message);}
      render();
      message(errors.length ? errors.join(' | ') : 'Dashboard updated. Counts reflect loaded records.');
    }
    async function act(query){
      message('Saving…');
      const r=await query;
      if(r.error){message(r.error.message);return false;}
      await load(); return true;
    }
    function render(){
      const stats=document.querySelector('#admin-stats'); stats.replaceChildren();
      for(const [label,num] of [['Loaded donors',data.Donors.length],['Verified banks',data.Banks.filter(b=>b.verified).length],['Pending requests',data.Requests.filter(r=>r.status==='pending').length],['Available stock entries',data.Inventory.filter(i=>i.available).length]]){
        const c=el('div',null,'admin-stat');c.append(el('strong',num),el('span',label));stats.append(c);
      }
      const tabs=document.querySelector('#admin-tabs'); tabs.replaceChildren();
      for(const name of Object.keys(data)){
        const b=el('button',name);b.setAttribute('aria-selected',String(name===active));b.onclick=()=>{active=name;render();};tabs.append(b);
      }
      const panel=document.querySelector('#admin-records');panel.replaceChildren(el('h2',active));
      if(!data[active].length) panel.append(el('p','No records available.'));
      for(const r of data[active]){
        const row=el('article',null,'admin-record'), info=el('div'), actions=el('div',null,'admin-actions');
        const action=(label,fn)=>{const b=el('button',label,'admin-action');b.onclick=async()=>{b.disabled=true;try{await fn();}catch(e){message(e.message);}finally{b.disabled=false;}};actions.append(b);};
        if(active==='Requests'){
          info.append(el('strong',r.hospital+' · '+r.blood_group),el('p',r.units+' units · '+r.status));
          if(r.status==='pending'){
            action('Approve & notify',async()=>{if(!confirm('Verify this request and notify donors?'))return;const res=await db.from('requests').update({status:'verified'}).eq('id',r.id).eq('status','pending').select('id');if(res.error || !res.data?.length){message(res.error?.message||'Request already changed.');return;}const n=await db.functions.invoke('notify-donors',{body:{requestId:r.id}});await load();if(n.error)message('Verified, but notification failed: '+n.error.message);});
            action('Reject',()=>confirm('Reject this request?')&&act(db.from('requests').update({status:'rejected'}).eq('id',r.id).eq('status','pending')));
          }
        } else if(active==='Banks'){
          info.append(el('strong',r.name),el('p',r.city+' · '+(r.verified?'Verified':'Pending')));
          action(r.verified?'Unverify':'Verify',()=>confirm('Change bank verification?')&&act(db.from('blood_banks').update({verified:!r.verified}).eq('id',r.id)));
        } else if(active==='Donors'){
          info.append(el('strong',r.blood_group+' · '+r.city),el('p',r.available?'Available':'Unavailable'));
        } else {
          const bank=data.Banks.find(b=>b.id===r.bank_id);
          info.append(el('strong',(bank?.name||'Bank')+' · '+r.blood_group),el('p',r.available?'Available':'Unavailable'));
          action(r.available?'Mark unavailable':'Mark available',()=>confirm('Change stock availability?')&&act(db.from('inventory').update({available:!r.available}).eq('bank_id',r.bank_id).eq('blood_group',r.blood_group)));
        }
        row.append(info,actions);panel.append(row);
      }
    }
    document.querySelector('#admin-refresh').onclick=()=>load().catch(e=>message(e.message));
    await load();
  }catch(e){message(e.message||'Unable to load dashboard.');}
})();