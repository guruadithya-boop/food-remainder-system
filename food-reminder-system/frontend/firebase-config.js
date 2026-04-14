// Firebase Configuration
const firebaseConfig = {
    apiKey: "AIzaSyDwWvOru9C1gMFbvabKxbi_mKcO2Dt3haE",
    authDomain: "food-remainder-system.firebaseapp.com",
    projectId: "food-remainder-system",
    storageBucket: "food-remainder-system.firebasestorage.app",
    messagingSenderId: "1062297026295",
    appId: "1:1062297026295:web:602fa45186915290931df2"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

// User ID - Replace with actual user authentication
const USER_ID = 'demo-user-001';

console.log('✅ Firebase initialized successfully');