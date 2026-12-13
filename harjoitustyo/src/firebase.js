import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: "AIzaSyCfHvEpNpYMDi_Azw75cGmcscOlqBBOZr0",
  authDomain: "pilvi-vite-f76f5.firebaseapp.com",
  projectId: "pilvi-vite-f76f5",
  storageBucket: "pilvi-vite-f76f5.firebasestorage.app",
  messagingSenderId: "1041407257061",
  appId: "1:1041407257061:web:abbe8c0d6a274af66ca70c"
};

const app = initializeApp(firebaseConfig)

export const auth = getAuth(app)
export const db = getFirestore(app)