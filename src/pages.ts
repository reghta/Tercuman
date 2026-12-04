import { Translation } from "./types";
import { escapeHtml, renderMarkdown } from "./markdown";
import { LANGUAGES, Language } from "./langs";

const BASE_CSS = `
:root{--bg:#f7f5f0;--card:#fff;--ink:#1d1b18;--muted:#6b665e;--line:#e2ddd3;--accent:#b3261e;--accent-ink:#fff;--soft:#f0ece4}
@media (prefers-color-scheme:dark){:root{--bg:#161513;--card:#201e1b;--ink:#ece8e1;--muted:#a39d92;--line:#35322d;--accent:#ef6a5f;--accent-ink:#1a0d0b;--soft:#2a2723}}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;line-height:1.5}
main{max-width:720px;margin:0 auto;padding:24px 16px 64px}
a{color:var(--accent)}
button,.btn{font:inherit;font-weight:600;border:1px solid var(--line);background:var(--card);color:var(--ink);padding:10px 16px;border-radius:10px;cursor:pointer;text-decoration:none;display:inline-block}
button.primary{background:var(--accent);border-color:var(--accent);color:var(--accent-ink)}
button:disabled{opacity:.55;cursor:default}
button:focus-visible,a:focus-visible,textarea:focus-visible,input:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
`;

function page(opts: { lang: string; rtl?: boolean; title: string; css: string; body: string; script?: string }): string {
  return `<!doctype html>
<html lang="${opts.lang}"${opts.rtl ? ' dir="rtl"' : ""}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<meta name="color-scheme" content="light dark">
<title>${escapeHtml(opts.title)}</title>
<style>${BASE_CSS}${opts.css}</style>
</head>
<body>
${opts.body}
${opts.script ? `<script>${opts.script}</script>` : ""}
</body>
</html>`;
}

// ---------------------------------------------------------------- share page

const SHARE_CSS = `
main{font-size:1.2rem;line-height:1.7}
h1{font-size:1.75rem;line-height:1.25;margin:0 0 6px;text-wrap:balance}
.meta{color:var(--muted);font-size:.95rem;margin:0 0 20px}
.tabs{display:flex;gap:8px;position:sticky;top:0;background:var(--bg);padding:10px 0;z-index:1;border-bottom:1px solid var(--line);margin-bottom:20px}
.tabs button{flex:1;padding:14px 8px;font-size:1.1rem;border-radius:12px}
.tabs button[aria-selected="true"]{background:var(--accent);border-color:var(--accent);color:var(--accent-ink)}
article h2{font-size:1.35rem;line-height:1.3;margin:1.6em 0 .4em}
article h3,article h4{font-size:1.15rem;margin:1.4em 0 .3em}
article p{margin:0 0 1em;overflow-wrap:break-word}
article ul,article ol{padding-inline-start:1.3em;margin:0 0 1em}
article li{margin-bottom:.6em}
article blockquote{margin:0 0 1em;padding-block:2px;padding-inline-start:16px;border-inline-start:4px solid var(--line);color:var(--muted)}
article hr{border:0;border-top:1px solid var(--line);margin:2em 0}
.more{margin-top:28px}
.more button{width:100%;padding:14px;font-size:1.1rem}
footer{margin-top:40px;padding-top:16px;border-top:1px solid var(--line);color:var(--muted);font-size:.95rem}
`;

const SHARE_SCRIPT = `
var tabs=[].slice.call(document.querySelectorAll('[role=tab]'));
function show(name){
  tabs.forEach(function(t){
    var on=t.dataset.tab===name;
    t.setAttribute('aria-selected',on?'true':'false');
    document.getElementById('panel-'+t.dataset.tab).hidden=!on;
  });
  window.scrollTo(0,0);
}
tabs.forEach(function(t){t.addEventListener('click',function(){show(t.dataset.tab)})});
document.getElementById('read-full').addEventListener('click',function(){show('tam')});
`;

