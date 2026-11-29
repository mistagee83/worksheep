// Client configuration. Web config values are not secrets (Security Rules protect the data).
// Project values come from the Hub: D:\dev\Edtechhub\shared\firebase-config.js. Never invent or
// leave out a field. Worksheep uses Firestore, Auth, Functions and Storage (no Realtime Database).
export const firebaseConfig = {
  apiKey: 'AIzaSyDfK-2VYD8bU2lK4JfKbCQGx-foswmIlq8',
  authDomain: 'mrashub.firebaseapp.com',
  projectId: 'mrashub',
  storageBucket: 'mrashub.firebasestorage.app',
  messagingSenderId: '870232062269',
  appId: '1:870232062269:web:98518a83cdc00d17b7ed54',
};

export const FUNCTIONS_REGION = 'europe-west1';

// Public address for edition links and QR codes. Local development keeps its own origin.
export const PUBLIC_BASE_URL = 'https://worksheep.mrandrewshub.com';

// The Hub's account page, where credits and the Hub pass are bought.
export const HUB_ACCOUNT_URL = 'https://mrandrewshub.com/account';
// The Hub's price list: the Hub pass (the mistake analysis needs it, SPEC 9).
export const HUB_PRICING_URL = 'https://mrandrewshub.com/pricing';

export function publicBaseUrl() {
  const host = location.hostname;
  if (host === 'localhost' || host === '127.0.0.1') return location.origin;
  return PUBLIC_BASE_URL;
}

// The Meta Pixel id: the Hub's (Hub shared/config.js pixelId). Null until the Hub has one: no banner, no tracking.
export const PIXEL_ID = null;
