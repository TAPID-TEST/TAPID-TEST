/* University overview: a short getting-started strip for new staff. Dismissible per browser. */
(async function(){
  try{const r=await tapid.client.rpc('university_team');const rows=r.data||[];const n=rows.filter(x=>x.verification_status==='pending').length;
    if(rows[0]?.i_am_owner&&n){const m=document.querySelector('main .report-title');const a=document.createElement('a');a.className='uw-staff';a.href='university-admin.html#team';a.innerHTML=`<strong>${n} colleague${n>1?'s':''} asked for access</strong><span>Review in Team →</span>`;m&&m.after(a);
      const s=document.createElement('style');s.textContent='.uw-staff{display:flex;justify-content:space-between;gap:12px;margin:0 0 14px;padding:12px 16px;border-radius:14px;background:#fff6e0;border:1px solid #f0d58a;color:#5c4400;text-decoration:none}.uw-staff span{font-weight:800;color:#15533a}';document.head.appendChild(s);}}catch(_){}
})();
(function(){
  const KEY='tapid-uni-welcome-hidden';
  let hidden=false;try{hidden=localStorage.getItem(KEY)==='1';}catch(_){}
  if(hidden)return;
  const main=document.querySelector('main');if(!main)return;
  const box=document.createElement('section');box.className='card uw-box';
  box.innerHTML=`<div class="uw-head"><div><strong>Getting started with TapID</strong><small>Three things career services does here.</small></div><button type="button" class="uw-x" aria-label="Hide">Hide</button></div>
  <ol class="uw-steps">
    <li><a href="university-employers.html?view=approvals"><b>1</b><span><strong>Approve employers</strong><small>Recruiters can't save students until you approve them.</small></span><em id="uwPending"></em></a></li>
    <li><a href="university-fair-setup.html"><b>2</b><span><strong>Set up a career fair</strong><small>Add the date and companies. Connections made that day are counted automatically.</small></span></a></li>
    <li><a href="#universityPipelineStats"><b>3</b><span><strong>Track outcomes</strong><small>See who got contacted, interviewed and hired after each fair.</small></span></a></li>
  </ol>`;
  const head=main.querySelector('.report-title');
  head?head.after(box):main.prepend(box);
  box.querySelector('.uw-x').onclick=()=>{try{localStorage.setItem(KEY,'1');}catch(_){}box.remove();};
  const css=document.createElement('style');css.textContent=`.uw-box{margin:0 0 18px;padding:18px 20px}.uw-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}.uw-head small{display:block;color:#6b7c72;margin-top:2px}.uw-x{border:0;background:none;color:#6b7c72;font-weight:700;cursor:pointer}
  .uw-steps{list-style:none;margin:14px 0 0;padding:0;display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.uw-steps a{display:flex;gap:12px;align-items:flex-start;height:100%;padding:14px;border:1px solid #e3e8e0;border-radius:14px;text-decoration:none;color:#1d2a23;background:#fbfcfa;position:relative}.uw-steps a:hover{border-color:#15533a}
  .uw-steps b{flex:none;display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:#15533a;color:#fff;font-size:.85rem}.uw-steps span{display:grid;gap:3px}.uw-steps small{color:#5d6f65;line-height:1.45}
  .uw-steps em{position:absolute;top:10px;right:12px;font-style:normal;background:#dfa91d;color:#1d2a23;font-weight:800;font-size:.75rem;border-radius:999px;padding:2px 8px}.uw-steps em:empty{display:none}
  @media(max-width:800px){.uw-steps{grid-template-columns:1fr}}`;document.head.appendChild(css);
  const pcss=document.createElement('style');pcss.media='print';pcss.textContent='.uw-box{display:none!important}';document.head.appendChild(pcss);
  (async()=>{try{const r=await tapid.client.rpc('university_employer_approvals');const n=(r.data||[]).filter(x=>x.status==='pending').length;if(n)document.getElementById('uwPending').textContent=n+' waiting';}catch(_){}})();
})();
