/**
 * Smart Auto Form Filler — File Handler
 * Detects file upload fields and matches them with stored documents.
 * Includes client-side image compression via Canvas API.
 */

const FileHandler = (() => {

  const FILE_PATTERNS = [
    { key: 'resume', patterns: [/resume/i, /cv/i, /curriculum/i] },
    { key: 'photo', patterns: [/photo/i, /picture/i, /avatar/i, /passport[\s_-]?size/i, /image/i, /profile[\s_-]?pic/i] },
    { key: 'aadhaarDoc', patterns: [/aa?dh?aar/i, /uid[\s_-]?card/i] },
    { key: 'panDoc', patterns: [/pan[\s_-]?card/i, /pan/i] },
    { key: 'signature', patterns: [/signature/i, /sign/i] },
    { key: 'marksheet10', patterns: [/10th/i, /ssc/i, /matric/i, /high[\s_-]?school/i] },
    { key: 'marksheet12', patterns: [/12th/i, /hsc/i, /inter/i, /senior[\s_-]?secondary/i] },
    { key: 'degreeCert', patterns: [/degree/i, /diploma/i, /graduation/i, /convocation/i] },
    { key: 'casteCert', patterns: [/caste/i, /category/i, /obc/i, /sc/i, /st/i] },
    { key: 'incomeCert', patterns: [/income/i, /salary/i] },
    { key: 'domicileCert', patterns: [/domicile/i, /residence/i] },
    { key: 'birthCert', patterns: [/birth/i] }
  ];

  /**
   * Detect file upload fields on the page
   * Returns array of { element, matchedKey, label }
   */
  function detectFileFields() {
    const fileInputs = document.querySelectorAll('input[type="file"]');
    const results = [];

    for (const input of fileInputs) {
      const signals = gatherFileSignals(input);
      const matched = matchFileType(signals);

      results.push({
        element: input,
        matchedKey: matched ? matched.key : null,
        label: signals.label || signals.nearbyText || 'Unknown file field',
        signals
      });
    }

    return results;
  }

  function gatherFileSignals(element) {
    const signals = {
      name: (element.getAttribute('name') || '').toLowerCase(),
      id: (element.getAttribute('id') || '').toLowerCase(),
      accept: (element.getAttribute('accept') || '').toLowerCase(),
      label: '',
      nearbyText: ''
    };

    // Label
    const id = element.getAttribute('id');
    if (id) {
      const label = document.querySelector(`label[for="${id}"]`);
      if (label) signals.label = label.textContent.trim().toLowerCase();
    }

    const parentLabel = element.closest('label');
    if (parentLabel) {
      signals.label = parentLabel.textContent.trim().toLowerCase();
    }

    // Nearby text (Search up to 3 levels to capture card titles or grouping headers)
    let currentNode = element.parentElement;
    let textParts = [];
    for (let i = 0; i < 3 && currentNode; i++) {
        // Stop going up if we hit a likely main container to avoid pulling in unrelated form data
        if (currentNode.tagName === 'FORM' || currentNode.tagName === 'BODY') break;
        textParts.push(currentNode.textContent);
        currentNode = currentNode.parentElement;
    }
    signals.nearbyText = textParts.join(' ').trim().toLowerCase().slice(0, 500);

    return signals;
  }

  function matchFileType(signals) {
    const allText = [signals.name, signals.id, signals.label, signals.nearbyText].join(' ');

    for (const fileRule of FILE_PATTERNS) {
      for (const pattern of fileRule.patterns) {
        if (pattern.test(allText)) {
          return fileRule;
        }
      }
    }
    return null;
  }

  /**
   * Compress an image file using Canvas API
   * @param {File} file - The image file
   * @param {Object} options - { maxWidth, maxHeight, quality, maxSizeKB }
   * @returns {Promise<File>} compressed file
   */
  async function compressImage(file, options = {}) {
    const {
      maxWidth = 1024,
      maxHeight = 1024,
      quality = 0.7,
      maxSizeKB = 500
    } = options;

    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let { width, height } = img;

          // Scale down if needed
          if (width > maxWidth || height > maxHeight) {
            const ratio = Math.min(maxWidth / width, maxHeight / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);

          // Iteratively reduce quality if file is too large
          let currentQuality = quality;
          const tryCompress = () => {
            canvas.toBlob((blob) => {
              if (blob.size > maxSizeKB * 1024 && currentQuality > 0.1) {
                currentQuality -= 0.1;
                tryCompress();
              } else {
                const compressed = new File([blob], file.name, {
                  type: 'image/jpeg',
                  lastModified: Date.now()
                });
                resolve(compressed);
              }
            }, 'image/jpeg', currentQuality);
          };
          tryCompress();
        };
        img.onerror = reject;
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  /**
   * Set a file to an input element programmatically
   * Uses DataTransfer to create a FileList
   */
  function setFileToInput(inputElement, file) {
    try {
      const dt = new DataTransfer();
      dt.items.add(file);
      inputElement.files = dt.files;

      // Dispatch events so the page's JS detects the change
      inputElement.dispatchEvent(new Event('change', { bubbles: true }));
      inputElement.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    } catch (e) {
      console.warn('[SmartFill] Could not set file:', e);
      return false;
    }
  }

  return { detectFileFields, compressImage, setFileToInput, FILE_PATTERNS };
})();

if (typeof window !== 'undefined') {
  window.FileHandler = FileHandler;
}
