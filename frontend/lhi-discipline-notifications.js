/* Notifikasi disiplin LHI — tampil untuk penerima yang sedang login. */
(function(){
  'use strict';
  let loading=false, lastShown='';
  const esc=v=>String(v==null?'':v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  // Baris daftar nama ("1. Nama") ditampilkan merah tebal agar mudah dikenali.
  function fmtMessage(msg){
    return String(msg==null?'':msg).split('\n').map(line=>/^\d+\.\s/.test(line)?'<span class="lhi-note-name">'+esc(line)+'</span>':esc(line)).join('\n');
  }
  // Teks siap kirim WhatsApp: judul tebal (*...*), nama petugas bernomor satu per baris.
  function waText(rows){
    return '*🔔 Pemberitahuan Disiplin LHI — IPSRS*\n\n'+rows.map(x=>'*'+String(x.subject||'').trim()+'*\n'+String(x.message||'').split('\n').map(line=>/^\d+\.\s/.test(line)?'*'+line+'*':line).join('\n')).join('\n\n');
  }
  // Gambar kartu peringatan (PNG) untuk dibagikan: tampilan sama dengan jendela notifikasi.
  function cardImage(rows){
    const W=1080, PAD=64, INNER=W-PAD*2-48;
    const c=document.createElement('canvas'); const g=c.getContext('2d');
    const font=(w,sz)=>w+' '+sz+'px "Plus Jakarta Sans","Segoe UI",Roboto,Arial,sans-serif';
    function wrap(text,f,maxW){ g.font=f; const out=[]; String(text).split(' ').reduce((line,word)=>{ const t=line?line+' '+word:word; if(g.measureText(t).width>maxW&&line){out.push(line);return word;} return t; },'').split('\n').forEach(x=>{ if(x!=='')out.push(x); }); return out; }
    const blocks=[]; blocks.push({t:'🔔 Pemberitahuan Disiplin LHI',f:font(800,52),col:'#9a3412',lh:68,gap:28});
    rows.forEach((x,ri)=>{
      if(ri>0)blocks.push({rule:true,gap:24});
      blocks.push({t:String(x.subject||''),f:font(800,42),col:'#0f172a',lh:56,gap:10});
      String(x.message||'').split('\n').forEach(line=>{ const isName=/^\d+\.\s/.test(line); blocks.push({t:line,f:font(isName?800:500,isName?40:38),col:isName?'#B91C1C':'#334155',lh:isName?54:52,gap:0}); });
      blocks.push({gap:10});
    });
    blocks.push({t:'Aplikasi Laporan Harian IPSRS',f:font(600,30),col:'#64748b',lh:44,gap:18});
    let lines=[]; blocks.forEach(b=>{ if(b.rule||!b.t){lines.push(b);return;} wrap(b.t,b.f,INNER).forEach((ln,i)=>lines.push({t:ln,f:b.f,col:b.col,lh:b.lh,gap:i===0?b.gap:0})); });
    let H=PAD*2+48; lines.forEach(l=>{ H+=(l.gap||0)+(l.rule?2:(l.lh||0)); });
    c.width=W; c.height=H;
    g.fillStyle='#0f2a3d'; g.fillRect(0,0,W,H);
    const x0=PAD, y0=PAD, cw=W-PAD*2, ch=H-PAD*2, r=36;
    g.fillStyle='#ffffff'; g.beginPath(); g.moveTo(x0+r,y0); g.arcTo(x0+cw,y0,x0+cw,y0+ch,r); g.arcTo(x0+cw,y0+ch,x0,y0+ch,r); g.arcTo(x0,y0+ch,x0,y0,r); g.arcTo(x0,y0,x0+cw,y0,r); g.closePath(); g.fill();
    let y=y0+24; g.textBaseline='top';
    lines.forEach(l=>{ y+=(l.gap||0); if(l.rule){ g.fillStyle='#e2e8f0'; g.fillRect(x0+24,y,cw-48,2); y+=2; return; } if(!l.t){ return; } g.font=l.f; g.fillStyle=l.col; g.fillText(l.t,x0+24,y+6); y+=l.lh; });
    return new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(new Error('Gambar gagal dibuat')),'image/png'));
  }
  function close(){const x=document.getElementById('lhiDisciplineNotice');if(x)x.remove();}
  function render(rows){
    // Notifikasi hari ini selalu ditampilkan setiap login (sesi baru), walaupun sudah dibaca.
    // Dalam satu sesi yang sama hanya ditampilkan satu kali.
    const unread=rows;
    if(!unread.length||document.getElementById('lhiDisciplineNotice'))return;
    const showKey=loginSeq+'|'+unread.map(x=>x.notification_id).join(',');
    if(showKey===lastShown)return;
    lastShown=showKey;
    const style=document.createElement('style');
    style.textContent='#lhiDisciplineNotice{position:fixed;inset:0;z-index:100050;background:rgba(15,23,42,.56);display:flex;align-items:center;justify-content:center;padding:14px;font-family:inherit}#lhiDisciplineNotice .lhi-note-box{width:min(620px,100%);max-height:85vh;overflow:auto;background:#fff;color:#172033;border-radius:14px;padding:18px;box-shadow:0 18px 55px rgba(0,0,0,.25)}#lhiDisciplineNotice h3{margin:0 0 12px;font-size:18px;color:#9a3412}#lhiDisciplineNotice .lhi-note-item{padding:11px 0;border-bottom:1px solid #e2e8f0}#lhiDisciplineNotice .lhi-note-item:last-child{border:0}#lhiDisciplineNotice .lhi-note-title{font-weight:800;margin-bottom:4px}#lhiDisciplineNotice .lhi-note-message{font-size:13px;line-height:1.5;color:#334155;white-space:pre-line}#lhiDisciplineNotice .lhi-note-name{color:#B91C1C;font-weight:800}#lhiDisciplineNotice .lhi-note-date{font-size:11px;color:#64748b;margin-top:5px}#lhiDisciplineNotice .lhi-note-actions{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin-top:14px}#lhiDisciplineNotice button.lhi-btn-wa{background:#25D366}#lhiDisciplineNotice button.lhi-btn-copy{background:#475569}#lhiDisciplineNotice button{border:0;border-radius:8px;padding:10px 16px;background:#0f766e;color:#fff;font-weight:700;cursor:pointer}';
    if(!document.getElementById('lhiDisciplineNoticeStyle')){style.id='lhiDisciplineNoticeStyle';document.head.appendChild(style);}
    const bg=document.createElement('div');bg.id='lhiDisciplineNotice';
    bg.innerHTML='<div class="lhi-note-box" role="alertdialog" aria-modal="true"><h3>🔔 Pemberitahuan Disiplin LHI</h3>'+unread.map(x=>'<div class="lhi-note-item" data-id="'+Number(x.notification_id)+'"><div class="lhi-note-title">'+esc(x.subject)+'</div><div class="lhi-note-message">'+fmtMessage(x.message)+'</div></div>').join('')+'<div class="lhi-note-actions"><button type="button" id="lhiNoticeWa" class="lhi-btn-wa">Bagikan ke WA</button><button type="button" id="lhiNoticeClose">Saya Mengerti</button></div></div>';
    document.body.appendChild(bg);
    const shareText=waText(unread);
    document.getElementById('lhiNoticeWa').onclick=async(ev)=>{
      const btn=ev.currentTarget; const label=btn.textContent; btn.disabled=true; btn.textContent='Menyiapkan...';
      try{
        const blob=await cardImage(unread);
        const file=new File([blob],'peringatan-lhi.png',{type:'image/png'});
        if(navigator.canShare&&navigator.canShare({files:[file]})){
          try{ await navigator.share({files:[file],text:shareText}); }catch(e){ if(!(e&&e.name==='AbortError'))throw e; }
        }else{
          // Perangkat tidak mendukung berbagi gambar: simpan gambar lalu buka WhatsApp dengan teks.
          const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='peringatan-lhi.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),4000);
          window.open('https://wa.me/?text='+encodeURIComponent(shareText),'_blank','noopener');
        }
      }catch(e){ alert('Gagal membagikan: '+(e&&e.message?e.message:e)); }
      finally{ btn.disabled=false; btn.textContent=label; }
    };
    document.getElementById('lhiNoticeClose').onclick=async()=>{
      for(const row of unread){try{await window.authRun('apiMarkLhiNotificationRead',Number(row.notification_id));}catch(e){console.warn('[LHI_NOTICE_READ]',e);}}
      close();
    };
  }
  async function load(){
    if(loading||typeof window.getSession!=='function'||!window.getSession()||typeof window.authRun!=='function')return;
    loading=true;
    try{const r=await window.authRun('apiGetLhiNotifications');if(r&&r.ok)render(Array.isArray(r.data)?r.data:[]);}
    catch(e){console.warn('[LHI_NOTIFICATIONS]',e);}
    finally{loading=false;}
  }
  window.__ipsrsLoadLhiNotifications=load;
  const original=window.performLogin;
  if(typeof original==='function'&&!window.__ipsrsLhiNotificationWrapped){
    window.__ipsrsLhiNotificationWrapped=true;
    window.performLogin=async function(){const result=await original.apply(this,arguments);if(result)setTimeout(tick,1200);return result;};
  }
  // File ini dimuat dinamis SETELAH DOMContentLoaded, sehingga listener DOMContentLoaded
  // tidak pernah terpanggil. Cek segera, lalu pantau sesi tiap 10 detik: begitu ada sesi
  // baru (login), notifikasi langsung dimuat; setelah itu periksa ulang tiap 5 menit.
  // loginSeq bertambah setiap kali sesi login baru terdeteksi (buka aplikasi / login ulang),
  // sehingga notifikasi hari ini ditampilkan lagi; refresh token tidak dihitung sebagai login.
  let lastSessionKey='', lastLoadAt=0, loginSeq=0;
  function sessionKey(){try{const s=typeof window.getSession==='function'?window.getSession():null;return s?String(s.staff_id||s.username||'on'):'';}catch(e){return '';}}
  function tick(){
    const key=sessionKey();
    if(!key){lastSessionKey='';return;}
    const now=Date.now();
    if(key!==lastSessionKey){loginSeq++;lastSessionKey=key;lastLoadAt=now;load();return;}
    if(now-lastLoadAt>=5*60*1000){lastLoadAt=now;load();}
  }
  setTimeout(tick,1500);
  setInterval(tick,10*1000);
})();