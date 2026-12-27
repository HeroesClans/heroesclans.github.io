// node run.js "job=..." "job=..."  -> lanza cada trabajo en su Edge, espera su marca de fin y cierra solo esos procesos
const {spawn,execFileSync}=require('child_process'),fs=require('fs'),path=require('path');
const E='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const jobs=process.argv.slice(2),t0=Date.now();
const mark=j=>path.join(__dirname,'out','done-'+(new URLSearchParams(j).get('job')).slice(0,11)+'.txt');
fs.rmSync(path.join(__dirname,'out','err.txt'),{force:true});
const ps=jobs.map((j,i)=>{fs.rmSync(mark(j),{force:true});return spawn(E,['--headless=new','--user-data-dir='+path.join(__dirname,'u'+i),'--remote-debugging-port='+(9330+i),'--window-size=1000,1000','http://127.0.0.1:4199/r2.html?'+j],{stdio:'ignore'})});
const iv=setInterval(()=>{const err=fs.existsSync(path.join(__dirname,'out','err.txt')),ok=jobs.every(j=>fs.existsSync(mark(j)));
 if(ok||err||Date.now()-t0>55000){clearInterval(iv);ps.forEach(p=>{try{execFileSync('taskkill',['/F','/T','/PID',p.pid],{stdio:'ignore'})}catch{}});console.log(ok?'ok':err?fs.readFileSync(path.join(__dirname,'out','err.txt'),'utf8'):'timeout',(Date.now()-t0)/1000+'s')}},300);