export function sharePage(t: Translation, lang: Language): string {
  const ui = lang.ui;
  const date = new Intl.DateTimeFormat(lang.locale, { dateStyle: "long", timeZone: "UTC" }).format(new Date(t.createdAt));
  const original = t.sourceUrl
    ? `<a href="${escapeHtml(t.sourceUrl)}" rel="noopener noreferrer nofollow" target="_blank">${escapeHtml(ui.original)}</a> · `
    : "";
  return page({
    lang: lang.locale,
    rtl: lang.rtl,
    title: t.title,
    css: SHARE_CSS,
    script: SHARE_SCRIPT,
    body: `<main>
<h1>${escapeHtml(t.title)}</h1>
<p class="meta">${escapeHtml(date)}</p>
<div class="tabs" role="tablist">
<button role="tab" data-tab="ozet" aria-selected="true" aria-controls="panel-ozet">${escapeHtml(ui.keyPoints)}</button>
<button role="tab" data-tab="tam" aria-selected="false" aria-controls="panel-tam">${escapeHtml(ui.full)}</button>
</div>
<article id="panel-ozet" role="tabpanel">
${renderMarkdown(t.keyPoints)}
<div class="more"><button id="read-full" type="button">${escapeHtml(ui.readFull)}</button></div>
</article>
<article id="panel-tam" role="tabpanel" hidden>
${renderMarkdown(t.full)}
</article>
<footer>${original}${escapeHtml(ui.disclaimer)}</footer>
</main>`,
  });
}

export function notFoundPage(lang: Language): string {
  return page({
    lang: lang.locale,
    rtl: lang.rtl,
    title: lang.ui.notFoundTitle,
    css: "",
    body: `<main><h1>${escapeHtml(lang.ui.notFoundTitle)}</h1><p>${escapeHtml(lang.ui.notFoundBody)}</p></main>`,
  });
}

// ---------------------------------------------------------------- owner page

const HOME_CSS = `
h1{font-size:1.5rem;margin:0 0 4px}
.sub{color:var(--muted);margin:0 0 20px}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px;margin-bottom:16px}
label{display:block;font-weight:600;margin-bottom:8px}
select{font:inherit;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:10px 12px;max-width:100%}
textarea,input{width:100%;font:inherit;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:12px}
textarea{min-height:180px;resize:vertical}
.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:12px}
.status{color:var(--muted)}
.error{color:var(--accent);font-weight:600}
.link{word-break:break-all;background:var(--soft);padding:10px 12px;border-radius:10px;margin:10px 0}
h2{font-size:1.05rem;margin:0 0 8px}
ul.recent{list-style:none;margin:0;padding:0}
ul.recent li{display:flex;gap:8px;align-items:center;padding:10px 0;border-top:1px solid var(--line)}
ul.recent li:first-child{border-top:0}
ul.recent a{flex:1;min-width:0;overflow-wrap:anywhere}
ul.recent small{color:var(--muted);white-space:nowrap}
ul.recent button{padding:6px 10px;font-weight:400}
[hidden]{display:none!important}
`;

