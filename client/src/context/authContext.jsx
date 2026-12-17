import { useEffect, useState } from "react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  sendPasswordResetEmail,
  updateProfile,
} from "firebase/auth";
import { auth } from "../firebase/conectionFirebase";

import { authContext } from "./useAuth";

// La verificación del rostro dura lo que dure la pestaña abierta
const FACE_KEY = "banpapaya:rostro-verificado";

function readFaceVerification() {
  try {
    return JSON.parse(sessionStorage.getItem(FACE_KEY));
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // { uid, at }: quién verificó su rostro y a qué hora
  const [faceVerification, setFaceVerification] = useState(readFaceVerification);

  // Entrar con contraseña o con Google no basta: la cuenta se abre cuando el rostro coincide
  const faceVerified = Boolean(user && faceVerification?.uid === user.uid);

  const signup = async (email, password, name) => {
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(credential.user, { displayName: name.trim() });
    return credential;
  };

  const login = (email, password) => signInWithEmailAndPassword(auth, email, password);

  const loginWithGoogle = () => signInWithPopup(auth, new GoogleAuthProvider());

  const markFaceVerified = () => {
    const verification = { uid: auth.currentUser.uid, at: Date.now() };
    sessionStorage.setItem(FACE_KEY, JSON.stringify(verification));
    setFaceVerification(verification);
  };

  const logout = async () => {
    sessionStorage.removeItem(FACE_KEY);
    setFaceVerification(null);
    await signOut(auth);
  };

  const resetPassword = (email) => sendPasswordResetEmail(auth, email);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  return (
    <authContext.Provider
      value={{
        user,
        loading,
        faceVerified,
        faceVerifiedAt: faceVerified ? faceVerification.at : null,
        signup,
        login,
        loginWithGoogle,
        markFaceVerified,
        logout,
        resetPassword,
      }}
    >
      {children}
    </authContext.Provider>
  );
}
