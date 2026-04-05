/**
 * Smart Auto Form Filler — Options Page Logic
 */

document.addEventListener('DOMContentLoaded', async () => {
  if (localStorage.getItem('theme') === 'light') document.body.classList.add('light-mode');
  document.getElementById('themeBtn')?.addEventListener('click', () => {
    const isLight = document.body.classList.toggle('light-mode');
    localStorage.setItem('theme', isLight ? 'light' : 'dark');
  });

  const ALL_FIELDS = [
    'fullName','firstName','lastName','middleName','fatherName','motherName',
    'dob','gender','nationality','religion','category','maritalStatus',
    'email','phone','altPhone','address','city','state','pincode','country',
    'tenthPercent','twelfthPercent','collegeName','degree','branch','yearOfPassing','rollNumber',
    'company','designation','experience','skills','linkedin','github','website',
    'aadhaar','pan','voterId','passport'
  ];

  function sendMessage(msg) {
    return new Promise(resolve => chrome.runtime.sendMessage(msg, resolve));
  }

  // Load stats
  const statsRes = await sendMessage({ action: 'GET_STATS' });
  const stats = statsRes.stats || {};
  document.getElementById('optStatForms').textContent = stats.formsFilled || 0;
  document.getElementById('optStatFields').textContent = stats.fieldsFilled || 0;
  const seconds = (stats.fieldsFilled || 0) * 2;
  document.getElementById('optStatTime').textContent = seconds < 60 ? `${seconds}s` : `${Math.round(seconds/60)} min`;

  // Profile completion
  const dataRes = await sendMessage({ action: 'GET_DATA' });
  if (dataRes.data) {
    const total = ALL_FIELDS.length;
    const filled = ALL_FIELDS.filter(f => dataRes.data[f] && dataRes.data[f].trim()).length;
    const pct = Math.round((filled / total) * 100);
    document.getElementById('progressBar').style.width = pct + '%';
    document.getElementById('progressText').textContent = `${filled}/${total} fields completed (${pct}%)`;
  } else {
    document.getElementById('progressText').textContent = 'Unlock the extension to see your profile.';
  }

  // Export
  document.getElementById('optExport').addEventListener('click', async () => {
    const res = await sendMessage({ action: 'EXPORT_DATA' });
    if (res.error) return showToast('Please unlock the extension first');
    const blob = new Blob([JSON.stringify(res.exportedData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `autofill-backup-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Data exported!');
  });

  // Import
  document.getElementById('optImportFile').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const res = await sendMessage({ action: 'IMPORT_DATA', importedData: data });
      if (res.error) return showToast('Import failed — unlock extension first');
      showToast('Data imported successfully!');
      setTimeout(() => location.reload(), 1000);
    } catch {
      showToast('Invalid JSON file');
    }
  });

  function showToast(msg) {
    const toast = document.getElementById('optToast');
    toast.textContent = msg;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
  }
});
