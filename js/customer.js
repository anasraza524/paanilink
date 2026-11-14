boot(async()=>{
 const me=Auth.guard('customer');if(!me)return;shell(me);
 let S;
 const load=async()=>{const[users,zones,hydrants,tankers,all,rates,apps]=await Promise.all(['users','zones','hydrants','tankers','bookings','rates','applications'].map(r=>API.get(r)));
  const user=users.find(u=>u.id==me.id);
  S={users,zones,hydrants,tankers,all,rates,user,bks:all.filter(b=>b.customerId==me.id),apps:apps.filter(a=>a.customerId==me.id),zone:zones.find(z=>z.id==user.zoneId),myHy:hydrants.filter(h=>h.zoneIds.some(z=>z==user.zoneId))}};
 const refresh=async()=>{await load();renderAll()};
 const goTab=k=>bootstrap.Tab.getOrCreateInstance($(`[data-bs-target="#p-${k}"]`)).show();
 const hyName=id=>S.hydrants.find(h=>h.id==id)?.name||'—';

 /* ---- Overview ---- */
 function renderOverview(){
  const b=S.bks,open=b.filter(x=>OPEN.includes(x.status)),paid=b.filter(x=>x.payment==='Paid').reduce((s,x)=>s+x.amount,0);
  const next=[...open].sort((x,y)=>(x.date+x.slot).localeCompare(y.date+y.slot))[0];
  $('#hello').textContent=`Welcome, ${S.user.name}`;
  $('#sub').textContent=`${S.zone?.name||''} · ${Rules.openCount(S.all,me.id)} of ${CFG.MAX_OPEN} open bookings used`;
  $('#p-overview').innerHTML=`<div class="row g-3 mb-4">${statCard('truck','Open bookings',open.length)}${statCard('check2-circle','Deliveries done',b.filter(x=>DONE.includes(x.status)).length,'success')}${statCard('wallet2','Paid so far',money(paid),'info')}${statCard('patch-check','Subsidy status','<span class="text-capitalize">'+S.user.subsidyStatus+'</span>','warning')}</div>
  <div class="card card-soft"><div class="card-body"><h2 class="h5">Next delivery</h2>${next?`${stepper(next)}<div class="d-flex flex-wrap justify-content-between gap-2 align-items-center"><div><strong>${esc(next.id)}</strong> · ${next.size.toLocaleString()} gal · ${esc(next.date)} ${esc(next.slot)} ${badge(next.status)}<div class="small text-muted">${next.tankerId?'Tanker '+esc(S.tankers.find(t=>t.id==next.tankerId)?.plate):'Tanker not assigned yet'}</div></div><button class="btn btn-outline-primary" data-act="view" data-id="${esc(next.id)}">Track</button></div>`:'<p class="text-muted mb-0">You have no open bookings. Book a tanker to get started.</p>'}</div></div>`;
 }
 /* ---- Booking form ---- */
 function renderBook(){
  const u=S.user,ok=u.subsidyStatus==='approved',open=Rules.openCount(S.all,me.id);
  $('#p-book').innerHTML=`<div class="row g-4"><div class="col-lg-7"><div class="card card-soft"><div class="card-body p-4"><h2 class="h5 mb-1">New booking</h2><p class="small text-muted">You can hold at most ${CFG.MAX_OPEN} open bookings at a time (you have ${open}).</p>
  <form id="bookForm" class="row g-3" novalidate>
  ${fld('type','Booking type',`<select class="form-select" id="type" name="type"><option value="commercial">Commercial (full rate)</option><option value="subsidised" ${ok?'':'disabled'}>Subsidised${ok?'':' – needs approved subsidy'}</option></select>`,'col-md-6')}
  ${fld('size','Tanker size',`<select class="form-select" id="size" name="size"><option value="">Select size</option>${CFG.SIZES.map(s=>`<option value="${s}">${s.toLocaleString()} gallons</option>`).join('')}</select>`,'col-md-6')}
  ${fld('hydrant','Hydrant (serves your zone)',`<select class="form-select" id="hydrant" name="hydrant"><option value="">Select hydrant</option>${S.myHy.map(h=>`<option value="${h.id}">${esc(h.name)}${h.status!=='Active'?' (unavailable)':''}</option>`).join('')}</select>`)}
  ${fld('date','Delivery date',`<input type="date" class="form-control" id="date" name="date" min="${today()}" max="${addDays(CFG.MAX_DAYS)}">`,'col-md-6')}
  ${fld('slot','Time slot (2 hours)',`<select class="form-select" id="slot" name="slot"><option value="">Select slot</option>${CFG.SLOTS.map(s=>`<option>${s}</option>`).join('')}</select>`,'col-md-6')}
  ${fld('address','Delivery address (change in Profile)',`<input class="form-control" id="address" name="address" value="${esc(u.address)}" readonly>`)}
  ${fld('notes','Note for driver (optional)',`<textarea class="form-control" id="notes" name="notes" rows="2" maxlength="120"></textarea>`)}
  <div class="col-12" id="formAlert"></div><div class="col-12 d-grid d-sm-block"><button class="btn btn-primary btn-lg px-4" type="submit">Submit booking</button></div></form></div></div></div>
  <div class="col-lg-5"><div class="card card-soft"><div class="card-body"><h2 class="h6">Price &amp; availability</h2><div id="preview" class="small text-muted" aria-live="polite">Pick a size, hydrant and date.</div></div></div></div></div>`;
  const f=$('#bookForm'),upd=()=>{const v=Object.fromEntries(new FormData(f)),h=S.hydrants.find(x=>x.id==v.hydrant),r=S.rates.find(x=>x.size==v.size);
   let t='';if(r)t+=`<div class="fs-4 fw-bold text-primary">${money(r[v.type])}</div><div>${v.type==='subsidised'?'Subsidised':'Commercial'} rate for ${(+v.size).toLocaleString()} gal</div>`;
   if(h){t+=`<hr><div><i class="bi bi-clock"></i> Operating hours ${h.open}–${h.close}</div>`;if(v.date)t+=`<div><i class="bi bi-droplet"></i> Quota left on ${esc(v.date)}: <strong>${Math.max(0,Rules.left(S.all,h,v.date)).toLocaleString()}</strong> of ${h.quota.toLocaleString()} gal</div>`}
   if(v.type==='subsidised'){const ym=(v.date||today()).slice(0,7),lim=CFG.SUB_LIMIT[u.subsidyCategory]||0;t+=`<hr><div><i class="bi bi-patch-check"></i> Monthly subsidy: ${Rules.monthUsed(S.all,me.id,ym)} of ${lim} used</div>`}
   $('#preview').innerHTML=t||'Pick a size, hydrant and date.'};
  f.addEventListener('change',upd);
  f.onsubmit=async e=>{e.preventDefault();await load();const v=Object.fromEntries(new FormData(f)),h=S.hydrants.find(x=>x.id==v.hydrant),sub=v.type==='subsidised';
   const ym=(v.date||today()).slice(0,7),lim=CFG.SUB_LIMIT[S.user.subsidyCategory]||0;
   const rules={
    type:x=>sub&&S.user.subsidyStatus!=='approved'?'Your subsidy is not approved':sub&&Rules.monthUsed(S.all,me.id,ym)>=lim?`Monthly subsidised limit reached (${lim})`:'',
    size:x=>!x?'Select a tanker size':h&&v.date&&Rules.left(S.all,h,v.date)<+x?`Hydrant quota exceeded: only ${Math.max(0,Rules.left(S.all,h,v.date)).toLocaleString()} gal left that day`:'',
    hydrant:x=>!x?'Select a hydrant':h.status!=='Active'?'This hydrant is currently unavailable':'',
    date:x=>!x?'Choose a date':x<today()?'Date cannot be in the past':x>addDays(CFG.MAX_DAYS)?`You can book up to ${CFG.MAX_DAYS} days ahead`:'',
    slot:x=>!x?'Choose a time slot':h&&!Rules.slotOk(h,x)?`Hydrant works ${h.open}–${h.close}; the slot must end before closing`:v.date&&v.date>=today()&&!Rules.lead(v.date,x)?`Book at least ${CFG.LEAD_H} hours ahead`:S.all.some(b=>b.customerId==me.id&&b.date===v.date&&b.slot===x&&OPEN.includes(b.status))?'You already have a booking in this slot':''};
   if(!validate(f,rules))return;
   if(Rules.openCount(S.all,me.id)>=CFG.MAX_OPEN){$('#formAlert').innerHTML=`<div class="alert alert-warning py-2" role="alert">Limit reached: you can hold only ${CFG.MAX_OPEN} open bookings. Cancel or finish one first.</div>`;return}
   const created=await API.add('bookings',{customerId:me.id,zoneId:S.user.zoneId,hydrantId:h.id,type:v.type,size:+v.size,date:v.date,slot:v.slot,address:S.user.address,notes:v.notes,amount:S.rates.find(r=>r.size==v.size)[v.type],payment:'Unpaid',status:sub?'Pending Approval':'Approved',priority:sub&&S.user.subsidyCategory==='hospital',tankerId:null,driverId:null,createdAt:nowStr(),
    history:[{status:sub?'Pending Approval':'Approved',at:nowStr(),by:sub?S.user.name:'System',note:sub?'Waiting for Zone Officer approval':'Commercial booking auto-approved'}]},'BK-');
   toast(`Booking ${created.id} created`);await refresh();goTab('bookings')};
 }
 /* ---- Bookings table ---- */
 const tbl=makeTable($('#p-bookings'),{search:['id','date','type','status',b=>hyName(b.hydrantId)],filter:{label:'statuses',key:'status',options:['Pending Approval','Approved','Assigned','Filled','Dispatched','Arrived','Delivered','Failed','Confirmed','Disputed','Resolved','Rejected','Cancelled']},sortKey:1,sortDir:-1,
  cols:[{label:'ID',k:'id',sort:1},{label:'When',val:b=>b.date+' '+b.slot,sort:1},{label:'Type',k:'type',render:b=>`<span class="text-capitalize">${b.type}</span>`},{label:'Size',k:'size',sort:1,render:b=>b.size.toLocaleString()+' gal'},{label:'Hydrant',val:b=>hyName(b.hydrantId)},{label:'Status',k:'status',sort:1,render:b=>badge(b.status)},{label:'Amount',k:'amount',sort:1,render:b=>money(b.amount)},
  {label:'Actions',render:b=>`<div class="d-flex flex-wrap gap-1 justify-content-end"><button class="btn btn-sm btn-outline-primary" data-act="view" data-id="${esc(b.id)}" aria-label="Track ${esc(b.id)}"><i class="bi bi-eye"></i></button>${['Pending Approval','Approved'].includes(b.status)?`<button class="btn btn-sm btn-outline-danger" data-act="cancel" data-id="${esc(b.id)}">Cancel</button>`:''}${b.status==='Delivered'?`<button class="btn btn-sm btn-success" data-act="confirm" data-id="${esc(b.id)}">Confirm</button>`:''}${['Delivered','Failed'].includes(b.status)?`<button class="btn btn-sm btn-outline-warning" data-act="dispute" data-id="${esc(b.id)}">Dispute</button>`:''}</div>`}]});
 /* ---- Bills ---- */
 const billT=makeTable($('#p-bills'),{search:['id','date'],filter:{label:'payments',key:'payment',options:['Paid','Unpaid','Refunded']},sortKey:1,sortDir:-1,
  cols:[{label:'Booking',k:'id',sort:1},{label:'Date',k:'date',sort:1},{label:'Type',k:'type'},{label:'Amount',k:'amount',sort:1,render:b=>money(b.amount)},{label:'Payment',k:'payment',render:b=>badge(b.payment)},
  {label:'Action',render:b=>b.payment==='Unpaid'&&DONE.includes(b.status)?`<button class="btn btn-sm btn-primary" data-act="pay" data-id="${esc(b.id)}">Pay now</button>`:'—'}]});
 function renderBills(){const bl=S.bks.filter(b=>!DEAD.includes(b.status));const sum=f=>money(bl.filter(f).reduce((s,b)=>s+b.amount,0));
  $('#bill-sum')?.remove();$('#p-bills').insertAdjacentHTML('afterbegin',`<div class="row g-3 mb-3" id="bill-sum">${statCard('receipt','Total billed',sum(()=>true))}${statCard('check2','Paid',sum(b=>b.payment==='Paid'),'success')}${statCard('hourglass-split','Outstanding (delivered)',sum(b=>b.payment==='Unpaid'&&DONE.includes(b.status)),'warning')}</div>`);billT.set(bl)}
 /* ---- Profile & subsidy ---- */
 function renderProfile(){
  const u=S.user,st=u.subsidyStatus,lim=CFG.SUB_LIMIT[u.subsidyCategory]||0;
  $('#p-profile').innerHTML=`<div class="row g-4"><div class="col-lg-6"><div class="card card-soft"><div class="card-body p-4"><h2 class="h5">My details</h2><p class="small text-muted">CNIC ${esc(u.cnic)} · ${esc(S.zone?.name)} · ${esc(u.email)}</p>
  <form id="profForm" class="row g-3" novalidate>${fld('pphone','Mobile number',`<input class="form-control" id="pphone" name="pphone" value="${esc(u.phone)}">`)}${fld('paddr','Delivery address',`<textarea class="form-control" id="paddr" name="paddr" rows="2">${esc(u.address)}</textarea>`)}<div class="col-12 d-grid d-sm-block"><button class="btn btn-primary" type="submit">Save changes</button></div></form></div></div></div>
  <div class="col-lg-6"><div class="card card-soft"><div class="card-body p-4"><h2 class="h5">Subsidised status ${badge(st)}</h2>
  ${st==='approved'?`<p class="mb-1">Category: <strong class="text-capitalize">${esc(u.subsidyCategory)}</strong></p><p class="text-muted mb-0">Monthly limit: ${Rules.monthUsed(S.all,me.id,today().slice(0,7))} of ${lim} subsidised tankers used this month.</p>`:st==='pending'?'<div class="alert alert-info mb-0">Your application is with the Zone Officer for verification.</div>':`${st==='rejected'?'<div class="alert alert-danger py-2">Your last application was rejected. You may re-apply with correct proof.</div>':''}
  <form id="subForm" class="row g-3" novalidate>${fld('category','Applicant category',`<select class="form-select" id="category" name="category"><option value="">Select</option><option value="household">Low income household</option><option value="hospital">Hospital</option><option value="mosque">Mosque</option></select>`,'col-md-6')}
  ${fld('proofType','Proof document',`<select class="form-select" id="proofType" name="proofType"><option value="">Select</option><option>BISP / Ehsaas card</option><option>Ration card</option><option>Utility bill (low-income tariff)</option><option>Hospital registration</option><option>Mosque registration</option></select>`,'col-md-6')}
  ${fld('proofNo','Proof / reference number',`<input class="form-control" id="proofNo" name="proofNo" maxlength="30">`)}${fld('note','Additional details (optional)',`<textarea class="form-control" id="note" name="note" rows="2" maxlength="200"></textarea>`)}
  <div class="col-12 d-grid d-sm-block"><button class="btn btn-primary" type="submit">Apply for subsidy</button></div></form>`}
  ${S.apps.length?`<hr><h3 class="h6">Application history</h3><ul class="list-unstyled small mb-0">${S.apps.map(a=>`<li>${esc(a.createdAt)} · ${esc(a.category)} · ${badge(a.status)} ${esc(a.decisionNote)}</li>`).join('')}</ul>`:''}</div></div></div></div>`;
  $('#profForm').onsubmit=async e=>{e.preventDefault();const f=e.target;
   if(!validate(f,{pphone:v=>RX.phone.test(v)?'':'Format: 0300-1234567',paddr:v=>v.length<10?'Enter a full address (min 10 characters)':''}))return;
   await API.patch('users',me.id,{phone:f.pphone.value.trim(),address:f.paddr.value.trim()});toast('Profile updated');await refresh()};
  const sf=$('#subForm');if(sf)sf.onsubmit=async e=>{e.preventDefault();
   if(!validate(sf,{category:v=>v?'':'Select a category',proofType:v=>v?'':'Select a proof document',proofNo:v=>/^[A-Za-z0-9-]{5,30}$/.test(v)?'':'Enter 5–30 letters, digits or dashes'}))return;
   await API.add('applications',{customerId:me.id,zoneId:u.zoneId,category:sf.category.value,proofType:sf.proofType.value,proofNo:sf.proofNo.value.trim(),note:sf.note.value.trim(),status:'Pending',decisionNote:'',createdAt:nowStr()});
   await API.patch('users',me.id,{subsidyStatus:'pending'});toast('Application sent to your Zone Officer');await refresh()};
 }
 const renderAll=()=>{renderOverview();renderBook();renderBills();renderProfile();tbl.set(S.bks)};
 /* ---- Actions (role + status based) ---- */
 $('#app').addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(!el)return;const id=el.dataset.id,b=S.bks.find(x=>x.id==id),a=el.dataset.act;
  if(a==='view')modal({title:'Booking '+id,body:detailHtml(b,S),size:'lg'});
  if(a==='cancel')modal({title:'Cancel booking?',body:`<p>Cancel <strong>${esc(id)}</strong>? The hydrant water reserved for it will be released.</p>`,ok:'Yes, cancel',okClass:'btn-danger',onOk:async()=>{await moveBooking(id,{from:['Pending Approval','Approved'],to:'Cancelled',by:S.user.name,note:'Cancelled by customer'});toast('Booking cancelled','secondary');await refresh()}});
  if(a==='confirm')modal({title:'Confirm delivery',body:`<p>Confirm that you received the water for <strong>${esc(id)}</strong>?</p>`,ok:'Confirm receipt',okClass:'btn-success',onOk:async()=>{await moveBooking(id,{from:['Delivered'],to:'Confirmed',by:S.user.name,note:'Delivery confirmed by customer'});toast('Delivery confirmed');await refresh()}});
  if(a==='dispute')modal({title:'Dispute delivery',body:`<form id="mf" novalidate class="row g-3">${fld('reason','What went wrong?',`<textarea class="form-control" id="reason" name="reason" rows="3" maxlength="300" placeholder="Describe the problem (min 10 characters)"></textarea>`)}</form>`,ok:'Submit dispute',okClass:'btn-warning',onOk:async()=>{const f=$('#mf');if(!validate(f,{reason:v=>v.length<10?'Please describe the problem (min 10 characters)':''}))return false;
   await moveBooking(id,{from:['Delivered','Failed'],to:'Disputed',by:S.user.name,note:f.reason.value.trim(),extra:{disputeReason:f.reason.value.trim()}});toast('Dispute sent to your Zone Officer','warning');await refresh()}});
  if(a==='pay')modal({title:'Pay bill',body:`<p>Pay <strong>${money(b.amount)}</strong> for ${esc(id)} (mock payment).</p>`,ok:'Pay now',onOk:async()=>{await API.patch('bookings',id,{payment:'Paid'});toast('Payment received');await refresh()}});
 });
 $('#goBook').onclick=()=>goTab('book');
 await load();renderAll();
});
