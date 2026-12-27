'use strict';
{
const $=s=>document.querySelector(s), app=$('#app');
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const MON=['Jänner','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
const CR=[['kr','Kruste'],['fl','Fleisch'],['sa','Salat'],['dr','Dressing']];
const FRAMED=window.self!==window.top; // eingebettete Testseite: keine Downloads, keine Installation

/* ---------- Speicher (IndexedDB, Fotos als Blob) ---------- */
let dbp;
const db=()=>dbp||=new Promise((ok,no)=>{const r=indexedDB.open('hendl-album',1);r.onupgradeneeded=()=>r.result.createObjectStore('entries',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>{dbp=null;no(r.error)}});
const tx=async(mode,fn)=>{const d=await db();return new Promise((ok,no)=>{const t=d.transaction('entries',mode),q=fn(t.objectStore('entries'));t.oncomplete=()=>ok(q?.result);t.onerror=t.onabort=()=>no(t.error)})};
const put=l=>tx('readwrite',s=>{l.forEach(e=>s.put(e))}), drop=id=>tx('readwrite',s=>{s.delete(id)}), all=()=>tx('readonly',s=>s.getAll());
const ls={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const uid=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);

let E=[]; // alle Einträge
let V={screen:'home',id:null,form:false,open:false,q:'',sort:'neu',draft:null};
const urls=new Map(); // Blob -> Object-URL
const url=b=>{if(!urls.has(b))urls.set(b,URL.createObjectURL(b));return urls.get(b)};

/* ---------- Rechnen und Formatieren ---------- */
const de=n=>n.toFixed(1).replace('.',','), avg=e=>(e.kr+e.fl+e.sa+e.dr)/4;
const hax=r=>Math.max(.5,Math.round(r)/2); // 0 bis 10 wird zu 0,5 bis 5 Haxerl
const mean=(a,f)=>a.reduce((s,e)=>s+f(e),0)/a.length;
const when=e=>{const d=e.date.split('-');return +d[2]+'. '+MON[d[1]-1]+' '+d[0]};
const pl=(n,a,b)=>n+' '+(n===1?a:b);
const byDate=(a,b)=>b.date.localeCompare(a.date)||b.created-a.created, byBest=(a,b)=>avg(b)-avg(a)||byDate(a,b);
const I=(p,s=22)=>`<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const BACK=I('<path d="M15 5l-7 7 7 7"/>'),XX=I('<path d="M6 6l12 12M18 6L6 18"/>'),PLUS=I('<path d="M12 5v14M5 12h14"/>'),CAM=I('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',30);
const LEG='M20.6 3.4C17.800.7 12.700 1.200 9.800 4.300 7.800 6.500 7.900 9 7.500 11.500 7.300 12.900 6.700 13.700 5.900 14.500L4.300 16.100C3.200 15.700 1.900 16.200 1.500 17.300 1.100 18.500 1.900 19.600 3.100 19.800 3.300 21.200 4.300 22.200 5.600 22 6.900 21.800 7.500 20.500 7.100 19.400L9 17.600C9.900 16.800 10.900 16.500 12.400 16.400 15.100 16.200 17.500 16.100 19.600 14.100 22.700 11.200 23.400 6.100 20.600 3.400Z';
const leg=(f,s)=>`<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24"><path fill="#d3cec1" d="${LEG}"/>${f?`<path fill="#b4500b" d="${LEG}"${f<1?' style="clip-path:inset(0 50% 0 0)"':''}/>`:''}</svg>`;
const num=h=>String(h).replace('.',',');
const legs=(r,s=20)=>{const h=hax(r);return `<span class="legs" role="img" aria-label="${num(h)} von 5 Haxerl">${[0,1,2,3,4].map(i=>leg(Math.max(0,Math.min(1,h-i)),s)).join('')}</span>`};
const pic=(e,s=44)=>e.photo?`<img src="${url(e.photo)}" alt="" loading="lazy">`:`<span class="nophoto">${leg(1,s)}</span>`;
const bar=(l,w,t)=>`<div class="b"><span>${l}</span><i><u style="width:${w}%"></u></i><span>${t}</span></div>`;
const crit=a=>`<div class="bars">${CR.map(([k,l])=>{const m=mean(a,e=>e[k]);return bar(l,m*10,de(m))}).join('')}</div>`;

/* ---------- Ansichten ---------- */
const cur=()=>E.find(e=>e.id===V.id)||null;
const found=()=>{const w=V.q.trim().toLowerCase().split(/\s+/);return E.filter(e=>{const t=(e.name+' '+e.place+' '+e.dish+' '+e.note).toLowerCase();return w.every(x=>t.includes(x))}).sort(V.sort==='neu'?byDate:byBest)};
const empty=()=>`<div class="none">${leg(1,96)}<h3>Dein Album ist noch leer</h3><p>Trag deinen ersten Backhendlsalat ein, am besten gleich mit Foto.</p><button class="btn pri" data-a="new">${PLUS}Ersten Salat eintragen</button></div>`;
function feed(){
 if(!E.length)return empty();
 const l=found();
 if(!l.length)return `<div class="none"><p>Nichts gefunden für „${esc(V.q)}“.</p><button class="btn" data-a="clear">Suche löschen</button></div>`;
 return `<ul class="feed">${l.map(e=>`<li><button class="item" data-a="open" data-v="${esc(e.id)}">${pic(e,72)}<span class="t"><strong>${esc(e.name)}</strong><span class="mut">${esc(e.place||when(e))}</span>${legs(avg(e))}</span></button></li>`).join('')}</ul>`;
}
const home=()=>`<header><h1>Hendl-Album</h1>${E.length?`<div class="tools"><input id="q" type="search" aria-label="Suchen" placeholder="Suchen" value="${esc(V.q)}"><div class="seg">${[['neu','Neueste'],['gut','Beste']].map(([k,l])=>`<button data-a="sort" data-v="${k}" aria-pressed="${V.sort===k}">${l}</button>`).join('')}</div></div>`:''}</header><div id="feed" style="display:contents">${feed()}</div>`;
function groups(){const m=new Map();[...E].sort(byDate).forEach(e=>{const k=(e.name+'|'+e.place).toLowerCase();m.has(k)?m.get(k).push(e):m.set(k,[e])});return [...m.values()].sort((a,b)=>mean(b,avg)-mean(a,avg))}
const places=()=>`<header><h1>Lokale</h1></header>`+(E.length?`<ul class="places">${groups().map(a=>`<li><button data-a="place" data-v="${esc((a[0].name+' '+a[0].place).trim())}">${pic(a.find(e=>e.photo)||a[0],32)}<span class="t"><strong>${esc(a[0].name)}</strong><span class="mut">${a[0].place?esc(a[0].place)+', ':''}${pl(a.length,'Besuch','Besuche')}</span></span>${legs(mean(a,avg),18)}</button></li>`).join('')}</ul>`:empty());
function stats(){
 const h='<header><h1>Statistik</h1></header>';if(!E.length)return h+empty();
 const best=[...E].sort(byBest)[0],G=groups().length;
 const ms=[],d0=[...E].sort(byDate)[0].date;let y=+d0.slice(0,4),m=+d0.slice(5,7);
 for(let i=0;i<6;i++){ms.push([MON[m-1],E.filter(e=>e.date.startsWith(y+'-'+String(m).padStart(2,'0'))).length]);if(!--m){m=12;y--}}
 const mx=Math.max(...ms.map(x=>x[1]));
 return h+`<div class="figs"><div><b>${E.length}</b>${E.length===1?'Salat':'Salate'}</div><div><b>${G}</b>${G===1?'Lokal':'Lokale'}</div><div><b>${de(mean(E,avg)/2)}</b>Haxerl im Schnitt</div></div>
 <button class="best" data-a="open" data-v="${esc(best.id)}">${pic(best)}<span class="t"><span class="mut">Dein bester bisher</span><strong style="font-size:21px;line-height:1.15">${esc(best.name)}</strong><span class="mut" style="margin-bottom:6px">${esc(best.dish)}</span>${legs(avg(best),22)}</span></button>
 <div class="cols"><section><h3>Deine Noten im Schnitt</h3>${crit(E)}</section><section><h3>Wer worin am besten war</h3><ul class="win">${CR.map(([k,l])=>{const w=[...E].sort((a,b)=>b[k]-a[k]||byDate(a,b))[0];return `<li><button data-a="open" data-v="${esc(w.id)}"><span>${l}</span><strong>${esc(w.name)}</strong><b>${de(w[k])}</b></button></li>`}).join('')}</ul></section>
 <section style="--bl:88px"><h3>Salate pro Monat</h3><div class="bars">${ms.map(([n,c])=>bar(n,c/mx*100,c)).join('')}</div></section></div>`;
}
let installEv=null;
const more=()=>`<header><h1>Mehr</h1></header><div class="more"><section><h3>Sicherung</h3><p>Dein Album liegt nur auf diesem Gerät. Sichere es ab und zu als Datei. Damit kannst du es auch auf ein anderes Gerät mitnehmen.</p>${FRAMED?'<p class="mut">Das Sichern als Datei geht erst in der installierten App, nicht auf dieser Testseite.</p>':''}<div class="row"><button class="btn pri" data-a="backup"${E.length&&!FRAMED?'':' disabled'}>Album sichern</button><span class="btn file">Sicherung einspielen<input id="f-import" type="file" accept=".json,application/json" aria-label="Sicherung einspielen"></span></div></section>
 ${FRAMED||matchMedia('(display-mode: standalone)').matches||navigator.standalone?'':`<section><h3>Als App installieren</h3>${installEv?'<button class="btn" data-a="install">Jetzt installieren</button>':'<p>iPhone: in Safari auf Teilen tippen, dann „Zum Home-Bildschirm“.<br>Android und Computer: im Menü des Browsers „App installieren“ wählen.</p>'}</section>`}</div>`;
function detail(){
 const e=cur();if(!e)return '';const r=avg(e);
 return `<div class="top"><button class="btn" data-a="back" aria-label="Zurück">${BACK}</button></div><div class="sheet"><div class="photo">${pic(e,120)}</div><div class="info"><h2 tabindex="-1">${esc(e.name)}</h2><div class="sum">${legs(r,36)}<b>${num(hax(r))}</b></div><p class="dish">${esc(e.dish)}</p>${crit([e])}${e.note?`<p class="note">${esc(e.note)}</p>`:''}<p class="mut">${[esc(e.place),when(e)].filter(Boolean).join(', ')}</p><div class="row"><button class="btn" data-a="edit">Bearbeiten</button><button class="btn" data-a="again">Nochmal hier gegessen</button><button class="btn" data-a="del">Löschen</button></div></div></div>`;
}
const total=()=>{const r=avg(V.draft);return `${legs(r,32)}<b>${num(hax(r))}</b>`};
const photo=()=>{const p=V.draft.photo;return `<div class="pick${p?' has':''}">${p?`<img src="${url(p)}" alt="Gewähltes Foto">`:''}<label for="f-photo">${p?'':CAM+'Foto hinzufügen'}<input id="f-photo" type="file" accept="image/*" aria-label="${p?'Foto ändern':'Foto hinzufügen'}"></label>${p?'<button type="button" class="btn rm" data-a="rmphoto">Foto entfernen</button>':''}</div>`};
function form(){
 const d=V.draft,f=(id,l,t='text',ex='')=>`<div class="fld"><label for="f-${id}">${l}</label><input id="f-${id}" type="${t}" value="${esc(d[id])}" data-f="${id}" ${ex}></div>`;
 const names=[...new Set(E.map(e=>e.name))].map(n=>`<option value="${esc(n)}">`).join('');
 return `<div class="top"><h2 tabindex="-1">${d.id?'Eintrag bearbeiten':'Neuer Backhendlsalat'}</h2><button class="btn" data-a="cancel" aria-label="Schließen">${XX}</button></div><div class="fields"><div id="photo">${photo()}</div>${f('name','Restaurant','text','placeholder="Wo warst du?" list="names" autocomplete="off" maxlength="80"')}<datalist id="names">${names}</datalist><p class="err" id="err" role="alert" hidden>Bitte trag noch das Restaurant ein.</p>${f('dish','Welcher Salat?','text','maxlength="120"')}<div class="two">${f('place','Ort','text','maxlength="60"')}${f('date','Datum','date')}</div>
 <div class="cr" role="group" aria-label="Bewertung"><div class="sum" id="total" aria-live="polite">${total()}</div>${CR.map(([k,l])=>`<label for="r-${k}"><span>${l}</span><input id="r-${k}" type="range" min="0" max="10" step="0.5" value="${d[k]}" data-r="${k}"><output id="o-${k}">${de(d[k])}</output></label>`).join('')}</div>
 <div class="fld"><label for="f-note">Notiz</label><textarea id="f-note" rows="3" data-f="note" maxlength="1000" placeholder="Was ist dir aufgefallen?">${esc(d.note)}</textarea></div></div><div class="foot"><button class="btn" data-a="cancel">Abbrechen</button><button class="btn pri" data-a="save">Speichern</button></div>`;
}
const NAV=[['home','Album','<path d="M4 11h16a8 8 0 0 1-16 0zM7 11c0-4 2-6 5-6s5 2 5 6"/>'],['places','Lokale','<path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>'],['new','Eintragen','<path d="M12 5v14M5 12h14"/>'],['stats','Statistik','<path d="M5 20v-7M12 20V5M19 20v-10"/>'],['more','Mehr','<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.5"/>']];
let last='';
function render(focus){
 const scr=V.form?'home':V.screen, pane=V.form||(V.open&&!!cur()), L=$('.list');if(L?.offsetParent)scrolls=L.scrollTop;
 app.innerHTML=`<div class="shell${V.form?' formopen':''}"><main class="${scr==='home'?'home':'solo'}" data-pane="${pane?1:0}"><div class="list">${({home,places,stats,more})[scr]()}</div><div class="pane${V.form?' form':''}">${V.form?form():pane?detail():''}</div></main><nav aria-label="Hauptmenü"><span class="brand">Hendl-Album</span>${NAV.map(([k,l,p])=>`<button data-a="${k==='new'?'new':'go'}" data-v="${k}"${k==='new'?' class="add"':''}${V.screen===k&&!V.form?' aria-current="page"':''}>${I(p)}${l}</button>`).join('')}</nav></div>`;
 if(last!==scr)scrolls=0;$('.list').scrollTop=scrolls;last=scr;
 if(focus)$(focus)?.focus({preventScroll:true});
 // Zurück-Taste am Handy schließt Detail, Formular oder Unterseite
 try{if((pane||scr!=='home')&&!history.state?.p)history.pushState({p:1},'')}catch{}
 // Nicht mehr gebrauchte Bild-Adressen freigeben
 const used=new Set(E.map(e=>e.photo).concat(V.draft?.photo,undo));for(const [b,u] of urls)if(!used.has(b)){URL.revokeObjectURL(u);urls.delete(b)}
}
let scrolls=0,undo=null,tt;
function toast(m,back,blob){const t=$('#toast');clearTimeout(tt);undo=blob||null;t.innerHTML=`<span>${m}</span>${back?'<button>Rückgängig</button>':''}`;if(back)t.querySelector('button').onclick=()=>{t.className='';back()};t.className='on';tt=setTimeout(()=>{t.className='';undo=null},back?8000:3200)}
const fail=e=>{console.error(e);toast(e?.name==='QuotaExceededError'?'Der Speicher auf diesem Gerät ist voll. Es wurde nichts gespeichert.':'Speichern hat nicht geklappt. Bitte versuch es nochmal.')};

/* ---------- Aktionen ---------- */
const blank=o=>{const n=new Date(),p=v=>String(v).padStart(2,'0');return {id:'',name:'',place:'',dish:'Backhendlsalat',date:`${n.getFullYear()}-${p(n.getMonth()+1)}-${p(n.getDate())}`,kr:7,fl:7,sa:7,dr:7,photo:null,note:'',...o}};
let dirty=false,busy=false;
const keepDraft=()=>{const {photo,...d}=V.draft;ls.set('hendl-draft',d)};
const openForm=(d,was=false)=>{CR.forEach(([k])=>d[k]=Math.round(d[k]*2)/2);V.draft=d;V.form=true;dirty=was;render('.form h2')};
const A={
 go(v){if(V.form&&!A.leave())return;Object.assign(V,{screen:v,open:false,id:null});if(v==='home')V.q='';last='';render()},
 open(v){if(V.form)A.leave();Object.assign(V,{screen:'home',id:v,open:true});render('.pane h2')},
 back(){V.open=false;V.id=null;render()},
 sort(v){V.sort=v;ls.set('hendl-sort',v);render()}, clear(){V.q='';render('#q')},
 place(v){Object.assign(V,{screen:'home',q:v,open:false,id:null});render()},
 new(){if(!V.form)openForm(blank())},
 edit(){openForm({...cur()})},
 again(){const e=cur();openForm(blank({name:e.name,place:e.place,dish:e.dish}))},
 leave(){const d=V.draft,was=dirty;V.form=false;V.draft=null;dirty=false;ls.set('hendl-draft',null);if(was)toast('Eingaben verworfen',()=>openForm(d,true),d.photo);return true},
 cancel(){A.leave();render()},
 async del(){const e=cur();try{await drop(e.id)}catch(x){return fail(x)}E=E.filter(o=>o!==e);V.id=null;V.open=false;toast('Eintrag gelöscht',async()=>{try{await put([e])}catch(x){return fail(x)}E.push(e);render()},e.photo);render()},
 rmphoto(){V.draft.photo=null;dirty=true;$('#photo').innerHTML=photo()},
 async save(){
  if(busy)return;const d=V.draft;
  if(!d.name.trim()){$('#err').hidden=false;const n=$('#f-name');n.classList.add('bad');n.setAttribute('aria-invalid','true');n.focus();return}
  const neu=!d.id,e={...d,name:d.name.trim(),place:d.place.trim(),dish:d.dish.trim()||'Backhendlsalat',note:d.note.trim(),id:d.id||uid(),created:d.created||Date.now(),updated:Date.now()};
  busy=true;try{await put([e])}catch(x){return fail(x)}finally{busy=false}
  E=neu?[...E,e]:E.map(o=>o.id===e.id?e:o);dirty=false;ls.set('hendl-draft',null);
  Object.assign(V,{form:false,draft:null,screen:'home',id:e.id,open:true,q:''});render('.pane h2');toast(neu?'Backhendlsalat eingetragen':'Änderungen gespeichert');
  navigator.storage?.persist?.().catch(()=>{});
 },
 async install(){const ev=installEv;installEv=null;ev?.prompt();await ev?.userChoice;render()},
 async backup(){
  const out=[];for(const e of E)out.push({...e,photo:e.photo?await dataUrl(e.photo):null});
  const n=blank().date,file=new File([JSON.stringify({app:'hendl-album',version:1,entries:out})],`hendl-album-${n}.json`,{type:'application/json'});
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file]});return}catch(x){if(x.name==='AbortError')return}}
  const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);toast('Sicherung erstellt');
 }
};
const dataUrl=b=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(r.error);r.readAsDataURL(b)});
function toBlob(u){const m=/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(u||'');if(!m)return null;const s=atob(m[2]),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);return new Blob([a],{type:m[1]})}
function clean(e){ // fremde oder ältere Daten in gültige Einträge verwandeln
 if(!e||typeof e.name!=='string'||!e.name.trim()||!/^\d{4}-(0[1-9]|1[0-2])-\d\d$/.test(e.date))return null;
 const s=(v,n)=>typeof v==='string'?v.slice(0,n):'',o={id:String(e.id||uid()),name:s(e.name,80).trim(),place:s(e.place,60),dish:s(e.dish,120)||'Backhendlsalat',note:s(e.note,1000),date:e.date,created:+e.created||Date.now(),updated:+e.updated||0,photo:null};
 for(const [k] of CR){const v=+e[k];o[k]=Number.isFinite(v)?Math.max(0,Math.min(10,v)):7}
 try{o.photo=toBlob(e.photo)}catch{}return o;
}
async function restore(file){
 let l;try{const j=JSON.parse(await file.text());if(j.app!=='hendl-album'||!Array.isArray(j.entries))throw 0;l=j.entries.map(clean).filter(Boolean)}catch{return toast('Das ist keine Sicherung vom Hendl-Album.')}
 const m=new Map(E.map(e=>[e.id,e])),neu=l.filter(e=>!m.has(e.id)||m.get(e.id).updated<e.updated);
 try{await put(neu)}catch(x){return fail(x)}
 neu.forEach(e=>m.set(e.id,e));E=[...m.values()];render();toast(neu.length?`${pl(neu.length,'Eintrag','Einträge')} eingespielt`:'Alles schon vorhanden');
}
function shrink(file){return new Promise((ok,no)=>{const u=URL.createObjectURL(file),i=new Image();i.onload=()=>{const k=Math.min(1,1400/Math.max(i.naturalWidth,i.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(i.naturalWidth*k);c.height=Math.round(i.naturalHeight*k);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(i,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(b=>b?ok(b):no(),'image/jpeg',.82)};i.onerror=()=>{URL.revokeObjectURL(u);no()};i.src=u})}

document.addEventListener('click',ev=>{const b=ev.target.closest('[data-a]');if(b&&!b.disabled)A[b.dataset.a](b.dataset.v)});
document.addEventListener('input',ev=>{const t=ev.target,d=V.draft;
 if(t.id==='q'){V.q=t.value;$('#feed').innerHTML=feed()}
 else if(t.dataset.r){d[t.dataset.r]=+t.value;dirty=true;$('#o-'+t.dataset.r).textContent=de(+t.value);$('#total').innerHTML=total();keepDraft()}
 else if(t.dataset.f){if(t.dataset.f==='date'&&!t.value)return;d[t.dataset.f]=t.value;dirty=true;
  if(t.id==='f-name'){$('#err').hidden=true;t.classList.remove('bad');t.removeAttribute('aria-invalid');const p=E.find(e=>e.name===t.value);if(p&&!d.place){d.place=p.place;$('#f-place').value=p.place}}keepDraft()}});
document.addEventListener('change',async ev=>{const t=ev.target,f=t.files?.[0];if(!f)return;
 if(t.id==='f-import'){await restore(f);return}
 if(t.id!=='f-photo')return;const d=V.draft;
 try{d.photo=await shrink(f);if(V.draft===d){dirty=true;$('#photo').innerHTML=photo()}}catch{toast('Dieses Bild lässt sich nicht öffnen. Nimm ein JPG oder PNG.')}});
document.addEventListener('keydown',ev=>{if(ev.key!=='Escape')return;if(V.form)A.cancel();else if(V.open)A.back()});
addEventListener('popstate',()=>{if(V.form)A.cancel();else if(V.open)A.back();else if(V.screen!=='home')A.go('home')});
addEventListener('beforeinstallprompt',ev=>{ev.preventDefault();installEv=ev;if(V.screen==='more')render()});

(async()=>{
 const s=ls.get('hendl-sort');if(s==='gut')V.sort=s;
 try{
  E=await all();
  // Eigene Einträge aus der Testversion einmalig übernehmen, Beispiele nicht
  const old=ls.get('backhendl-test-1');
  if(old?.entries&&!ls.get('hendl-moved')){const l=old.entries.filter(e=>!String(e.photo).startsWith('img/')).map(e=>clean({...e,id:'test-'+e.id})).filter(e=>e&&!E.some(o=>o.id===e.id));if(l.length){await put(l);E.push(...l)}ls.set('hendl-moved',1)}
 }catch(x){console.error(x);toast('Der Speicher ist in diesem Browser gesperrt. Einträge gehen beim Schließen verloren.')}
 const d=ls.get('hendl-draft');
 if(d&&typeof d.name==='string'){const o=E.find(e=>e.id===d.id);openForm(blank({...d,photo:o?.photo||null}),true)}else render();
 if('serviceWorker' in navigator&&!FRAMED)navigator.serviceWorker.register('sw.js').catch(console.error);
})();
}
