import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';

// Firebase web config for the circular-chain-6769e project (public by design).
const firebaseConfig = {
  apiKey: 'AIzaSyDru0dQm5hogUv2iSMYIkzxHE8Vxa3rElw',
  authDomain: 'circular-chain-6769e.firebaseapp.com',
  projectId: 'circular-chain-6769e',
  storageBucket: 'circular-chain-6769e.firebasestorage.app',
  messagingSenderId: '769436740555',
  appId: '1:769436740555:web:88f537a12476fdb881a44e',
  measurementId: 'G-M66Y37GTBV',
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);

// Local development and tests: point at the Firebase Auth emulator, e.g. 127.0.0.1:9099.
const emulatorHost = process.env.EXPO_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST;
if (emulatorHost) {
  connectAuthEmulator(auth, `http://${emulatorHost}`, { disableWarnings: true });
}
