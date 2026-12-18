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
        Inventory: db.from('inventory').select('bank_id,blood_group,available,updated_at').limit(1000),
        Camps: db.from('camps').select('id,title,organizer,venue,city,camp_date,lat,lng').order('camp_date',{ascending:false}).limit(500)
      };
      const results = await Promise.all(Object.entries(queries).map(async ([k,q])=>[k,await q]));
      const errors=[];
      for(const [k,r] of results){data[k]=r.data || []; if(r.error) errors.push(k+': '+r.error.message);}
      const groups=['A+','A-','B+','B-','AB+','AB-','O+','O-'];
      data['Blood Groups']=groups.map(group=>({
        blood_group:group,
        donors:data.Donors.filter(d=>String(d.blood_group||'').toUpperCase()===group).length,
        stockEntries:data.Inventory.filter(i=>String(i.blood_group||'').toUpperCase()===group).length,
        availableEntries:data.Inventory.filter(i=>String(i.blood_group||'').toUpperCase()===group&&i.available).length
      })).filter(item=>item.donors||item.stockEntries);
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
      if(active==='Banks'){
        const form=el('form',null,'admin-bank-form');
        form.innerHTML='';
        const fields=[
          ['name','Blood bank name','text','e.g. Government Blood Bank'],
          ['city','City','text','e.g. Machilipatnam'],
          ['address','Full address','text','Street, area, landmark'],
          ['phone','Contact number','tel','Contact number'],
          ['lat','Latitude','number','e.g. 16.1875'],
          ['lng','Longitude','number','e.g. 81.1389']
        ];
        const mapWrap=el('div',null,'admin-bank-map-wrap');
        const mapHeading=el('strong','Choose the bank location on the map','admin-bank-map-title');
        const mapHelp=el('p','Click anywhere on the map to place the pin, or drag the pin to adjust it.','admin-bank-help');
        const searchWrap=el('div',null,'admin-bank-map-search');
        const placeSearch=el('input');placeSearch.type='search';placeSearch.placeholder='Search city, area or address…';placeSearch.setAttribute('aria-label','Search map location');
        const searchButton=el('button','Search','admin-action');searchButton.type='button';
        const searchResults=el('div',null,'admin-bank-search-results');searchResults.setAttribute('aria-live','polite');
        searchWrap.append(placeSearch,searchButton);
        const mapCanvas=el('div',null,'admin-bank-map');
        mapCanvas.id='admin-bank-location-map';
        const mapActions=el('div',null,'admin-bank-map-actions');
        const locate=el('button','Use my current location','admin-action');locate.type='button';
        mapActions.append(locate);
        mapWrap.append(mapHeading,mapHelp,searchWrap,searchResults,mapCanvas,mapActions);
        form.append(mapWrap);
        const inputs={};
        for(const [name,labelText,type,placeholder] of fields){
          const coordinate=name==='lat'||name==='lng';
          const wrap=el('label',null,coordinate?'admin-bank-field admin-bank-coordinate-field':'admin-bank-field');
          wrap.append(el('span',coordinate?(name==='lat'?'Latitude':'Longitude'):labelText));
          const input=el('input');input.name=name;input.type=type;input.placeholder=placeholder;input.required=true;input.autocomplete='off';
          if(name==='phone'){input.maxLength=20;}
          if(name==='lat'){input.step='any';input.min='-90';input.max='90';input.inputMode='decimal';}
          if(name==='lng'){input.step='any';input.min='-180';input.max='180';input.inputMode='decimal';}
          inputs[name]=input;wrap.append(input);form.append(wrap);
        }
        const groupSection=el('fieldset',null,'admin-bank-groups-fieldset');
        const groupLegend=el('legend','Blood groups available at this bank');
        const groupHelp=el('p','Select every blood group this bank currently has in stock.','admin-bank-help');
        const groupOptions=el('div',null,'admin-bank-group-options');
        const selectedGroups=[];
        for(const group of ['A+','A-','B+','B-','AB+','AB-','O+','O-']){
          const label=el('label',null,'admin-bank-group-option');
          const checkbox=el('input');checkbox.type='checkbox';checkbox.name='blood_groups';checkbox.value=group;
          const text=el('span',group);
          label.append(checkbox,text);groupOptions.append(label);selectedGroups.push(checkbox);
        }
        groupSection.append(groupLegend,groupHelp,groupOptions);
        form.append(groupSection);
        const note=el('p','Click the map or drag the pin to fill these coordinates, or enter latitude and longitude here to move the pin precisely.','admin-bank-help');
        const submit=el('button','Add blood bank','admin-action');submit.type='submit';
        form.append(note,submit);
        form.addEventListener('submit',async event=>{
          event.preventDefault();
          if(!form.reportValidity())return;
          const values=Object.fromEntries(Object.entries(inputs).map(([key,input])=>[key,input.value.trim()]));
          const lat=Number(values.lat),lng=Number(values.lng);
          if(!values.lat||!values.lng||!Number.isFinite(lat)||lat < -90||lat > 90||!Number.isFinite(lng)||lng < -180||lng > 180){message('Please click the map to choose the blood bank location.');return;}
          const bloodGroups=selectedGroups.filter(input=>input.checked).map(input=>input.value);
          if(!bloodGroups.length){message('Select at least one blood group available at this bank.');return;}
          submit.disabled=true;message('Adding blood bank…');
          try{
            const result=await db.from('blood_banks').insert({
              name:values.name,city:values.city,address:values.address,phone:values.phone,
              lat,lng,verified:false
            }).select('id').single();
            if(result.error){message('Could not add blood bank: '+result.error.message);return;}
            const stockResult=await db.from('inventory').upsert(
              bloodGroups.map(blood_group=>({bank_id:result.data.id,blood_group,available:true})),
              {onConflict:'bank_id,blood_group'}
            );
            form.reset();
            await load();
            active='Banks';render();
            if(stockResult.error){
              message('Blood bank added, but its blood groups could not be saved: '+stockResult.error.message);
            }else{
              message('Blood bank added with '+bloodGroups.join(', ')+' marked available. Verify it from the Banks list to make it public.');
            }
          }catch(error){message('Could not add blood bank: '+error.message);}
          finally{submit.disabled=false;}
        });
        panel.append(form);
        if(window.L){
          const locationMap=L.map(mapCanvas).setView([20.5937,78.9629],5);
          L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors',maxZoom:19}).addTo(locationMap);
          let selectedMarker=null;
          const setPoint=(latlng)=>{
            inputs.lat.value=latlng.lat.toFixed(7);
            inputs.lng.value=latlng.lng.toFixed(7);
            if(!selectedMarker) selectedMarker=L.marker(latlng,{draggable:true}).addTo(locationMap);
            else selectedMarker.setLatLng(latlng);
            selectedMarker.off('dragend').on('dragend',()=>setPoint(selectedMarker.getLatLng()));
          };
          const updateMapFromCoordinates=()=>{
            const lat=Number(inputs.lat.value),lng=Number(inputs.lng.value);
            if(!inputs.lat.value.trim()||!inputs.lng.value.trim()||!Number.isFinite(lat)||!Number.isFinite(lng)||lat < -90||lat > 90||lng < -180||lng > 180)return;
            const point=L.latLng(lat,lng);
            if(!selectedMarker)selectedMarker=L.marker(point,{draggable:true}).addTo(locationMap);
            else selectedMarker.setLatLng(point);
            selectedMarker.off('dragend').on('dragend',()=>setPoint(selectedMarker.getLatLng()));
            locationMap.setView(point,16);
          };
          inputs.lat.addEventListener('change',updateMapFromCoordinates);
          inputs.lng.addEventListener('change',updateMapFromCoordinates);
          inputs.lat.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();updateMapFromCoordinates();}});
          inputs.lng.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();updateMapFromCoordinates();}});
          locationMap.on('click',event=>setPoint(event.latlng));
          const searchPlaces=async()=>{
            const query=placeSearch.value.trim();
            if(!query){searchResults.textContent='Enter a city, area or address to search.';return;}
            searchButton.disabled=true;searchResults.textContent='Searching places…';
            try{
              const url='https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&addressdetails=1&q='+encodeURIComponent(query);
              const response=await fetch(url,{headers:{'Accept':'application/json'}});
              if(!response.ok)throw new Error('Place search is temporarily unavailable.');
              const places=await response.json();searchResults.replaceChildren();
              if(!places.length){searchResults.textContent='No matching places found. Try a nearby city or a more specific name.';return;}
              for(const place of places){
                const option=el('button',place.display_name,'admin-bank-search-result');option.type='button';
                option.addEventListener('click',()=>{
                  const point=L.latLng(Number(place.lat),Number(place.lon));
                  locationMap.setView(point,16);setPoint(point);searchResults.replaceChildren();
                  searchResults.textContent='Location selected. Click the map or drag the pin to fine-tune it.';
                });
                searchResults.append(option);
              }
            }catch(error){searchResults.textContent=error.message||'Could not search for that place.';}
            finally{searchButton.disabled=false;}
          };
          searchButton.addEventListener('click',searchPlaces);
          placeSearch.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();searchPlaces();}});
          locate.addEventListener('click',()=>{
            if(!navigator.geolocation){message('Location is not supported by this browser.');return;}
            message('Getting your current location…');
            navigator.geolocation.getCurrentPosition(({coords})=>{
              const point=L.latLng(coords.latitude,coords.longitude);
              locationMap.setView(point,16);setPoint(point);message('Current location selected. Adjust the pin if needed.');
            },()=>message('Could not get your location. Allow location access in your browser.'),{enableHighAccuracy:true,timeout:12000});
          });
          setTimeout(()=>locationMap.invalidateSize(),100);
        }else{
          mapCanvas.textContent='Map could not load. Please refresh the page.';
          locate.disabled=true;
        }
      }
      if(active==='Camps'){
        const form=el('form',null,'admin-camp-form');
        const fields=[
          ['title','Camp name','text','e.g. Community Blood Donation Camp'],
          ['organizer','Organiser','text','Hospital, organisation or team'],
          ['venue','Venue','text','Hospital, college or event location'],
          ['city','City','text','e.g. Machilipatnam'],
          ['camp_date','Camp date','date',''],
          ['lat','Latitude (optional)','number','Choose a point on the map'],
          ['lng','Longitude (optional)','number','Choose a point on the map']
        ];
        const inputs={};
        const mapWrap=el('div',null,'admin-camp-map-wrap');
        mapWrap.append(el('strong','Pin the camp location (optional)','admin-camp-map-title'));
        mapWrap.append(el('p','Search for the venue, click the map or drag the pin. You can still add a camp without coordinates.','admin-camp-map-help'));
        const searchRow=el('div',null,'admin-camp-map-search');
        const searchInput=el('input');searchInput.type='search';searchInput.placeholder='Search venue, area or city…';searchInput.setAttribute('aria-label','Search camp location');
        const searchBtn=el('button','Search','admin-action');searchBtn.type='button';
        searchRow.append(searchInput,searchBtn);
        const searchResults=el('div',null,'admin-camp-map-results');searchResults.setAttribute('aria-live','polite');
        const mapCanvas=el('div',null,'admin-camp-map');mapCanvas.id='admin-camp-location-map';
        mapWrap.append(searchRow,searchResults,mapCanvas);
        form.append(mapWrap);
        for(const [name,labelText,type,placeholder] of fields){
          const label=el('label',null,'admin-camp-field'+(name==='lat'||name==='lng'?' admin-camp-coordinate':''));
          label.append(el('span',labelText));
          const input=el('input');input.name=name;input.type=type;input.placeholder=placeholder;input.autocomplete='off';
          input.required=!['lat','lng'].includes(name);
          if(name==='camp_date')input.min=new Date().toISOString().slice(0,10);
          if(name==='lat'){input.step='any';input.min='-90';input.max='90';}
          if(name==='lng'){input.step='any';input.min='-180';input.max='180';}
          inputs[name]=input;label.append(input);form.append(label);
        }
        const submit=el('button','Add donation camp','admin-action');submit.type='submit';
        form.append(submit);
        form.addEventListener('submit',async event=>{
          event.preventDefault();
          if(!form.reportValidity())return;
          const values=Object.fromEntries(Object.entries(inputs).map(([key,input])=>[key,input.value.trim()]));
          const hasLat=!!values.lat,hasLng=!!values.lng;
          if(hasLat!==hasLng){message('Enter both latitude and longitude, or leave both blank.');return;}
          if(hasLat){
            const lat=Number(values.lat),lng=Number(values.lng);
            if(!Number.isFinite(lat)||lat < -90||lat > 90||!Number.isFinite(lng)||lng < -180||lng > 180){message('Please choose a valid map location.');return;}
            values.lat=lat;values.lng=lng;
          }else{delete values.lat;delete values.lng;}
          submit.disabled=true;message('Adding donation camp…');
          try{
            const result=await db.from('camps').insert(values).select('id').single();
            if(result.error){message('Could not add camp: '+result.error.message);return;}
            form.reset();
            await load();active='Camps';render();
            message('Donation camp added successfully.');
          }catch(error){message('Could not add camp: '+error.message);}
          finally{submit.disabled=false;}
        });
        panel.append(form);
        if(window.L){
          const campMap=L.map(mapCanvas).setView([20.5937,78.9629],5);
          L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors',maxZoom:19}).addTo(campMap);
          let marker=null;
          const setPoint=point=>{
            inputs.lat.value=point.lat.toFixed(7);inputs.lng.value=point.lng.toFixed(7);
            if(!marker)marker=L.marker(point,{draggable:true}).addTo(campMap);else marker.setLatLng(point);
            marker.off('dragend').on('dragend',()=>setPoint(marker.getLatLng()));
          };
          const syncPoint=()=>{
            if(!inputs.lat.value.trim()||!inputs.lng.value.trim())return;
            const lat=Number(inputs.lat.value),lng=Number(inputs.lng.value);
            if(Number.isFinite(lat)&&lat>=-90&&lat<=90&&Number.isFinite(lng)&&lng>=-180&&lng<=180){
              const point=L.latLng(lat,lng);campMap.setView(point,15);setPoint(point);
            }
          };
          inputs.lat.addEventListener('change',syncPoint);inputs.lng.addEventListener('change',syncPoint);
          campMap.on('click',event=>setPoint(event.latlng));
          const search=async()=>{
            const query=searchInput.value.trim();if(!query){searchResults.textContent='Enter a venue or city to search.';return;}
            searchBtn.disabled=true;searchResults.textContent='Searching…';
            try{
              const response=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q='+encodeURIComponent(query),{headers:{Accept:'application/json'}});
              if(!response.ok)throw new Error('Place search is temporarily unavailable.');
              const places=await response.json();searchResults.replaceChildren();
              if(!places.length){searchResults.textContent='No matching places found.';return;}
              for(const place of places){
                const option=el('button',place.display_name,'admin-camp-map-result');option.type='button';
                option.onclick=()=>{const point=L.latLng(Number(place.lat),Number(place.lon));campMap.setView(point,16);setPoint(point);searchResults.textContent='Location selected. Drag the pin to adjust it.';};
                searchResults.append(option);
              }
            }catch(error){searchResults.textContent=error.message;}
            finally{searchBtn.disabled=false;}
          };
          searchBtn.onclick=search;
          searchInput.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();search();}});
          setTimeout(()=>campMap.invalidateSize(),100);
        }else{mapCanvas.textContent='Map could not load. You can still enter coordinates manually.';}
        panel.append(el('h3','Existing camps','admin-camp-list-heading'));
        if(!data.Camps.length){panel.append(el('p','No camps have been added yet.'));return;}
        for(const camp of data.Camps){
          const card=el('article',null,'admin-camp-record');
          const details=el('div',null,'admin-camp-record-details');
          details.append(el('strong',camp.title),el('p',camp.organizer+' · '+camp.venue+', '+camp.city),el('span',new Date(camp.camp_date+'T00:00:00').toLocaleDateString()));
          if(camp.lat!=null&&camp.lng!=null)details.append(el('a','Open map location ↗','admin-camp-map-link'));
          card.append(details);panel.append(card);
          const link=details.querySelector('a');
          if(link){link.href='https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(camp.lat+','+camp.lng);link.target='_blank';link.rel='noopener noreferrer';}
        }
        return;
      }
      if(active==='Blood Groups'){
        panel.append(el('p','Blood groups found in registered donors and bank inventory. Counts are based on the records currently loaded.'));
        if(!data[active].length) panel.append(el('p','No blood groups are recorded yet.'));
        const grid=el('div',null,'admin-blood-group-grid');
        for(const item of data[active]){
          const card=el('article',null,'admin-blood-group-card');
          card.append(el('strong',item.blood_group,'admin-blood-type'));
          const counts=el('div',null,'admin-blood-group-counts');
          counts.append(el('span',item.donors+' registered donors'),el('span',item.stockEntries+' bank stock entries'),el('span',item.availableEntries+' available entries'));
          card.append(counts);grid.append(card);
        }
        panel.append(grid);
        return;
      }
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
          const bankStock=data.Inventory.filter(item=>item.bank_id===r.id);
          const groupLine=el('div',null,'admin-bank-blood-groups');
          groupLine.append(el('span','Blood groups:','admin-bank-groups-label'));
          if(!bankStock.length){
            groupLine.append(el('span','No blood groups added yet','admin-bank-no-groups'));
          }else{
            for(const item of bankStock){
              const chip=el('span',item.blood_group+' · '+(item.available?'Available':'Unavailable'),'admin-bank-group-chip');
              chip.classList.add(item.available?'is-available':'is-unavailable');
              groupLine.append(chip);
            }
          }
          info.append(groupLine);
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