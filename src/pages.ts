import { Translation } from "./types";
import { escapeHtml, renderMarkdown } from "./markdown";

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

function page(opts: { lang: string; title: string; css: string; body: string; script?: string }): string {
  return `<!doctype html>
<html lang="${opts.lang}">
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
article ul,article ol{padding-left:1.3em;margin:0 0 1em}
article li{margin-bottom:.6em}
article blockquote{margin:0 0 1em;padding:2px 0 2px 16px;border-left:4px solid var(--line);color:var(--muted)}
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

export function sharePage(t: Translation): string {
  const date = new Intl.DateTimeFormat("tr-TR", { dateStyle: "long", timeZone: "Europe/Istanbul" }).format(new Date(t.createdAt));
  const original = t.sourceUrl
    ? `<a href="${escapeHtml(t.sourceUrl)}" rel="noopener noreferrer nofollow" target="_blank">Yazının aslı (İngilizce)</a> · `
    : "";
  return page({
    lang: "tr",
    title: t.title,
    css: SHARE_CSS,
    script: SHARE_SCRIPT,
    body: `<main>
<h1>${escapeHtml(t.title)}</h1>
<p class="meta">${date}</p>
<div class="tabs" role="tablist" aria-label="Çeviri türü">
<button role="tab" data-tab="ozet" aria-selected="true" aria-controls="panel-ozet">Önemli Noktalar</button>
<button role="tab" data-tab="tam" aria-selected="false" aria-controls="panel-tam">Tam Çeviri</button>
</div>
<article id="panel-ozet" role="tabpanel">
${renderMarkdown(t.keyPoints)}
<div class="more"><button id="read-full" type="button">Tam çeviriyi oku</button></div>
</article>
<article id="panel-tam" role="tabpanel" hidden>
${renderMarkdown(t.full)}
</article>
<footer>${original}Bu çeviri yapay zekâ ile hazırlanmıştır; hata içerebilir.</footer>
</main>`,
  });
}

export function notFoundPage(): string {
  return page({
    lang: "tr",
    title: "Bulunamadı",
    css: "",
    body: `<main><h1>Çeviri bulunamadı</h1><p>Bu bağlantı yanlış olabilir ya da çeviri silinmiş olabilir.</p></main>`,
  });
}

// ---------------------------------------------------------------- owner page

const HOME_CSS = `
h1{font-size:1.5rem;margin:0 0 4px}
.sub{color:var(--muted);margin:0 0 20px}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px;margin-bottom:16px}
label{display:block;font-weight:600;margin-bottom:8px}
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
var key='';
try{key=localStorage.getItem('tercuman-key')||''}catch(e){}
function api(path,opts){
  opts=opts||{};opts.headers=Object.assign({'authorization':'Bearer '+key},opts.headers||{});
  return fetch(path,opts);
}
function setSignedIn(on){$('login').hidden=on;$('app').hidden=!on;if(on){loadRecent()}}
function shareUrl(id){return location.origin+'/s/'+id}

$('login-form').addEventListener('submit',function(e){
  e.preventDefault();
  key=$('key').value.trim();
  $('login-error').textContent='';
  api('/api/list').then(function(r){
    if(r.status===401){$('login-error').textContent='Wrong password.';return}
    try{localStorage.setItem('tercuman-key',key)}catch(e){}
    setSignedIn(true);
  });
});

function loadRecent(){
  api('/api/list').then(function(r){
    if(r.status===401){setSignedIn(false);return null}
    return r.json();
  }).then(function(d){
    if(!d)return;
    var ul=$('recent');ul.textContent='';
    $('recent-card').hidden=d.items.length===0;
    d.items.forEach(function(it){
      var li=document.createElement('li');
      var a=document.createElement('a');a.href='/s/'+it.id;a.target='_blank';a.textContent=it.title;
      var when=document.createElement('small');when.textContent=new Date(it.createdAt).toLocaleDateString();
      var copy=document.createElement('button');copy.type='button';copy.textContent='Copy link';
      copy.addEventListener('click',function(){copyText(shareUrl(it.id),copy)});
      var del=document.createElement('button');del.type='button';del.textContent='Delete';
      del.addEventListener('click',function(){
        if(!confirm('Delete "'+it.title+'"? The shared link will stop working.'))return;
        api('/api/t/'+it.id,{method:'DELETE'}).then(loadRecent);
      });
      li.append(a,when,copy,del);ul.append(li);
    });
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
    if(msg.status==='translating')status.textContent='Translating to Turkish… long texts can take a few minutes.';
    if(msg.error){finished=true;status.className='error';status.textContent=msg.error}
    if(msg.done){
      finished=true;status.textContent='';
      current={url:shareUrl(msg.id),title:msg.title};
      $('result-title').textContent=msg.title;
      $('result-link').textContent=current.url;
      $('open').href=current.url;
      $('whatsapp').href='https://wa.me/?text='+encodeURIComponent(msg.title+'\\n'+current.url);
      $('result').hidden=false;$('input').value='';
      loadRecent();
    }
  }
  api('/api/translate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({input:input})})
  .then(function(r){
    if(r.status===401){setSignedIn(false);throw new Error('Signed out.')}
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
  .then(function(){if(!finished)throw new Error('The connection closed before the translation finished. Check the list below in a minute, or try again.')})
  .catch(function(err){status.className='error';status.textContent=err.message})
  .then(function(){go.disabled=false});
});

if(key){setSignedIn(true)}else{setSignedIn(false)}
`;

export function homePage(): string {
  return page({
    lang: "en",
    title: "Tercüman",
    css: HOME_CSS,
    script: HOME_SCRIPT,
    body: `<main>
<h1>Tercüman</h1>
<p class="sub">Translate something to Turkish and share it with the family.</p>

<section id="login" class="card" hidden>
<form id="login-form">
<label for="key">Password</label>
<input id="key" type="password" autocomplete="current-password" required>
<div class="row"><button class="primary" type="submit">Sign in</button><span id="login-error" class="error" role="alert"></span></div>
</form>
</section>

<div id="app" hidden>
<section class="card">
<form id="form">
<label for="input">Paste a link or the text itself</label>
<textarea id="input" placeholder="https://… or paste an article, an email, any text" required></textarea>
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
<h2>Recent translations</h2>
<ul id="recent" class="recent"></ul>
</section>
</div>
</main>`,
  });
}
