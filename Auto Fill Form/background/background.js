/**
 * Smart Auto Form Filler — Background Service Worker
 * Handles messaging, session management, and coordination.
 * 
 * SESSION PERSISTENCE:
 *   Uses chrome.storage.session to survive service worker restarts.
 *   The user only needs to unlock ONCE per browser session.
 * 
 * DATA PERSISTENCE:
 *   All user data is AES-256-GCM encrypted and stored in chrome.storage.local.
 *   chrome.storage.local persists across browser restarts, laptop sleep, etc.
 */

/* ══════════════════════════════════════════
   FIREBASE CONFIGURATION
   ══════════════════════════════════════════ */
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyB04dtKa3OxlRFn-LxqbnurEq_lNVLhAgk", 
  databaseURL: "https://smartformfiller-92a33-default-rtdb.firebaseio.com" 
};

/* ══════════════════════════════════════════
   GEMINI AI CONFIGURATION (SECURE — only in background)
   ══════════════════════════════════════════ */
const GEMINI_CONFIG = {
  API_KEY: 'AIzaSyA7AWmJqYTxcpe5r9d4jjiIb_Sq74xvEJs',
  MODEL: 'models/gemini-2.5-flash',
  ENDPOINT: 'https://generativelanguage.googleapis.com/v1beta'
};

// Session state (in-memory, restored from chrome.storage.session on SW wake)
let isUnlocked = false;
let sessionPassword = null;
let autoLockTimer = null;
const AUTO_LOCK_MS = 30 * 60 * 1000; // 30 minutes (increased from 10)

/* ══════════════════════════════════════════
   SESSION PERSISTENCE via chrome.storage.session
   ══════════════════════════════════════════ */

/**
 * Save session state so it survives service worker restarts.
 * chrome.storage.session persists for the lifetime of the browser session.
 */
async function persistSession() {
  if (isUnlocked && sessionPassword) {
    // Encode password for session storage (base64 — not super secure, 
    // but chrome.storage.session is only accessible to this extension)
    const encoded = btoa(unescape(encodeURIComponent(sessionPassword)));
    await chrome.storage.session.set({
      _session: { unlocked: true, pw: encoded, ts: Date.now() }
    });
  } else {
    await chrome.storage.session.remove('_session');
  }
}

/**
 * Restore session state on service worker wake-up.
 * Called immediately on script load.
 */
async function restoreSession() {
  try {
    const result = await chrome.storage.session.get('_session');
    const session = result._session;
    if (session && session.unlocked && session.pw) {
      // Check if session is still fresh (within auto-lock window)
      const age = Date.now() - (session.ts || 0);
      if (age < AUTO_LOCK_MS) {
        sessionPassword = decodeURIComponent(escape(atob(session.pw)));
        isUnlocked = true;
        resetAutoLock();
        console.log('[AutoFill] Session restored from chrome.storage.session');
      } else {
        // Session expired
        await chrome.storage.session.remove('_session');
        console.log('[AutoFill] Session expired, requires re-authentication');
      }
    }
  } catch (e) {
    console.warn('[AutoFill] Session restore failed:', e);
  }
}

// Restore session immediately when service worker starts
restoreSession();

/* ── Keyboard Shortcuts ── */
chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'autofill_action') {
    console.log('[AutoFill] Keyboard shortcut triggered: filling form');
    // Attempt session restore before checking lock state
    if (!isUnlocked) await restoreSession();
    
    if (isUnlocked) {
      await fillActiveTab();
    } else {
      console.warn('[AutoFill] Cannot fill via shortcut: Extension is locked.');
    }
  }
});

/* ── Message Handler ── */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender).then(sendResponse).catch(err => {
    sendResponse({ error: err.message });
  });
  return true; // async response
});

