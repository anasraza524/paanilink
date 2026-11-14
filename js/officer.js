boot(async()=>{
 const me=Auth.guard('officer');if(!me)return;shell(me);
 let S;
 const load=async()=>{const[users,zones,hydrants,tankers,all,apps]=await Promise.all(['users','zones','hydrants','tankers','bookings','applications'].map(r=>API.get(r)));
  S={users,zones,hydrants,tankers,apps:apps.filter(a=>a.zoneId==me.zoneId),bks:all.filter(b=>b.zoneId==me.zoneId),zone:zones.find(z=>z.id==me.zoneId)}};
 const nm=id=>S.users.find(u=>u.id==id)?.name||'—';
 const btn=(a,id,l,c)=>`<button class="btn btn-sm btn-${c}" data-act="${a}" data-id="${esc(id)}">${l}</button>`;
 const when=b=>({label:'When',val:b=>b.date+' '+b.slot,sort:1});
 const T={
  appr:makeTable($('#p-approvals'),{search:['id',b=>nm(b.customerId)],empty:'No subsidised bookings waiting for approval.',sortKey:1,
   cols:[{label:'ID',k:'id',sort:1},when(),{label:'Customer',val:b=>nm(b.customerId),sort:1},{label:'Volume',k:'size',sort:1,render:b=>b.size.toLocaleString()+' gal'},{label:'Amount',k:'amount',render:b=>money(b.amount)},{label:'Priority',render:b=>b.priority?'<span class="badge text-bg-danger">Hospital</span>':'—'},
   {label:'Actions',render:b=>`<div class="d-flex gap-1 justify-content-end">${btn('view',b.id,'<i class="bi bi-eye"></i>','outline-primary')}${btn('ok-b',b.id,'Approve','success')}${btn('no-b',b.id,'Reject','outline-danger')}</div>`}]}),
  apps:makeTable($('#p-apps'),{search:['proofNo','category',a=>nm(a.customerId)],empty:'No pending subsidy applications.',
   cols:[{label:'Applicant',val:a=>nm(a.customerId),sort:1},{label:'Category',k:'category',sort:1,render:a=>`<span class="text-capitalize">${esc(a.category)}</span>`},{label:'Proof',val:a=>a.proofType+' · '+a.proofNo},{label:'Details',k:'note'},{label:'Applied',k:'createdAt',sort:1},
   {label:'Actions',render:a=>`<div class="d-flex gap-1 justify-content-end">${btn('ok-a',a.id,'Verify &amp; approve','success')}${btn('no-a',a.id,'Reject','outline-danger')}</div>`}]}),
  disp:makeTable($('#p-disputes'),{search:['id','disputeReason',b=>nm(b.customerId)],empty:'No open disputes.',
   cols:[{label:'ID',k:'id',sort:1},{label:'Customer',val:b=>nm(b.customerId),sort:1},{label:'Complaint',k:'disputeReason'},{label:'Driver',val:b=>nm(b.driverId)},{label:'Amount',render:b=>money(b.amount)},
   {label:'Actions',render:b=>`<div class="d-flex gap-1 justify-content-end">${btn('view',b.id,'<i class="bi bi-eye"></i>','outline-primary')}${btn('resolve',b.id,'Resolve','primary')}</div>`}]}),
  all:makeTable($('#p-all'),{search:['id','type',b=>nm(b.customerId),b=>nm(b.driverId)],filter:{label:'statuses',key:'status',options:['Pending Approval','Approved','Assigned','Filled','Dispatched','Arrived','Delivered','Failed','Confirmed','Disputed','Resolved','Rejected','Cancelled']},sortKey:1,sortDir:-1,
   cols:[{label:'ID',k:'id',sort:1},when(),{label:'Customer',val:b=>nm(b.customerId)},{label:'Type',k:'type',render:b=>`<span class="text-capitalize">${b.type}</span>`},{label:'Status',k:'status',sort:1,render:b=>badge(b.status)},{label:'Driver (view only)',val:b=>nm(b.driverId)},{label:'View',render:b=>btn('view',b.id,'<i class="bi bi-eye"></i> View','outline-primary')}]})
 };
 function render(){
  const pa=S.bks.filter(b=>b.type==='subsidised'&&b.status==='Pending Approval'),pp=S.apps.filter(a=>a.status==='Pending'),dp=S.bks.filter(b=>b.status==='Disputed');
  $('#hello').textContent=`Zone Officer · ${S.zone?.name||''}`;$('#sub').textContent=`${me.name} · ${S.bks.length} bookings in your zone. You can view trips but not dispatch tankers or change drivers.`;
  $('#c-appr').textContent=pa.length||'';$('#c-apps').textContent=pp.length||'';$('#c-disp').textContent=dp.length||'';
  T.appr.set(pa);T.apps.set(pp);T.disp.set(dp);T.all.set(S.bks);
 }
 const refresh=async()=>{await load();render()};
 const reasonForm=(label,min=5)=>`<form id="mf" novalidate class="row g-3">${fld('reason',label,`<textarea class="form-control" id="reason" name="reason" rows="3" maxlength="250"></textarea>`)}</form>`;
 const reasonRule=min=>({reason:v=>v.length<min?`Please give a reason (min ${min} characters)`:''});
 $('#app').addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(!el)return;const a=el.dataset.act,id=el.dataset.id,b=S.bks.find(x=>x.id==id),ap=S.apps.find(x=>x.id==id);
  if(a==='view')modal({title:'Trip '+id,body:detailHtml(b,S,{readOnly:true}),size:'lg'});
  if(a==='ok-b')modal({title:'Approve subsidised booking',body:`<p>Approve <strong>${esc(id)}</strong> for ${esc(nm(b.customerId))}? It will move to the hydrant dispatch queue.</p>`,ok:'Approve',okClass:'btn-success',onOk:async()=>{await moveBooking(id,{from:['Pending Approval'],to:'Approved',by:me.name,note:'Subsidy approved'});toast('Booking approved');await refresh()}});
  if(a==='no-b')modal({title:'Reject booking',body:reasonForm('Reason for rejection'),ok:'Reject',okClass:'btn-danger',onOk:async()=>{const f=$('#mf');if(!validate(f,reasonRule(5)))return false;const r=f.reason.value.trim();await moveBooking(id,{from:['Pending Approval'],to:'Rejected',by:me.name,note:r,extra:{rejectReason:r}});toast('Booking rejected','secondary');await refresh()}});
  if(a==='ok-a')modal({title:'Verify subsidy application',body:`<dl class="row mb-0"><dt class="col-4">Applicant</dt><dd class="col-8">${esc(nm(ap.customerId))}</dd><dt class="col-4">Category</dt><dd class="col-8 text-capitalize">${esc(ap.category)}</dd><dt class="col-4">Proof</dt><dd class="col-8">${esc(ap.proofType)} · ${esc(ap.proofNo)}</dd></dl><p class="mt-3 mb-0">Approving lets this customer place subsidised bookings (monthly limit ${CFG.SUB_LIMIT[ap.category]}).</p>`,ok:'Approve',okClass:'btn-success',onOk:async()=>{await API.patch('applications',id,{status:'Approved',decisionNote:'Verified by '+me.name});await API.patch('users',ap.customerId,{subsidyStatus:'approved',subsidyCategory:ap.category});toast('Subsidy approved');await refresh()}});
  if(a==='no-a')modal({title:'Reject application',body:reasonForm('Reason for rejection'),ok:'Reject',okClass:'btn-danger',onOk:async()=>{const f=$('#mf');if(!validate(f,reasonRule(5)))return false;const r=f.reason.value.trim();await API.patch('applications',id,{status:'Rejected',decisionNote:r});await API.patch('users',ap.customerId,{subsidyStatus:'rejected'});toast('Application rejected','secondary');await refresh()}});
  if(a==='resolve')modal({title:'Resolve dispute '+id,body:`<form id="mf" novalidate class="row g-3"><p class="small text-muted mb-0">Customer says: ${esc(b.disputeReason)}</p>${fld('outcome','Outcome',`<select class="form-select" id="outcome" name="outcome"><option value="">Select outcome</option><option value="upheld">Upheld – refund customer</option><option value="dismissed">Dismissed – delivery was valid</option></select>`)}${fld('reason','Resolution note',`<textarea class="form-control" id="reason" name="reason" rows="3" maxlength="250"></textarea>`)}</form>`,ok:'Resolve',onOk:async()=>{const f=$('#mf');if(!validate(f,{outcome:v=>v?'':'Select an outcome',...reasonRule(5)}))return false;const up=f.outcome.value==='upheld',r=f.reason.value.trim();
   await moveBooking(id,{from:['Disputed'],to:'Resolved',by:me.name,note:(up?'Upheld: ':'Dismissed: ')+r,extra:{resolution:(up?'Upheld – refunded. ':'Dismissed. ')+r,payment:up?'Refunded':b.payment}});toast('Dispute resolved');await refresh()}});
 });
 await load();render();
});
