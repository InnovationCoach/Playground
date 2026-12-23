import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'node:url';
import fs from 'node:fs';
const config=JSON.parse(fs.readFileSync('/tmp/stg-auth/sdk.json')).result.sdkConfig;
if(config.projectId!=='welearn-spark-stg-jan7-2027') throw Error('Wrong staging project');
export default defineConfig({root:fileURLToPath(new URL('.',import.meta.url)),base:'./',
 define:{__STAGING__:JSON.stringify(config)},
 plugins:[react(),{name:'staging-room',enforce:'pre',resolveId(s){
 if(s.endsWith('/evaluationsStore.js'))return fileURLToPath(new URL('./store.js',import.meta.url));
 if(s.endsWith('/firebase.js'))return fileURLToPath(new URL('../../dashboard-preview/fixtureFirebase.js',import.meta.url));
 }}]});
