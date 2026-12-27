const http=require('http'),fs=require('fs'),path=require('path');const root=__dirname,out=path.join(root,'out');fs.mkdirSync(out,{recursive:true});
http.createServer((q,r)=>{const u=new URL(q.url,'http://x');
 if(q.method==='POST'){const c=[];q.on('data',d=>c.push(d)).on('end',()=>{const n=path.basename(u.searchParams.get('n'));fs.writeFileSync(path.join(out,n),Buffer.concat(c));r.end('ok')});return}
 const f=path.join(root,decodeURIComponent(u.pathname));if(!f.startsWith(root)||!fs.existsSync(f)){r.statusCode=404;return r.end()}
 r.setHeader('Content-Type',f.endsWith('.html')?'text/html':f.endsWith('.js')?'text/javascript':'application/octet-stream');fs.createReadStream(f).pipe(r)}).listen(4199,'127.0.0.1');