const HOME_SCRIPT = `
var $=function(id){return document.getElementById(id)};
function shareUrl(id){return location.origin+'/s/'+id}

// Each browser keeps its own list; the server has no list of translations.
function loadMine(){try{return JSON.parse(localStorage.getItem('terjuma-mine')||'[]')}catch(e){return []}}
function saveMine(list){try{localStorage.setItem('terjuma-mine',JSON.stringify(list.slice(0,50)))}catch(e){}}

function renderMine(){
  var list=loadMine(),ul=$('recent');ul.textContent='';
  $('recent-card').hidden=list.length===0;
  list.forEach(function(it){
    var li=document.createElement('li');
    var a=document.createElement('a');a.href='/s/'+it.id;a.target='_blank';a.textContent=it.title;
    var when=document.createElement('small');when.textContent=new Date(it.createdAt).toLocaleDateString();
    var copy=document.createElement('button');copy.type='button';copy.textContent='Copy link';
    copy.addEventListener('click',function(){copyText(shareUrl(it.id),copy)});
    var del=document.createElement('button');del.type='button';del.textContent='Delete';
    del.addEventListener('click',function(){
      if(!confirm('Delete "'+it.title+'"? The shared link will stop working.'))return;
      fetch('/api/t/'+it.id,{method:'DELETE',headers:{'x-delete-token':it.token}}).then(function(r){
        if(!r.ok&&r.status!==404){alert('Could not delete it. Try again.');return}
        saveMine(loadMine().filter(function(x){return x.id!==it.id}));renderMine();
      });
    });
    li.append(a,when,copy,del);ul.append(li);
  });
}

function copyText(text,button){
  navigator.clipboard.writeText(text).then(function(){
    var old=button.textContent;button.textContent='Copied';
    setTimeout(function(){button.textContent=old},1500);
  });
}

var current=null;
$('copy').addEventListener('click',function(){copyText(current.url,$('copy'))});
$('share').addEventListener('click',function(){navigator.share({title:current.title,url:current.url}).catch(function(){})});
if(!navigator.share)$('share').hidden=true;

$('form').addEventListener('submit',function(e){
  e.preventDefault();
  var input=$('input').value.trim();
  if(!input)return;
  var go=$('go');go.disabled=true;
  $('result').hidden=true;
  var status=$('status');status.className='status';status.textContent='Starting…';
  var finished=false;
  function handle(line){
    if(!line.trim())return;
    var msg=JSON.parse(line);
    if(msg.status==='fetching')status.textContent='Reading the page…';
    if(msg.status==='transcribing')status.textContent='Transcribing the audio…'+(msg.parts>1?' ('+msg.part+'/'+msg.parts+')':'');
    if(msg.status==='translating')status.textContent='Translating… long texts can take a few minutes.';
    if(msg.error){finished=true;status.className='error';status.textContent=msg.error}
    if(msg.done){
      finished=true;status.textContent='';
      current={url:shareUrl(msg.id),title:msg.title};
      $('result-title').textContent=msg.title;
      $('result-link').textContent=current.url;
      $('open').href=current.url;
      $('whatsapp').href='https://wa.me/?text='+encodeURIComponent(msg.title+'\\n'+current.url);
      $('result').hidden=false;$('input').value='';
      var list=loadMine();list.unshift({id:msg.id,title:msg.title,createdAt:msg.createdAt,token:msg.deleteToken});
      saveMine(list);renderMine();
    }
  }
  fetch('/api/translate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({input:input,lang:$('lang').value})})
  .then(function(r){
    if(!r.ok){return r.json().then(function(d){throw new Error(d.error||'Something went wrong.')})}
    var reader=r.body.getReader(),dec=new TextDecoder(),buf='';
    function pump(){
      return reader.read().then(function(c){
        if(c.done){handle(buf);return}
        buf+=dec.decode(c.value,{stream:true});
        var lines=buf.split('\\n');buf=lines.pop();lines.forEach(handle);
        return pump();
      });
    }
    return pump();
  })
  .then(function(){if(!finished)throw new Error('The connection closed before the translation finished. Try again.')})
  .catch(function(err){status.className='error';status.textContent=err.message})
  .then(function(){go.disabled=false});
});

// Remember the language chosen last time on this device.
try{var saved=localStorage.getItem('terjuma-lang');if(saved&&$('lang').querySelector('option[value="'+saved+'"]'))$('lang').value=saved}catch(e){}
$('lang').addEventListener('change',function(){try{localStorage.setItem('terjuma-lang',$('lang').value)}catch(e){}});

renderMine();
`;

export function homePage(defaultLang: Language): string {
  const options = LANGUAGES.map(
    (l) => `<option value="${l.code}"${l.code === defaultLang.code ? " selected" : ""}>${escapeHtml(l.name)} (${escapeHtml(l.native)})</option>`,
  ).join("");
  return page({
    lang: "en",
    title: "Terjuma",
    css: HOME_CSS,
    script: HOME_SCRIPT,
    body: `<main>
<h1>Terjuma</h1>
<p class="sub">Translate anything and share easily</p>

<section class="card">
<form id="form">
<label for="input">Paste a link or the text itself</label>
<textarea id="input" placeholder="https://… (an article or a podcast episode) or paste any text" required></textarea>
<div class="row"><label for="lang" style="margin:0">Translate into</label><select id="lang">${options}</select></div>
<div class="row"><button id="go" class="primary" type="submit">Translate</button><span id="status" class="status" role="status"></span></div>
</form>
</section>

<section id="result" class="card" hidden>
<h2 id="result-title"></h2>
<div id="result-link" class="link"></div>
<div class="row">
<button id="copy" type="button" class="primary">Copy link</button>
<a id="whatsapp" class="btn" target="_blank" rel="noopener">WhatsApp</a>
<button id="share" type="button">Share…</button>
<a id="open" class="btn" target="_blank" rel="noopener">Open</a>
</div>
</section>

<section id="recent-card" class="card" hidden>
<h2>Your translations on this device</h2>
<ul id="recent" class="recent"></ul>
</section>
</main>`,
  });
}