async function handleMessage(message, sender) {
  // For most actions, try to restore session first if we're not unlocked
  if (!isUnlocked && !['UNLOCK', 'SETUP_PASSWORD', 'CHECK_LOCK', 'CLEAR_ALL'].includes(message.action)) {
    await restoreSession();
  }

  switch (message.action) {
    case 'UNLOCK':
      return handleUnlock(message.password);

    case 'LOCK':
      return handleLock();

    case 'CHECK_AUTH':
      if (!isUnlocked) await restoreSession();
      const tokens = await chrome.storage.local.get('firebaseTokens');
      const isAuthenticated = !!tokens.firebaseTokens;
      const userEmail = isAuthenticated ? tokens.firebaseTokens.email : '';
      return { isAuthenticated, isUnlocked, email: userEmail };

    case 'LOG_IN':
      return loginWithFirebase(message.email, message.password);

    case 'LOG_OUT':
      return handleLogOut();

    case 'SIGN_UP':
      return signupWithFirebase(message.email, message.password);

    case 'GET_DATA':
      if (!isUnlocked) return { error: 'LOCKED' };
      return getData();

    case 'SAVE_DATA':
      if (!isUnlocked) return { error: 'LOCKED' };
      return saveData(message.data);

    case 'SETUP_PASSWORD':
      return setupPassword(message.password);

    case 'CHANGE_PASSWORD':
      return changePassword(message.oldPassword, message.newPassword);

    case 'FILL_FORM':
      return fillActiveTab();

    case 'PREVIEW_FORM':
      return previewActiveTab();

    case 'GET_STATS':
      return getStats();

    case 'INCREMENT_STAT':
      return incrementStat(message.stat, message.value);

    case 'EXPORT_DATA':
      if (!isUnlocked) return { error: 'LOCKED' };
      return exportData();

    case 'IMPORT_DATA':
      if (!isUnlocked) return { error: 'LOCKED' };
      return importData(message.importedData);

    case 'CLEAR_ALL':
      return clearAll();

    case 'GET_DOCUMENTS':
      // Returns stored document data for file upload auto-fill
      return getDocuments();

    case 'GEMINI_MAP_FIELDS':
      return geminiMapFields(message.fields, message.dataKeys);

    case 'GEMINI_TRANSLATE':
      return geminiTranslate(message.data, message.targetLang, message.pageSample);

    default:
      return { error: 'UNKNOWN_ACTION' };
  }
}

/* ── Password Management ── */
async function hasPasswordSet() {
  const result = await chrome.storage.local.get('passwordHash');
  return !!result.passwordHash;
}

