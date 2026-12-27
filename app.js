(function(){
'use strict';
var VERSION='1.0',DAY=864e5,CAP=20,STEPS=[3,7,14,30];
var SETTINGS='literary, technical, casual, academic, journalistic, philosophical, business, legal, historical, scientific, psychological, architectural, medical, artistic, economic, culinary, maritime, astronomical, poetic';
var KEYS={groq:'wht_q',mw:'wht_m',google:'wht_g'};
var S={stash:[],corral:[],dismissed:[],prefs:{level:'advanced',time:'08:00'},disc:{},batches:{},usage:{},today:{}};
var ui={tab:'today',word:null,review:null,q:'',msg:null,more:{},arm:'',open:'',edit:''},busy={},db,LISTS=null,dirty=false,fg=0;
var IOS=/iPhone|iPad|iPod/.test(navigator.userAgent),APP=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;

/* ---------- helpers ---------- */
function $(id){return document.getElementById(id)}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return'&#'+c.charCodeAt(0)+';'})}
function norm(w){return String(w||'').replace(/[\u2018\u2019]/g,"'").trim().replace(/\s+/g,' ').toLowerCase().replace(/^[^\p{L}]+|[^\p{L}]+$/gu,'')}
function cap(w){return w?w[0].toUpperCase()+w.slice(1):''}
function uid(){return crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2)}
function sleep(ms){return new Promise(function(ok){setTimeout(ok,ms)})}
function day(d){d=d||new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()}
function stamp(t){return new Date(t).toLocaleDateString('en-US',{month:'short',day:'numeric'})}
function err(msg,code){var e=new Error(msg);e.wh=code||'error';return e}
function key(k){try{return localStorage.getItem(KEYS[k])||''}catch(e){return''}}
function online(){return navigator.onLine!==false}
function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a}

/* ---------- storage ---------- */
function openDB(){return new Promise(function(ok,no){var r=indexedDB.open('wordhorse',1);r.onupgradeneeded=function(){r.result.createObjectStore('stash',{keyPath:'id'});r.result.createObjectStore('kv')};r.onsuccess=function(){ok(r.result)};r.onerror=function(){no(r.error)}})}
function tx(store,mode,fn){return new Promise(function(ok,no){var t=db.transaction(store,mode),q=fn(t.objectStore(store));t.oncomplete=function(){ok(q&&q.result)};t.onerror=t.onabort=function(){no(t.error)}})}
function saved(p){return p.catch(function(){toast('This phone could not save. Free up some space, then try again.')})}
function kv(k){return saved(tx('kv','readwrite',function(s){return s.put(S[k],k)}))}
function putWord(e){return saved(tx('stash','readwrite',function(s){return s.put(e)}))}
async function load(){
  db=await openDB();
  S.stash=await tx('stash','readonly',function(s){return s.getAll()});
  for(var k of ['corral','dismissed','prefs','disc','batches','usage','today']){var v=await tx('kv','readonly',function(s){return s.get(k)});if(v)S[k]=k==='prefs'?Object.assign(S.prefs,v):v}
  sortStash();
}
function sortStash(){S.stash.sort(function(a,b){return b.dateAdded<a.dateAdded?-1:1})}
function find(w){w=norm(w);return S.stash.find(function(e){return e.word===w})}
function inCorral(w){w=norm(w);return S.corral.find(function(c){return norm(c.word)===w})}

