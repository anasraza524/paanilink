boot(async()=>{
 const me=Auth.guard('operator');if(!me)return;shell(me);
 let S,H,qDate=today();
 const load=async()=>{const[users,hydrants,tankers,all]=await Promise.all(['users','hydrants','tankers','bookings'].map(r=>API.get(r)));
  H=hydrants.find(h=>h.id==me.hydrantId);S={users,hydrants,tankers:tankers.filter(t=>t.hydrantId==H.id),all,bks:all.filter(b=>b.hydrantId==H.id),drivers:users.filter(u=>u.role==='driver'&&u.hydrantId==H.id&&u.active!==false)}};
 const nm=id=>S.users.find(u=>u.id==id)?.name||'—',pl=id=>S.tankers.find(t=>t.id==id)?.plate||'—';
 const QS=['Approved','Assigned','Filled','Dispatched','Arrived'];
 const btn=(a,id,l,c)=>`<button class="btn btn-sm btn-${c}" data-act="${a}" data-id="${esc(id)}">${l}</button>`;
 const bCols=[{label:'ID',k:'id',sort:1,render:b=>esc(b.id)+(b.priority?' <span class="badge text-bg-danger">Priority</span>':'')},{label:'When',val:b=>b.date+' '+b.slot,sort:1},{label:'Volume',k:'size',sort:1,render:b=>b.size.toLocaleString()+' gal'},{label:'Customer',val:b=>nm(b.customerId)},{label:'Tanker',val:b=>pl(b.tankerId)},{label:'Driver',val:b=>nm(b.driverId)},{label:'Status',k:'status',sort:1,render:b=>badge(b.status)}];
 const Tq=makeTable($('#p-queue'),{search:['id',b=>nm(b.customerId),b=>pl(b.tankerId)],filter:{label:'statuses',key:'status',options:QS},empty:'No approved bookings in the queue.',sortKey:1,
  cols:[...bCols,{label:'Actions',render:b=>`<div class="d-flex gap-1 justify-content-end">${btn('view',b.id,'<i class="bi bi-eye"></i>','outline-primary')}${b.status==='Approved'?btn('assign',b.id,'Assign','primary'):''}${b.status==='Assigned'?btn('fill',b.id,'Mark filled','info'):''}${b.status==='Filled'?btn('leave',b.id,'Tanker left','success'):''}</div>`}]});
 const Th=makeTable($('#p-history'),{search:['id',b=>nm(b.customerId)],sortKey:1,sortDir:-1,cols:[...bCols,{label:'View',render:b=>btn('view',b.id,'<i class="bi bi-eye"></i>','outline-primary')}]});
 function renderFleet(){
  const busy=id=>S.bks.some(b=>b.driverId==id&&['Assigned','Filled','Dispatched','Arrived'].includes(b.status));
  $('#p-fleet').innerHTML=`<div class="row g-4"><div class="col-xl-7"><div class="card card-soft"><div class="card-body"><h2 class="h5">Tankers</h2><div class="table-responsive"><table class="table align-middle table-stack mb-0"><thead><tr><th scope="col">Plate</th><th scope="col">Size</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead><tbody>${S.tankers.map(t=>`<tr><td data-label="Plate">${esc(t.plate)}</td><td data-label="Size">${t.size.toLocaleString()} gal</td><td data-label="Status">${badge(t.status)}</td><td data-label="Action"><button class="btn btn-sm btn-outline-${t.status==='Available'?'danger':'success'}" data-act="tk" data-id="${t.id}">${t.status==='Available'?'Mark unavailable':'Mark available'}</button></td></tr>`).join('')}</tbody></table></div></div></div></div>
  <div class="col-xl-5"><div class="card card-soft"><div class="card-body"><h2 class="h5">Drivers</h2><ul class="list-group list-group-flush">${S.drivers.map(d=>`<li class="list-group-item d-flex justify-content-between align-items-center px-0"><span>${esc(d.name)}<br><small class="text-muted">${esc(d.phone)}</small></span>${busy(d.id)?'<span class="badge text-bg-warning">On a trip</span>':'<span class="badge text-bg-success">Free</span>'}</li>`).join('')||'<li class="list-group-item text-muted">No drivers registered.</li>'}</ul></div></div></div></div>`;
 }
 function renderHead(){
  const used=Rules.used(S.all,H.id,qDate),pct=Math.min(100,Math.round(used/H.quota*100));
  $('#hello').textContent=H.name;$('#sub').innerHTML=`Operating hours ${H.open}–${H.close} · ${badge(H.status)}`;
  const hb=$('#hyToggle');hb.textContent=H.status==='Active'?'Mark hydrant unavailable':'Mark hydrant available';hb.className='btn '+(H.status==='Active'?'btn-outline-danger':'btn-outline-success');
  $('#qbox')?.remove();$('#app').querySelector('.tab-content').insertAdjacentHTML('beforebegin',`<div class="card card-soft mb-4" id="qbox"><div class="card-body"><div class="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-2"><div><h2 class="h6 mb-0">Daily water quota</h2><small class="text-muted">${used.toLocaleString()} of ${H.quota.toLocaleString()} gallons promised (${pct}%)</small></div><div><label class="form-label small mb-0" for="qDate">Date</label><input type="date" id="qDate" class="form-control form-control-sm" value="${qDate}"></div></div><div class="progress" role="progressbar" aria-label="Quota used" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" style="height:1rem"><div class="progress-bar ${pct>=90?'bg-danger':pct>=70?'bg-warning':'bg-success'}" style="width:${pct}%">${pct}%</div></div></div></div>`);
  $('#qDate').onchange=e=>{qDate=e.target.value||today();renderHead()};
 }
 const render=()=>{renderHead();renderFleet();Tq.set(S.bks.filter(b=>QS.includes(b.status)));Th.set(S.bks.filter(b=>!QS.includes(b.status)))};
 const refresh=async()=>{await load();render()};
 $('#hyToggle').onclick=()=>{const to=H.status==='Active'?'Unavailable':'Active';modal({title:'Change hydrant status',body:`<p>Mark <strong>${esc(H.name)}</strong> as <strong>${to}</strong>?${to==='Unavailable'?' Customers will not be able to book it and you cannot assign new trips.':''}</p>`,ok:'Yes, change',okClass:to==='Active'?'btn-success':'btn-danger',onOk:async()=>{await API.patch('hydrants',H.id,{status:to});toast('Hydrant is now '+to);await refresh()}})};
 $('#app').addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(!el)return;const a=el.dataset.act,id=el.dataset.id,b=S.bks.find(x=>x.id==id);
  if(a==='view')modal({title:'Booking '+id,body:detailHtml(b,S),size:'lg'});
  if(a==='assign'){
   const tOpts=S.tankers.filter(t=>t.size===b.size&&t.status==='Available'&&!Rules.conflict(S.all,{tankerId:t.id,date:b.date,slot:b.slot,ex:b.id}));
   const dOpts=S.drivers.filter(d=>!Rules.conflict(S.all,{driverId:d.id,date:b.date,slot:b.slot,ex:b.id}));
   modal({title:`Assign ${id}`,body:`<form id="mf" novalidate class="row g-3"><p class="small text-muted mb-0">${b.size.toLocaleString()} gal · ${esc(b.date)} ${esc(b.slot)}. Only free tankers of the booked size and free drivers are listed.</p>${fld('tanker','Tanker',`<select class="form-select" id="tanker" name="tanker"><option value="">${tOpts.length?'Select tanker':'No tanker available'}</option>${tOpts.map(t=>`<option value="${t.id}">${esc(t.plate)} (${t.size.toLocaleString()} gal)</option>`).join('')}</select>`)}${fld('driver','Driver',`<select class="form-select" id="driver" name="driver"><option value="">${dOpts.length?'Select driver':'No driver available'}</option>${dOpts.map(d=>`<option value="${d.id}">${esc(d.name)}</option>`).join('')}</select>`)}</form>`,ok:'Assign',onOk:async()=>{
    const f=$('#mf');if(!validate(f,{tanker:v=>v?'':'Select a tanker',driver:v=>v?'':'Select a driver'}))return false;
    await load();if(H.status!=='Active')throw new Error('Hydrant is marked unavailable.');
    const tid=+f.tanker.value,did=+f.driver.value,c=Rules.conflict(S.all,{tankerId:tid,driverId:did,date:b.date,slot:b.slot,ex:b.id});
    if(c)throw new Error(`Double booking blocked: ${c.id} already uses this tanker or driver in that slot.`);
    if(S.tankers.find(t=>t.id==tid)?.status!=='Available')throw new Error('That tanker is no longer available.');
    await moveBooking(id,{from:['Approved'],to:'Assigned',by:me.name,note:`Tanker ${pl(tid)}, driver ${nm(did)}`,extra:{tankerId:tid,driverId:did}});toast('Tanker and driver assigned');await refresh()}});
  }
  if(a==='fill')modal({title:'Record fill',body:`<p>Confirm tanker <strong>${esc(pl(b.tankerId))}</strong> has been filled with ${b.size.toLocaleString()} gallons.</p>`,ok:'Mark filled',onOk:async()=>{await moveBooking(id,{from:['Assigned'],to:'Filled',by:me.name,note:'Tanker filled at hydrant',extra:{filledAt:nowStr()}});toast('Fill recorded');await refresh()}});
  if(a==='leave')modal({title:'Tanker leaving hydrant',body:`<p>Record that <strong>${esc(pl(b.tankerId))}</strong> has left the hydrant. The driver will see it as on the way.</p>`,ok:'Tanker left',okClass:'btn-success',onOk:async()=>{await moveBooking(id,{from:['Filled'],to:'Dispatched',by:me.name,note:'Tanker left hydrant',extra:{leftAt:nowStr()}});toast('Trip dispatched');await refresh()}});
  if(a==='tk'){const t=S.tankers.find(x=>x.id==id),aff=S.bks.filter(x=>x.tankerId==t.id&&x.status==='Assigned');
   if(t.status!=='Available'){API.patch('tankers',t.id,{status:'Available'}).then(()=>{toast('Tanker is available');refresh()});return}
   modal({title:'Mark tanker unavailable',body:`<p>${esc(t.plate)} will not be assignable.${aff.length?` <strong>${aff.length} assigned booking(s)</strong> (${aff.map(x=>esc(x.id)).join(', ')}) will return to the queue for re-assignment.`:''}</p>`,ok:'Mark unavailable',okClass:'btn-danger',onOk:async()=>{
    for(const x of aff)await moveBooking(x.id,{from:['Assigned'],to:'Approved',by:me.name,note:`Tanker ${t.plate} unavailable – returned to queue`,extra:{tankerId:null,driverId:null}});
    await API.patch('tankers',t.id,{status:'Unavailable'});toast('Tanker marked unavailable','warning');await refresh()}})}
 });
 await load();render();
});
