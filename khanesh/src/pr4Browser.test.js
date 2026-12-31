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
    if(dev)await server.listen();
    const profile=await mkdtemp(join(tmpdir(),"pdf-check-"));
    const proc=spawn("google-chrome",["--headless","--disable-dev-shm-usage","--no-first-run","--user-data-dir="+profile,"--remote-debugging-port=9299","about:blank"],{stdio:"ignore"});
    const delay=ms=>new Promise(r=>setTimeout(r,ms));
    try{
      let target;
      for(let i=0;i<100&&!target;i++){
        await delay(100);
        try{target=(await (await fetch("http://127.0.0.1:9299/json/list")).json()).find(t=>t.type==="page")}catch{}
      }
      assert.ok(target);
      const ws=new WebSocket(target.webSocketDebuggerUrl);
      await new Promise(r=>ws.onopen=r);
      let id=0;
      const replies=new Map();
      ws.onmessage=e=>{
        const msg=JSON.parse(e.data);
        if(msg.id){replies.get(msg.id)?.(msg.result??msg.error);replies.delete(msg.id)}
        if(msg.method==="Runtime.exceptionThrown")console.log("BROWSER_EXCEPTION",msg.params.exceptionDetails.exception?.description?.slice(0,330));
        if(msg.method==="Runtime.consoleAPICalled")console.log("BROWSER_CONSOLE",msg.params.args.map(a=>a.value).join(" ").slice(0,290));
      };
      function command(method,params={}){return new Promise(r=>{replies.set(++id,r);ws.send(JSON.stringify({id,method,params}))})}
      await command("Runtime.enable");
      for(const width of [1280,390]){
        await command("Emulation.setDeviceMetricsOverride",{width,height:844,mobile:width===390,deviceScaleFactor:width===390?2:1});
        await command("Emulation.setTouchEmulationEnabled",{enabled:width===390});
        await command("Page.navigate",{url:server.resolvedUrls.local[0]+"pdf-check.html?width="+width});
        let ready;
        for(let i=0;i<100&&!ready;i++){
          await delay(150);
          ready=(await command("Runtime.evaluate",{expression:"typeof window.runPdfCheck==='function' && location.search==='?width="+width+"'"}))?.result?.value;
        }
        assert.ok(ready,"test module failed to load");
        await command("Page.bringToFront");
        await command("Runtime.evaluate",{expression:"window.report=window.runPdfCheck();void 0"});
        for(let i=0;i<40;i++){
          await delay(60);
          if((await command("Runtime.evaluate",{expression:"window.readyForTab"})).result?.value)break;
        }
        for(const type of ["keyDown","keyUp"])await command("Input.dispatchKeyEvent",{type,key:"Tab",code:"Tab",windowsVirtualKeyCode:9,nativeVirtualKeyCode:9});
        const outcome=await command("Runtime.evaluate",{expression:'Promise.race([window.report,new Promise(r=>setTimeout(()=>r(["timeout"]),18000))])',awaitPromise:true,returnByValue:true});
        console.log("PDF BROWSER",dev?"dev":"preview",width,JSON.stringify(outcome).slice(0,620));
        assert.deepEqual(outcome.result?.value,["selection/focus "+width,"valid","password","unreadable","unreadable","valid"]);
      }
      ws.close();
    }finally{proc.kill();await server.close();await rm(profile,{recursive:true,force:true,maxRetries:5}).catch(()=>{});}
  }
});