/* ---------- dictionary ---------- */
async function get(url,ms){var c=new AbortController(),t=setTimeout(function(){c.abort()},ms);try{return await fetch(url,{signal:c.signal})}finally{clearTimeout(t)}}
function clean(t){return t.replace(/\{ldquo\}/g,'\u201c').replace(/\{rdquo\}/g,'\u201d').replace(/\{dx[^}]*\}[\s\S]*?\{\/dx[^}]*\}/g,'').replace(/\{(?:sx|dxt|a_link|d_link|i_link|et_link|mat)\|([^|}]*)[^}]*\}/g,'$1').replace(/\{bc\}/g,': ').replace(/\{[^}]*\}/g,'').replace(/\s+/g,' ').replace(/^[\s:]+|[\s:]+$/g,'').replace(/ : /g,': ')}
function fromMW(d,q){
  var E=d.filter(function(e){return e&&e.meta}),id=function(e){return e.meta.id.split(':')[0].toLowerCase()};
  var use=E.filter(function(e){return id(e)===q});
  if(!use.length){var one=E.find(function(e){return!/[\s-]/.test(id(e))&&(e.meta.stems||[]).some(function(s){return s.toLowerCase()===q})});if(one)use=E.filter(function(e){return id(e)===id(one)})}
  if(!use.length)return null;
  var out=[],word=id(use[0]),stems=[word],ipa='';
  use.forEach(function(e){
    (e.meta.stems||[]).forEach(function(s){s=s.toLowerCase();if(stems.indexOf(s)<0&&(/\s/.test(word)||!/\s/.test(s)))stems.push(s)});
    var p=e.hwi&&e.hwi.prs&&e.hwi.prs[0];if(!ipa&&p)ipa=p.ipa||p.mw||'';
    function go(def,phrase){(def||[]).forEach(function(b){
      (function walk(n){
        if(!Array.isArray(n))return;
        if(n[0]==='sense'||n[0]==='bs'||n[0]==='sen'){
          var s=n[0]==='bs'?n[1]&&n[1].sense:n[1];if(!s||!s.dt)return;
          var text='',real=[],notes=[];
          var vis=function(a){a.forEach(function(v){var c=clean(v.t);if(c)real.push(c)})};
          var dt=function(a){a.forEach(function(x){
            if(x[0]==='text')text+=(text?'; ':'')+clean(x[1]);
            else if(x[0]==='vis')vis(x[1]);
            else if(x[0]==='uns')x[1].forEach(function(u){u.forEach(function(y){if(y[0]==='text')notes.push(clean(y[1]));else if(y[0]==='vis')vis(y[1])})});
            else if(x[0]==='snote')x[1].forEach(function(y){if(y[0]==='t')notes.push(clean(y[1]));else if(y[0]==='vis')vis(y[1])});
          })};
          dt(s.dt);if(s.sdsense)dt(s.sdsense.dt||[]);
          text=text||notes.shift()||'';
          if(text.length>3)out.push({pos:e.fl||'',phrase:phrase||'',labels:(b.sls||[]).concat(s.sls||[]),text:text,notes:notes.filter(Boolean),real:real});
        }else n.forEach(walk);
      })(b.sseq);
    })}
    go(e.def,'');(e.dros||[]).forEach(function(x){go(x.def,x.drp)});
  });
  var a=out.filter(function(x){return!x.phrase});
  if(a.length<=4)a=a.concat(out.filter(function(x){return x.phrase.toLowerCase().indexOf(word+' ')===0}).slice(0,3));
  if(!a.length)a=out.slice(0,4);
  if(!a.length)return null;
  if(a.length>14){
    var by={},g,keep=[];a.forEach(function(x){(by[x.pos]=by[x.pos]||[]).push(x)});g=Object.keys(by).map(function(k){return by[k]});
    for(var r=0;keep.length<14&&g.some(function(l){return l.length>r});r++)g.forEach(function(l){if(l[r]&&keep.length<14)keep.push(l[r])});
    a=a.filter(function(x){return keep.indexOf(x)>=0});
  }
  return{word:word,ipa:ipa,senses:a,stems:stems.slice(0,40),source:'mw'};
}
var parts={};
async function part(l){if(!/^[a-z]$/.test(l))return{};if(!parts[l]){var r=await fetch('dict/'+l+'.json');if(!r.ok)throw err('dictionary');parts[l]=await r.json()}return parts[l]}
async function fromWN(q){
  var t=[q],p;
  if(/ies$/.test(q))t.push(q.slice(0,-3)+'y');if(/es$/.test(q))t.push(q.slice(0,-2));if(/s$/.test(q))t.push(q.slice(0,-1));
  if(/ied$/.test(q))t.push(q.slice(0,-3)+'y');if(/ed$/.test(q))t.push(q.slice(0,-2),q.slice(0,-1),q.slice(0,-3));
  if(/ing$/.test(q))t.push(q.slice(0,-3),q.slice(0,-3)+'e',q.slice(0,-4));
  try{p=await part(q[0])}catch(e){return null}
  var w=t.find(function(x){return Object.prototype.hasOwnProperty.call(p,x)});if(!w)return null;
  var base=w.replace(/(e|y)$/,'');
  return{word:w,ipa:'',source:'wn',stems:[w],senses:p[w].slice(0,8).map(function(x){return{pos:x[0],phrase:'',labels:[],text:x[1],notes:[],real:x[2]&&x[2].toLowerCase().indexOf(base)>=0?[x[2]]:[]}})};
}
async function define(q){
  q=norm(q);if(!q)throw err('Type a word first.','empty');
  var hints=[],down=false;
  if(key('mw')&&online()){
    try{
      var r=await get('https://www.dictionaryapi.com/api/v3/references/learners/json/'+encodeURIComponent(q)+'?key='+encodeURIComponent(key('mw')),8000),t=await r.text(),d;
      try{d=JSON.parse(t)}catch(e){S.prefs.badMW=true;kv('prefs')}
      if(Array.isArray(d)){if(S.prefs.badMW){S.prefs.badMW=false;kv('prefs')}var m=fromMW(d,q);if(m)return m;hints=d.filter(function(x){return typeof x==='string'}).slice(0,5)}else down=true;
    }catch(e){down=true}
  }
  var w=await fromWN(q);if(w)return w;
  if(!online())throw err('No connection.','offline');
  if(!hints.length&&(key('groq')||key('google'))){
    var a=await ask('Is "'+q+'" an established English word or expression found in reputable dictionaries? If you are not certain, say it is not known. Never guess or invent a meaning.\nJSON only: {"known":true,"pos":"noun","meaning":"one plain sentence","ipa":""}',['groq','gemini'],function(x){var j=pj(x);if(typeof j.known!=='boolean')throw err('format');return j},true).catch(function(){return null});
    if(a&&a.value.known&&a.value.meaning)return{word:q,ipa:String(a.value.ipa||'').replace(/\//g,''),source:'ai',stems:[q],senses:[{pos:String(a.value.pos||''),phrase:'',labels:[],text:String(a.value.meaning),notes:[],real:[]}]};
  }
  var e=err(down?'The dictionary could not be reached.':'That word is not in the dictionary.',down?'down':'missing');e.hints=hints;throw e;
}
function newEntry(d,note){var n=new Date().toISOString();return Object.assign({id:uid(),dateAdded:n,lastSeen:n,nextReview:Date.now()+DAY,step:0,note:note||'',ex:[],done:false},d)}

/* ---------- AI ---------- */
function pj(t){return JSON.parse(t.slice(t.indexOf('{'),t.lastIndexOf('}')+1))}
async function stream(url,headers,body,pickText,first){
  var c=new AbortController(),t,text='',r;function wait(ms){clearTimeout(t);t=setTimeout(function(){c.abort()},ms)}
  wait(first);
  try{
    r=await fetch(url,{method:'POST',headers:Object.assign({'Content-Type':'application/json'},headers),body:JSON.stringify(body),signal:c.signal});
    if(!r.ok){var b=await r.text(),j={};try{j=JSON.parse(b)}catch(e){}if(Array.isArray(j))j=j[0]||{};var x=err(j.error&&j.error.message||'','http');x.status=r.status;throw x}
    var rd=r.body.getReader(),dec=new TextDecoder(),buf='',end=false;
    while(!end){
      var ch=await rd.read();end=ch.done;wait(40000);buf+=end?dec.decode()+'\n':dec.decode(ch.value,{stream:true});
      var lines=buf.split('\n');buf=lines.pop();
      for(var l of lines){if(l.indexOf('data:')!==0)continue;var d;try{d=JSON.parse(l.slice(5))}catch(e){continue}if(d.error)throw err('stopped','http');text+=pickText(d)||''}
    }
    if(!text)throw err('empty','http');
    return text;
  }finally{clearTimeout(t)}
}
function delta(d){var k=d.choices&&d.choices[0]&&d.choices[0].delta;return k&&k.content}
function gemText(d){var k=d.candidates&&d.candidates[0];return(k&&k.content&&k.content.parts||[]).filter(function(p){return p.text&&!p.thought}).map(function(p){return p.text}).join('')}
async function groq(prompt){
  if(!key('groq'))throw err('nokey','nokey');
  if((S.prefs.groqOff||0)>Date.now())throw err('limit','limit');
  for(var i=0;i<4;i++){
    var model=S.prefs.groqModel||'openai/gpt-oss-120b',body={model:model,messages:[{role:'user',content:prompt}],max_completion_tokens:4500,stream:true};
    if(/gpt-oss/.test(model))body.reasoning_effort='medium';
    try{var t=await stream('https://api.groq.com/openai/v1/chat/completions',{Authorization:'Bearer '+key('groq')},body,delta,30000);if(S.prefs.badGroq){S.prefs.badGroq=false;kv('prefs')}return t}
    catch(e){
      if(e.status===401){S.prefs.badGroq=true;kv('prefs');throw e}
      if(e.status===404||(e.status===400&&/model/i.test(e.message)&&/decommission|not exist|not found/i.test(e.message))){if(await newGroqModel(model))continue;throw e}
      if(e.status===429){
        var m=e.message.match(/try again in (?:(\d+)h)?(?:(\d+)m(?!s))?(?:([\d.]+)(ms|s))?/),s=m?(+(m[1]||0))*3600+(+(m[2]||0))*60+(m[4]==='ms'?1:+(m[3]||0)):30;
        if(s>90){S.prefs.groqOff=Date.now()+Math.min(s,7200)*1000;kv('prefs');throw err('limit','limit')}
        await sleep((s+1.5)*1000);continue;
      }
      if(e.status>=500&&i<1){await sleep(1500);continue}
      throw e;
    }
  }
  throw err('busy','limit');
}
async function newGroqModel(old){
  var j;
  try{
    var c=new AbortController(),r=await fetch('https://api.groq.com/openai/v1/models',{headers:{Authorization:'Bearer '+key('groq')},signal:c.signal});j=await r.json();
    var ids=(j.data||[]).map(function(x){return x.id}).filter(function(x){return x!==old&&!/whisper|guard|orpheus|tts|safeguard|-(?:2|7|8)b/i.test(x)});
    var size=function(x){var m=x.match(/(\d+)b/i);return(/gpt/.test(x)?1000:0)+(m?+m[1]:0)};
    ids.sort(function(a,b){return size(b)-size(a)});if(!ids[0])return false;S.prefs.groqModel=ids[0];kv('prefs');return true;
  }catch(e){return false}
}
async function gemini(prompt){
  if(!key('google'))throw err('nokey','nokey');
  var list=S.prefs.gemModels||['gemini-helium','gemini-4-hydrogen'],last=err('busy'),gone=0;
  for(var m of list){
    try{var t=await stream('https://generativelanguage.googleapis.com/v1beta/models/'+m+':streamGenerateContent?alt=sse',{'x-goog-api-key':key('google')},{contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{thinkingConfig:{thinkingLevel:'low',includeThoughts:true}}},gemText,50000);if(S.prefs.badGoogle){S.prefs.badGoogle=false;kv('prefs')}return t}
    catch(e){last=e;if(e.status===404)gone++;if((e.status===400||e.status===401||e.status===403)&&/api key/i.test(e.message)){S.prefs.badGoogle=true;kv('prefs');break}}
  }
  if(gone===list.length&&(S.prefs.gemCheck||0)<Date.now()-DAY){
    S.prefs.gemCheck=Date.now();
    try{var j=await(await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200',{headers:{'x-goog-api-key':key('google')}})).json();
      var n=(j.models||[]).filter(function(x){return/gemini/.test(x.name)&&(x.supportedGenerationMethods||[]).indexOf('generateContent')>=0&&!/lite|preview|image|tts|live|audio|embed|exp|robot|transcri/i.test(x.name)}).map(function(x){return x.name.replace('models/','')}).filter(function(x){return list.indexOf(x)<0});
      if(n.length)S.prefs.gemModels=n.slice(-4).reverse()}catch(e){}
    kv('prefs');
  }
  throw last;
}
async function ask(prompt,order,read){
  var last=err('No AI key is saved.','nokey'),real=null;
  for(var o of order){try{var t=await(o==='groq'?groq:gemini)(prompt);return{value:read(t),by:o}}catch(e){last=e;if(e.wh!=='nokey')real=e}}
  throw real||last;
}
function senseText(e){return e.senses.map(function(x,i){return(i+1)+'. ('+x.pos+(x.labels.length?', '+x.labels.join(', '):'')+') '+(x.phrase?x.phrase+': ':'')+x.text+(x.notes.length?' ['+x.notes.join('; ')+']':'')+(x.real.length?'\n   Editor examples: '+x.real.slice(0,3).join(' | '):'')}).join('\n')}
function writer(e){return'You write example sentences for a dictionary used by adult learners. The dictionary\'s own editors wrote the examples below. Match their style: ordinary, believable situations, plain wording, and the word used in its most typical combinations.\n\nWord: "'+e.word+'"\nMeanings and editor examples:\n'+senseText(e)+'\n\nWrite 12 NEW sentences, best first.\nRules:\n- Every sentence must be something a careful native speaker would really write. If you would not expect to see that wording in a good newspaper or novel, do not use it.\n- Keep the word with the kinds of subjects and objects it has in the editor examples. Do not invent unusual uses, metaphors or personification.\n- Include enough detail (12 to 25 words) that a learner could guess the meaning from the sentence.\n- Cover the common meanings. Skip a meaning if you are not certain of a natural sentence for it. Respect labels such as formal or disapproving.\n- The situation must be logical: cause and effect, tools and people must fit.\n- Invent ordinary people and places. Never mention real people, real events, dates, named organizations, or general claims about medicine, science, history or psychology.\n- If the word has a commonly confused or opposite use, the sentence must make the intended meaning unmistakable.\n- Give each sentence the setting it naturally belongs to, chosen from: '+SETTINGS+'. Use at least 6 different settings, but never force one.\n- If a note says some people consider a use an error, write at most ONE sentence with it, and say in the explanation that careful writers avoid it.\n- Every sentence must contain "'+e.word+'" or an inflected form of it, used naturally. Never write a sentence that defines or talks about the word itself.\n- Avoid technical claims you could be wrong about.\n- The explanation says in one plain sentence what the word means in that sentence, using details from it. Do not just repeat the definition.\nJSON only: {"examples":[{"context":"Business","meaning":2,"sentence":"...","explanation":"..."}]}'}
function checker(e,l){return'You are the final editor of a dictionary for adult learners. Check draft example sentences for "'+e.word+'".\nMeanings with the editors\' own examples:\n'+senseText(e)+'\n\nDrafts:\n'+l.map(function(x,i){return(i+1)+'. [meaning '+x.meaning+'] '+x.sentence+' || '+x.explanation}).join('\n')+'\n\nFor each draft ask:\nA. Would a good newspaper or novel use "'+e.word+'" exactly this way? Compare the subject and object with the editors\' examples.\nB. Is the situation physically and logically possible, with the right tool and the right cause and effect?\nC. Is the explanation true of this sentence?\nD. Does it avoid general claims about medicine, science, history or psychology, and avoid real people and events?\nGood drafts are common, so do not reject one just for being formal or simple. Reject only when you can name a concrete fault.\nJSON only: {"faults":[{"n":7,"fault":"short reason"}]} Use an empty list if there are none.'}
function hasWord(e,s){s=s.toLowerCase().replace(/\u2019/g,"'");if(/[\s-]/.test(e.word))return s.indexOf(e.word)>=0;var t=s.match(/[\p{L}'-]+/gu)||[],b=e.word.replace(/(e|y)$/,'');return t.some(function(x){x=x.replace(/'s?$/,'');return e.stems.indexOf(x)>=0||(e.source!=='mw'&&x.indexOf(b)===0&&x.length<=e.word.length+4)})}
async function examples(e,now){
  if(e.source==='wn'&&key('mw')&&online()){try{var u=await define(e.word);if(u.source==='mw'&&u.word===e.word)Object.assign(e,u)}catch(x){}}
  var r=await ask(writer(e),now?['groq','gemini']:['gemini','groq'],function(t){
    var l=pj(t).examples.filter(function(x){return x&&typeof x.sentence==='string'&&typeof x.explanation==='string'&&hasWord(e,x.sentence)});
    if(l.length<3)throw err('format','http');return l.slice(0,14)});
  var l=r.value,ok=false;
  try{var f=pj(await groq(checker(e,l))).faults.map(function(x){return+x.n});l=l.filter(function(x,i){return f.indexOf(i+1)<0});ok=true}catch(x){}
  e.ex=l.map(function(x){return{context:cap(String(x.context||'Example')),sentence:x.sentence,explanation:x.explanation}});
  e.by=r.by;e.checked=ok;e.done=true;return e;
}
function why(x){return x.wh==='nokey'?'Add your free AI key in Routine to get more examples.':x.status===401||S.prefs.badGroq&&S.prefs.badGoogle?'An AI key was not accepted. Replace it in Routine.':!online()?'You are offline. More examples will come when you are back online.':'The free AIs are busy or used up for now. This will be tried again by itself.'}
async function fill(e,save){
  if(busy[e.word]||e.done)return;if(!online()){e.why=why(err('','off'));refresh();return}busy[e.word]='Writing more examples\u2026';fg++;delete e.why;refresh();
  try{await examples(e,true)}catch(x){e.why=why(x)}
  delete busy[e.word];fg--;await save(e);refresh();
}

/* ---------- getting words ready ahead of time ---------- */
var hold=0,fails=0,working=false;
function used(){if(S.usage.date!==day())S.usage={date:day(),n:0};return S.usage.n}
async function prepare(){
  if(working||fg||document.hidden||!online()||Date.now()<hold)return;working=true;
  var hasAI=key('groq')||key('google'),did=false,wn=key('mw')&&!S.prefs.badMW&&S.stash.find(function(x){return x.source==='wn'&&!x.up&&!busy[x.word]});
  try{
    if(wn){did=true;var u=await define(wn.word);if(u.source==='mw'&&u.word===wn.word)Object.assign(wn,u);wn.up=true;if(S.stash.indexOf(wn)>=0)await putWord(wn);throw 0}
    var e=hasAI&&used()<CAP&&S.stash.find(function(x){return!x.done&&!busy[x.word]}),c,w;
    if(e){did=true;await examples(e,false);delete e.why;S.usage.n++;if(S.stash.indexOf(e)>=0)await putWord(e)}
    else if(c=S.corral.find(function(x){return!x.entry&&!x.missing})){did=true;try{c.entry=newEntry(await define(c.word),c.note)}catch(x){if(x.wh==='missing')c.missing=true;else throw x}}
    else if(hasAI&&used()<CAP&&(c=S.corral.find(function(x){return x.entry&&!x.entry.done}))){did=true;await examples(c.entry,false);S.usage.n++}
    else{
      var b=await batch();w=b.words.slice(b.i,b.i+3);
      var a=w.find(function(x){return!S.disc[x]});
      if(a){did=true;S.disc[a]=newEntry(await define(a))}
      else if(hasAI&&used()<CAP&&(a=w.find(function(x){return!S.disc[x].done&&!busy[x]}))){did=true;await examples(S.disc[a],false);S.usage.n++}
    }
    if(did){fails=0;hold=Date.now()+12000;kv('corral');kv('disc');kv('usage');refresh()}else hold=Date.now()+30000;
  }catch(x){if(x===0){hold=Date.now()+3000;working=false;refresh();return}fails++;hold=Date.now()+Math.min(15,Math.pow(2,fails))*6e4;kv('corral')}
  working=false;
}

/* ---------- discover ---------- */
async function lists(){if(!LISTS){var r=await fetch('discover.json');LISTS=await r.json()}return LISTS}
async function batch(more){
  var L=(await lists())[S.prefs.level]||[],b=S.batches[S.prefs.level],t=day();
  if(!b||b.date!==t||more){
    var left=b?b.words.slice(b.i).filter(function(w){return!find(w)&&!inCorral(w)}):[],have={};
    left.concat(S.dismissed).forEach(function(w){have[w]=1});S.stash.forEach(function(e){have[e.word]=1});S.corral.forEach(function(c){have[norm(c.word)]=1});
    var fresh=shuffle(L.filter(function(w){return!have[w]})).slice(0,Math.max(0,5-left.length));
    b=S.batches[S.prefs.level]={date:t,words:left.concat(fresh),i:0};kv('batches');
  }
  return b;
}
function next(){var b=S.batches[S.prefs.level],w=b.words[b.i];delete S.disc[w];b.i++;kv('batches');kv('disc');hold=0;scrollTo(0,0);render()}

/* ---------- today and review ---------- */
function due(){var n=Date.now();return S.stash.filter(function(e){return e.nextReview<=n})}
function todayWord(){
  if(!S.stash.length)return null;
  var e=S.today.date===day()&&S.stash.find(function(x){return x.id===S.today.id});if(e)return e;
  var d=due().sort(function(a,b){return a.nextReview-b.nextReview});
  e=d[0]||S.stash.slice().sort(function(a,b){return a.lastSeen<b.lastSeen?-1:1})[0];
  S.today={date:day(),id:e.id};kv('today');e.lastSeen=new Date().toISOString();putWord(e);return e;
}
function startReview(mode){var l=mode==='due'?due():shuffle(S.stash);ui.review={mode:mode,ids:l.map(function(e){return e.id}),i:0,knew:0,shown:false};render()}
function answer(k){var r=ui.review,e=S.stash.find(function(x){return x.id===r.ids[r.i]});if(e){e.nextReview=Date.now()+(k?STEPS[Math.min(e.step,3)]:1)*DAY;e.step=k?Math.min(e.step+1,3):0;e.lastSeen=new Date().toISOString();putWord(e)}if(k)r.knew++;r.i++;r.shown=false;render()}

/* ---------- actions ---------- */
async function lookUp(raw,note){
  var q=norm(raw);if(!q)return;
  var had=find(q);if(had){ui.q='';openWord(had.id);toast('Already in your Stash');return}
  var c=inCorral(q);if(c&&c.entry){moveIn(c);return}
  ui.msg={wait:true,text:'Looking up \u201c'+q+'\u201d\u2026'};fg++;render();
  try{
    var d=await define(q);had=find(d.word);
    if(!had){had=newEntry(d,note||(c&&c.note));S.stash.unshift(had);await putWord(had)}
    if(c){S.corral.splice(S.corral.indexOf(c),1);kv('corral')}
    ui.msg=null;ui.q='';fg--;openWord(had.id);fill(had,putWord);
  }catch(x){
    fg--;
    if(x.wh==='offline'||x.wh==='down'){if(!c)hold_(q,note);ui.q='';ui.msg={text:'\u201c'+q+'\u201d is saved in Corral. '+x.message+' It will be looked up when it can be.'}}
    else ui.msg={text:x.wh==='missing'?'\u201c'+q+'\u201d is not in the dictionary. Check the spelling.':'Something went wrong. Try again.',hints:x.hints||[],keep:c?'':q};
    render();
  }
}
function moveIn(c){var e=c.entry,had=find(e.word);S.corral.splice(S.corral.indexOf(c),1);kv('corral');if(!had){e.dateAdded=e.lastSeen=new Date().toISOString();e.nextReview=Date.now()+DAY;e.note=c.note||'';S.stash.unshift(e);putWord(e);had=e}ui.msg=null;ui.q='';openWord(had.id);fill(had,putWord)}
function hold_(q,note){S.corral.unshift({id:uid(),word:q,note:(note||'').trim(),dateCaught:new Date().toISOString()});kv('corral');hold=0}
function openWord(id){ui.word=id;ui.review=null;ui.arm='';scrollTo(0,0);render()}
function say(w){try{speechSynthesis.cancel();var u=new SpeechSynthesisUtterance(w);u.lang='en-US';u.rate=.9;speechSynthesis.speak(u)}catch(e){toast('This device cannot speak words aloud')}}
var tt;function toast(m){var t=$('toast');t.textContent=m;t.className='glass on';clearTimeout(tt);tt=setTimeout(function(){t.className='glass'},2600)}
function backup(){
  var data=JSON.stringify({app:'WordHorse',version:1,exported:new Date().toISOString(),stash:S.stash,corral:S.corral,dismissed:S.dismissed},null,1),f=new File([data],'WordHorse_Vault.json',{type:'application/json'});
  function ok(){S.prefs.backup=Date.now();S.prefs.backupN=S.stash.length;kv('prefs');toast('Backup saved');render()}
  if(navigator.canShare&&navigator.canShare({files:[f]})&&IOS)navigator.share({files:[f]}).then(ok,function(){});
  else{var a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click();setTimeout(function(){URL.revokeObjectURL(a.href)},5000);ok()}
}
function str(x,n){return typeof x==='string'?x.slice(0,n):''}
function tidy(x){
  if(!x||typeof x!=='object'||!norm(x.word)||!Array.isArray(x.senses)||!x.senses.length)return null;
  var arr=function(a,n){return Array.isArray(a)?a.filter(function(s){return typeof s==='string'}).slice(0,n):[]},iso=function(d){return isNaN(Date.parse(d))?new Date().toISOString():new Date(d).toISOString()};
  return{id:uid(),word:norm(x.word),ipa:str(x.ipa,80),source:/^(mw|wn|ai)$/.test(x.source)?x.source:'mw',by:str(x.by,10),checked:!!x.checked,done:!!x.done,note:str(x.note,500),stems:arr(x.stems,40).length?arr(x.stems,40):[norm(x.word)],dateAdded:iso(x.dateAdded),lastSeen:iso(x.lastSeen),nextReview:+x.nextReview||Date.now(),step:Math.max(0,Math.min(3,+x.step||0)),
    senses:x.senses.slice(0,20).map(function(s){s=s||{};return{pos:str(s.pos,40),phrase:str(s.phrase,80),labels:arr(s.labels,6),text:str(s.text,600),notes:arr(s.notes,6),real:arr(s.real,20)}}),
    ex:(Array.isArray(x.ex)?x.ex:[]).slice(0,30).map(function(s){s=s||{};return{context:str(s.context,40),sentence:str(s.sentence,600),explanation:str(s.explanation,600)}}).filter(function(s){return s.sentence})};
}
async function restore(file){
  try{
    var d=JSON.parse(await file.text()),n=0;if(!d||!Array.isArray(d.stash))throw 0;
    for(var x of d.stash){var e=tidy(x);if(!e||find(e.word))continue;var c=inCorral(e.word);if(c){e.note=e.note||c.note;S.corral.splice(S.corral.indexOf(c),1)}S.stash.push(e);await putWord(e);n++}
    (d.corral||[]).forEach(function(c){var w=norm(c&&c.word);if(w&&!find(w)&&!inCorral(w)){S.corral.push({id:uid(),word:w,note:str(c.note,500),dateCaught:isNaN(Date.parse(c.dateCaught))?new Date().toISOString():c.dateCaught});n++}});
    (d.dismissed||[]).forEach(function(w){w=norm(w);if(w&&S.dismissed.indexOf(w)<0)S.dismissed.push(w)});
    kv('corral');kv('dismissed');sortStash();toast(n?n+(n===1?' word':' words')+' brought back':'You already have all of these words');render();
  }catch(x){toast('That file is not a WordHorse backup')}
}
async function testKey(k){
  var out=$('t-'+k);out.textContent='Checking\u2026';
  try{
    if(k==='mw'){var r=await get('https://www.dictionaryapi.com/api/v3/references/learners/json/calm?key='+encodeURIComponent(key('mw')),10000);JSON.parse(await r.text());S.prefs.badMW=false}
    else if(k==='groq'){var g=await fetch('https://api.groq.com/openai/v1/models',{headers:{Authorization:'Bearer '+key('groq')}});if(!g.ok)throw err('bad');S.prefs.badGroq=false}
    else{var h=await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1',{headers:{'x-goog-api-key':key('google')}});if(!h.ok)throw err('bad');S.prefs.badGoogle=false}
    kv('prefs');hold=0;out.textContent='Works';
  }catch(e){out.textContent=!online()?'You are offline':'Not accepted. Check that you pasted all of it.'}
}

window.WH={S:S,ui:ui,busy:busy,KEYS:KEYS,IOS:IOS,APP:APP,VERSION:VERSION,CAP:CAP,esc:esc,cap:cap,stamp:stamp,key:key,online:online,norm:norm,find:find,inCorral:inCorral,due:due,todayWord:todayWord,used:used,kv:kv,putWord:putWord,define:define,newEntry:newEntry,fill:fill,batch:batch,next:next,startReview:startReview,answer:answer,lookUp:lookUp,moveIn:moveIn,hold_:hold_,openWord:openWord,say:say,toast:toast,backup:backup,restore:restore,testKey:testKey,prepare:prepare,tx:tx,fromMW:fromMW,wake:function(){hold=0}};
function render(){dirty=false;window.WHRender()}
function refresh(){var a=document.activeElement;if(a&&/INPUT|TEXTAREA/.test(a.tagName)&&a.type!=='file'){dirty=true;return}render()}
WH.render=render;WH.refresh=refresh;
document.addEventListener('focusout',function(){setTimeout(function(){if(dirty)refresh()},350)});
WH.start=function(){load().then(function(){
  render();
  navigator.serviceWorker&&navigator.serviceWorker.ready.then(function(r){r.active&&r.active.postMessage('dict')});
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(function(){});
  setTimeout(prepare,2500);setInterval(prepare,5000);
  document.addEventListener('visibilitychange',function(){if(!document.hidden){if(ui.day&&ui.day!==day())refresh();ui.day=day();hold=Math.min(hold,Date.now()+3000)}});
  window.addEventListener('online',function(){hold=0;fails=0;refresh()});window.addEventListener('offline',refresh);ui.day=day();
}).catch(function(){$('view').innerHTML='<section class="panel glass"><h1>WordHorse could not open its storage</h1><p>Close the app fully and open it again. If this keeps happening, check that your phone has free space.</p></section>'})};
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(function(){});
})();
