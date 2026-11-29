/**
 * Firebase web settings for the shared database (accounts, friends, flags, halls, gifts).
 *
 * These values are NOT secrets: Firebase web settings are designed to be shipped
 * inside the website. Data is protected by the rules in /firestore.rules.
 *
 * While apiKey / projectId are empty, the app runs in local-only mode.
 */
export const FIREBASE_CONFIG = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
};

/** The only account allowed to issue flags (hashtags). Signs in with Google. */
export const ADMIN_EMAIL = 'qurankpis@gmail.com';
