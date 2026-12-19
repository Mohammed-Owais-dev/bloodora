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
    let active = 'Requests', data = {}, editingBankId = null, editingCampId = null;
    const el = (tag,txt,cls) => { const n=document.createElement(tag); if(txt!=null)n.textContent=txt; if(cls)n.className=cls; return n; };
    async function load(){
      message('Loading dashboard…');
      const queries = {
        Requests: db.from('requests').select('id,blood_group,units,hospital,status,created_at').order('created_at',{ascending:false}).limit(500),
        Banks: db.from('blood_banks').select('id,name,city,address,phone,lat,lng,verified').order('name').limit(500),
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
        const editingBank=data.Banks.find(bank=>bank.id===editingBankId)||null;
        const form=el('form',null,'admin-bank-form');
        const fields=[
          ['name','Blood bank name','text','e.g. Government Blood Bank'],
          ['city','City','text','e.g. Machilipatnam'],
          ['address','Full address','text','Street, area, landmark'],
          ['phone','Contact number','tel','Contact number'],
          ['lat','Latitude','number','e.g. 16.1875'],
          ['lng','Longitude','number','e.g. 81.1389']
        ];
        const mapWrap=el('div',null,'admin-bank-map-wrap');
        mapWrap.append(el('strong',editingBank?'Update bank location':'Choose the bank location on the map','admin-bank-map-title'));
        mapWrap.append(el('p','Search for the address, click the map or drag the pin to set the location.','admin-bank-help'));
        const searchWrap=el('div',null,'admin-bank-map-search');
        const placeSearch=el('input');placeSearch.type='search';placeSearch.placeholder='Search city, area or address…';placeSearch.setAttribute('aria-label','Search map location');
        const searchButton=el('button','Search','admin-action');searchButton.type='button';
        const searchResults=el('div',null,'admin-bank-search-results');searchResults.setAttribute('aria-live','polite');
        searchWrap.append(placeSearch,searchButton);
        const mapCanvas=el('div',null,'admin-bank-map');mapCanvas.id='admin-bank-location-map';
        const locate=el('button','Use my current location','admin-action');locate.type='button';
        mapWrap.append(searchWrap,searchResults,mapCanvas,locate);
        form.append(mapWrap);
        const inputs={};
        for(const [name,labelText,type,placeholder] of fields){
          const coordinate=name==='lat'||name==='lng';
          const wrap=el('label',null,coordinate?'admin-bank-field admin-bank-coordinate-field':'admin-bank-field');
          wrap.append(el('span',coordinate?(name==='lat'?'Latitude':'Longitude'):labelText));
          const input=el('input');input.name=name;input.type=type;input.placeholder=placeholder;input.required=true;input.autocomplete='off';
          if(name==='phone')input.maxLength=20;
          if(name==='lat'){input.step='any';input.min='-90';input.max='90';input.inputMode='decimal';}
          if(name==='lng'){input.step='any';input.min='-180';input.max='180';input.inputMode='decimal';}
          if(editingBank)input.value=editingBank[name]??'';
          inputs[name]=input;wrap.append(input);form.append(wrap);
        }
        // Optional inventory settings: checked groups are marked available.
        const stockFieldset=el('fieldset',null,'admin-bank-groups-fieldset');
        stockFieldset.append(el('legend','Blood group and stock settings (optional)'));
        stockFieldset.append(el('p','Choose the blood groups available at this bank. Checked groups are marked Available. Leave all unchecked to skip stock settings.','admin-bank-help'));
        const groupOptions=el('div',null,'admin-bank-group-options');
        const stockInputs={};
        const groupOrder=['O+','O-','A+','A-','B+','B-','AB+','AB-'];
        const bankStock=editingBank?data.Inventory.filter(item=>item.bank_id===editingBank.id):[];
        for(const group of groupOrder){
          const current=bankStock.find(item=>String(item.blood_group).toUpperCase()===group);
          const checkLabel=el('label',null,'admin-bank-group-option');
          const checkbox=el('input');checkbox.type='checkbox';checkbox.checked=current?.available===true;checkbox.value=group;
          const groupName=el('span',group);
          checkLabel.append(checkbox,groupName);
          groupOptions.append(checkLabel);
          stockInputs[group]=checkbox;
        }
        stockFieldset.append(groupOptions);
        form.append(stockFieldset);
        const submit=el('button',editingBank?'Save bank changes':'Add blood bank','admin-action');submit.type='submit';
        form.append(submit);
        if(editingBank){
          const cancel=el('button','Cancel editing','admin-action');cancel.type='button';
          cancel.classList.add('admin-bank-cancel');
          cancel.onclick=()=>{editingBankId=null;render();message('Edit cancelled.');};
          form.append(cancel);
        }
        form.addEventListener('submit',async event=>{
          event.preventDefault();
          if(!form.reportValidity())return;
          const values=Object.fromEntries(Object.entries(inputs).map(([key,input])=>[key,input.value.trim()]));
          const lat=Number(values.lat),lng=Number(values.lng);
          if(!values.lat||!values.lng||!Number.isFinite(lat)||lat < -90||lat > 90||!Number.isFinite(lng)||lng < -180||lng > 180){
            message('Please choose a valid bank location on the map.');return;
          }
          const payload={name:values.name,city:values.city,address:values.address,phone:values.phone,lat,lng};
          submit.disabled=true;message(editingBank?'Saving bank changes…':'Adding blood bank…');
          try{
            const result=editingBank
              ? await db.from('blood_banks').update(payload).eq('id',editingBank.id).select('id').single()
              : await db.from('blood_banks').insert({...payload,verified:false}).select('id').single();
            if(result.error){message('Could not save blood bank: '+result.error.message);return;}
            const savedBankId=result.data.id;
            const stockRows=groupOrder.filter(group=>stockInputs[group].checked||bankStock.some(item=>String(item.blood_group).toUpperCase()===group)).map(group=>({
              bank_id:savedBankId,
              blood_group:group,
              available:stockInputs[group].checked,
              updated_at:new Date().toISOString()
            }));
            if(stockRows.length){
              const stockResult=await db.from('inventory').upsert(stockRows,{onConflict:'bank_id,blood_group'});
              if(stockResult.error){
                editingBankId=null;
                await load();active='Banks';render();
                message('Bank details saved, but stock settings could not be saved: '+stockResult.error.message);
                return;
              }
            }
            editingBankId=null;
            await load();
            active='Banks';render();
            message(editingBank?'Blood bank details and selected stock settings updated successfully.':'Blood bank added successfully. It is pending admin verification.');
          }catch(error){message('Could not save blood bank: '+error.message);}
          finally{submit.disabled=false;}
        });
        panel.append(form);
        panel.append(el('h3',editingBank?'Other registered banks':'Registered blood banks','admin-camp-list-heading'));
        if(!data.Banks.length){panel.append(el('p','No blood banks have been added yet.','admin-bank-empty'));return;}
        const bankList=el('div',null,'admin-bank-list');
        for(const bank of data.Banks){
          const card=el('article',null,'admin-bank-card');
          const details=el('div',null,'admin-bank-card-details');
          const titleRow=el('div',null,'admin-bank-card-title-row');
          titleRow.append(el('h4',bank.name||'Unnamed blood bank'));
          titleRow.append(el('span',bank.verified?'Verified':'Pending verification','admin-bank-status '+(bank.verified?'is-verified':'is-pending')));
          details.append(titleRow);
          details.append(el('p',bank.city||'City not provided'));
          details.append(el('p',bank.address||'Address not provided'));
          details.append(el('p',bank.phone||'Contact number not provided'));
          if(bank.lat!=null&&bank.lng!=null){
            const coordinates=el('p',Number(bank.lat).toFixed(5)+', '+Number(bank.lng).toFixed(5),'admin-bank-coordinates');
            details.append(coordinates);
          }
          const actions=el('div',null,'admin-actions admin-bank-card-actions');
          const verify=el('button',bank.verified?'Unverify bank':'Verify bank','admin-action '+(bank.verified?'admin-action-secondary':'admin-action-verify'));
          verify.type='button';
          verify.disabled=false;
          verify.onclick=async()=>{
            const nextStatus=!bank.verified;
            verify.disabled=true;
            verify.textContent=nextStatus?'Verifying…':'Updating…';
            try{
              const result=await db.from('blood_banks').update({verified:nextStatus}).eq('id',bank.id).select('id,verified').single();
              if(result.error)throw result.error;
              await load();
              active='Banks';render();
              message(nextStatus?'Blood bank verified successfully. It can now appear in verified bank results.':'Blood bank verification has been removed.');
            }catch(error){
              verify.disabled=false;
              verify.textContent=bank.verified?'Unverify bank':'Verify bank';
              message('Could not update verification status: '+(error.message||'Please check admin permissions.'));
            }
          };
          const edit=el('button','Edit details','admin-action');edit.type='button';
          edit.onclick=()=>{editingBankId=bank.id;active='Banks';render();message('Editing '+(bank.name||'blood bank')+'.');panel.scrollIntoView({behavior:'smooth',block:'start'});};
          actions.append(verify,edit);
          card.append(details,actions);
          bankList.append(card);
        }
        panel.append(bankList);
        if(window.L){
          const locationMap=L.map(mapCanvas).setView(
            editingBank?[editingBank.lat,editingBank.lng]:[20.5937,78.9629],
            editingBank?15:5
          );
          L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors',maxZoom:19}).addTo(locationMap);
          let selectedMarker=null;
          const setPoint=point=>{
            inputs.lat.value=point.lat.toFixed(7);inputs.lng.value=point.lng.toFixed(7);
            if(!selectedMarker)selectedMarker=L.marker(point,{draggable:true}).addTo(locationMap);
            else selectedMarker.setLatLng(point);
            selectedMarker.off('dragend').on('dragend',()=>setPoint(selectedMarker.getLatLng()));
          };
          if(editingBank)setPoint(L.latLng(editingBank.lat,editingBank.lng));
          const syncCoordinates=()=>{
            const lat=Number(inputs.lat.value),lng=Number(inputs.lng.value);
            if(!inputs.lat.value.trim()||!inputs.lng.value.trim()||!Number.isFinite(lat)||lat < -90||lat > 90||!Number.isFinite(lng)||lng < -180||lng > 180)return;
            const point=L.latLng(lat,lng);locationMap.setView(point,16);setPoint(point);
          };
          inputs.lat.addEventListener('change',syncCoordinates);inputs.lng.addEventListener('change',syncCoordinates);
          locationMap.on('click',event=>setPoint(event.latlng));
          const searchPlaces=async()=>{
            const query=placeSearch.value.trim();if(!query){searchResults.textContent='Enter a city, area or address to search.';return;}
            searchButton.disabled=true;searchResults.textContent='Searching places…';
            try{
              const response=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&addressdetails=1&q='+encodeURIComponent(query),{headers:{Accept:'application/json'}});
              if(!response.ok)throw new Error('Place search is temporarily unavailable.');
              const places=await response.json();searchResults.replaceChildren();
              if(!places.length){searchResults.textContent='No matching places found.';return;}
              for(const place of places){
                const option=el('button',place.display_name,'admin-bank-search-result');option.type='button';
                option.onclick=()=>{const point=L.latLng(Number(place.lat),Number(place.lon));locationMap.setView(point,16);setPoint(point);searchResults.textContent='Location selected. Drag the pin to adjust it.';};
                searchResults.append(option);
              }
            }catch(error){searchResults.textContent=error.message||'Could not search for that place.';}
            finally{searchButton.disabled=false;}
          };
          searchButton.onclick=searchPlaces;
          placeSearch.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();searchPlaces();}});
          locate.onclick=()=>{
            if(!navigator.geolocation){message('Location is not supported by this browser.');return;}
            message('Getting your current location…');
            navigator.geolocation.getCurrentPosition(({coords})=>{const point=L.latLng(coords.latitude,coords.longitude);locationMap.setView(point,16);setPoint(point);message('Current location selected. Adjust the pin if needed.');},()=>message('Could not get your location. Allow location access in your browser.'),{enableHighAccuracy:true,timeout:12000});
          };
          setTimeout(()=>locationMap.invalidateSize(),100);
        }else{mapCanvas.textContent='Map could not load. Enter coordinates manually.';locate.disabled=true;}
        return;
      }
      if(active==='Camps'){
        const editingCamp=data.Camps.find(camp=>camp.id===editingCampId)||null;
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
          if(editingCamp)input.value=editingCamp[name]??'';
          if(name==='camp_date')input.min=new Date().toISOString().slice(0,10);
          if(name==='lat'){input.step='any';input.min='-90';input.max='90';}
          if(name==='lng'){input.step='any';input.min='-180';input.max='180';}
          inputs[name]=input;label.append(input);form.append(label);
        }
        const submit=el('button',editingCamp?'Save camp changes':'Add donation camp','admin-action');submit.type='submit';
        form.append(submit);
        if(editingCamp){const cancel=el('button','Cancel editing','admin-action admin-camp-cancel');cancel.type='button';cancel.onclick=()=>{editingCampId=null;render();message('Camp editing cancelled.');};form.append(cancel);}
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
          submit.disabled=true;message(editingCamp?'Saving camp changes…':'Adding donation camp…');
          try{
            const result=editingCamp
              ? await db.from('camps').update(values).eq('id',editingCamp.id).select('id').single()
              : await db.from('camps').insert(values).select('id').single();
            if(result.error){message('Could not save camp: '+result.error.message);return;}
            editingCampId=null;
            await load();active='Camps';render();
            message(editingCamp?'Donation camp updated successfully.':'Donation camp added successfully.');
          }catch(error){message('Could not save camp: '+error.message);}
          finally{submit.disabled=false;}
        });
        panel.append(form);
        if(window.L){
          const campMap=L.map(mapCanvas).setView(editingCamp&&editingCamp.lat!=null&&editingCamp.lng!=null?[editingCamp.lat,editingCamp.lng]:[20.5937,78.9629],editingCamp&&editingCamp.lat!=null&&editingCamp.lng!=null?15:5);
          L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors',maxZoom:19}).addTo(campMap);
          let marker=null;
          const setPoint=point=>{
            inputs.lat.value=point.lat.toFixed(7);inputs.lng.value=point.lng.toFixed(7);
            if(!marker)marker=L.marker(point,{draggable:true}).addTo(campMap);else marker.setLatLng(point);
            marker.off('dragend').on('dragend',()=>setPoint(marker.getLatLng()));
          };
          if(editingCamp&&editingCamp.lat!=null&&editingCamp.lng!=null)setPoint(L.latLng(editingCamp.lat,editingCamp.lng));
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
        panel.append(el('h3',editingCamp?'Other registered camps':'Registered donation camps','admin-camp-list-heading'));
        if(!data.Camps.length){panel.append(el('p','No donation camps have been added yet.','admin-bank-empty'));return;}
        const campList=el('div',null,'admin-camp-list');
        for(const camp of data.Camps){
          const card=el('article',null,'admin-camp-card');
          const details=el('div',null,'admin-camp-card-details');
          const titleRow=el('div',null,'admin-camp-card-title-row');
          titleRow.append(el('h4',camp.title||'Untitled donation camp'));
          const dateValue=camp.camp_date?new Date(camp.camp_date+'T00:00:00'):null;
          const isPast=dateValue&&!Number.isNaN(dateValue.getTime())&&dateValue<new Date(new Date().toDateString());
          titleRow.append(el('span',isPast?'Completed':'Upcoming','admin-camp-status '+(isPast?'is-past':'is-upcoming')));
          details.append(titleRow);
          details.append(el('p',camp.organizer||'Organiser not provided'));
          details.append(el('p',(camp.venue||'Venue not provided')+' · '+(camp.city||'City not provided')));
          details.append(el('p',dateValue&&!Number.isNaN(dateValue.getTime())?dateValue.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}):'Date not provided','admin-camp-date'));
          if(camp.lat!=null&&camp.lng!=null){
            details.append(el('p',Number(camp.lat).toFixed(5)+', '+Number(camp.lng).toFixed(5),'admin-camp-coordinates'));
            const mapLink=el('a','Open map location ↗','admin-camp-map-link');
            mapLink.href='https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(camp.lat+','+camp.lng);
            mapLink.target='_blank';mapLink.rel='noopener noreferrer';details.append(mapLink);
          }
          const actions=el('div',null,'admin-actions admin-camp-card-actions');
          const edit=el('button','Edit details','admin-action');edit.type='button';
          edit.onclick=()=>{editingCampId=camp.id;active='Camps';render();message('Editing '+(camp.title||'donation camp')+'.');panel.scrollIntoView({behavior:'smooth',block:'start'});};
          const remove=el('button','Delete camp','admin-action admin-action-secondary');remove.type='button';
          remove.onclick=async()=>{
            if(!confirm('Delete "'+(camp.title||'this donation camp')+'"? This cannot be undone.'))return;
            remove.disabled=true;remove.textContent='Deleting…';
            try{
              const result=await db.from('camps').delete().eq('id',camp.id).select('id').single();
              if(result.error)throw result.error;
              if(editingCampId===camp.id)editingCampId=null;
              await load();active='Camps';render();message('Donation camp deleted successfully.');
            }catch(error){remove.disabled=false;remove.textContent='Delete camp';message('Could not delete camp: '+(error.message||'Please check admin permissions.'));}
          };
          actions.append(edit,remove);card.append(details,actions);campList.append(card);
        }
        panel.append(campList);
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
          info.append(el('strong',r.name),el('p',r.city+' · '+(r.verified?'Verified':'Pending verification')),el('p',r.address),el('p',r.phone));
          action('Edit details',()=>{editingBankId=r.id;render();message('Editing '+r.name+'.');});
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