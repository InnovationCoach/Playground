export const auth={currentUser:{uid:'demo-coach'}};
export const db={};
export const doc=(...args)=>args;
export const setDoc=async()=>{throw new Error('Unavailable in the isolated preview.');};
export const storage={ref:()=>({put:()=>{throw new Error('Uploads are unavailable in the isolated preview.');}})};
export const getDoc=async()=>({exists:false,data:()=>({})});
export const onSnapshot=()=>()=>{};
export const usingEmulators=false;
export const getAuthClaims=async()=>({role:'teacher',classIds:['demo-class'],schoolIds:['demo-school']});
export const collection=(...args)=>args;
export const query=(...args)=>args;
export const where=(...args)=>args;
export const limit=value=>value;
export const getDocs=async()=>({docs:[]});
export const addDoc=async()=>{throw new Error('Unavailable in the isolated preview.');};
export const updateDoc=addDoc;
export const deleteDoc=addDoc;
export const arrayUnion=(...values)=>values;
export const increment=value=>value;
export const orderBy=(...args)=>args;
export const serverTimestamp=()=>null;
export const writeBatch=()=>({set:()=>{},commit:async()=>{throw new Error('Unavailable in the isolated preview.');}});
export const arrayRemove=(...values)=>values;
export const createUserWithEmailAndPassword=addDoc;
export const signInWithEmailAndPassword=addDoc;
export const signOut=async()=>{};
export const onAuthStateChanged=()=>()=>{};
export const registerStudentAccount=addDoc;
export const getMicrosoftOAuthProvider = () => { throw new Error('Offline preview'); };

export const onIdTokenChanged = () => { throw new Error('Unavailable in offline preview'); };

export const getDevStoredUser = () => { throw new Error('Unavailable in offline preview'); };

export const runTransaction = () => { throw new Error('Unavailable in offline preview'); };