/* ── Firebase Auth & Sync ── */
async function signupWithFirebase(email, password) {
  try {
    const url = `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${FIREBASE_CONFIG.apiKey}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true })
    });
    const data = await res.json();
    if (data.error) return { error: data.error.message };

    const hash = await hashPasswordBg(password);
    await chrome.storage.local.set({ 
      passwordHash: hash,
      firebaseTokens: { email, idToken: data.idToken, localId: data.localId, refreshToken: data.refreshToken }
    });

    isUnlocked = true;
    sessionPassword = password;
    resetAutoLock();
    await persistSession();
    return { success: true };
  } catch(e) {
    return { error: e.message };
  }
}

async function loginWithFirebase(email, password) {
  try {
    const url = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FIREBASE_CONFIG.apiKey}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true })
    });
    const data = await res.json();
    if (data.error) return { error: data.error.message };

    const hash = await hashPasswordBg(password);
    await chrome.storage.local.set({ 
      passwordHash: hash,
      firebaseTokens: { email, idToken: data.idToken, localId: data.localId, refreshToken: data.refreshToken }
    });

    isUnlocked = true;
    sessionPassword = password;
    resetAutoLock();
    await persistSession();

    await pullFromFirebase(password);

    return { success: true };
  } catch(e) {
    return { error: e.message };
  }
}

async function syncToFirebase() {
  const tokens = await chrome.storage.local.get('firebaseTokens');
  if (!tokens.firebaseTokens || !sessionPassword) return;

  const localData = await chrome.storage.local.get('userData');
  if (!localData.userData) return;

  try {
    const { idToken, localId } = tokens.firebaseTokens;
    if (FIREBASE_CONFIG.databaseURL.includes('YOUR_FIREBASE')) return;
    
    const url = `${FIREBASE_CONFIG.databaseURL}/users/${localId}.json?auth=${idToken}`;
    await fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ encryptedData: localData.userData, lastUpdated: Date.now() })
    });
  } catch (e) {
    console.error('[AutoFill] Sync to Firebase failed', e);
  }
}

async function pullFromFirebase(password) {
  const tokens = await chrome.storage.local.get('firebaseTokens');
  if (!tokens.firebaseTokens) return;

  try {
    const { idToken, localId } = tokens.firebaseTokens;
    if (FIREBASE_CONFIG.databaseURL.includes('YOUR_FIREBASE')) return;

    const url = `${FIREBASE_CONFIG.databaseURL}/users/${localId}.json?auth=${idToken}`;
    const res = await fetch(url);
    const data = await res.json();
    
    if (data && data.encryptedData) {
      await chrome.storage.local.set({ userData: data.encryptedData });
    }
  } catch (e) {
    console.warn('[AutoFill] Pull from Firebase failed', e);
  }
}

async function handleUnlock(password) {
  const result = await chrome.storage.local.get('passwordHash');
  if (!result.passwordHash) return { error: 'NO_PASSWORD_SET' };

  const valid = await verifyPasswordBg(password, result.passwordHash);
  if (!valid) return { error: 'WRONG_PASSWORD' };

  isUnlocked = true;
  sessionPassword = password;
  resetAutoLock();
  await persistSession();

  return { success: true };
}

async function handleLock() {
  isUnlocked = false;
  sessionPassword = null;
  if (autoLockTimer) clearTimeout(autoLockTimer);
  await chrome.storage.session.remove('_session');
  return { success: true };
}

async function handleLogOut() {
  // Lock the session
  await handleLock();
  
  // Remove authentication tokens but keep the encrypted user data
  // so they can log back in later
  await chrome.storage.local.remove(['firebaseTokens', 'passwordHash']);
  
  return { success: true };
}

async function changePassword(oldPassword, newPassword) {
  const result = await chrome.storage.local.get('passwordHash');
  if (!result.passwordHash) return { error: 'NO_PASSWORD_SET' };

  const valid = await verifyPasswordBg(oldPassword, result.passwordHash);
  if (!valid) return { error: 'WRONG_PASSWORD' };

  // Re-encrypt data with new password
  const data = await getDecryptedData(oldPassword);
  const newHash = await hashPasswordBg(newPassword);

  if (data) {
    const encrypted = await encryptBg(JSON.stringify(data), newPassword);
    await chrome.storage.local.set({ userData: encrypted });
  }

  await chrome.storage.local.set({ passwordHash: newHash });
  sessionPassword = newPassword;
  await persistSession();

  return { success: true };
}

/* ── Data Management ── */
async function getData() {
  if (!sessionPassword) return { error: 'LOCKED' };
  const data = await getDecryptedData(sessionPassword);
  return { data: data || {} };
}

async function saveData(data) {
  if (!sessionPassword) return { error: 'LOCKED' };
  const encrypted = await encryptBg(JSON.stringify(data), sessionPassword);
  await chrome.storage.local.set({ userData: encrypted });

  // Update stats
  await incrementStat('lastSaved', Date.now());

  // Refresh session timestamp
  await persistSession();

  // Trigger sync!
  await syncToFirebase();

  return { success: true };
}

async function getDecryptedData(password) {
  const result = await chrome.storage.local.get('userData');
  if (!result.userData) return null;

  try {
    const plaintext = await decryptBg(result.userData, password);
    return JSON.parse(plaintext);
  } catch (e) {
    console.error('[AutoFill] Decryption failed:', e);
    return null;
  }
}

async function exportData() {
  const data = await getDecryptedData(sessionPassword);
  return { exportedData: data || {} };
}

async function importData(importedData) {
  if (!sessionPassword) return { error: 'LOCKED' };
  const encrypted = await encryptBg(JSON.stringify(importedData), sessionPassword);
  await chrome.storage.local.set({ userData: encrypted });
  return { success: true };
}

async function clearAll() {
  await chrome.storage.local.clear();
  await chrome.storage.session.clear();
  isUnlocked = false;
  sessionPassword = null;
  return { success: true };
}

/* ── Document Retrieval (for file upload auto-fill) ── */
async function getDocuments() {
  try {
    const allData = await chrome.storage.local.get(null);
    const docMeta = allData['doc_meta'] || {};
    const documents = {};

    for (const [key, meta] of Object.entries(docMeta)) {
      // Reassemble chunks
      let dataUrl = '';
      for (let c = 0; c < meta.chunks; c++) {
        const chunkKey = `doc_chunk_${key}_${c}`;
        const chunk = allData[chunkKey];
        if (chunk) {
          dataUrl += chunk;
        }
      }

      if (dataUrl) {
        documents[key] = {
          name: meta.name,
          size: meta.size,
          type: meta.type,
          dataUrl: dataUrl
        };
      }
    }

    return { documents };
  } catch (e) {
    console.error('[AutoFill] Document retrieval failed:', e);
    return { documents: {} };
  }
}

/* ── Form Filling ── */
async function fillActiveTab() {
  if (!isUnlocked) return { error: 'LOCKED' };

  const data = await getDecryptedData(sessionPassword);
  if (!data) return { error: 'NO_DATA' };

  // NOTE: Documents are NOT sent in the message — they can be very large (MB of base64).
  // The content script fetches them directly from chrome.storage.local instead.

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return { error: 'NO_TAB' };

  try {
    const response = await chrome.tabs.sendMessage(tab.id, {
      action: 'CONTENT_FILL',
      data: data
    });
    
    // Update stats
    await incrementStat('formsFilled', 1);
    await incrementStat('lastFilled', Date.now());
    if (response && response.fieldsFilled) {
      await incrementStat('fieldsFilled', response.fieldsFilled);
    }

    return response;
  } catch (e) {
    return { error: 'CONTENT_SCRIPT_ERROR', details: e.message };
  }
}

async function previewActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return { error: 'NO_TAB' };

  try {
    return await chrome.tabs.sendMessage(tab.id, { action: 'CONTENT_PREVIEW' });
  } catch (e) {
    return { error: 'CONTENT_SCRIPT_ERROR', details: e.message };
  }
}

/* ── Stats ── */
async function getStats() {
  const result = await chrome.storage.local.get('stats');
  return { stats: result.stats || { formsFilled: 0, fieldsFilled: 0 } };
}

async function incrementStat(stat, value) {
  const result = await chrome.storage.local.get('stats');
  const stats = result.stats || { formsFilled: 0, fieldsFilled: 0 };

  if (stat === 'formsFilled' || stat === 'fieldsFilled') {
    stats[stat] = (stats[stat] || 0) + value;
  } else {
    stats[stat] = value;
  }

  await chrome.storage.local.set({ stats });
  return { stats };
}

/* ── Auto Lock ── */
function resetAutoLock() {
  if (autoLockTimer) clearTimeout(autoLockTimer);
  autoLockTimer = setTimeout(async () => {
    isUnlocked = false;
    sessionPassword = null;
    await chrome.storage.session.remove('_session');
    console.log('[AutoFill] Auto-locked after inactivity');
  }, AUTO_LOCK_MS);
}

/* ── Inline Crypto (Service Worker can't import scripts traditionally) ── */

const SALT_LENGTH = 16;
const IV_LENGTH = 12;
const PBKDF2_ITERATIONS = 600000;

async function deriveKeyBg(password, salt) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptBg(plaintext, password) {
  const enc = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const key = await deriveKeyBg(password, salt);
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(plaintext));
  return {
    salt: ab2b64(salt), iv: ab2b64(iv), ciphertext: ab2b64(new Uint8Array(encrypted))
  };
}

async function decryptBg(encData, password) {
  const salt = b642ab(encData.salt);
  const iv = b642ab(encData.iv);
  const ct = b642ab(encData.ciphertext);
  const key = await deriveKeyBg(password, salt);
  const dec = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
  return new TextDecoder().decode(dec);
}

async function hashPasswordBg(password) {
  const enc = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
  const km = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    km, 256
  );
  return { salt: ab2b64(salt), hash: ab2b64(new Uint8Array(bits)) };
}

async function verifyPasswordBg(password, stored) {
  const enc = new TextEncoder();
  const salt = b642ab(stored.salt);
  const km = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    km, 256
  );
  return ab2b64(new Uint8Array(bits)) === stored.hash;
}

function ab2b64(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let b = ''; for (let i = 0; i < bytes.length; i++) b += String.fromCharCode(bytes[i]);
  return btoa(b);
}

function b642ab(b64) {
  const b = atob(b64);
  const u = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return u;
}

/* ══════════════════════════════════════════
   GEMINI AI PROXY HANDLERS
   Content script sends field data here; we call the API
   and return results. The API key NEVER leaves background.js.
   ══════════════════════════════════════════ */

/**
 * Map form field labels to user data keys using Gemini AI.
 * Called by content script for fields that rule-based matching couldn't resolve.
 * @param {Array} fields - Array of {index, label, name, id, type, placeholder}
 * @param {Array} dataKeys - All available user data keys
 * @returns {Array} Array of {index, key} mappings
 */
async function geminiMapFields(fields, dataKeys) {
  if (!fields || fields.length === 0) return { results: [] };

  const fieldDescriptions = fields.map((f, i) =>
    `${i + 1}. Label: "${f.label}" | name="${f.name}" | id="${f.id}" | type="${f.type}" | placeholder="${f.placeholder}"`
  ).join('\n');

  const prompt = `You are a form field mapper for an autofill extension. Given form field descriptions, map each to the BEST matching key from this list:

Available keys: ${dataKeys.join(', ')}

Form fields to map:
${fieldDescriptions}

Semantic mapping rules:
- "Guardian Name", "Parent Name", "S/O", "D/O", "Son of", "Daughter of", "Care of", "C/O" → fatherName
- "Surname", "Family Name" → lastName
- "Contact No", "Contact Number", "Mobile" → phone
- "SSC", "Matric", "10th Marks/Percentage" → tenthPercent
- "HSC", "Intermediate", "12th Marks/Percentage" → twelfthPercent
- "Institute", "School", "College" → collegeName
- "Programme", "Course" → degree
- If a field clearly does NOT match any key, respond with "NONE"
- Respond ONLY with a JSON array of objects: [{"index": 1, "key": "fieldKey"}]
- No explanation, no markdown fencing, just the raw JSON array.`;

  try {
    const url = `${GEMINI_CONFIG.ENDPOINT}/${GEMINI_CONFIG.MODEL}:generateContent?key=${GEMINI_CONFIG.API_KEY}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 500
        }
      })
    });

    if (!response.ok) {
      console.warn('[AutoFill BG] Gemini API error:', response.status);
      return { results: [], error: `API_ERROR_${response.status}` };
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';

    // Parse JSON from response — strip markdown fencing if present
    const jsonStr = text.replace(/```json\s*/gi, '').replace(/```\s*/gi, '').trim();
    const parsed = JSON.parse(jsonStr);

    const results = [];
    for (const item of parsed) {
      if (item.key && item.key !== 'NONE' && dataKeys.includes(item.key)) {
        results.push({ index: item.index, key: item.key });
      }
    }

    console.log(`[AutoFill BG] Gemini mapped ${results.length}/${fields.length} fields`);
    return { results };

  } catch (e) {
    console.warn('[AutoFill BG] Gemini mapping failed:', e.message);
    return { results: [], error: e.message };
  }
}

