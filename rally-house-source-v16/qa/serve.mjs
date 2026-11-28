import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const port=Number(process.env.PORT??8078);
const root=path.resolve(process.argv[2]??process.cwd());
const types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.wav':'audio/wav','.webm':'video/webm','.mp4':'video/mp4'};
http.createServer((req,res)=>{
 const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 const file=path.resolve(root,'.'+(name==='/'?'/index.html':name));
 if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
 if(!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 res.setHeader('Content-Type',types[path.extname(file)]??'application/octet-stream');
 const size=fs.statSync(file).size;
 res.setHeader('Accept-Ranges','bytes');
 // Safari media playback requests byte ranges; chunked-only replies can leave samples silent.
 if(req.headers.range){
  const match=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
  const start=match?.[1]?Number(match[1]):Math.max(0,size-Number(match?.[2]));
  const end=match?.[1]&&match[2]?Math.min(size-1,Number(match[2])):size-1;
  if(!match||(!match[1]&&!match[2])||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>end||start>=size){res.writeHead(416,{'Content-Range':`bytes */${size}`});res.end();return;}
  res.writeHead(206,{'Content-Range':`bytes ${start}-${end}/${size}`,'Content-Length':end-start+1});
  if(req.method==='HEAD'){res.end();return;}
  fs.createReadStream(file,{start,end}).pipe(res);return;
 }
 res.setHeader('Content-Length',size);
 if(req.method==='HEAD'){res.end();return;}
 fs.createReadStream(file).pipe(res);
}).listen(port,'127.0.0.1',()=>console.log(`Rally House http://127.0.0.1:${port}`));
