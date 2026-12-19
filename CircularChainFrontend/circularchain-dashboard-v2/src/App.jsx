import { useEffect, useState } from 'react';
import { Spinner, Text, VStack, useToast } from '@chakra-ui/react';
import { onAuthStateChanged, signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from './firebaseconfig';
import { LogoMark } from './components/Brand';
import Landing from './views/Landing';
import Dashboard from './Dashboard';
import PassportPage from './views/PassportPage';

const SIGN_IN_ERRORS = {
  'auth/popup-closed-by-user': null, // user cancelled: no error toast
  'auth/cancelled-popup-request': null,
  'auth/popup-blocked': 'Your browser blocked the sign-in pop-up. Allow pop-ups for this site and try again.',
  'auth/unauthorized-domain': 'This domain is not authorised for sign-in in Firebase. Add it under Authentication › Settings › Authorised domains.',
  'auth/network-request-failed': 'Network error. Check your connection and try again.',
};

function LoginScreen() {
  const toast = useToast();
  const [isSigningIn, setIsSigningIn] = useState(false);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      toast({ title: 'Signed in', status: 'success', duration: 3000, isClosable: true });
    } catch (error) {
      const message = error.code in SIGN_IN_ERRORS ? SIGN_IN_ERRORS[error.code] : error.message;
      if (message) toast({ title: 'Sign-in failed', description: message, status: 'error', duration: 6000, isClosable: true });
    } finally {
      setIsSigningIn(false);
    }
  };

  return <Landing onSignIn={handleSignIn} isSigningIn={isSigningIn} />;
}

function getPassportId() {
  const id = new URLSearchParams(window.location.search).get('passport');
  return id && id.trim() ? id.trim() : null;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [passportId] = useState(getPassportId);

  useEffect(() => onAuthStateChanged(auth, (currentUser) => {
    setUser(currentUser);
    setLoading(false);
  }), []);

  if (passportId) return <PassportPage passportId={passportId} />;

  if (loading) {
    return (
      <VStack minH="100vh" justify="center" spacing={5}>
        <LogoMark size={64} />
        <Spinner size="lg" color="blue.500" thickness="3px" />
        <Text color="gray.500">Loading CircularChain…</Text>
      </VStack>
    );
  }

  if (!user) return <LoginScreen />;

  // key: remount (and reset all state) when a different account signs in.
  return <Dashboard key={user.uid} user={user} />;
}
