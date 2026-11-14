const PAGE=document.body.dataset.page;
boot(async()=>{
 if(PAGE==='home'){
  const[hy,tk,zn,bk,rt]=await Promise.all(['hydrants','tankers','zones','bookings','rates'].map(r=>API.get(r)));
  $('#stats').innerHTML=[['droplet-half','Hydrants',hy.length],['truck','Registered tankers',tk.length],['geo-alt','Zones served',zn.length],['check2-circle','Deliveries completed',bk.filter(b=>DONE.includes(b.status)).length]].map(([i,l,v])=>`<div class="col-6 col-md-3"><div class="glass p-3 text-center"><i class="bi bi-${i} fs-3"></i><div class="fs-2 fw-bold">${v}</div><div class="small">${l}</div></div></div>`).join('');
  $('#rates').innerHTML=rt.map(r=>`<tr><th scope="row">${r.size.toLocaleString()} gallons</th><td>${money(r.commercial)}</td><td class="text-success fw-semibold">${money(r.subsidised)}</td></tr>`).join('');
  const u=Auth.user();if(u)$('#navAuth').innerHTML=`<a class="btn btn-light btn-sm" href="${HOME[u.role]}">Open dashboard</a>`;
 }
 if(PAGE==='login'){
  const users=await API.get('users');
  $('#demo').innerHTML=Object.keys(ROLE_LABEL).map(r=>{const u=users.find(x=>x.role===r);return u?`<button type="button" class="btn btn-outline-primary demo-btn" data-e="${esc(u.email)}">${ROLE_LABEL[r]}</button>`:''}).join('');
  $('#demo').onclick=e=>{const b=e.target.closest('[data-e]');if(b){$('#email').value=b.dataset.e;$('#password').value='Pass@123';$('#email').focus()}};
  $('#loginForm').onsubmit=e=>{e.preventDefault();const f=e.target;
   if(!validate(f,{email:v=>RX.email.test(v)?'':'Enter a valid email address',password:v=>v?'':'Password is required'}))return;
   const u=users.find(x=>x.email.toLowerCase()===f.email.value.trim().toLowerCase()&&x.password===f.password.value);
   if(!u||u.active===false){$('#loginAlert').innerHTML='<div class="alert alert-danger py-2" role="alert">Invalid credentials, or the account is disabled.</div>';return}
   Auth.set(u);location.href=HOME[u.role]};
 }
 if(PAGE==='register'){
  const zones=await API.get('zones');
  $('#zone').innerHTML='<option value="">Select your zone</option>'+zones.map(z=>`<option value="${z.id}">${esc(z.name)}</option>`).join('');
  $('#cnic').oninput=e=>{const d=e.target.value.replace(/\D/g,'').slice(0,13);e.target.value=[d.slice(0,5),d.slice(5,12),d.slice(12)].filter(Boolean).join('-')};
  $('#regForm').onsubmit=async e=>{e.preventDefault();const f=e.target,users=await API.get('users');
   const dup=(k,v)=>users.some(u=>String(u[k]||'').toLowerCase()===v.toLowerCase());
   if(!validate(f,{name:v=>v.length<3?'Enter your full name (min 3 characters)':/\d/.test(v)?'Name cannot contain digits':'',
    cnic:v=>!RX.cnic.test(v)?'Format: 42101-1234567-1':dup('cnic',v)?'This CNIC is already registered':'',
    phone:v=>RX.phone.test(v)?'':'Format: 0300-1234567',
    email:v=>!RX.email.test(v)?'Enter a valid email':dup('email',v)?'This email is already registered':'',
    zone:v=>v?'':'Select your zone',address:v=>v.length<10?'Enter a full address (min 10 characters)':'',
    password:v=>v.length<8||!/[A-Za-z]/.test(v)||!/\d/.test(v)?'Min 8 characters with a letter and a number':'',
    confirm:v=>v!==f.password.value?'Passwords do not match':''}))return;
   const u=await API.add('users',{name:f.name.value.trim(),cnic:f.cnic.value,phone:f.phone.value.trim(),email:f.email.value.trim(),password:f.password.value,role:'customer',active:true,zoneId:+f.zone.value,address:f.address.value.trim(),subsidyStatus:'none'});
   Auth.set(u);toast('Account created');setTimeout(()=>location.href='customer.html',700)};
 }
});
