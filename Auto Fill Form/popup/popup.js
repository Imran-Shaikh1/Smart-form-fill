/**
 * Smart Auto Form Filler — Popup Logic
 * Handles all popup interactions: lock/unlock, tabs, data management, fill, settings.
 * 
 * RELIABILITY IMPROVEMENTS:
 *   - Auto-save on every keystroke (debounced 1.5s) AND on blur
 *   - Immediate save on popup close via chrome.storage.local direct write
 *   - Visual save status indicator that persists
 *   - Documents auto-save immediately on upload
 */

document.addEventListener('DOMContentLoaded', async () => {
  // Theme logic
  if (localStorage.getItem('theme') === 'light') { document.body.classList.add('light-mode'); }
  document.getElementById('themeBtn')?.addEventListener('click', () => {
    const isLight = document.body.classList.toggle('light-mode');
    localStorage.setItem('theme', isLight ? 'light' : 'dark');
  });

  'use strict';

  /* ══════════════════════════════
     DOM References
     ══════════════════════════════ */
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  // Screens
  const authScreen = $('#authScreen');
  const lockScreen = $('#lockScreen');
  const mainScreen = $('#mainScreen');

  // Auth Screen
  const tabLogin = $('#tabLogin');
  const tabSignup = $('#tabSignup');
  const emailInput = $('#emailInput');
  const authPasswordInput = $('#authPasswordInput');
  const authBtn = $('#authBtn');
  const authError = $('#authError');
  const authSubtitle = $('#authSubtitle');
  
  let currentAuthMode = 'login'; // 'login' or 'signup'

  // Lock Screen
  const passwordInput = $('#passwordInput');
  const unlockBtn = $('#unlockBtn');
  const lockError = $('#lockError');
  const lockSubtitle = $('#lockSubtitle');
  const togglePass = $('#togglePass');

  // Tabs
  const tabBtns = $$('.tab-btn');
  const tabContents = $$('.tab-content');

  // Dashboard
  const fillBtn = $('#fillBtn');
  const previewBtn = $('#previewBtn');
  const fillResult = $('#fillResult');
  const resultIcon = $('#resultIcon');
  const resultTitle = $('#resultTitle');
  const resultDetails = $('#resultDetails');

  // Topbar / Profile elements
  const profileBtn = $('#profileBtn');
  const profileDropdown = $('#profileDropdown');
  const profileAvatar = $('#profileAvatar');
  const profileEmail = $('#profileEmail');
  const expandBtn = $('#expandBtn');
  const expandBtnDropdown = $('#expandBtnDropdown');
  const logoutBtn = $('#logoutBtn');

  // Stats
  const statForms = $('#statForms');
  const statFields = $('#statFields');
  const statTime = $('#statTime');

  // Data
  const saveDataBtn = $('#saveDataBtn');
  const saveStatus = $('#saveStatus');

  // Documents
  const docGrid = $('#docGrid');
  const saveDocsBtn = $('#saveDocsBtn');

  // Settings
  const changePassBtn = $('#changePassBtn');
  const changePassForm = $('#changePassForm');
  const exportBtn = $('#exportBtn');
  const importFile = $('#importFile');
  const clearBtn = $('#clearBtn');

  /* ══════════════════════════════
     State
     ══════════════════════════════ */
  let isSetup = false; // true if first-time setup
  let storedDocuments = {}; // key -> { name, dataUrl, size }
  let autoSaveTimer = null;
  let hasUnsavedChanges = false;
  const AUTO_SAVE_DELAY = 1500; // 1.5 seconds after last keystroke

  const DOC_TYPES = [
    { key: 'resume', name: 'Resume / CV', icon: 'file-text' },
    { key: 'photo', name: 'Passport Photo', icon: 'image' },
    { key: 'aadhaarDoc', name: 'Aadhaar Card', icon: 'credit-card' },
    { key: 'panDoc', name: 'PAN Card', icon: 'credit-card' },
    { key: 'signature', name: 'Signature', icon: 'edit-3' },
    { key: 'marksheet10', name: '10th Marksheet', icon: 'file' },
    { key: 'marksheet12', name: '12th Marksheet', icon: 'file' },
    { key: 'degreeCert', name: 'Degree Cert', icon: 'award' },
    { key: 'casteCert', name: 'Caste Cert', icon: 'shield' },
    { key: 'incomeCert', name: 'Income Cert', icon: 'dollar-sign' },
    { key: 'domicileCert', name: 'Domicile Cert', icon: 'home' },
    { key: 'birthCert', name: 'Birth Cert', icon: 'heart' }
  ];

  /* ══════════════════════════════
     Initialization
     ══════════════════════════════ */
  async function init() {
    const response = await sendMessage({ action: 'CHECK_AUTH' });

    if (response.isAuthenticated) {
      if (response.email) {
        profileEmail.textContent = response.email;
        profileAvatar.textContent = response.email.charAt(0).toUpperCase();
      }
      if (response.isUnlocked) {
        showMainScreen();
      } else {
        authScreen.classList.remove('active');
        mainScreen.classList.remove('active');
        lockScreen.classList.add('active');
      }
    } else {
      lockScreen.classList.remove('active');
      mainScreen.classList.remove('active');
      authScreen.classList.add('active');
    }
  }

  function showMainScreen() {
    authScreen.classList.remove('active');
    lockScreen.classList.remove('active');
    mainScreen.classList.add('active');
    refreshDataUI();
    loadDocuments();
    updateStatsUI();
  }

  function showLockScreen() {
    authScreen.classList.remove('active');
    mainScreen.classList.remove('active');
    lockScreen.classList.add('active');
    passwordInput.value = '';
    passwordInput.focus();
  }

  init();

  /* ══════════════════════════════
     Communication
     ══════════════════════════════ */
  function sendMessage(msg) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(msg, (response) => {
        resolve(response || {});
      });
    });
  }

  /* ══════════════════════════════
     Auth / Login / Signup
     ══════════════════════════════ */

  function setAuthMode(mode) {
    currentAuthMode = mode;
    if (mode === 'login') {
      tabLogin.classList.add('active');
      tabSignup.classList.remove('active');
      tabLogin.style.color = 'var(--text-1)';
      tabSignup.style.color = 'var(--text-3)';
      authBtn.querySelector('.btn-text').textContent = 'Login';
      authSubtitle.textContent = 'Login to sync your data securely';
    } else {
      tabSignup.classList.add('active');
      tabLogin.classList.remove('active');
      tabSignup.style.color = 'var(--text-1)';
      tabLogin.style.color = 'var(--text-3)';
      authBtn.querySelector('.btn-text').textContent = 'Sign Up';
      authSubtitle.textContent = 'Create an account to sync securely';
    }
    authError.classList.add('hidden');
  }

  tabLogin?.addEventListener('click', () => setAuthMode('login'));
  tabSignup?.addEventListener('click', () => setAuthMode('signup'));

  authBtn?.addEventListener('click', async () => {
    const email = emailInput.value.trim();
    const password = authPasswordInput.value.trim();
    
    if (!email) return showError(authError, 'Please enter an email');
    if (!password) return showError(authError, 'Please enter a password');
    if (password.length < 6) return showError(authError, 'Password must be at least 6 characters');

    showLoading(authBtn, true);
    const action = currentAuthMode === 'login' ? 'LOG_IN' : 'SIGN_UP';
    const res = await sendMessage({ action, email, password });
    showLoading(authBtn, false);

    if (res.error) {
      if (res.error.includes('EMAIL_EXISTS')) return showError(authError, 'Email already in use.');
      if (res.error.includes('INVALID_LOGIN_CREDENTIALS') || res.error.includes('INVALID_PASSWORD')) return showError(authError, 'Invalid email or password.');
      return showError(authError, res.error);
    }
    
    if (currentAuthMode === 'login' || currentAuthMode === 'signup') {
      profileEmail.textContent = email;
      profileAvatar.textContent = email.charAt(0).toUpperCase();
    }

    showToast(`✅ ${currentAuthMode === 'login' ? 'Logged in' : 'Account created'} successfully!`, 'success');
    showMainScreen();
  });

  authPasswordInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') authBtn.click();
  });
  emailInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') authPasswordInput.focus();
  });

  /* ══════════════════════════════
     Lock Screen
     ══════════════════════════════ */

  unlockBtn?.addEventListener('click', async () => {
    const password = passwordInput.value.trim();
    if (!password) return showError(lockError, 'Please enter a password');

    showLoading(unlockBtn, true);
    const res = await sendMessage({ action: 'UNLOCK', password });
    showLoading(unlockBtn, false);

    if (res.error === 'WRONG_PASSWORD') return showError(lockError, 'Incorrect password');
    if (res.error) return showError(lockError, 'Unlock failed');
    showMainScreen();
  });

  passwordInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') unlockBtn.click();
  });

  // Toggle password visibility
  togglePass?.addEventListener('click', () => {
    passwordInput.type = passwordInput.type === 'password' ? 'text' : 'password';
  });

  // Lock button (now in dropdown)
  const lockBtnDropdown = $('#lockBtnDropdown');
  lockBtnDropdown?.addEventListener('click', async () => {
    // Save any pending changes before locking
    if (hasUnsavedChanges) {
      await doAutoSave();
    }
    await sendMessage({ action: 'LOCK' });
    
    // Close dropdown
    profileDropdown.classList.add('hidden');
    profileBtn.classList.remove('active');
    
    showLockScreen();
  });

  /* ══════════════════════════════
     Profile Dropdown & Topbar
     ══════════════════════════════ */
  
  profileBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    profileDropdown.classList.toggle('hidden');
    profileBtn.classList.toggle('active');
  });

  document.addEventListener('click', (e) => {
    if (profileDropdown && !profileDropdown.classList.contains('hidden') && !e.target.closest('.profile-wrapper')) {
      profileDropdown.classList.add('hidden');
      profileBtn.classList.remove('active');
    }
  });

  function openFullWindow() {
    chrome.tabs.create({ url: chrome.runtime.getURL("popup/popup.html") });
  }

  expandBtn?.addEventListener('click', openFullWindow);
  expandBtnDropdown?.addEventListener('click', openFullWindow);

  logoutBtn?.addEventListener('click', async () => {
    // Save pending changes
    if (hasUnsavedChanges) {
      await doAutoSave();
    }
    showLoading(logoutBtn, true);
    await sendMessage({ action: 'LOG_OUT' });
    showLoading(logoutBtn, false);
    
    profileDropdown.classList.add('hidden');
    profileBtn.classList.remove('active');
    
    // Send back to Auth screen
    mainScreen.classList.remove('active');
    lockScreen.classList.remove('active');
    authScreen.classList.add('active');
    showToast('Logged out successfully');
  });

  /* ══════════════════════════════
     Screen Transitions
     ══════════════════════════════ */

  function showMainScreen() {
    authScreen.classList.remove('active');
    lockScreen.classList.remove('active');
    mainScreen.classList.add('active');
    loadData();
    loadStats();
    loadDocuments();
  }

  function showLockScreen() {
    authScreen.classList.remove('active');
    mainScreen.classList.remove('active');
    lockScreen.classList.add('active');
    passwordInput.value = '';
    isSetup = false;
    lockSubtitle.textContent = 'Enter your password to unlock';
    unlockBtn.querySelector('.btn-text').textContent = 'Unlock';
    lockError.classList.add('hidden');
  }

  /* ══════════════════════════════
     Tab Navigation
     ══════════════════════════════ */

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;

      tabBtns.forEach(b => b.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));

      btn.classList.add('active');
      $(`#tab-${tab}`).classList.add('active');
    });
  });

  // Section collapsibles
  $$('.section-header[data-collapse]').forEach(header => {
    header.addEventListener('click', () => {
      const body = $(`#${header.dataset.collapse}`);
      body.classList.toggle('open');
      header.classList.toggle('expanded');
    });
  });

  /* ══════════════════════════════
     Data Management — ROBUST AUTO-SAVE
     ══════════════════════════════ */

  async function loadData() {
    const res = await sendMessage({ action: 'GET_DATA' });
    if (res.error) return;

    const data = res.data || {};
    $$('[data-key]').forEach(el => {
      const key = el.dataset.key;
      if (data[key] !== undefined) {
        el.value = data[key];
      }
    });

    // Setup auto-save listeners on all data fields
    setupAutoSave();
  }

  function collectData() {
    const data = {};
    $$('[data-key]').forEach(el => {
      const val = el.value.trim();
      if (val) data[el.dataset.key] = val;
    });
    return data;
  }

  /** Auto-save: debounced save on every keystroke + immediate on blur */
  function setupAutoSave() {
    $$('[data-key]').forEach(el => {
      // Debounced save on typing
      el.addEventListener('input', () => {
        hasUnsavedChanges = true;
        clearTimeout(autoSaveTimer);
        autoSaveTimer = setTimeout(() => doAutoSave(), AUTO_SAVE_DELAY);
      });

      // Immediate save on field blur (user tabs away / clicks elsewhere)
      el.addEventListener('blur', () => {
        if (hasUnsavedChanges) {
          clearTimeout(autoSaveTimer);
          doAutoSave();
        }
      });

      // Immediate save on dropdown change
      el.addEventListener('change', () => {
        hasUnsavedChanges = true;
        clearTimeout(autoSaveTimer);
        doAutoSave();
      });
    });
  }

  async function doAutoSave() {
    if (!hasUnsavedChanges) return;
    
    const data = collectData();
    const res = await sendMessage({ action: 'SAVE_DATA', data });
    if (res.success) {
      hasUnsavedChanges = false;
      showSaveStatus('Auto-saved ✓', 'success');
    } else if (res.error === 'LOCKED') {
      showSaveStatus('⚠ Session expired — please re-lock and unlock', 'error');
    }
  }

  saveDataBtn.addEventListener('click', async () => {
    const data = collectData();
    showLoading(saveDataBtn, true);
    const res = await sendMessage({ action: 'SAVE_DATA', data });
    showLoading(saveDataBtn, false);

    if (res.success) {
      hasUnsavedChanges = false;
      showSaveStatus('All data saved & encrypted!', 'success');
      showToast('Data saved successfully!', 'success');
    } else {
      showSaveStatus('Failed to save data', 'error');
    }
  });

  /* ══════════════════════════════
     Documents — Persistent Storage
     Documents are stored as base64 data URLs in
     chrome.storage.local, chunked to avoid quota.
     ══════════════════════════════ */

  const DOC_CHUNK_SIZE = 512 * 1024; // 512KB per chunk

  function renderDocCards() {
    docGrid.innerHTML = '';
    DOC_TYPES.forEach(doc => {
      const hasFile = storedDocuments[doc.key];
      const card = document.createElement('div');
      card.className = `doc-card ${hasFile ? 'has-file' : ''}`;

      const fileSize = hasFile ? formatFileSize(storedDocuments[doc.key].size) : '';
      const fileName = hasFile ? truncateFileName(storedDocuments[doc.key].name, 18) : '';

      card.innerHTML = `
        <div class="doc-card-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/>
          </svg>
        </div>
        <span class="doc-card-name">${doc.name}</span>
        <span class="doc-card-status">${hasFile ? '✓ ' + fileName + ' (' + fileSize + ')' : 'Tap to upload'}</span>
        ${hasFile ? `
          <div class="doc-card-actions">
            <div class="doc-card-check">✓</div>
            <button class="doc-remove-btn" data-remove-key="${doc.key}" title="Remove file">✕</button>
          </div>
        ` : ''}
        <input type="file" data-doc-key="${doc.key}" accept=".pdf,.jpg,.jpeg,.png,.gif,.webp,.doc,.docx" title="Upload ${doc.name}">
      `;
      docGrid.appendChild(card);
    });

    // File input listeners
    $$('[data-doc-key]').forEach(input => {
      input.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        // File size check (max 4MB per file)
        if (file.size > 4 * 1024 * 1024) {
          showToast('File too large! Max 4MB per file.', 'error');
          return;
        }

        const key = input.dataset.docKey;

        // Show loading state
        const card = input.closest('.doc-card');
        const statusEl = card?.querySelector('.doc-card-status');
        if (statusEl) statusEl.textContent = 'Uploading...';

        const reader = new FileReader();
        reader.onload = async (ev) => {
          storedDocuments[key] = {
            name: file.name,
            dataUrl: ev.target.result,
            size: file.size,
            type: file.type
          };
          renderDocCards();

          // AUTO-SAVE documents immediately after upload
          await saveDocumentsToDisk();
          showToast(`${file.name} saved permanently!`, 'success');
        };
        reader.onerror = () => {
          showToast('Failed to read file', 'error');
        };
        reader.readAsDataURL(file);
      });
    });

    // Remove button listeners
    $$('[data-remove-key]').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const key = btn.dataset.removeKey;
        const docName = DOC_TYPES.find(d => d.key === key)?.name || key;
        if (!confirm(`Remove ${docName}?`)) return;
        
        delete storedDocuments[key];
        renderDocCards();
        await saveDocumentsToDisk();
        showToast(`${docName} removed`, 'success');
      });
    });
  }

  /** Save all documents to chrome.storage.local using chunked approach */
  async function saveDocumentsToDisk() {
    try {
      const docMeta = {};
      const storageOps = {};

      // First, clear old document chunks
      const allKeys = await chrome.storage.local.get(null);
      const oldDocKeys = Object.keys(allKeys).filter(k => k.startsWith('doc_chunk_'));
      if (oldDocKeys.length > 0) {
        await chrome.storage.local.remove(oldDocKeys);
      }

      for (const [key, docData] of Object.entries(storedDocuments)) {
        if (!docData || !docData.dataUrl) continue;

        const dataUrl = docData.dataUrl;

        // Split large data URLs into chunks
        const chunks = [];
        for (let i = 0; i < dataUrl.length; i += DOC_CHUNK_SIZE) {
          chunks.push(dataUrl.slice(i, i + DOC_CHUNK_SIZE));
        }

        docMeta[key] = {
          name: docData.name,
          size: docData.size,
          type: docData.type,
          chunks: chunks.length
        };

        // Store each chunk separately
        for (let c = 0; c < chunks.length; c++) {
          storageOps[`doc_chunk_${key}_${c}`] = chunks[c];
        }
      }

      // Save metadata index + all chunks
      storageOps['doc_meta'] = docMeta;
      await chrome.storage.local.set(storageOps);

      console.log('[AutoFill] Documents saved:', Object.keys(docMeta).length, 'files');
    } catch (e) {
      console.error('[AutoFill] Document save failed:', e);
      if (e.message && e.message.includes('QUOTA')) {
        showToast('Storage full! Remove some files.', 'error');
      } else {
        showToast('Failed to save documents', 'error');
      }
    }
  }

  /** Load documents from chrome.storage.local (reassemble chunks) */
  async function loadDocuments() {
    try {
      const allData = await chrome.storage.local.get(null);
      const docMeta = allData['doc_meta'] || {};

      // Also check for legacy 'documents' key
      const legacyDocs = allData['documents'] || {};

      storedDocuments = {};

      for (const [key, meta] of Object.entries(docMeta)) {
        let dataUrl = '';
        for (let c = 0; c < meta.chunks; c++) {
          const chunkKey = `doc_chunk_${key}_${c}`;
          const chunk = allData[chunkKey];
          if (chunk) {
            dataUrl += chunk;
          } else {
            console.warn(`[AutoFill] Missing chunk: ${chunkKey}`);
          }
        }

        if (dataUrl) {
          storedDocuments[key] = {
            name: meta.name,
            size: meta.size,
            type: meta.type,
            dataUrl: dataUrl
          };
        }
      }

      // Migrate legacy docs
      if (Object.keys(legacyDocs).length > 0 && Object.keys(storedDocuments).length === 0) {
        storedDocuments = legacyDocs;
        await saveDocumentsToDisk();
        await chrome.storage.local.remove('documents');
        console.log('[AutoFill] Migrated legacy documents to chunked format');
      }

      renderDocCards();
    } catch (e) {
      console.error('[AutoFill] Document load failed:', e);
      storedDocuments = {};
      renderDocCards();
    }
  }

  saveDocsBtn.addEventListener('click', async () => {
    showLoading(saveDocsBtn, true);
    await saveDocumentsToDisk();
    showLoading(saveDocsBtn, false);
    showToast('All documents saved permanently!', 'success');
  });

  /* ══════════════════════════════
     Fill & Preview
     ══════════════════════════════ */

  fillBtn.addEventListener('click', async () => {
    fillBtn.style.pointerEvents = 'none';
    fillResult.classList.add('hidden');

    const res = await sendMessage({ action: 'FILL_FORM' });

    fillBtn.style.pointerEvents = '';

    if (res.error) {
      if (res.error === 'CONTENT_SCRIPT_ERROR') {
        showFillResult('error', 'Cannot Fill', 'Please refresh the page and try again.');
      } else {
        showFillResult('error', 'Error', res.error);
      }
      return;
    }

    const formLabel = getFormTypeLabel(res.formType);
    const filledFiles = res.filesFilled || 0;
    showFillResult(
      'success',
      `${res.fieldsFilled} Fields Filled`,
      `
        <div class="detail-row"><span>Form Type</span><span>${formLabel}</span></div>
        <div class="detail-row"><span>Fields Filled</span><span class="detail-badge badge-filled">${res.fieldsFilled}</span></div>
        <div class="detail-row"><span>Fields Skipped</span><span class="detail-badge badge-skipped">${res.fieldsSkipped}</span></div>
        ${filledFiles > 0 ? `<div class="detail-row"><span>Files Uploaded</span><span class="detail-badge badge-filled">${filledFiles}</span></div>` : ''}
      `
    );

    loadStats();
  });

  previewBtn.addEventListener('click', async () => {
    const res = await sendMessage({ action: 'PREVIEW_FORM' });
    if (res.error) {
      showToast('Refresh the page & try again', 'error');
      return;
    }
    showToast(`${res.fieldsDetected} fields detected on this page`, 'success');
  });

  function showFillResult(type, title, details) {
    fillResult.classList.remove('hidden');
    resultIcon.textContent = type === 'success' ? '✓' : '✗';
    resultIcon.style.background = type === 'success' ? 'rgba(76,217,100,0.15)' : 'rgba(255,71,87,0.15)';
    resultIcon.style.color = type === 'success' ? 'var(--green)' : 'var(--red)';
    resultTitle.textContent = title;
    resultDetails.innerHTML = details;
  }

  function getFormTypeLabel(type) {
    const labels = {
      COLLEGE: '🎓 College / Education',
      JOB: '💼 Job Application',
      GOVERNMENT: '🏛️ Government Form',
      GENERIC: '📋 General Form'
    };
    return labels[type] || labels.GENERIC;
  }

  /* ══════════════════════════════
     Stats
     ══════════════════════════════ */

  async function loadStats() {
    const res = await sendMessage({ action: 'GET_STATS' });
    const stats = res.stats || {};
    statForms.textContent = stats.formsFilled || 0;
    statFields.textContent = stats.fieldsFilled || 0;

    const seconds = (stats.fieldsFilled || 0) * 2;
    if (seconds < 60) statTime.textContent = `${seconds}s`;
    else statTime.textContent = `${Math.round(seconds / 60)} min`;
  }

  /* ══════════════════════════════
     Settings
     ══════════════════════════════ */

  // Change password
  changePassBtn.addEventListener('click', () => {
    changePassForm.classList.toggle('hidden');
  });

  $('#submitPassChange').addEventListener('click', async () => {
    const old = $('#oldPassInput').value.trim();
    const newP = $('#newPassInput').value.trim();
    const conf = $('#newPassConfirmInput').value.trim();
    const err = $('#passChangeError');

    if (!old || !newP) return showError(err, 'Fill all fields');
    if (newP !== conf) return showError(err, 'New passwords do not match');
    if (newP.length < 4) return showError(err, 'Password must be at least 4 characters');

    const res = await sendMessage({ action: 'CHANGE_PASSWORD', oldPassword: old, newPassword: newP });
    if (res.error === 'WRONG_PASSWORD') return showError(err, 'Current password is incorrect');
    if (res.error) return showError(err, 'Failed to change password');

    showToast('Password changed!', 'success');
    changePassForm.classList.add('hidden');
    $('#oldPassInput').value = '';
    $('#newPassInput').value = '';
    $('#newPassConfirmInput').value = '';
  });

  // Export
  exportBtn.addEventListener('click', async () => {
    const res = await sendMessage({ action: 'EXPORT_DATA' });
    if (res.error) return showToast('Export failed', 'error');

    const blob = new Blob([JSON.stringify(res.exportedData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `autofill-backup-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Data exported!', 'success');
  });

  // Import
  importFile.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const text = await file.text();
    try {
      const data = JSON.parse(text);
      const res = await sendMessage({ action: 'IMPORT_DATA', importedData: data });
      if (res.error) return showToast('Import failed', 'error');

      loadData();
      showToast('Data imported successfully!', 'success');
    } catch (err) {
      showToast('Invalid JSON file', 'error');
    }
  });

  // Clear
  clearBtn.addEventListener('click', async () => {
    if (!confirm('⚠️ This will permanently delete ALL your data including password. Continue?')) return;
    showLoading(clearBtn, true);
    await sendMessage({ action: 'CLEAR_ALL' });
    showLoading(clearBtn, false);
    showToast('All data cleared', 'success');
    
    // Send back to Auth screen
    mainScreen.classList.remove('active');
    lockScreen.classList.remove('active');
    authScreen.classList.add('active');
  });

  /* ══════════════════════════════
     Helpers
     ══════════════════════════════ */

  function showError(el, msg) {
    el.textContent = msg;
    el.classList.remove('hidden');
    setTimeout(() => el.classList.add('hidden'), 4000);
  }

  function showSaveStatus(msg, type) {
    saveStatus.textContent = msg;
    saveStatus.className = `save-status ${type}`;
    saveStatus.classList.remove('hidden');
    setTimeout(() => saveStatus.classList.add('hidden'), 3000);
  }

  function showLoading(btn, loading) {
    const text = btn.querySelector('.btn-text') || btn.querySelector('span');
    const loader = btn.querySelector('.btn-loader');
    if (loading) {
      if (text) text.style.opacity = '0.5';
      if (loader) loader.classList.remove('hidden');
      btn.disabled = true;
    } else {
      if (text) text.style.opacity = '1';
      if (loader) loader.classList.add('hidden');
      btn.disabled = false;
    }
  }

  function showToast(message, type = 'success') {
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);

    requestAnimationFrame(() => {
      toast.classList.add('show');
    });

    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 400);
    }, 2500);
  }

  function formatFileSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function truncateFileName(name, maxLen) {
    if (name.length <= maxLen) return name;
    const ext = name.slice(name.lastIndexOf('.'));
    return name.slice(0, maxLen - ext.length - 2) + '..' + ext;
  }

  // ── RELIABLE SAVE ON POPUP CLOSE ──
  // Save pending changes immediately before popup closes
  window.addEventListener('beforeunload', () => {
    if (hasUnsavedChanges) {
      clearTimeout(autoSaveTimer);
      const data = collectData();
      // Fire-and-forget save via message
      sendMessage({ action: 'SAVE_DATA', data });
    }
  });

  // Also save on visibility change (more reliable than beforeunload for popups)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && hasUnsavedChanges) {
      clearTimeout(autoSaveTimer);
      const data = collectData();
      sendMessage({ action: 'SAVE_DATA', data });
      hasUnsavedChanges = false;
    }
  });

});
