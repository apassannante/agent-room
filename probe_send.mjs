const t=(await (await fetch('http://127.0.0.1:9222/json')).json()).find(x=>x.type==='page');
const ws=new WebSocket(t.webSocketDebuggerUrl);let id=0;
const send=(m,p)=>new Promise(r=>{const i=++id;const h=e=>{const d=JSON.parse(e.data);if(d.id===i){ws.removeEventListener('message',h);r(d.result)}};ws.addEventListener('message',h);ws.send(JSON.stringify({id:i,method:m,params:p}))});
const ev=async x=>(await send('Runtime.evaluate',{returnByValue:true,expression:x})).result.value;
ws.onopen=async()=>{
 await ev(`document.querySelector('[aria-label="Message input"]').focus()`);
 await send('Input.insertText',{text:process.argv[2]});
 for(const type of ['keyDown','keyUp']) await send('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:type==='keyDown'?'\r':undefined});
 await new Promise(r=>setTimeout(r,15000));
 console.log(await ev(`document.querySelector('.antigravity-agent-side-panel').innerText`));
 process.exit(0)};
