// Ultra with invalid-key alert + theme + accent + 720/1080 preset
const STATIC_KEY = "khacuong1#";
const SESSION_KEY = "tbq_key_ok";
const THEME_KEY = "tbq_theme";
const ACCENT_KEY = "tbq_accent";

const $ = (id)=>document.getElementById(id);
const gate = $('gate'), app = $('app');
const gateKey = $('gateKey'), gateBtn = $('gateBtn'), gateCard = $('gateCard');
const gateAlert = $('gateAlert'); const logout = $('logout');

// Theme & accent
function applyTheme(t){ document.documentElement.setAttribute('data-theme', t); localStorage.setItem(THEME_KEY,t); }
function applyAccent(a){ document.documentElement.setAttribute('data-accent', a); localStorage.setItem(ACCENT_KEY,a); }
applyTheme(localStorage.getItem(THEME_KEY) || 'dark');
applyAccent(localStorage.getItem(ACCENT_KEY) || 'purple');

// Controls
const themeToggle = $('themeToggle'), themeToggle2 = $('themeToggle2');
const accentPick = $('accentPick'), accentPick2 = $('accentPick2');
if (accentPick){ accentPick.value = localStorage.getItem(ACCENT_KEY) || 'purple'; }
if (accentPick2){ accentPick2.value = accentPick ? accentPick.value : (localStorage.getItem(ACCENT_KEY)||'purple'); }
if (themeToggle) themeToggle.onclick = ()=>applyTheme((document.documentElement.getAttribute('data-theme')||'dark')==='dark'?'light':'dark');
if (themeToggle2) themeToggle2.onclick = ()=>applyTheme((document.documentElement.getAttribute('data-theme')||'dark')==='dark'?'light':'dark');
function syncAccent(sel){ applyAccent(sel.value); if (accentPick) accentPick.value=sel.value; if (accentPick2) accentPick2.value=sel.value; }
if (accentPick) accentPick.onchange = ()=>syncAccent(accentPick);
if (accentPick2) accentPick2.onchange = ()=>syncAccent(accentPick2);

// Gate
function openApp(){ gate.classList.add('hidden'); app.classList.remove('hidden'); lazyLoadFF(); }
function lockApp(){ app.classList.add('hidden'); gate.classList.remove('hidden'); gateAlert.classList.add('hidden'); }

if (localStorage.getItem(SESSION_KEY)==='1') openApp();
gateBtn.onclick = () => tryKey();
gateKey.addEventListener('keydown', e => { if (e.key === 'Enter') tryKey(); });

function tryKey(){
  const v = (gateKey.value||'').trim();
  if (v === STATIC_KEY) { localStorage.setItem(SESSION_KEY,'1'); openApp(); }
  else {
    gateAlert.classList.remove('hidden');
    gateCard.classList.add('shake');
    setTimeout(()=>gateCard.classList.remove('shake'), 310);
  }
}
logout.onclick = () => { localStorage.removeItem(SESSION_KEY); lockApp(); };

// Lazy load ffmpeg
let ffmpeg, createFFmpeg, fetchFile, ffReady=null;
function lazyLoadFF(){
  if (window._ffmpegLoading) return;
  window._ffmpegLoading = true;
  const s = document.createElement('script');
  s.src = "https://unpkg.com/@ffmpeg/ffmpeg@0.12.6/dist/ffmpeg.min.js";
  s.onload = async ()=>{ ({ createFFmpeg, fetchFile } = window.FFmpeg); ffmpeg = createFFmpeg({ log:true }); ffReady = ffmpeg.load(); };
  document.body.appendChild(s);
}
async function ensureFF(){ if (!ffReady) await new Promise(r=>setTimeout(r,50)), await ensureFF(); else await ffReady; }

