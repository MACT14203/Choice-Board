/* ====== Configuración PWA ====== */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js');
  });
}

/* ====== Datos base ====== */
const DEFAULT_ITEMS = [
  { id:'dinosaurios', es:'Dinosaurios', en:'Dinosaurs', url:'https://i.imgur.com/gSim74G.png', show:true },
  { id:'granja',      es:'Granja',      en:'Farm',      url:'https://i.imgur.com/zsZp18B.png', show:true },
  { id:'carritos',    es:'Carritos Animales', en:'Animal Cars', url:'https://i.imgur.com/gvZeRKM.png', show:true },
  { id:'jeep',        es:'Jeep',        en:'Jeep',      url:'https://i.imgur.com/Mu5wXhm.png', show:true },
  // Camión actualizado con el "último PNG" indicado por Miguel
  { id:'camion',      es:'Camión',      en:'Truck',     url:'https://i.imgur.com/jcPF3sf.png', show:true },
  { id:'bloques',     es:'Bloques',     en:'Blocks',    url:'https://i.imgur.com/T9MCw9A.png', show:true },
  { id:'escabadora',  es:'Escabadora',  en:'Excavator', url:'https://i.imgur.com/jcPF3sf.png', show:true },
  { id:'bano',        es:'Baño',        en:'Bathroom',  url:'https://i.imgur.com/RNNfD4x.png', show:true },
  { id:'descanso',    es:'Descanso',    en:'Break',     url:'https://i.imgur.com/fHOaFto.png', show:true },
];
const STORAGE_KEY = 'choiceboard.v1';
const PASSCODE = 'Maestro';

let state = loadState();
let voices = [];
let speaking = false;

/* ====== Instalación PWA (Add to Home Screen) ====== */
let deferredPrompt = null;
const installBtn = document.getElementById('installBtn');
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  installBtn.style.display = 'inline-block';
});
installBtn?.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  installBtn.style.display = 'none';
});

