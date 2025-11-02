import {initializeApp} from 'firebase/app';
import {getAuth, GoogleAuthProvider, GithubAuthProvider} from    'firebase/auth';
import { getAnalytics } from "firebase/analytics"
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyCfMLY0eokmqhDDcrFEDc12eC8G4ux801E",
  authDomain: "agent-c4837.firebaseapp.com",
  projectId: "agent-c4837",
  storageBucket: "agent-c4837.firebasestorage.app",
  messagingSenderId: "202683163155",
  appId: "1:202683163155:web:a2b57e9da567b5c1dbd5e6",
  measurementId: "G-FNY20QJTLF"
};

const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const googleProvider = new GoogleAuthProvider();
const githubProvider = new GithubAuthProvider();

export { googleProvider, githubProvider };
export const auth = getAuth(app);
export const db = getFirestore(app);