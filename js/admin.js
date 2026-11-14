boot(async()=>{
 const me=Auth.guard('admin');if(!me)return;shell(me);
 const D={},R=['users','zones','hydrants','tankers','bookings','rates'];let cur=null;
 const load=async()=>{const a=await Promise.all(R.map(r=>API.get(r)));R.forEach((r,i)=>D[r]=a[i])};
 const opt=(list,lab)=>list.map(x=>[x.id,lab(x)]),none=[['','— none —']];
 const zn=id=>D.zones.find(z=>z.id==id)?.name||'—',hn=id=>D.hydrants.find(h=>h.id==id)?.name||'—';
 const ENT={
  zones:{label:'Zone',fields:[{k:'name',label:'Zone name',req:1},{k:'city',label:'City',req:1}],
   cols:[{label:'Name',k:'name',sort:1},{label:'City',k:'city',sort:1}]},
  hydrants:{label:'Hydrant',fields:[{k:'name',label:'Hydrant name',req:1,col:'col-12'},{k:'quota',label:'Daily quota (gallons)',type:'number',min:1000,req:1},{k:'status',label:'Status',type:'select',opts:()=>[['Active','Active'],['Unavailable','Unavailable']]},{k:'open',label:'Opens',type:'time',req:1},{k:'close',label:'Closes',type:'time',req:1,v:(v,f)=>v<=f.elements.open.value?'Closing time must be after opening':''},{k:'zoneIds',label:'Zones served',type:'multi',req:1,col:'col-12',opts:()=>opt(D.zones,z=>z.name)}],
   cols:[{label:'Name',k:'name',sort:1},{label:'Quota',k:'quota',sort:1,render:h=>h.quota.toLocaleString()+' gal'},{label:'Hours',val:h=>h.open+'–'+h.close},{label:'Zones',val:h=>h.zoneIds.map(zn).join(', ')},{label:'Status',k:'status',render:h=>badge(h.status)}]},
  tankers:{label:'Tanker',fields:[{k:'plate',label:'Number plate',req:1,rx:RX.plate,msg:'Format: LEA-4501',ph:'LEA-4501',v:v=>D.tankers.some(t=>t.plate.toLowerCase()===v.toLowerCase()&&t.id!=cur)?'Plate already registered':''},{k:'size',label:'Size',type:'select',req:1,opts:()=>CFG.SIZES.map(s=>[s,s.toLocaleString()+' gallons'])},{k:'hydrantId',label:'Home hydrant',type:'select',req:1,opts:()=>[['','Select hydrant'],...opt(D.hydrants,h=>h.name)]},{k:'status',label:'Status',type:'select',opts:()=>[['Available','Available'],['Unavailable','Unavailable']]}],
   cols:[{label:'Plate',k:'plate',sort:1},{label:'Size',k:'size',sort:1,render:t=>t.size.toLocaleString()+' gal'},{label:'Hydrant',val:t=>hn(t.hydrantId),sort:1},{label:'Status',k:'status',render:t=>badge(t.status)}]},
  rates:{label:'Rate',noAdd:1,noDel:1,fields:[{k:'commercial',label:'Commercial rate (Rs)',type:'number',min:1,req:1},{k:'subsidised',label:'Subsidised rate (Rs)',type:'number',min:1,req:1,v:(v,f)=>+v>=+f.elements.commercial.value?'Subsidised must be lower than commercial':''}],
   cols:[{label:'Tanker size',k:'size',sort:1,render:r=>r.size.toLocaleString()+' gal'},{label:'Commercial',k:'commercial',render:r=>money(r.commercial)},{label:'Subsidised',k:'subsidised',render:r=>money(r.subsidised)}]},
  users:{label:'User',fields:[{k:'name',label:'Full name',req:1,v:v=>v.length<3?'Min 3 characters':''},{k:'email',label:'Email',req:1,rx:RX.email,msg:'Enter a valid email',v:v=>D.users.some(u=>u.email.toLowerCase()===v.toLowerCase()&&u.id!=cur)?'Email already used':''},{k:'role',label:'Role',type:'select',req:1,opts:()=>Object.entries(ROLE_LABEL).map(([k,l])=>[k,l])},{k:'phone',label:'Phone',req:1,rx:RX.phone,msg:'Format: 0300-1234567'},
   {k:'zoneId',label:'Zone (customer / officer)',type:'select',opts:()=>[...none,...opt(D.zones,z=>z.name)],v:(v,f)=>['customer','officer'].includes(f.elements.role.value)&&!v?'Zone is required for this role':''},
   {k:'hydrantId',label:'Hydrant (operator / driver)',type:'select',opts:()=>[...none,...opt(D.hydrants,h=>h.name)],v:(v,f)=>['operator','driver'].includes(f.elements.role.value)&&!v?'Hydrant is required for this role':''},
   {k:'password',label:'Password',type:'password',v:v=>(!cur&&v.length<6)||(v&&v.length<6)?'Min 6 characters (leave blank to keep current when editing)':''},{k:'active',label:'Account',type:'select',bool:1,opts:()=>[[true,'Active'],[false,'Disabled']]}],
   cols:[{label:'Name',k:'name',sort:1},{label:'Email',k:'email',sort:1},{label:'Role',val:u=>ROLE_LABEL[u.role],sort:1},{label:'Zone / Hydrant',val:u=>u.hydrantId?hn(u.hydrantId):u.zoneId?zn(u.zoneId):'—'},{label:'Account',val:u=>u.active===false?'Disabled':'Active',render:u=>badge(u.active===false?'Unavailable':'Active').replace('Unavailable','Disabled')}]}
 };
 const tables={};
 const field=(f,row)=>{const v=row?row[f.k]:(f.type==='select'&&!f.opts().some(o=>o[0]===''))?undefined:'',id='f_'+f.k;let c;
  if(f.type==='select'||f.type==='multi')c=`<select class="form-select" id="${id}" name="${f.k}" ${f.type==='multi'?'multiple size="4"':''}>${f.opts().map(([val,l])=>`<option value="${esc(val)}" ${(f.type==='multi'?(v||[]).includes(val):v!==undefined&&v!==null&&String(v)===String(val))?'selected':''}>${esc(l)}</option>`).join('')}</select>`;
  else c=`<input class="form-control" id="${id}" name="${f.k}" type="${f.type||'text'}" value="${f.type==='password'?'':esc(v)}" ${f.min!=null?`min="${f.min}"`:''} ${f.ph?`placeholder="${f.ph}"`:''} autocomplete="off">`;
  return fld(id,f.label+(f.req?' *':''),c,f.col||'col-md-6')};
 const read=(form,fields)=>{const o={};fields.forEach(f=>{const el=form.elements[f.k],v=el.value.trim();
  if(f.type==='multi')o[f.k]=[...el.selectedOptions].map(x=>+x.value);else if(f.type==='number')o[f.k]=+v;else if(f.bool)o[f.k]=v==='true';else if(f.type==='select')o[f.k]=v===''?null:(!isNaN(v)?+v:v);else o[f.k]=v});return o};
 const rulesFor=fields=>Object.fromEntries(fields.map(f=>[f.k,(v,form)=>{
  if(f.type==='multi')return form.elements[f.k].selectedOptions.length?'':'Pick at least one';
  if(f.req&&!v)return'Required';if(f.type==='number'&&(isNaN(v)||+v<f.min))return`Must be a number ≥ ${f.min}`;if(f.rx&&v&&!f.rx.test(v))return f.msg;return f.v?f.v(v,form):''}]));
 const block=(key,r)=>{const b=D.bookings,open=x=>OPEN.includes(x.status);
  if(key==='zones'&&(D.hydrants.some(h=>h.zoneIds.includes(r.id))||D.users.some(u=>u.zoneId==r.id)))return'Zone is used by hydrants or users.';
  if(key==='hydrants'&&(D.tankers.some(t=>t.hydrantId==r.id)||D.users.some(u=>u.hydrantId==r.id)||b.some(x=>x.hydrantId==r.id&&open(x))))return'Hydrant still has tankers, staff or open bookings.';
  if(key==='tankers'&&b.some(x=>x.tankerId==r.id&&open(x)))return'Tanker is on an open booking.';
  if(key==='users'&&(r.id==me.id||b.some(x=>(x.customerId==r.id||x.driverId==r.id)&&open(x))))return r.id==me.id?'You cannot delete your own account.':'User has open bookings.';return''};
 function openForm(key,row){cur=row?row.id:null;const E=ENT[key];
  modal({title:(row?'Edit ':'Add ')+E.label.toLowerCase(),size:'lg',ok:'Save',body:`<form id="mf" class="row g-3" novalidate>${E.fields.map(f=>field(f,row)).join('')}</form>`,onOk:async()=>{const f=$('#mf');if(!validate(f,rulesFor(E.fields)))return false;
   const o=read(f,E.fields);if(key==='users'&&row&&!o.password)delete o.password;if(key==='tankers')o.plate=o.plate.toUpperCase();
   if(row)await API.patch(key,row.id,o);else await API.add(key,key==='users'?{...o,subsidyStatus:'none'}:o);
   await load();renderTab(key);toast(E.label+' saved')}})}
 function renderTab(key){const E=ENT[key],pane=$('#p-'+key);
  if(!tables[key]){pane.innerHTML=`<div class="d-flex justify-content-between align-items-center mb-3"><h2 class="h5 mb-0">${E.label}s</h2>${E.noAdd?'':`<button class="btn btn-primary" data-act="add" data-k="${key}"><i class="bi bi-plus-lg"></i> Add ${E.label.toLowerCase()}</button>`}</div><div class="card card-soft"><div class="card-body"><div id="tb-${key}"></div></div></div>`;
   tables[key]=makeTable($('#tb-'+key),{cols:[...E.cols,{label:'Actions',render:r=>`<div class="d-flex gap-1 justify-content-end"><button class="btn btn-sm btn-outline-primary" data-act="edit" data-k="${key}" data-id="${r.id}" aria-label="Edit"><i class="bi bi-pencil"></i></button>${E.noDel?'':`<button class="btn btn-sm btn-outline-danger" data-act="del" data-k="${key}" data-id="${r.id}" aria-label="Delete"><i class="bi bi-trash"></i></button>`}</div>`}],search:E.cols.filter(c=>c.k||c.val).map(c=>c.k||c.val),size:8})}
  tables[key].set(D[key])}
 /* ---- Bookings (all city) ---- */
 const nm=id=>D.users.find(u=>u.id==id)?.name||'—';
 let bt;function renderBookings(){const pane=$('#p-bookings');
  if(!bt){pane.innerHTML=`<div class="d-flex justify-content-between align-items-center mb-3"><h2 class="h5 mb-0">All bookings</h2><button class="btn btn-outline-primary" data-act="csv"><i class="bi bi-download"></i> Export CSV</button></div><div class="card card-soft"><div class="card-body"><div id="tb-bk"></div></div></div>`;
   bt=makeTable($('#tb-bk'),{search:['id','type',b=>nm(b.customerId),b=>hn(b.hydrantId)],filter:{label:'statuses',key:'status',options:['Pending Approval','Approved','Assigned','Filled','Dispatched','Arrived','Delivered','Failed','Confirmed','Disputed','Resolved','Rejected','Cancelled']},sortKey:1,sortDir:-1,
    cols:[{label:'ID',k:'id',sort:1},{label:'When',val:b=>b.date+' '+b.slot,sort:1},{label:'Customer',val:b=>nm(b.customerId),sort:1},{label:'Hydrant',val:b=>hn(b.hydrantId)},{label:'Type',k:'type'},{label:'Size',k:'size',sort:1,render:b=>b.size.toLocaleString()},{label:'Status',k:'status',sort:1,render:b=>badge(b.status)},{label:'Amount',k:'amount',sort:1,render:b=>money(b.amount)},{label:'View',render:b=>`<button class="btn btn-sm btn-outline-primary" data-act="view" data-id="${esc(b.id)}" aria-label="View ${esc(b.id)}"><i class="bi bi-eye"></i></button>`}]})}
  bt.set(D.bookings)}
 /* ---- Reports (aggregates over the whole city) ---- */
 const bars=(m,cls='bg-primary')=>{const mx=Math.max(1,...Object.values(m));return Object.entries(m).map(([k,v])=>`<div class="bar-row"><span class="text-truncate" title="${esc(k)}">${esc(k)}</span><div class="progress" role="progressbar" aria-label="${esc(k)}" aria-valuenow="${v}" aria-valuemin="0" aria-valuemax="${mx}"><div class="progress-bar ${cls}" style="width:${v/mx*100}%"></div></div><b>${v}</b></div>`).join('')||'<p class="text-muted">No data</p>'};
 function renderReports(){const b=D.bookings,live=b.filter(x=>!DEAD.includes(x.status)),sum=a=>a.reduce((s,x)=>s+x.amount,0),cnt=(a,f)=>a.reduce((m,x)=>(m[f(x)]=(m[f(x)]||0)+1,m),{});
  const t=today();
  $('#hello').textContent='City overview';$('#sub').textContent=`${me.name} · ${b.length} bookings across ${D.zones.length} zones and ${D.hydrants.length} hydrants`;
  $('#p-reports').innerHTML=`<div class="row g-3 mb-4">${statCard('journal-text','Total bookings',b.length)}${statCard('cash-coin','Revenue collected',money(sum(b.filter(x=>x.payment==='Paid'))),'success')}${statCard('hourglass-split','Outstanding bills',money(sum(live.filter(x=>x.payment==='Unpaid'&&DONE.includes(x.status)))),'warning')}${statCard('exclamation-triangle','Open disputes',b.filter(x=>x.status==='Disputed').length,'danger')}</div>
  <div class="row g-3"><div class="col-lg-6"><div class="card card-soft h-100"><div class="card-body"><h2 class="h6">Bookings by status</h2>${bars(cnt(b,x=>x.status))}</div></div></div>
  <div class="col-lg-6"><div class="card card-soft h-100"><div class="card-body"><h2 class="h6">Hydrant quota used today (${t})</h2>${D.hydrants.map(h=>{const u=Rules.used(b,h.id,t),p=Math.min(100,Math.round(u/h.quota*100));return`<div class="mb-3"><div class="d-flex justify-content-between small"><span>${esc(h.name)} ${h.status!=='Active'?badge(h.status):''}</span><span>${u.toLocaleString()} / ${h.quota.toLocaleString()} gal</span></div><div class="progress" role="progressbar" aria-label="${esc(h.name)} quota" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><div class="progress-bar ${p>=90?'bg-danger':p>=70?'bg-warning':'bg-success'}" style="width:${p}%"></div></div></div>`}).join('')}</div></div></div>
  <div class="col-lg-6"><div class="card card-soft h-100"><div class="card-body"><h2 class="h6">Commercial vs subsidised</h2>${bars(cnt(live,x=>x.type),'bg-info')}</div></div></div>
  <div class="col-lg-6"><div class="card card-soft h-100"><div class="card-body"><h2 class="h6">Bookings per zone</h2>${bars(cnt(live,x=>zn(x.zoneId)),'bg-success')}</div></div></div></div>`}
 const render=()=>{renderReports();renderBookings();Object.keys(ENT).forEach(renderTab)};
 $('#app').addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(!el)return;const a=el.dataset.act,k=el.dataset.k,id=el.dataset.id;
  if(a==='add')openForm(k);
  if(a==='edit')openForm(k,D[k].find(r=>r.id==id));
  if(a==='del'){const r=D[k].find(x=>x.id==id),why=block(k,r);if(why)return toast(why,'warning');
   modal({title:'Delete '+ENT[k].label.toLowerCase()+'?',body:'<p>This cannot be undone.</p>',ok:'Delete',okClass:'btn-danger',onOk:async()=>{await API.del(k,id);await load();renderTab(k);toast('Deleted','secondary')}})}
  if(a==='view')modal({title:'Booking '+id,body:detailHtml(D.bookings.find(x=>x.id==id),D,{readOnly:true}),size:'lg'});
  if(a==='csv')exportCsv('paanilink-bookings.csv',D.bookings)});
 await load();render();
});
