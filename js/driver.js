boot(async()=>{
 const me=Auth.guard('driver');if(!me)return;shell(me);
 let S,flt='active';
 /* A driver only ever loads their OWN trips */
 const load=async()=>{const[users,hydrants,tankers,all]=await Promise.all(['users','hydrants','tankers','bookings'].map(r=>API.get(r)));S={users,hydrants,tankers,bks:all.filter(b=>b.driverId==me.id)}};
 const ACT=['Assigned','Filled','Dispatched','Arrived'];
 function render(){
  const list=S.bks.filter(b=>flt==='active'?ACT.includes(b.status):!ACT.includes(b.status)).sort((a,b)=>(a.date+a.slot).localeCompare(b.date+b.slot)*(flt==='active'?1:-1));
  $('#hello').textContent=`Hi ${me.name.split(' ')[0]}`;$('#sub').textContent=`${S.bks.filter(b=>ACT.includes(b.status)).length} active trip(s)`;
  $('#trips').innerHTML=list.map(b=>{const c=S.users.find(u=>u.id==b.customerId),t=S.tankers.find(x=>x.id==b.tankerId);
   return`<div class="col-12 col-md-6 col-xl-4"><article class="card card-soft trip-card s-${b.status} h-100"><div class="card-body"><div class="d-flex justify-content-between align-items-start mb-2"><h2 class="h5 mb-0">${esc(b.id)}</h2>${badge(b.status)}</div>
   <p class="fs-5 fw-semibold mb-1"><i class="bi bi-clock"></i> ${esc(b.date)} · ${esc(b.slot)}</p><p class="mb-1"><i class="bi bi-geo-alt"></i> ${esc(b.address)}</p>
   <p class="mb-1"><i class="bi bi-droplet"></i> ${b.size.toLocaleString()} gal${t?' · '+esc(t.plate):''}</p>
   <p class="mb-3"><i class="bi bi-person"></i> ${esc(c?.name)} · <a href="tel:${esc(c?.phone)}">${esc(c?.phone)}</a></p>${b.notes?`<p class="small text-muted">Note: ${esc(b.notes)}</p>`:''}${b.failReason?`<p class="small text-danger">Failed: ${esc(b.failReason)}</p>`:''}
   ${b.status==='Assigned'?'<div class="alert alert-secondary py-2 mb-0">Wait for the hydrant operator to fill your tanker.</div>':''}${b.status==='Filled'?'<div class="alert alert-info py-2 mb-0">Tanker filled – wait for the operator to dispatch.</div>':''}
   ${b.status==='Dispatched'?`<div class="d-grid gap-2"><button class="btn btn-primary btn-xl" data-act="arrived" data-id="${esc(b.id)}"><i class="bi bi-geo-alt-fill"></i> I have arrived</button><button class="btn btn-outline-danger btn-xl" data-act="failed" data-id="${esc(b.id)}">Can't deliver</button></div>`:''}
   ${b.status==='Arrived'?`<div class="d-grid gap-2"><button class="btn btn-success btn-xl" data-act="delivered" data-id="${esc(b.id)}"><i class="bi bi-check2-circle"></i> Water delivered</button><button class="btn btn-outline-danger btn-xl" data-act="failed" data-id="${esc(b.id)}">Can't deliver</button></div>`:''}</div></article></div>`}).join('')||`<div class="col-12"><div class="card card-soft"><div class="card-body text-center text-muted py-5"><i class="bi bi-truck fs-1"></i><p class="mb-0 mt-2">${flt==='active'?'No active trips assigned to you.':'No completed trips yet.'}</p></div></div></div>`;
 }
 const refresh=async()=>{await load();render()};
 $$('input[name=flt]').forEach(r=>r.onchange=()=>{flt=r.value;render()});
 $('#app').addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(!el)return;const a=el.dataset.act,id=el.dataset.id;
  if(a==='arrived')modal({title:'Confirm arrival',body:`<p>Mark <strong>${esc(id)}</strong> as arrived at the customer's address?</p>`,ok:'Yes, arrived',onOk:async()=>{await moveBooking(id,{from:['Dispatched'],to:'Arrived',by:me.name,note:'Driver arrived'});toast('Marked as arrived');await refresh()}});
  if(a==='delivered')modal({title:'Confirm delivery',body:`<p>Water for <strong>${esc(id)}</strong> has been delivered?</p>`,ok:'Yes, delivered',okClass:'btn-success',onOk:async()=>{await moveBooking(id,{from:['Arrived'],to:'Delivered',by:me.name,note:'Water delivered'});toast('Delivery recorded');await refresh()}});
  if(a==='failed')modal({title:'Delivery failed',body:`<form id="mf" novalidate class="row g-3">${fld('reason','Reason',`<select class="form-select form-select-lg" id="reason" name="reason"><option value="">Select reason</option>${CFG.REASONS.map(r=>`<option>${r}</option>`).join('')}</select>`)}${fld('detail','Details',`<textarea class="form-control" id="detail" name="detail" rows="2" maxlength="150"></textarea>`)}</form>`,ok:'Report failure',okClass:'btn-danger',onOk:async()=>{const f=$('#mf');
   if(!validate(f,{reason:v=>v?'':'Select a reason',detail:(v,fm)=>fm.reason.value==='Other'&&v.length<5?'Please explain (min 5 characters)':''}))return false;
   const r=f.reason.value+(f.detail.value.trim()?' – '+f.detail.value.trim():'');await moveBooking(id,{from:['Dispatched','Arrived'],to:'Failed',by:me.name,note:r,extra:{failReason:r}});toast('Failure reported','warning');await refresh()}});
 });
 await load();render();
});