/**
 * Translate user profile data to a target language using Gemini AI.
 * @param {Object} data - Key-value pairs of user profile data
 * @param {string} targetLang - Target language code or description
 * @param {string} pageSample - Sample of page text for language detection
 * @returns {Object} Translated data (merged with original)
 */
async function geminiTranslate(data, targetLang, pageSample) {
  if (!data || Object.keys(data).length === 0) return { translated: {} };

  const toTranslate = {};
  for (const [key, value] of Object.entries(data)) {
    if (typeof value === 'string' && value.trim() !== '') {
      toTranslate[key] = value;
    }
  }
  if (Object.keys(toTranslate).length === 0) return { translated: {} };

  const langDesc = targetLang || `the non-English language prominently used in this text: ${(pageSample || '').substring(0, 300)}`;

  const sysPrompt = `You are a data translation assistant for a form autofill Chrome extension. Translate the values of the JSON object to ${langDesc}. ONLY translate names, physical addresses, cities, occupations, and states. DO NOT translate emails, phone numbers, numeric IDs (like Aadhaar/PAN/SSN), passwords, usernames, or URLs. Keep those exactly as they are. Return ONLY valid minified JSON without markdown formatting.`;

  try {
    const url = `${GEMINI_CONFIG.ENDPOINT}/${GEMINI_CONFIG.MODEL}:generateContent?key=${GEMINI_CONFIG.API_KEY}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: sysPrompt }] },
        contents: [{ role: 'user', parts: [{ text: JSON.stringify(toTranslate) }] }],
        generationConfig: { temperature: 0.1 }
      })
    });

    if (!response.ok) {
      console.warn('[AutoFill BG] Translation API error:', response.status);
      return { translated: {}, error: `API_ERROR_${response.status}` };
    }

    const result = await response.json();
    let text = result.candidates?.[0]?.content?.parts?.[0]?.text || '';
    text = text.replace(/```json/gi, '').replace(/```/g, '').trim();

    const translated = JSON.parse(text);
    console.log('[AutoFill BG] Translation complete for', Object.keys(translated).length, 'fields');
    return { translated };

  } catch (e) {
    console.warn('[AutoFill BG] Translation failed:', e.message);
    return { translated: {}, error: e.message };
  }
}

/* ── Install Handler ── */
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.storage.local.set({
      stats: { formsFilled: 0, fieldsFilled: 0 },
      installedAt: Date.now()
    });
  }
});
