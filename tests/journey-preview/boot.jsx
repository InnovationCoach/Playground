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
  if (new URLSearchParams(location.search).has('full')) {
    document.body.classList.add('full');
    document.querySelector('body>nav').remove();
    document.querySelector('body>p').remove();
    const root=document.getElementById('root');
    root.id='react-root';
    root.replaceChildren();
    await import('../../src/main.jsx');
  } else await import('./screen.jsx');
}
start().catch(()=>document.querySelector('main').textContent='Local classroom unavailable.');
