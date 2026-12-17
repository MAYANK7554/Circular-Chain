import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { View, Text } from 'react-native';
import { auth } from '../firebaseConfig';
import {
  onAuthStateChanged,
  User,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  sendEmailVerification,
  sendPasswordResetEmail,
} from 'firebase/auth';

// Define the shape of the data and functions in our context
interface AuthContextType {
  user: User | null;
  loading: boolean;
  signUp: (email: string, password: string) => Promise<any>;
  signIn: (email: string, password: string) => Promise<any>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
}

// Create the context, initializing it with null.
// This is a more robust pattern for TypeScript.
const AuthContext = createContext<AuthContextType | null>(null);

// The AuthProvider component that will wrap our app
export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // The API only accepts verified email addresses, so an unverified account
    // counts as signed out here; otherwise the app would open screens that
    // cannot load anything.
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser && currentUser.emailVerified ? currentUser : null);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  // Screens show their own progress, so these do not touch `loading`: switching
  // it would unmount the whole app and wipe whatever the user typed.
  const signUp = async (email: string, password: string) => {
    const result = await createUserWithEmailAndPassword(auth, email, password);
    await sendEmailVerification(result.user);
    // Sign in properly once the address is verified.
    await firebaseSignOut(auth);
    return result;
  };

  const signIn = async (email: string, password: string) => {
    const result = await signInWithEmailAndPassword(auth, email, password);
    if (!result.user.emailVerified) {
      await sendEmailVerification(result.user).catch(() => {});
      await firebaseSignOut(auth);
      throw new Error('Please verify your email address first. We sent you a new verification link.');
    }
    return result;
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email);
  };

  // The value that will be available to all children components
  const value = {
    user,
    loading,
    signUp,
    signIn,
    signOut,
    resetPassword,
  };

  return (
    <AuthContext.Provider value={value}>
      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <Text>Loading...</Text>
        </View>
      ) : (
        children
      )}
    </AuthContext.Provider>
  );
};

// A custom hook to easily access the auth context in other components
export const useAuth = () => {
  const context = useContext(AuthContext);
  
  // This check is now crucial. It ensures we don't try to use the context
  // outside of the provider where its value would be null.
  if (context === null) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
