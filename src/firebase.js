// Updated firebase.js – FIXED AUTH + removed analytics for local dev

import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCuMFqURsdcwwh4kSvy9jvd74i11pm_wQQ",
  authDomain: "sns-commission-system.firebaseapp.com",
  projectId: "sns-commission-system",
  storageBucket: "sns-commission-system.firebasestorage.app",
  messagingSenderId: "726055229936",
  appId: "1:726055229936:web:ba63ef25119c3bf8702535"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Auth & Firestore services
export const auth = getAuth(app);
export const db = getFirestore(app);

export default app;


