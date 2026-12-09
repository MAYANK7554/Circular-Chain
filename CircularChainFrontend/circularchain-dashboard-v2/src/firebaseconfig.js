import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, GoogleAuthProvider } from 'firebase/auth';

// Firebase web config identifies the project; it is not a secret (access is
// controlled by Firebase Auth authorized domains and server-side token checks).
// Values can be overridden per environment with VITE_FIREBASE_* variables.
const env = import.meta.env;
const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || 'AIzaSyDru0dQm5hogUv2iSMYIkzxHE8Vxa3rElw',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || 'circular-chain-6769e.firebaseapp.com',
  projectId: env.VITE_FIREBASE_PROJECT_ID || 'circular-chain-6769e',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || 'circular-chain-6769e.firebasestorage.app',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '769436740555',
  appId: env.VITE_FIREBASE_APP_ID || '1:769436740555:web:88f537a12476fdb881a44e',
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);

// Local end-to-end testing only: point at the Firebase Auth emulator.
if (env.VITE_FIREBASE_AUTH_EMULATOR_HOST) {
  connectAuthEmulator(auth, `http://${env.VITE_FIREBASE_AUTH_EMULATOR_HOST}`, { disableWarnings: true });
}

export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('email');
googleProvider.addScope('profile');
googleProvider.setCustomParameters({ prompt: 'select_account' });

export default app;
