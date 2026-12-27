// Builds the offline dictionary from WordNet 3.1 (Princeton University). Runs once on GitHub.
const fs=require('fs'),dir=process.argv[2],out=process.argv[3];
const files={noun:'noun',verb:'verb',adj:'adjective',adv:'adverb'},words=Object.create(null);
for(const f in files){
  const data=fs.readFileSync(dir+'/data.'+f,'latin1');
  for(const line of fs.readFileSync(dir+'/index.'+f,'latin1').split('\n')){
    if(!line||line[0]===' ')continue;
    const p=line.trim().split(' '),w=p[0];
    if(!/^[a-z][a-z'-]*$/.test(w)||w.length<2)continue;
    const n=+p[2],offs=p.slice(-n);
    const l=words[w]||(words[w]=[]);
    for(const o of offs.slice(0,4)){
      const row=data.slice(+o,data.indexOf('\n',+o)),g=row.slice(row.indexOf('| ')+2).trim();
      const names=row.split(' ');const cnt=parseInt(names[3],16);
      if(cnt===1&&/^[A-Z]/.test(names[4]))continue;
      const q=g.search(/[;:] "/),def=(q<0?g:g.slice(0,q)).trim(),ex=q<0?'':((g.slice(q).match(/"([^"]+)"/)||[])[1]||'');
      l.push(ex?[files[f],def,ex]:[files[f],def]);
    }
  }
}
fs.mkdirSync(out,{recursive:true});
const parts=Object.create(null);let count=0;
for(const w of Object.keys(words).sort()){if(!words[w].length)continue;count++;(parts[w[0]]=parts[w[0]]||Object.create(null))[w]=words[w]}
for(const k in parts)fs.writeFileSync(out+'/'+k+'.json',JSON.stringify(parts[k]));
console.log(count+' words');
