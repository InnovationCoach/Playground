import express from 'express';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
const config=JSON.parse(readFileSync(new URL('./firebase.json',import.meta.url)));
const app=express();
app.use((req,res,next)=>{
  if(req.headers.host!=='127.0.0.1:5809')return res.sendStatus(403);
  for(const {key,value} of config.hosting.headers[0].headers)res.set(key,value);
  next();
});
app.use(express.static(resolve('/tmp/stg-jan7/site'),{dotfiles:'deny'}));
app.listen(5809,'127.0.0.1');
