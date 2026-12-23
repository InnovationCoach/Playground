import firebase from 'firebase/compat/app';
import 'firebase/compat/auth';
import 'firebase/compat/firestore';
import 'firebase/compat/storage';
async function start() {
  if(location.hostname!=='127.0.0.1') throw Error();
  window.__hearIslandUseEmulators=true;
  window.firebase=firebase;
  const {token,projectId,authPort,dbPort}=await (await fetch('/local-session'+location.search)).json();
  if(projectId!=='demo-spark-rehearsal') throw Error();
  firebase.initializeApp({projectId,apiKey:'fake-key',appId:'demo-spark'});
  firebase.auth().useEmulator('http://127.0.0.1:'+authPort,{disableWarnings:true});
  firebase.firestore().useEmulator('127.0.0.1',dbPort);
  await firebase.auth().setPersistence(firebase.auth.Auth.Persistence.NONE);
  await firebase.auth().signInWithCustomToken(token);
  await import('./screen.jsx');
}
start().catch(()=>document.getElementById('root').textContent='Local classroom unavailable.');