// Editor
const els = {
  videoFile: $('videoFile'),
  cut: $('cut'), resOut: $('resOut'),
  hLine: $('hLine'), vLine: $('vLine'), chevL: $('chevL'), chevR: $('chevR'), blink: $('blink'),
  logoImg: $('logoImg'), logoText: $('logoText'),
  exportBtn: $('exportBtn'), progress: $('progress'), log: $('log'), download: $('download'),
};

function pushLog(s){ if (els.log) els.log.textContent = s; }

$('exportBtn').onclick = async () => {
  if (!els.videoFile.files[0]) return alert('Chọn video trước');
  els.progress.style.display = 'block'; els.progress.value = 5; els.download.style.display = 'none'; pushLog('Chuẩn bị...');
  await ensureFF();

  const inName = 'input.mp4';
  ffmpeg.FS('writeFile', inName, await fetchFile(els.videoFile.files[0]));

  const cutSec = parseInt(els.cut.value,10);
  const scaleFilter = buildScale(els.resOut.value);
  const overlayFilters = buildFilters({
    hLine: els.hLine.checked, vLine: els.vLine.checked,
    chevL: els.chevL.checked, chevR: els.chevR.checked,
    blink: els.blink.checked, logoText: els.logoText.value || ''
  });

  let overlayArgs = [];
  if (els.logoImg.files[0]){
    const logoName = 'logo.png';
    ffmpeg.FS('writeFile', logoName, await fetchFile(els.logoImg.files[0]));
    const chain = [scaleFilter, overlayFilters].filter(Boolean).join(',');
    overlayArgs = ['-i', logoName, '-filter_complex', `[0:v]${chain}[v0];[1:v]format=rgba,colorchannelmixer=aa=0.35[wm];[v0][wm]overlay=W-w-16:16`];
  } else {
    const chain = [scaleFilter, overlayFilters].filter(Boolean).join(',');
    overlayArgs = ['-vf', chain];
  }

  ffmpeg.setProgress(({ratio})=>{ els.progress.value=Math.max(5,Math.min(100,Math.round(ratio*100))); });

  const outName='output.mp4';
  try{
    const args=['-i',inName,...overlayArgs,'-t',String(cutSec),'-c:v','libx264','-preset','veryfast','-crf','23','-c:a','aac','-b:a','128k','-movflags','+faststart',outName];
    pushLog('Đang xuất...');
    await ffmpeg.run(...args);
    const data = ffmpeg.FS('readFile', outName);
    const url = URL.createObjectURL(new Blob([data.buffer],{type:'video/mp4'}));
    els.download.href=url; els.download.style.display='inline-block'; els.download.textContent='⬇️ Tải video đã xuất';
    pushLog('Hoàn tất.');
  }catch(e){ pushLog('Lỗi: '+e.message); }
  finally{ els.progress.style.display='none'; }
};

function buildScale(v){ if (v==='720') return 'scale=-2:720'; if (v==='1080') return 'scale=-2:1080'; return ''; }
function buildFilters(o){
  const f=[];
  if (o.hLine) f.push(`drawbox=x=0:y=ih/2-1:w=iw:h=2:color=white@0.35:t=fill`);
  if (o.vLine) f.push(`drawbox=x=iw/2-1:y=0:w=2:h=ih:color=white@0.35:t=fill`);
  if (o.chevL) f.push(`drawtext=text='<':fontcolor=white@0.4:fontsize=40:x=mod(t*120\\,w+100)-100:y=ih*0.15`);
  if (o.chevR) f.push(`drawtext=text='>':fontcolor=white@0.4:fontsize=40:x=w-mod(t*120\\,w+100):y=ih*0.15`);
  if (o.blink) f.push(`drawbox=x=iw*0.85-18:y=ih*0.15-18:w=36:h=36:color=white@0.5:t=fill:enable='mod(t,10)\\<3'`);
  if (o.logoText && o.logoText.trim()!=='') f.push(`drawtext=text='${o.logoText.replace(/:/g,'\\:').replace(/'/g,"\\'")}':fontcolor=white@0.35:fontsize=24:x=16:y=16`);
  return f.join(',');
}
