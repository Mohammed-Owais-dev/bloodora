const form=document.querySelector('#signup-form');
const steps=[...document.querySelectorAll('[data-step]')];
const msg=document.querySelector('#msg');
const draftKey='BloodOra-registration-draft';
let step=1,googleUser=false,phoneVerified=false;
const draft=()=>Object.fromEntries([...form.elements].filter(x=>x.name&&x.type!=='button'&&x.type!=='checkbox'&&!['password','confirm_password','email_otp','phone_otp'].includes(x.name)).map(x=>[x.name,x.value]));
function saveDraft(){try{sessionStorage.setItem(draftKey,JSON.stringify({...draft(),terms:form.elements.terms.checked,step,googleUser,phoneVerified}));}catch{}}
function restoreDraft(){try{const d=JSON.parse(sessionStorage.getItem(draftKey)||'{}');for(const [k,v] of Object.entries(d)){if(form.elements[k]&&typeof v==='string')form.elements[k].value=v;}form.elements.terms.checked=!!d.terms;googleUser=!!d.googleUser;phoneVerified=!!d.phoneVerified;step=Math.min(8,Math.max(1,Number(d.step)||1));}catch{}}
function show(n){step=n;steps.forEach(s=>s.hidden=Number(s.dataset.step)!==step);document.querySelector('#step-label').textContent='Step '+step+' of 8';document.querySelector('#progress').style.width=(step/8*100)+'%';document.querySelector('#back').hidden=step===1;document.querySelector('#next').textContent=step===8?'Create account':'Continue';document.querySelector('#password-fields').hidden=googleUser;document.querySelector('#google-password-note').hidden=!googleUser;for(const x of form.querySelectorAll('[name="password"],[name="confirm_password"]'))x.required=!googleUser;msg.textContent='';saveDraft();}
// Phone is contact information only; no SMS verification is performed.
const phoneStep=steps.find(s=>Number(s.dataset.step)===4);
const phoneInput=form.elements.phone;
const countries=[['IN','+91','India'],['US','+1','United States'],['GB','+44','United Kingdom'],['AE','+971','UAE'],['SA','+966','Saudi Arabia'],['AU','+61','Australia'],['CA','+1','Canada'],['SG','+65','Singapore'],['MY','+60','Malaysia'],['PK','+92','Pakistan'],['BD','+880','Bangladesh'],['NP','+977','Nepal'],['LK','+94','Sri Lanka'],['DE','+49','Germany'],['FR','+33','France'],['NZ','+64','New Zealand'],['ZA','+27','South Africa']];
const flag=c=>String.fromCodePoint(...[...c].map(x=>127397+x.charCodeAt(0)));
const country=document.createElement('select');country.name='phone_country';country.setAttribute('aria-label','Phone country code');
for(const [iso,code,name] of countries){const o=document.createElement('option');o.value=iso;o.textContent=flag(iso)+' '+code+' '+name;country.append(o);}
const phoneWrap=document.createElement('div');phoneWrap.style.cssText='display:flex;align-items:center;border:1px solid #d9caca;border-radius:12px;overflow:hidden;background:var(--input-bg, transparent);position:relative;';
phoneInput.before(phoneWrap);
const countryWrap=document.createElement('div');countryWrap.style.cssText='position:relative;display:flex;align-items:center;padding:0 10px;border-right:1px solid #d9caca;flex-shrink:0;cursor:pointer;';
const countryLabel=document.createElement('span');countryLabel.style.cssText='white-space:nowrap;font-size:15px;';
countryWrap.append(countryLabel,country);phoneWrap.append(countryWrap,phoneInput);
country.style.cssText='position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;';
function updateCountryLabel(){const c=countries.find(x=>x[0]===country.value)||countries[0];countryLabel.textContent=flag(c[0])+' '+c[1]+' ▾';}
country.addEventListener('change',updateCountryLabel);updateCountryLabel();
phoneInput.style.cssText='min-width:0;width:100%;border:0!important;outline:0;background:transparent;padding:12px;box-shadow:none;';
phoneInput.type='tel';phoneInput.placeholder='Phone number';phoneInput.removeAttribute('pattern');phoneInput.autocomplete='tel-national';
const phoneNote=document.createElement('p');phoneNote.textContent='Contact number only — not verified by SMS.';phoneWrap.closest('label').after(phoneNote);phoneNote.className='signup-muted';
function fullPhone(){return countries.find(c=>c[0]===country.value)[1]+phoneInput.value.replace(/\D/g,'');}
function val(name){return form.elements[name].value.trim();}
function validStep(){if(step===1&&googleUser)return true;const current=steps.find(s=>Number(s.dataset.step)===step);for(const el of current.querySelectorAll('input,select')){if(el.type==='checkbox'&&!el.checked){el.reportValidity();return false;}if(!el.checkValidity()){el.reportValidity();return false;}}if(step===8&&!googleUser&&val('password')!==val('confirm_password')){msg.textContent='Passwords do not match.';return false;}if(step===6){const dob=new Date(val('dob')+'T00:00:00');if(!val('dob')||Number.isNaN(dob.getTime())||dob>new Date()){msg.textContent='Enter a valid date of birth.';return false;}}return true;}
function canSend(key){const now=Date.now();let a=[];try{a=JSON.parse(sessionStorage.getItem('otp-'+key)||'[]').filter(t=>now-t<3600000);}catch{}if(a.length>=5){msg.textContent='OTP resend limit reached. Try again later.';return false;}if(a.length&&now-a[a.length-1]<60000){msg.textContent='Please wait 60 seconds before requesting another OTP.';return false;}a.push(now);sessionStorage.setItem('otp-'+key,JSON.stringify(a));return true;}
async function sendEmailOtp(){if(!canSend('email'))return false;const {error}=await db.auth.signInWithOtp({email:val('email'),options:{shouldCreateUser:true}});if(error){msg.textContent=error.message;return false;}msg.textContent='Email OTP sent. Check your inbox.';return true;}
async function sendPhoneOtp(){const phone=val('phone');if(!/^\+[1-9]\d{7,14}$/.test(phone)){msg.textContent='Enter phone number with country code, such as +919876543210.';return false;}if(!canSend('phone'))return false;const {error}=await db.auth.updateUser({phone});if(error){msg.textContent=error.message;return false;}msg.textContent='SMS OTP sent.';return true;}
async function nextStep(){if(!validStep())return;msg.textContent='';if(step===1){show(googleUser?4:2);return;}if(step===2){if(await sendEmailOtp())show(3);return;}if(step===3){const {data,error}=await db.auth.verifyOtp({email:val('email'),token:val('email_otp'),type:'email'});if(error){msg.textContent=error.message;return;}if(!data.session){msg.textContent='Email verification did not create a session. Check Supabase email OTP settings.';return;}show(4);return;}if(step===4){const digits=phoneInput.value.replace(/\D/g,'');if(!/^\d{7,14}$/.test(digits)||fullPhone().length>16){msg.textContent='Enter a valid phone number without the country code.';return;}phoneVerified=false;show(6);return;}if(step===5){const {data,error}=await db.auth.verifyOtp({phone:val('phone'),token:val('phone_otp'),type:'phone_change'});if(error){msg.textContent=error.message;return;}phoneVerified=true;show(6);return;}if(step<8){show(step+1);return;}await createAccount();}
async function createAccount(){const {data:{session}}=await db.auth.getSession();if(!session){msg.textContent='Your verification session expired. Please restart registration.';return;}if(!googleUser){const {error}=await db.auth.updateUser({password:val('password')});if(error){msg.textContent=error.message;return;}}const d=draft(),user=session.user;const fullName=googleUser?(user.user_metadata?.full_name||user.user_metadata?.name||[d.first_name,d.last_name].filter(Boolean).join(' ')):[d.first_name,d.last_name].filter(Boolean).join(' ');const mobile=country.value==='IN'?phoneInput.value.replace(/\D/g,''):fullPhone();const {error}=await db.from('accounts').upsert({user_id:user.id,full_name:fullName,mobile,blood_group:d.blood_group,dob:d.dob,gender:d.gender,state:d.state,district:d.district,city:d.city,pin:d.pin,terms_accepted_at:new Date().toISOString()});if(error){msg.textContent=error.message;return;}sessionStorage.removeItem(draftKey);location.href='account.html?registered=1';}
let submitting=false;
document.querySelector('#next').addEventListener('click',async()=>{
 if(submitting)return;
 submitting=true;
 const button=document.querySelector('#next');
 button.disabled=true;
 try{await nextStep();}catch(error){msg.textContent=error.message||'Could not complete registration. Please try again.';}
 finally{submitting=false;button.disabled=false;}
});
document.querySelector('#back').addEventListener('click',()=>{if(step>1)show(step===6?4:step-1);});
document.querySelector('#resend-email').addEventListener('click',event=>{event.preventDefault();sendEmailOtp();});

document.querySelector('#google-signup').addEventListener('click',async()=>{const b=document.querySelector('#google-signup');b.disabled=true;msg.textContent='Opening Google sign-in…';try{saveDraft();const {error}=await db.auth.signInWithOAuth({provider:'google',options:{redirectTo:new URL('google-callback.html',location.href).href}});if(error)throw error;}catch(e){msg.textContent=e.message||'Google sign-in failed.';b.disabled=false;}});
form.addEventListener('input',saveDraft);form.addEventListener('change',saveDraft);
form.addEventListener('submit',e=>{e.preventDefault();document.querySelector('#next').click();});
(async()=>{restoreDraft();const {data:{session}}=await db.auth.getSession();if(session&&session.user.app_metadata?.provider==='google'){googleUser=true;phoneVerified=!!session.user.phone;show(4);}else show(step);})();