/* ====== Estado ====== */
function loadState(){
  const saved = localStorage.getItem(STORAGE_KEY);
  if(saved){
    try {
      const obj = JSON.parse(saved);
      const itemsMap = new Map(DEFAULT_ITEMS.map(i=>[i.id,i]));
      const current = (obj.items || DEFAULT_ITEMS).map(it=>{
        const base = itemsMap.get(it.id) || {};
        return {...base, ...it};
      });
      return {
        items: current,
        lang: obj.lang || 'es',
        voiceURI: obj.voiceURI || null,
        rate: typeof obj.rate === 'number' ? obj.rate : 1.0
      };
    } catch(e){ /* ignore */ }
  }
  return { items:[...DEFAULT_ITEMS], lang:'es', voiceURI:null, rate:1.0 };
}
function saveState(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

/* ====== Render ====== */
const grid = document.getElementById('grid');
const emptyMsg = document.getElementById('emptyMsg');
function renderGrid(){
  grid.innerHTML = '';
  const visible = state.items.filter(i=>i.show);
  emptyMsg.style.display = visible.length ? 'none' : '';
  visible.forEach(item=>{
    const card = document.createElement('button');
    card.className = 'card';
    card.setAttribute('role','listitem');
    card.setAttribute('aria-label', getLabel(item));
    card.addEventListener('click', ()=>{ selectCard(card); speak(getLabel(item)); });
    const th = document.createElement('div'); th.className='thumb';
    const img = document.createElement('img'); img.alt = getLabel(item); img.src = item.url;
    th.appendChild(img);
    const lab = document.createElement('div'); lab.className='label'; lab.textContent = getLabel(item);
    card.appendChild(th); card.appendChild(lab);
    grid.appendChild(card);
  });
}
function selectCard(card){
  card.classList.add('selected');
  setTimeout(()=>card.classList.remove('selected'), 800);
}
document.getElementById('clearSelBtn').addEventListener('click', ()=>{
  document.querySelectorAll('.card.selected').forEach(el=>el.classList.remove('selected'));
});

/* ====== Settings ====== */
const passModal = document.getElementById('passModal');
const settingsModal = document.getElementById('settingsModal');
document.getElementById('settingsBtn').addEventListener('click', ()=>{
  document.getElementById('passInput').value='';
  passModal.showModal();
  setTimeout(()=>document.getElementById('passInput').focus(), 50);
});
document.getElementById('passOk').addEventListener('click', tryOpenSettings);
document.getElementById('passCancel').addEventListener('click', ()=> passModal.close());
document.getElementById('passInput').addEventListener('keydown', (e)=>{ if(e.key==='Enter') tryOpenSettings(); });
function tryOpenSettings(){
  const v = document.getElementById('passInput').value || '';
  if(v === PASSCODE){ passModal.close(); openSettings(); } else { alert('Código incorrecto.'); }
}
function openSettings(){
  buildSettingsList();
  populateLangAndVoices();
  document.getElementById('rate').value = state.rate.toFixed(2);
  document.getElementById('rateVal').textContent = `${Number(state.rate).toFixed(1)}x`;
  settingsModal.showModal();
}
document.getElementById('closeBtn').addEventListener('click', ()=> settingsModal.close());
document.getElementById('resetBtn').addEventListener('click', ()=>{
  if(confirm('¿Restablecer a los valores originales?')){
    state = { items:[...DEFAULT_ITEMS], lang:'es', voiceURI:null, rate:1.0 };
    saveState(); renderGrid(); updateHeaderVoice();
    buildSettingsList(); populateLangAndVoices();
  }
});
document.getElementById('saveBtn').addEventListener('click', ()=>{
  document.querySelectorAll('.item input[type="checkbox"]').forEach(cb=>{
    const it = state.items.find(i=>i.id===cb.dataset.id);
    if(it) it.show = cb.checked;
  });
  state.lang = document.getElementById('langSel').value;
  const voiceSel = document.getElementById('voiceSel');
  state.voiceURI = voiceSel.value || null;
  state.rate = parseFloat(document.getElementById('rate').value);
  saveState(); renderGrid(); updateHeaderVoice();
  settingsModal.close();
});
function buildSettingsList(){
  const list = document.getElementById('itemsList');
  list.innerHTML = '';
  state.items.forEach(item=>{
    const row = document.createElement('div'); row.className='item';
    const cb = document.createElement('input'); cb.type='checkbox'; cb.checked = !!item.show; cb.dataset.id=item.id; cb.id=`cb-${item.id}`;
    const pic = document.createElement('img'); pic.src = item.url; pic.alt = getLabel(item);
    const lab = document.createElement('label'); lab.setAttribute('for', `cb-${item.id}`); lab.textContent = `${item.es} / ${item.en}`;
    row.appendChild(cb); row.appendChild(pic); row.appendChild(lab);
    list.appendChild(row);
  });
}

/* ====== Voces ====== */
const langSel = document.getElementById('langSel');
const voiceSel = document.getElementById('voiceSel');
const rateSlider = document.getElementById('rate');
const rateVal = document.getElementById('rateVal');

function loadVoices(){ voices = window.speechSynthesis.getVoices(); }
loadVoices();
if (typeof speechSynthesis !== 'undefined') {
  speechSynthesis.onvoiceschanged = () => { loadVoices(); if (settingsModal.open) populateLangAndVoices(); };
}
langSel.addEventListener('change', populateLangAndVoices);
rateSlider.addEventListener('input', ()=> rateVal.textContent = `${Number(rateSlider.value).toFixed(1)}x`);

function populateLangAndVoices(){
  langSel.value = state.lang;
  const filterPrefix = state.lang === 'es' ? 'es' : 'en';
  const filtered = voices.filter(v=> (v.lang||'').toLowerCase().startsWith(filterPrefix));
  voiceSel.innerHTML = '';
  if(filtered.length===0){
    const opt = document.createElement('option'); opt.value=''; opt.textContent='(Usar voz por defecto del sistema)'; voiceSel.appendChild(opt);
  } else {
    filtered.forEach(v=>{
      const opt = document.createElement('option'); opt.value = v.voiceURI; opt.textContent = `${v.name} — ${v.lang}`; voiceSel.appendChild(opt);
    });
  }
  if(state.voiceURI){
    const found = Array.from(voiceSel.options).find(o=>o.value===state.voiceURI);
    if(found) voiceSel.value = state.voiceURI;
  }
  updateHeaderVoice();
}
function updateHeaderVoice(){
  const langName = document.getElementById('langName');
  const voiceName = document.getElementById('voiceName');
  langName.textContent = state.lang === 'es' ? 'Español' : 'English';
  let vName = 'Auto';
  if(state.voiceURI && voices.length){
    const v = voices.find(v=>v.voiceURI===state.voiceURI);
    if(v) vName = v.name;
  }
  voiceName.textContent = vName;
}

/* ====== Hablar ====== */
function getLabel(item){ return state.lang==='es' ? item.es : item.en; }
function speak(text){
  if(!('speechSynthesis' in window)){ alert('SpeechSynthesis no soportado en este navegador.'); return; }
  if(speaking){ speechSynthesis.cancel(); speaking=false; }
  const u = new SpeechSynthesisUtterance(text);
  const targetPrefix = state.lang==='es' ? 'es' : 'en';
  u.lang = targetPrefix;
  if(state.voiceURI && voices.length){
    const v = voices.find(v=>v.voiceURI===state.voiceURI);
    if(v){ u.voice = v; u.lang = v.lang; }
  } else {
    const v2 = voices.find(v=> (v.lang||'').toLowerCase().startsWith(targetPrefix));
    if(v2){ u.voice = v2; u.lang = v2.lang; }
  }
  u.rate = state.rate || 1.0;
  u.onstart = ()=> speaking=true;
  u.onend = ()=> speaking=false;
  u.onerror = ()=> speaking=false;
  speechSynthesis.speak(u);
}

/* ====== Init ====== */
renderGrid();
populateLangAndVoices();

// Cerrar modales con ESC
[document.getElementById('passModal'), document.getElementById('settingsModal')].forEach(d=>{
  d.addEventListener('cancel', e=>{ e.preventDefault(); d.close(); });
});
