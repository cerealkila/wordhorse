(function(){
'use strict';
var W=window.WH,S=W.S,ui=W.ui,esc=W.esc,cap=W.cap;
function $(id){return document.getElementById(id)}
function ico(p,n,f){return'<svg aria-hidden="true" width="'+(n||24)+'" height="'+(n||24)+'" viewBox="0 0 24 24" fill="'+(f?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>'}
var MARK='<path d="M22 88C22 58 30 30 56 24L60 11L68 26C76 34 82 44 88 54C91 60 87 67 80 66C74 65 70 60 62 60C54 60 52 72 54 88"/><path d="M38 88C36 66 40 50 52 40"/>';
var SHINE='<div class="shine" aria-hidden="true"><svg width="420" height="420" viewBox="0 0 100 100" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">'+MARK+'</svg></div>';
var I={hear:'<path d="M4 9.5v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>',back:'<path d="M14.500 5.500 8 12l6.500 6.500"/>',
today:'<path d="M4 10.500 12 4l8 6.500V20h-5.500v-5.500h-5V20H4z"/>',discover:'<circle cx="12" cy="12" r="8.500"/><path d="m15.800 8.200-2.300 5.300-5.300 2.300 2.300-5.300z"/>',corral:'<path d="M6 20V6.500L7.500 4.500 9 6.500V20M15 20V6.500l1.500-2L18 6.500V20M2.500 10H6M9 10h6M18 10h3.500M2.500 15.500H6M9 15.500h6M18 15.500h3.500M6 20h3M15 20h3"/>',stash:'<path d="M4 4.500h4V20H4zM8 4.500h4V20H8zM13.200 5.600l3.800-1.100L21 18.700l-3.800 1.100z"/>',routine:'<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5.200l3.400 2"/>'};
function b(act,label,cls,arg,extra){return'<button type="button" class="'+(cls||'soft')+'" data-act="'+act+'"'+(arg!=null?' data-arg="'+esc(arg)+'"':'')+(extra||'')+'>'+label+'</button>'}
function plural(n,w){return n+' '+w+(n===1?'':'s')}

function panel(e,extra){
  var list=ui.more[e.word]?e.senses:e.senses.slice(0,3),many=e.senses.length>1;
  return'<section class="panel glass">'+SHINE+(extra||'')+'<div class="top"><h1 class="serif word">'+esc(cap(e.word))+'</h1>'+b('say',ico(I.hear,20),'round',e.word,' aria-label="Hear it"')+'</div>'+
    (e.ipa?'<div class="ipa">/'+esc(e.ipa)+'/</div>':'')+
    '<ol class="senses'+(many?'':' one')+'">'+list.map(function(s){return'<li><span class="pos">'+esc([s.pos].concat(s.labels).filter(Boolean).join(', '))+'</span>'+(s.phrase?'<strong>'+esc(s.phrase)+'</strong> ':'')+esc(cap(s.text))+(s.notes.length?'<span class="note">'+esc(s.notes.join('. '))+'</span>':'')+'</li>'}).join('')+'</ol>'+
    (e.senses.length>3?b('more',ui.more[e.word]?'Fewer meanings':'All '+e.senses.length+' meanings','text',e.word):'')+
    (e.source==='ai'?'<p class="warn">AI meaning, not from a dictionary. It could be wrong.</p>':'')+(e.note?'<p class="mine">Your note: '+esc(e.note)+'</p>':'');
}
function feed(e,owned){
  var real=[],n=0,out='';
  e.senses.forEach(function(s,i){s.real.forEach(function(r){real.push([r,s,i])})});
  if(real.length>10){var pick=[],k=0;while(pick.length<10&&k<20){e.senses.forEach(function(s,i){if(s.real[k]&&pick.length<10)pick.push([s.real[k],s,i])});k++}real=pick}
  var total=real.length+e.ex.length;
  real.forEach(function(r){n++;out+='<article><div class="meta"><strong>'+(e.source==='mw'?'Merriam-Webster':'WordNet')+'</strong><span>'+n+' of '+total+'</span></div><p class="serif sent">'+esc(cap(r[0]))+'</p>'+(e.senses.length>1?'<p class="exp">'+esc(cap((r[1].phrase?r[1].phrase+': ':'')+r[1].text))+'</p>':'')+'</article>'});
  e.ex.forEach(function(x,i){n++;out+='<article><div class="meta"><strong>'+esc(x.context)+' <em>AI</em></strong><span>'+n+' of '+total+'</span></div><p class="serif sent">'+esc(x.sentence)+'</p><p class="exp">'+esc(x.explanation)+'</p>'+(owned?b('wrong','Looks wrong','text small',e.id+'|'+i):'')+'</article>'});
  var st=W.busy[e.word];
  if(st)out+='<p class="state" role="status">'+esc(st)+'</p>';
  else if(!e.done)out+='<div class="state"><p>'+esc(e.why||'More examples are on their way.')+'</p>'+b('fill','Get more examples','soft',e.word)+'</div>';
  out+='<p class="credit">'+(e.source==='mw'?'Meanings and marked examples: Merriam-Webster\'s Learner\'s Dictionary.':e.source==='wn'?'Meanings: WordNet 3.1, Princeton University.':'')+'</p>';
  return out;
}
function message(){
  var m=ui.msg;if(!m)return'';
  return'<div class="msg" role="status"><p>'+esc(m.text)+'</p>'+((m.hints||[]).length?'<div class="chips">'+m.hints.map(function(h){return b('look',esc(h),'soft',h)}).join('')+'</div>':'')+(m.keep?b('keep','Save to Corral anyway','text',m.keep):'')+'</div>';
}
function form(id,ph,label,btn){return'<form class="bar" data-form="'+id+'"><input id="'+id+'" aria-label="'+label+'" placeholder="'+ph+'" autocapitalize="off" autocomplete="off" autocorrect="off" enterkeyhint="go" maxlength="60" value="'+esc(id==='q'?ui.q:'')+'"><button class="solid">'+btn+'</button></form>'}

var V={
  today:function(){
    var e=W.todayWord();
    return form('q','What does it mean?','Look up a word','Look up')+message()+(e?panel(e)+'</section>'+feed(e,true):
      '<section class="panel glass">'+SHINE+'<h1>Look up your first word</h1><p>Type any word above to see what it means and how it is used. Or browse words you may not know yet.</p>'+b('tab','Open Discover','solid','discover')+'</section>');
  },
  discover:function(){
    var lv=S.prefs.level,bt=S.batches[lv],h='<div class="seg glass">'+[['everyday','Everyday'],['advanced','Advanced'],['rare','Rare']].map(function(x){return'<button type="button" data-act="level" data-arg="'+x[0]+'" aria-pressed="'+(lv===x[0])+'">'+x[1]+'</button>'}).join('')+'</div>';
    var d=new Date(),t=d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();
    if(!bt||bt.date!==t){W.batch().then(function(){W.wake();W.render()},function(){$('view').insertAdjacentHTML('beforeend','<p class="state">Open the app once with internet to load the word list.</p>')});return h+'<p class="state">Choosing words\u2026</p>'}
    if(bt.i>=bt.words.length)return h+'<section class="panel glass">'+SHINE+'<h1>'+(bt.words.length?'That is all for today':'You have been through every word here')+'</h1><p>'+(bt.words.length?'New words will be here tomorrow.':'Try another level.')+'</p>'+(bt.words.length?b('moreWords','Show more now','solid'):'')+'</section>';
    var w=bt.words[bt.i],e=S.disc[w];
    if(!e){if(!W.busy['d:'+w]){W.busy['d:'+w]='1';W.define(w).then(function(x){S.disc[w]=W.newEntry(x);delete W.busy['d:'+w];W.kv('disc');W.refresh()},function(){delete W.busy['d:'+w]})}return h+'<p class="state" role="status">Loading \u201c'+esc(w)+'\u201d\u2026</p>'}
    if(!e.done&&!W.busy[e.word]&&!e.why&&W.online()&&(W.key('groq')||W.key('google')))setTimeout(function(){W.fill(e,function(){return W.kv('disc')})},0);
    return h+panel(e,'<div class="count">New word '+(bt.i+1)+' of '+bt.words.length+' today</div>')+'<div class="three">'+b('skip','Skip')+b('know','I know this')+b('keepWord','Keep','solid')+'</div></section>'+feed(e,false);
  },
  corral:function(){
    return'<section class="panel glass">'+SHINE+'<h1>Corral</h1><p>Words to look up later</p><form data-form="c"><div class="bar"><input id="c" aria-label="Catch a word" placeholder="Catch a word" autocapitalize="off" autocomplete="off" autocorrect="off" enterkeyhint="done" maxlength="60"><button class="solid">Hold</button></div><input id="cn" class="noteIn" aria-label="Where you saw it, optional" placeholder="Where you saw it (optional)" maxlength="300"></form></section>'+message()+
      (S.corral.length?S.corral.map(function(c){
        if(ui.edit===c.id)return'<form class="row edit" data-form="e"><input id="ew" aria-label="Word" value="'+esc(c.word)+'" autocapitalize="off" autocorrect="off" maxlength="60"><input id="en" aria-label="Note" value="'+esc(c.note)+'" placeholder="Note" maxlength="300"><div class="two">'+b('editOff','Cancel')+'<button class="solid">Save</button></div></form>';
        var o=ui.open===c.id;return'<div class="row"><button type="button" class="grow plain" data-act="open" data-arg="'+c.id+'" aria-expanded="'+o+'"><span class="serif name">'+esc(cap(c.word))+'</span><span class="sub">'+esc([c.missing?'Not in the dictionary. Check the spelling':c.entry&&c.entry.done?'Ready':'',c.note,W.stamp(c.dateCaught)].filter(Boolean).join(', '))+'</span></button>'+b('lookC',c.entry?'Open':'Look up','soft',c.id)+'</div>'+(o?'<div class="under">'+b('edit','Edit','text',c.id)+b('dropC',ui.arm==='c'+c.id?'Tap again to delete':'Delete','text',c.id)+'</div>':'')}).join(''):'<p class="state">No words waiting. When you come across a word and have no time, drop it here.</p>');
  },
  stash:function(){
    var n=W.due().length,q=W.norm(ui.find||'');
    var l=S.stash.filter(function(e){return!q||e.word.indexOf(q)>=0||e.senses.some(function(s){return s.text.toLowerCase().indexOf(q)>=0})});
    return'<h1 class="title">Stash</h1><div class="bar"><input id="find" type="search" aria-label="Search your words" placeholder="Search your words" value="'+esc(ui.find||'')+'" autocapitalize="off" autocorrect="off"></div>'+
      (S.stash.length?'<div class="panel glass strip">'+SHINE+'<div class="grow"><strong>Review your words</strong><span class="sub">'+(n?n+' due today':'Nothing due today')+'</span></div>'+b('review','Start','solid',n?'due':'all')+'</div>':'')+
      '<div id="list">'+rows(l)+'</div>'+(S.stash.length?'':'<p class="state">Every word you look up is saved here.</p>');
  },
  routine:function(){
    var gate=W.IOS&&!W.APP,p=S.prefs,old=S.stash.length&&(p.backupN||0)!==S.stash.length&&Date.now()-(p.backup||Date.parse(S.stash[S.stash.length-1].dateAdded)+21*864e5)>(p.backup?30:-14)*864e5;
    function keyRow(k,name,bad){var v=W.key(k);return'<div class="key"><div class="top"><strong>'+name+'</strong><span class="sub" id="t-'+k+'" role="status">'+(v?(bad?'Not accepted. Replace it.':'Saved, ends in '+esc(v.slice(-4))):'Not added')+'</span></div>'+(v?'<div class="two">'+b('test','Test','soft',k)+b('unkey',ui.arm==='k'+k?'Tap again':'Replace','soft',k)+'</div>':'<form data-form="k-'+k+'"><input type="text" name="username" autocomplete="username" value="WordHorse '+name+'" hidden><input class="keyIn" data-key="'+k+'" type="password" autocomplete="current-password" aria-label="'+name+' key" placeholder="Paste the key here"></form>')+'</div>'}
    return'<h1 class="title">Routine</h1>'+
      (old?'<section class="panel glass"><h2>Time for a backup</h2><p>You have new words since the last one.</p>'+b('backup','Back up now','solid')+'</section>':'')+
      '<section class="panel glass">'+SHINE+'<h2>Daily reminder</h2><p>Your iPhone\'s Shortcuts app sends it.</p><div class="top"><label for="time">Study time</label><input id="time" type="time" value="'+esc(p.time)+'"></div>'+b('steps',ui.steps?'Hide the steps':'Show me how','text')+
        (ui.steps?'<ol class="steps"><li>Open Shortcuts, tap Automation, then the plus.</li><li>Choose Time of Day, set '+esc(p.time)+' and Daily, then Run Immediately.</li><li>Add the action Show Notification and type: Time for your words.</li><li>To open the app too, add the action Open URLs and paste the link below.</li></ol>'+b('link','Copy app link','soft'):'')+'</section>'+
      '<section class="panel glass"><h2>Keys</h2>'+(gate?'<p>Open WordHorse from the horse icon on your Home Screen to add or change keys. Safari keeps its own separate copy.</p>':'<p>Paste each one once. They stay on this phone and are never in your backups.</p>'+keyRow('groq','Groq',p.badGroq)+keyRow('mw','Merriam-Webster',p.badMW)+keyRow('google','Google',p.badGoogle))+'</section>'+
      '<section class="panel glass"><h2>Your words</h2><p>'+plural(S.stash.length,'word')+' saved, '+S.corral.length+' waiting in Corral. '+(p.backup?'Last backup '+W.stamp(p.backup)+'.':'Not backed up yet.')+'</p><div class="two">'+b('backup','Back up')+b('pickFile','Bring words back')+'</div><input id="file" type="file" accept=".json,application/json" hidden>'+b('wipe',ui.arm==='wipe'?'Tap again to delete every word':'Delete all words','text')+'</section>'+
      '<p class="credit">WordHorse '+W.VERSION+'. '+W.used()+' of '+W.CAP+' words prepared ahead today.<span id="keep"></span><span id="off"></span><br>Meanings from Merriam-Webster\'s Learner\'s Dictionary and WordNet 3.1, Princeton University. Examples marked AI are written by Groq or Google.</p>';
  }
};
function rows(l){return l.length?l.map(function(e){return'<button type="button" class="row plain" data-act="word" data-arg="'+e.id+'"><span class="grow"><span class="top"><span class="serif name">'+esc(cap(e.word))+'</span><span class="sub">'+W.stamp(e.dateAdded)+'</span></span><span class="sub line">'+esc(cap(e.senses[0].text))+'</span></span></button>'}).join(''):S.stash.length?'<p class="state">No match. Look it up from Today.</p>':''}
function wordView(e){return panel(e)+'</section>'+feed(e,true)+'<div class="end">'+b('pin','Show on Today','soft',e.id)+b('drop',ui.arm==='w'+e.id?'Tap again to delete':'Delete word','text',e.id)+'</div>'}
function reviewView(){
  var r=ui.review,seg='<div class="seg glass">'+[['due','Due today'],['all','All words']].map(function(x){return'<button type="button" data-act="review" data-arg="'+x[0]+'" aria-pressed="'+(r.mode===x[0])+'">'+x[1]+'</button>'}).join('')+'</div>';
  if(!r.ids.length)return seg+'<section class="panel glass card">'+SHINE+'<h1 class="serif">Nothing due today</h1><p>You can still go through all your words.</p></section>'+b('review','Review all words','solid big','all');
  if(r.i>=r.ids.length)return seg+'<section class="panel glass card">'+SHINE+'<h1 class="serif">All reviewed</h1><p>You knew '+r.knew+' of '+r.ids.length+'.'+(r.knew<r.ids.length?' The rest will come back tomorrow.':'')+'</p></section>'+b('closeReview','Done','solid big');
  var e=S.stash.find(function(x){return x.id===r.ids[r.i]});if(!e){r.i++;return reviewView()}
  var s=e.senses[0],ex=s.real[0]||(e.ex[0]&&e.ex[0].sentence);
  return seg+'<section class="panel glass card">'+SHINE+'<div class="count">'+(r.i+1)+' of '+r.ids.length+'</div><div class="mid"><h1 class="serif word">'+esc(cap(e.word))+'</h1>'+b('say',ico(I.hear,20),'round',e.word,' aria-label="Hear it"')+(r.shown?'<p class="mean">'+esc(cap(s.text))+'</p>'+(ex?'<hr><p class="serif sent">'+esc(cap(ex))+'</p>':''):'<p>Do you remember what it means?</p>')+'</div></section>'+
    (r.shown?'<div class="two big2">'+b('forgot','Forgot','soft big')+b('knew','Knew it','solid big')+'</div>':b('show','Show meaning','solid big'));
}
window.WHRender=function(){
  var e=ui.word&&S.stash.find(function(x){return x.id===ui.word}),deep=!!(e||ui.review);if(ui.word&&!e)ui.word=null;
  document.body.classList.toggle('reviewing',!!ui.review);
  $('view').innerHTML=ui.review?reviewView():e?wordView(e):V[ui.tab]();
  $('back').hidden=!deep;
  $('nav').innerHTML=['today','discover','corral','stash','routine'].map(function(t){var on=t===ui.tab,n=t==='corral'?S.corral.length:0;return'<button type="button" data-act="tab" data-arg="'+t+'" aria-label="'+cap(t)+(n?', '+n+' waiting':'')+'"'+(on?' aria-current="page"':'')+'>'+ico(I[t],27,on&&t==='today')+(n?'<i>'+(n>99?'99+':n)+'</i>':'')+'</button>'}).join('');
  if(ui.tab==='routine'&&!deep&&navigator.storage&&navigator.storage.persisted)navigator.storage.persisted().then(function(p){var k=$('keep');if(k)k.textContent=p?' Storage is protected.':''});
  if(ui.tab==='routine'&&!deep&&window.caches)Promise.all(['wordhorse-v1','wordhorse-dict-v1'].map(function(n){return caches.has(n).then(function(h){return h?caches.open(n).then(function(c){return c.keys()}):[]})})).then(function(l){var k=$('off');if(k)k.textContent=l[0].length>7&&l[1].length>25?' Ready for offline use.':' Not ready for offline use yet.'}).catch(function(){});
};
function arm(k){if(ui.arm===k){ui.arm='';return true}ui.arm=k;W.render();setTimeout(function(){if(ui.arm===k){ui.arm='';W.refresh()}},4000);return false}
function byId(id){return S.stash.find(function(x){return x.id===id})}
function catchIt(w,note){w=W.norm(w);if(!w)return;if(W.find(w)){W.openWord(W.find(w).id);W.toast('Already in your Stash');return}if(W.inCorral(w)){W.toast('Already in Corral');return}W.hold_(w,note);ui.msg=null;W.toast('\u201c'+w+'\u201d is saved for later')}
function appLink(){return'webapp://'+location.host+location.pathname.replace(/[^\/]*$/,'')}
var A={
  tab:function(t){ui.tab=t;ui.word=ui.review=null;ui.msg=null;ui.arm=ui.open=ui.edit='';scrollTo(0,0);W.render()},
  back:function(){ui.word=ui.review=null;scrollTo(0,0);W.render()},
  plus:function(){A.tab('corral');var c=$('c');if(c)c.focus()},
  say:W.say,more:function(w){ui.more[w]=!ui.more[w];W.render()},look:function(w){W.lookUp(w)},
  keep:function(w){ui.q='';catchIt(w,'');W.render()},
  fill:function(w){var e=W.find(w),d=S.disc[w];if(e)W.fill(e,W.putWord);else if(d)W.fill(d,function(){return W.kv('disc')})},
  wrong:function(a){a=a.split('|');var e=byId(a[0]);if(e){e.ex.splice(+a[1],1);W.putWord(e);W.toast('Removed');W.render()}},
  level:function(l){S.prefs.level=l;W.kv('prefs');W.wake();W.render()},
  skip:function(){var b=S.batches[S.prefs.level];S.dismissed.push(b.words[b.i]);W.kv('dismissed');W.next()},know:function(){A.skip()},
  keepWord:function(){var b=S.batches[S.prefs.level],e=S.disc[b.words[b.i]];if(!W.find(e.word)){e.dateAdded=e.lastSeen=new Date().toISOString();e.nextReview=Date.now()+864e5;S.stash.unshift(e);W.putWord(e)}W.toast('Kept in your Stash');W.next()},
  moreWords:function(){W.batch(true).then(function(){W.wake();W.render()})},
  open:function(id){ui.open=ui.open===id?'':id;W.render()},edit:function(id){ui.edit=id;W.render()},editOff:function(){ui.edit='';W.render()},
  dropC:function(id){if(arm('c'+id)){S.corral=S.corral.filter(function(c){return c.id!==id});W.kv('corral');W.render()}},
  lookC:function(id){var c=S.corral.find(function(x){return x.id===id});if(c)c.entry?W.moveIn(c):W.lookUp(c.word)},
  word:function(id){W.openWord(id)},
  pin:function(id){var d=new Date();S.today={date:d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate(),id:id};W.kv('today');A.tab('today');W.toast('This is today\'s word')},
  drop:function(id){if(arm('w'+id)){S.stash=S.stash.filter(function(e){return e.id!==id});W.tx('stash','readwrite',function(s){return s.delete(id)});A.back()}},
  review:function(m){W.startReview(m)},closeReview:function(){A.back()},show:function(){ui.review.shown=true;W.render()},knew:function(){W.answer(true)},forgot:function(){W.answer(false)},
  steps:function(){ui.steps=!ui.steps;W.render()},link:function(){navigator.clipboard.writeText(appLink()).then(function(){W.toast('Link copied')},function(){W.toast(appLink())})},
  test:W.testKey,unkey:function(k){if(arm('k'+k)){localStorage.removeItem(W.KEYS[k]);W.render()}},
  backup:W.backup,pickFile:function(){$('file').click()},
  wipe:function(){if(arm('wipe')){S.stash=[];S.corral=[];S.dismissed=[];S.disc={};S.batches={};S.today={};['corral','dismissed','disc','batches','today'].forEach(W.kv);W.tx('stash','readwrite',function(s){return s.clear()});W.toast('All words deleted');W.render()}}
};
document.addEventListener('click',function(ev){var t=ev.target.closest('[data-act]');if(!t)return;var f=A[t.dataset.act];if(f)f(t.dataset.arg)});
document.addEventListener('submit',function(ev){
  ev.preventDefault();var id=ev.target.dataset.form,v=function(i){return $(i)?$(i).value:''};
  if(id==='q'){ui.q=v('q');$('q').blur();W.lookUp(ui.q)}
  else if(id==='c'){catchIt(v('c'),v('cn'));if(!ui.word){W.render();$('c').focus()}}
  else if(id==='e'){var c=S.corral.find(function(x){return x.id===ui.edit}),w=W.norm(v('ew'));if(c&&w){if(w!==c.word){c.word=w;delete c.entry;delete c.missing}c.note=v('en').trim();W.kv('corral');W.wake()}ui.edit='';ui.open='';document.activeElement.blur();W.render()}
});
document.addEventListener('input',function(ev){
  var t=ev.target;
  if(t.id==='find'){ui.find=t.value;var q=W.norm(t.value);$('list').innerHTML=rows(S.stash.filter(function(e){return!q||e.word.indexOf(q)>=0||e.senses.some(function(s){return s.text.toLowerCase().indexOf(q)>=0})}))}
  else if(t.id==='q')ui.q=t.value;
  else if(t.id==='time'){S.prefs.time=t.value||'08:00';W.kv('prefs')}
  else if(t.dataset.key){var k=t.value.trim();if(k.length>=20){try{localStorage.setItem(W.KEYS[t.dataset.key],k);if(localStorage.getItem(W.KEYS[t.dataset.key])!==k)throw 0;var n=t.dataset.key;S.prefs[{groq:'badGroq',mw:'badMW',google:'badGoogle'}[n]]=false;W.kv('prefs');S.stash.forEach(function(e){delete e.why});t.blur();W.toast('Saved');W.render();W.testKey(n)}catch(e){W.toast('This phone could not save the key')}}}
});
document.addEventListener('change',function(ev){if(ev.target.id==='file'&&ev.target.files[0])W.restore(ev.target.files[0])});
$('back').innerHTML=ico(I.back,24);$('plus').innerHTML=ico('<path d="M12 5v14M5 12h14"/>',26);
$('logo').innerHTML='<svg role="img" aria-label="WordHorse" width="32" height="32" viewBox="0 0 100 100" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">'+MARK+'</svg>';
W.start();
})();
