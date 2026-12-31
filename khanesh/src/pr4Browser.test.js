import test from "node:test";
import assert from "node:assert/strict";
import {createServer,build,preview} from "vite";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {spawn} from "node:child_process";

test("PDF upload in Chrome using pinned project dependencies", {timeout:150000},async()=>{
  for(const dev of [true,false]){
    const config={build:{outDir:".pdf-smoke",rollupOptions:{input:resolve("pdf-check.html")}},server:{host:"127.0.0.1",port:5198},preview:{host:"127.0.0.1",port:4198}};
    if(!dev)await build(config);
    const server=dev?await createServer(config):await preview(config);
    let finish;
    server.middlewares.use("/__pdf_result",(req,res)=>{let body="";req.on("data",c=>body+=c);req.on("end",()=>{res.end("ok");finish(JSON.parse(body))})});
    if(dev)await server.listen();
    try{
      for(const width of [1280,390]){
        const profile=await mkdtemp(join(tmpdir(),"pdf-check-"));
        const done=new Promise(r=>{finish=r});
        const proc=spawn("google-chrome",["--headless","--disable-dev-shm-usage","--no-first-run","--user-data-dir="+profile,"--window-size="+width+",844",server.resolvedUrls.local[0]+"pdf-check.html"],{stdio:["ignore","ignore","pipe"]});
        let log="";proc.stderr.on("data",s=>log=(log+s).slice(-1300));proc.on("error",e=>finish({error:String(e)}));proc.on("exit",code=>finish({error:"chrome exit "+code+" "+log}));
        let timer;
        try{
          const outcome=await Promise.race([done,new Promise(r=>{timer=setTimeout(()=>r({error:"timeout "+log}),28000)})]);
          console.log("PDF BROWSER",dev?"dev":"preview",width,JSON.stringify(outcome));
          assert.ok(outcome.result,outcome.error);
        }finally{clearTimeout(timer);proc.removeAllListeners("exit");proc.kill();await rm(profile,{recursive:true,force:true,maxRetries:5}).catch(()=>{});}
      }
    }finally{await server.close()}
  }
});
