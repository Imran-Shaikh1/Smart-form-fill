/**
 * AUTO Form Fill — Intelligent Content Script v2.0
 * Deep field detection, smart label extraction, rule-based + AI mapping.
 * 
 * SECURITY: No API keys in this file. All AI calls go through background.js.
 */

(() => {
  'use strict';

  /* ══════════════════════════════════════════════════════════
     CONFIGURATION
     ══════════════════════════════════════════════════════════ */

  const CONFIG = {
    MIN_RULE_CONFIDENCE: 15,
    AI_BATCH_SIZE: 15,
    MUTATION_DEBOUNCE_MS: 500,
    DEBUG: true
  };

  /* ══════════════════════════════════════════════════════════
     FIELD RULES DATABASE
     ══════════════════════════════════════════════════════════ */

  const FIELD_RULES = [
    // ── Personal ──
    {
      key: 'fullName',
      patterns: [
        /\bfull[\s_-]?name\b/i, /\byour[\s_-]?name\b/i,
        /\bapplicant[\s_-]?name\b/i, /\bcandidate[\s_-]?name\b/i,
        /\bstudent[\s_-]?name\b/i, /\bemployee[\s_-]?name\b/i,
        /\bperson[\s_-]?name\b/i, /\bbeneficiary[\s_-]?name\b/i,
        /\bholder[\s_-]?name\b/i, /\bname[\s_-]?of[\s_-]?(?:applicant|candidate|student)\b/i,
        /\bcustomer[\s_-]?name\b/i, /\bclient[\s_-]?name\b/i,
        /\bmember[\s_-]?name\b/i, /\buser[\s_-]?name\b/i,
        /\brecipient[\s_-]?name\b/i, /\bcontact[\s_-]?name\b/i
      ],
      autocomplete: ['name', 'cc-name'],
      inputTypes: [],
      weight: 10,
      fallbackPatterns: [/\bname\b/i]
    },
    {
      key: 'firstName',
      patterns: [
        /\bfirst[\s_-]?name\b/i, /\bgiven[\s_-]?name\b/i, /\bfname\b/i,
        /\bfirst\b/i, /\bforename\b/i
      ],
      autocomplete: ['given-name'],
      inputTypes: [],
      weight: 12
    },
    {
      key: 'lastName',
      patterns: [
        /\blast[\s_-]?name\b/i, /\bsurname\b/i, /\bfamily[\s_-]?name\b/i,
        /\blname\b/i, /\bsur[\s_-]?name\b/i
      ],
      autocomplete: ['family-name'],
      inputTypes: [],
      weight: 12
    },
    {
      key: 'middleName',
      patterns: [/\bmiddle[\s_-]?name\b/i, /\bmname\b/i, /\bsecond[\s_-]?name\b/i],
      autocomplete: ['additional-name'],
      inputTypes: [],
      weight: 12
    },
    {
      key: 'fatherName',
      patterns: [
        /\bfather[\s_-]?(?:'?s?\s*)?name\b/i, /\bdad[\s_-]?name\b/i,
        /\bfather\b/i, /\bpaternal\b/i, /\bguardian[\s_-]?name\b/i,
        /\bguardian\b/i, /\bparent[\s_-]?name\b/i, /\bparent\b/i,
        /\bspouse[\s_-]?(?:\/|\bor\b)?\s*father\b/i,
        /\bs[\s_/]?o[\s_/]?\b/i, /\bson[\s_-]?of\b/i, /\bdaughter[\s_-]?of\b/i,
        /\bd[\s_/]?o[\s_/]?\b/i,
        /\bcare[\s_-]?of\b/i, /\bc[\s_/]?o[\s_/]?\b/i
      ],
      autocomplete: [],
      inputTypes: [],
      weight: 14
    },
    {
      key: 'motherName',
      patterns: [
        /\bmother[\s_-]?(?:'?s?\s*)?name\b/i, /\bmom[\s_-]?name\b/i,
        /\bmother\b/i, /\bmaternal\b/i, /\bmothers?\b/i
      ],
      autocomplete: [],
      inputTypes: [],
      weight: 14
    },
    {
      key: 'dob',
      patterns: [
        /\bdate[\s_-]?of[\s_-]?birth\b/i, /\bdob\b/i, /\bbirth[\s_-]?date\b/i,
        /\bbirthday\b/i, /\bb[\s_-]?day\b/i, /\bborn[\s_-]?on\b/i,
        /\bdate[\s_-]?birth\b/i
      ],
      autocomplete: ['bday'],
      inputTypes: ['date'],
      weight: 10
    },
    {
      key: 'gender',
      patterns: [/\bgender\b/i, /\bsex\b/i, /\bmale[\s/]female\b/i],
      autocomplete: ['sex'],
      inputTypes: [],
      weight: 10
    },
    {
      key: 'nationality',
      patterns: [/\bnationality\b/i, /\bcitizenship\b/i, /\bcountry[\s_-]?of[\s_-]?origin\b/i],
      autocomplete: [],
      inputTypes: [],
      weight: 10
    },
    {
      key: 'religion',
      patterns: [/\breligion\b/i, /\bfaith\b/i, /\breligious\b/i],
      autocomplete: [],
      inputTypes: [],
      weight: 10
    },
    {
      key: 'category',
      patterns: [
        /\bcategory\b/i, /\bcaste\b/i, /\breservation\b/i,
        /\bsc[\s/]st[\s/]obc\b/i, /\bsocial[\s_-]?category\b/i
      ],
      autocomplete: [],
      inputTypes: [],
      weight: 10
    },
    {
      key: 'maritalStatus',
      patterns: [/\bmarital[\s_-]?status\b/i, /\bmarried\b/i, /\bsingle[\s/]married\b/i],
      autocomplete: [],
      inputTypes: [],
      weight: 10
    },

    // ── Contact ──
    {
      key: 'email',
      patterns: [
        /\be[\s_-]?mail\b/i, /\bemail[\s_-]?address\b/i, /\bemail[\s_-]?id\b/i,
        /\bmail[\s_-]?id\b/i, /\bemail\b/i
      ],
      autocomplete: ['email'],
      inputTypes: ['email'],
      weight: 10
    },
    {
      key: 'phone',
      patterns: [
        /\bphone\b/i, /\bmobile\b/i, /\bcell\b/i, /\bcontact[\s_-]?number\b/i,
        /\btel(?:ephone)?\b/i, /\bphone[\s_-]?number\b/i, /\bmobile[\s_-]?number\b/i,
        /\bmobile[\s_-]?no\b/i, /\bcontact[\s_-]?no\b/i, /\bcall(?:ing)?[\s_-]?number\b/i
      ],
      autocomplete: ['tel', 'tel-national'],
      inputTypes: ['tel'],
      weight: 10
    },
    {
      key: 'altPhone',
      patterns: [
        /\balternate?\b.*\bphone\b/i, /\balt[\s_-]?phone\b/i,
        /\bsecondary[\s_-]?(?:phone|mobile|number)\b/i, /\bother[\s_-]?(?:phone|mobile)\b/i,
        /\blandline\b/i, /\bwhatsapp\b/i, /\bemergency[\s_-]?(?:contact|number)\b/i
      ],
      autocomplete: [],
      inputTypes: [],
      weight: 12
    },
    {
      key: 'address',
      patterns: [
        /\baddress\b/i, /\bstreet\b/i, /\baddress[\s_-]?line\b/i,
        /\bresidential[\s_-]?address\b/i, /\bpermanent[\s_-]?address\b/i,
        /\bcorrespondence[\s_-]?address\b/i, /\bcurrent[\s_-]?address\b/i,
        /\blocality\b/i, /\bhouse[\s_-]?(?:no|number|address)\b/i,
        /\blocation\b/i, /\bvenue\b/i, /\barea\b/i,
        /\badress\b/i, /\baddres\b/i, /\baddr\b/i,
        /\bpata\b/i, /\bthikana\b/i, /\bniwas\b/i,
        /\bmailing[\s_-]?address\b/i, /\bpostal[\s_-]?address\b/i,
        /\bdelivery[\s_-]?address\b/i, /\bshipping[\s_-]?address\b/i,
        /\bbilling[\s_-]?address\b/i
      ],
      autocomplete: ['street-address', 'address-line1'],
      inputTypes: [],
      weight: 8
    },
    {
      key: 'city',
      patterns: [/\bcity\b/i, /\btown\b/i, /\bdistrict\b/i, /\bplace\b/i],
      autocomplete: ['address-level2'],
      inputTypes: [],
      weight: 10
    },
    {
      key: 'state',
      patterns: [/\bstate\b/i, /\bprovince\b/i, /\bregion\b/i],
      autocomplete: ['address-level1'],
      inputTypes: [],
      weight: 10
    },
    {
      key: 'pincode',
      patterns: [
        /\bpin[\s_-]?code\b/i, /\bzip[\s_-]?code\b/i, /\bzip\b/i,
        /\bpostal[\s_-]?code\b/i, /\bpin\b/i, /\bpincode\b/i
      ],
      autocomplete: ['postal-code'],
      inputTypes: [],
      weight: 10
    },
    {
      key: 'country',
      patterns: [/\bcountry\b/i, /\bnation\b/i],
      autocomplete: ['country-name', 'country'],
      inputTypes: [],
      weight: 10
    },

    // ── Education ──
    {
      key: 'tenthPercent',
      patterns: [
        /\b10th\b.*\b(?:percent|marks|score|cgpa|grade)\b/i,
        /\bssc\b.*\b(?:percent|marks)\b/i,
        /\bmatric\b/i, /\b10th[\s_-]?(?:%|percent)\b/i,
        /\bclass[\s_-]?(?:10|x|ten)\b/i,
        /\bssc\b/i, /\b10th[\s_-]?marks?\b/i
      ],
      autocomplete: [],
      inputTypes: [],
      weight: 14
    },
    {
      key: 'twelfthPercent',
      patterns: [
        /\b12th\b.*\b(?:percent|marks|score|cgpa|grade)\b/i,
        /\bhsc\b.*\b(?:percent|marks)\b/i,
        /\binter(?:mediate)?\b/i, /\b12th[\s_-]?(?:%|percent)\b/i,
        /\bclass[\s_-]?(?:12|xii|twelve)\b/i,
        /\bhsc\b/i, /\b12th[\s_-]?marks?\b/i
      ],
      autocomplete: [],
      inputTypes: [],
      weight: 14
    },
    {
      key: 'collegeName',
      patterns: [
        /\bcollege[\s_-]?name\b/i, /\buniversity\b/i, /\binstitut(?:e|ion)\b/i,
        /\bschool[\s_-]?name\b/i, /\bcollege\b/i, /\bacademic[\s_-]?institution\b/i
      ],
      autocomplete: ['organization'],
      inputTypes: [],
      weight: 10
    },
    {
      key: 'degree',
      patterns: [
        /\bdegree\b/i, /\bqualification\b/i, /\bcourse\b/i, /\bprogram(?:me)?\b/i,
        /\bhighest[\s_-]?qualification\b/i, /\beducation[\s_-]?level\b/i
      ],
      autocomplete: [],
      inputTypes: [],
      weight: 10
    },
    {
      key: 'branch',
      patterns: [
        /\bbranch\b/i, /\bspeciali[sz]ation\b/i, /\bstream\b/i,
        /\bmajor\b/i, /\bdepartment\b/i, /\bsubject\b/i
      ],
      autocomplete: [],
      inputTypes: [],
      weight: 10
    },
    {
      key: 'yearOfPassing',
      patterns: [
        /\byear[\s_-]?of[\s_-]?passing\b/i, /\bgraduation[\s_-]?year\b/i,
        /\bpassing[\s_-]?year\b/i, /\bbatch\b/i,
        /\byear[\s_-]?of[\s_-]?completion\b/i, /\bpassing[\s_-]?out\b/i
      ],
      autocomplete: [],
      inputTypes: [],
      weight: 12
    },
    {
      key: 'rollNumber',
      patterns: [
        /\broll[\s_-]?(?:no|number)\b/i, /\bregistration[\s_-]?(?:no|number)\b/i,
        /\benrollment[\s_-]?(?:no|number)?\b/i, /\bstudent[\s_-]?id\b/i,
        /\bexam[\s_-]?roll\b/i, /\bseat[\s_-]?(?:no|number)\b/i
      ],
      autocomplete: [],
      inputTypes: [],
      weight: 12
    },

    // ── Professional ──
    {
      key: 'company',
      patterns: [
        /\bcompany\b/i, /\borganization\b/i, /\bemployer\b/i,
        /\bcurrent[\s_-]?company\b/i, /\bfirm\b/i, /\bworkplace\b/i
      ],
      autocomplete: ['organization'],
      inputTypes: [],
      weight: 10
    },
    {
      key: 'designation',
      patterns: [
        /\bdesignation\b/i, /\bjob[\s_-]?title\b/i, /\bposition\b/i,
        /\brole\b/i, /\bcurrent[\s_-]?role\b/i
      ],
      autocomplete: ['organization-title'],
      inputTypes: [],
      weight: 10
    },
    {
      key: 'experience',
      patterns: [
        /\bexperience\b/i, /\byears[\s_-]?of[\s_-]?experience\b/i,
        /\bwork[\s_-]?experience\b/i, /\btotal[\s_-]?experience\b/i
      ],
      autocomplete: [],
      inputTypes: [],
      weight: 10
    },
    {
      key: 'skills',
      patterns: [
        /\bskills\b/i, /\bkey[\s_-]?skills\b/i, /\btechnical[\s_-]?skills\b/i,
        /\bcompetencies\b/i, /\bexpertise\b/i
      ],
      autocomplete: [],
      inputTypes: [],
      weight: 10
    },
    {
      key: 'linkedin',
      patterns: [/\blinkedin\b/i, /\blinked[\s_-]?in\b/i],
      autocomplete: [],
      inputTypes: ['url'],
      weight: 12
    },
    {
      key: 'github',
      patterns: [/\bgithub\b/i, /\bgit[\s_-]?hub\b/i, /\bportfolio\b/i],
      autocomplete: [],
      inputTypes: ['url'],
      weight: 12
    },
    {
      key: 'website',
      patterns: [/\bwebsite\b/i, /\bpersonal[\s_-]?(?:site|website|url)\b/i, /\bblog\b/i],
      autocomplete: ['url'],
      inputTypes: ['url'],
      weight: 8
    },

    // ── Identity ──
    {
      key: 'aadhaar',
      patterns: [/\baa?dh?aar\b/i, /\buid\b/i, /\baadhaar[\s_-]?(?:no|number|card)\b/i],
      autocomplete: [],
      inputTypes: [],
      weight: 14
    },
    {
      key: 'pan',
      patterns: [
        /\bpan[\s_-]?(?:card|number|no)\b/i, /\bpermanent[\s_-]?account\b/i,
        /\bpan\b/i
      ],
      autocomplete: [],
      inputTypes: [],
      weight: 14
    },
    {
      key: 'voterId',
      patterns: [/\bvoter[\s_-]?id\b/i, /\belection[\s_-]?card\b/i, /\bepic\b/i],
      autocomplete: [],
      inputTypes: [],
      weight: 14
    },
    {
      key: 'passport',
      patterns: [/\bpassport\b/i, /\bpassport[\s_-]?(?:no|number)\b/i],
      autocomplete: [],
      inputTypes: [],
      weight: 14
    }
  ];

  const ALL_DATA_KEYS = FIELD_RULES.map(r => r.key);

  /* ══════════════════════════════════════════════════════════
     FORM TYPE DETECTION
     ══════════════════════════════════════════════════════════ */

  const FORM_CONTEXTS = {
    COLLEGE: {
      urlKeywords: ['admission', 'college', 'university', 'edu', 'student', 'enroll', 'academic', 'school', 'exam'],
      headingKeywords: ['admission', 'enrollment', 'registration', 'student', 'applicant', 'academic', 'college'],
      relevantFields: ['fullName','firstName','lastName','middleName','fatherName','motherName','dob','gender','email','phone','address','city','state','pincode','nationality','religion','category','tenthPercent','twelfthPercent','collegeName','degree','branch','yearOfPassing','rollNumber','aadhaar']
    },
    JOB: {
      urlKeywords: ['career', 'job', 'apply', 'recruit', 'hiring', 'talent', 'linkedin', 'indeed', 'naukri'],
      headingKeywords: ['job', 'career', 'apply', 'application', 'position', 'resume', 'candidate'],
      relevantFields: ['fullName','firstName','lastName','email','phone','address','city','state','pincode','country','company','designation','experience','skills','collegeName','degree','yearOfPassing','linkedin','github','website']
    },
    GOVERNMENT: {
      urlKeywords: ['gov', 'nic', 'govt', 'sarkari', 'passport', 'aadhar', 'aadhaar', 'pan', 'digilocker'],
      headingKeywords: ['government', 'identity', 'verification', 'aadhaar', 'pan', 'voter', 'passport', 'citizen'],
      relevantFields: ['fullName','firstName','lastName','middleName','fatherName','motherName','dob','gender','email','phone','address','city','state','pincode','nationality','religion','category','maritalStatus','aadhaar','pan','voterId','passport']
    }
  };

  function detectFormType() {
    const url = window.location.href.toLowerCase();
    const title = document.title.toLowerCase();
    const headings = Array.from(document.querySelectorAll('h1,h2,h3'))
      .map(el => el.textContent.trim().toLowerCase()).join(' ');
    const allText = url + ' ' + title + ' ' + headings;
    let bestType = 'GENERIC', bestScore = 0;
    for (const [type, config] of Object.entries(FORM_CONTEXTS)) {
      let score = 0;
      for (const kw of config.urlKeywords) { if (url.includes(kw)) score += 3; }
      for (const kw of config.headingKeywords) { if (allText.includes(kw)) score += 2; }
      if (score > bestScore) { bestScore = score; bestType = type; }
    }
    return bestScore >= 4 ? bestType : 'GENERIC';
  }

  function isFieldRelevant(fieldKey, formType) {
    if (formType === 'GENERIC') return true;
    const config = FORM_CONTEXTS[formType];
    return config ? config.relevantFields.includes(fieldKey) : true;
  }

  /* ══════════════════════════════════════════════════════════
     1. DEEP FIELD DETECTION
     ══════════════════════════════════════════════════════════ */

  const FIELD_SELECTOR =
    'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="file"]):not([type="image"]), textarea, select';

  function collectFields(root = document) {
    const fields = new Set();
    root.querySelectorAll(FIELD_SELECTOR).forEach(el => fields.add(el));

    // Shadow DOM
    root.querySelectorAll('*').forEach(el => {
      if (el.shadowRoot) {
        el.shadowRoot.querySelectorAll(FIELD_SELECTOR).forEach(f => fields.add(f));
        collectFieldsFromShadow(el.shadowRoot, fields);
      }
    });

    // Same-origin iframes
    root.querySelectorAll('iframe').forEach(iframe => {
      try {
        const iDoc = iframe.contentDocument || iframe.contentWindow.document;
        if (iDoc) iDoc.querySelectorAll(FIELD_SELECTOR).forEach(f => fields.add(f));
      } catch (e) { /* cross-origin */ }
    });

    // Contenteditable elements
    root.querySelectorAll('[contenteditable="true"]').forEach(el => {
      if (el.tagName !== 'BODY') fields.add(el);
    });

    return Array.from(fields);
  }

  function collectFieldsFromShadow(shadowRoot, fields) {
    shadowRoot.querySelectorAll('*').forEach(el => {
      if (el.shadowRoot) {
        el.shadowRoot.querySelectorAll(FIELD_SELECTOR).forEach(f => fields.add(f));
        collectFieldsFromShadow(el.shadowRoot, fields);
      }
    });
  }

  /* ── MutationObserver ── */
  let mutationTimeout = null;
  let pendingFillData = null;

  function setupMutationObserver() {
    const observer = new MutationObserver((mutations) => {
      let hasNewInputs = false;
      for (const m of mutations) {
        for (const node of m.addedNodes) {
          if (node.nodeType === 1) {
            if (node.matches && node.matches(FIELD_SELECTOR)) { hasNewInputs = true; break; }
            if (node.querySelector && node.querySelector(FIELD_SELECTOR)) { hasNewInputs = true; break; }
          }
        }
        if (hasNewInputs) break;
      }
      if (hasNewInputs && pendingFillData) {
        clearTimeout(mutationTimeout);
        mutationTimeout = setTimeout(() => {
          debugLog('🔄 New fields detected via MutationObserver, re-filling...');
          fillForm(pendingFillData);
        }, CONFIG.MUTATION_DEBOUNCE_MS);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return observer;
  }

  /* ══════════════════════════════════════════════════════════
     2. SMART LABEL EXTRACTION (8 strategies)
     ══════════════════════════════════════════════════════════ */

  function extractLabel(el) {
    const signals = {
      name: (el.getAttribute('name') || '').toLowerCase().trim(),
      id: (el.getAttribute('id') || '').toLowerCase().trim(),
      placeholder: (el.getAttribute('placeholder') || '').toLowerCase().trim(),
      autocomplete: (el.getAttribute('autocomplete') || '').toLowerCase().trim(),
      type: (el.getAttribute('type') || (el.tagName === 'TEXTAREA' ? 'textarea' : el.tagName === 'SELECT' ? 'select' : 'text')).toLowerCase().trim(),
      ariaLabel: (el.getAttribute('aria-label') || '').toLowerCase().trim(),
      ariaLabelledBy: '',
      title: (el.getAttribute('title') || '').toLowerCase().trim(),
      label: '',
      nearbyText: '',
      tableHeader: ''
    };

    // Strategy 1: <label for="id">
    const elId = el.getAttribute('id');
    if (elId) {
      try {
        const lbl = document.querySelector(`label[for="${CSS.escape(elId)}"]`);
        if (lbl) signals.label = lbl.textContent.trim().toLowerCase();
      } catch (e) { /* invalid selector */ }
    }

    // Strategy 2: Parent <label>
    const parentLabel = el.closest('label');
    if (parentLabel && !signals.label) {
      const text = getDirectText(parentLabel);
      if (text) signals.label = text.toLowerCase();
    }

    // Strategy 3: aria-labelledby
    const labelledById = el.getAttribute('aria-labelledby');
    if (labelledById) {
      const ids = labelledById.split(/\s+/);
      const texts = ids.map(id => {
        const ref = document.getElementById(id);
        return ref ? ref.textContent.trim() : '';
      }).filter(Boolean);
      if (texts.length) signals.ariaLabelledBy = texts.join(' ').toLowerCase();
    }

    // Strategy 4: Previous sibling text
    let prevSibling = el.previousElementSibling;
    if (prevSibling) {
      const tag = prevSibling.tagName.toLowerCase();
      if (['label', 'span', 'div', 'p', 'strong', 'b', 'em', 'td', 'th'].includes(tag)) {
        signals.nearbyText = prevSibling.textContent.trim().toLowerCase().slice(0, 150);
      }
    }

    // Strategy 5: Parent container text nodes + grandparent
    const parent = el.parentElement;
    if (parent) {
      const directText = getDirectText(parent);
      if (directText) signals.nearbyText += ' ' + directText.toLowerCase();

      const grandparent = parent.parentElement;
      if (grandparent) {
        const gpChildren = Array.from(grandparent.children);
        const parentIdx = gpChildren.indexOf(parent);
        for (let i = parentIdx - 1; i >= Math.max(0, parentIdx - 2); i--) {
          const sibText = gpChildren[i].textContent.trim().toLowerCase();
          if (sibText && sibText.length < 100) signals.nearbyText += ' ' + sibText;
        }
      }
    }

    // Strategy 6: Table header
    const td = el.closest('td');
    if (td) {
      const prevTd = td.previousElementSibling;
      if (prevTd) signals.tableHeader = prevTd.textContent.trim().toLowerCase().slice(0, 100);
      const tr = td.parentElement;
      if (tr) {
        const colIdx = Array.from(tr.children).indexOf(td);
        const table = tr.closest('table');
        if (table) {
          const th = table.querySelector(`thead th:nth-child(${colIdx + 1}), thead td:nth-child(${colIdx + 1})`);
          if (th) signals.tableHeader += ' ' + th.textContent.trim().toLowerCase();
        }
      }
    }

    // Strategy 7: data-* attributes
    for (const attr of el.attributes) {
      if (attr.name.startsWith('data-') && (attr.name.includes('label') || attr.name.includes('field') || attr.name.includes('name'))) {
        signals.nearbyText += ' ' + attr.value.toLowerCase();
      }
    }

    // Strategy 8: Split camelCase/snake_case name/id for better matching
    if (signals.name) {
      const expanded = signals.name.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]/g, ' ');
      signals.nearbyText += ' ' + expanded;
    }
    if (signals.id) {
      const expanded = signals.id.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]/g, ' ');
      signals.nearbyText += ' ' + expanded;
    }

    // Build best label
    signals._bestLabel = (
      signals.label || signals.ariaLabel || signals.ariaLabelledBy ||
      signals.placeholder || signals.title || signals.nearbyText || signals.tableHeader ||
      signals.name || signals.id || ''
    ).trim().slice(0, 200);

    return signals;
  }

  function getDirectText(el) {
    return Array.from(el.childNodes)
      .filter(n => n.nodeType === Node.TEXT_NODE)
      .map(n => n.textContent.trim())
      .filter(t => t.length > 0)
      .join(' ');
  }

  /* ══════════════════════════════════════════════════════════
     3. SMART MATCHING ENGINE
     Three layers: regex patterns + synonym dictionary + fuzzy
     ══════════════════════════════════════════════════════════ */

  /*
   * SYNONYM MAP: word → fieldKey
   * This is the brain of the extension. Every possible word/phrase
   * that could appear on ANY form, mapped to the correct data key.
   * Includes English, Hindi (romanized), common typos, abbreviations.
   */
  const SYNONYM_MAP = {
    // ── fullName ──
    'name': 'fullName', 'full name': 'fullName', 'your name': 'fullName',
    'applicant name': 'fullName', 'candidate name': 'fullName',
    'student name': 'fullName', 'employee name': 'fullName',
    'person name': 'fullName', 'beneficiary name': 'fullName',
    'holder name': 'fullName', 'customer name': 'fullName',
    'client name': 'fullName', 'member name': 'fullName',
    'user name': 'fullName', 'recipient name': 'fullName',
    'contact name': 'fullName', 'patient name': 'fullName',
    'owner name': 'fullName', 'account name': 'fullName',
    'naam': 'fullName', 'pura naam': 'fullName', 'apka naam': 'fullName',
    'nombre': 'fullName', 'nom': 'fullName',

    // ── firstName ──
    'first name': 'firstName', 'given name': 'firstName', 'fname': 'firstName',
    'forename': 'firstName', 'first': 'firstName', 'pehla naam': 'firstName',
    'nombre de pila': 'firstName', 'prenom': 'firstName',

    // ── lastName ──
    'last name': 'lastName', 'surname': 'lastName', 'family name': 'lastName',
    'lname': 'lastName', 'sur name': 'lastName', 'kul naam': 'lastName',
    'apellido': 'lastName', 'nom de famille': 'lastName',

    // ── middleName ──
    'middle name': 'middleName', 'mname': 'middleName', 'second name': 'middleName',

    // ── fatherName ──
    'father name': 'fatherName', 'fathers name': 'fatherName',
    "father's name": 'fatherName', 'dad name': 'fatherName',
    'father': 'fatherName', 'paternal': 'fatherName',
    'guardian name': 'fatherName', 'guardian': 'fatherName',
    'parent name': 'fatherName', 'parent': 'fatherName',
    's/o': 'fatherName', 'son of': 'fatherName', 'd/o': 'fatherName',
    'daughter of': 'fatherName', 'c/o': 'fatherName', 'care of': 'fatherName',
    'w/o': 'fatherName', 'wife of': 'fatherName',
    'pita ka naam': 'fatherName', 'pita naam': 'fatherName',
    'pita': 'fatherName', 'abhibhavak': 'fatherName',
    'pitaji': 'fatherName', 'papa ka naam': 'fatherName',
    'abhibhavak ka naam': 'fatherName',

    // ── motherName ──
    'mother name': 'motherName', 'mothers name': 'motherName',
    "mother's name": 'motherName', 'mom name': 'motherName',
    'mother': 'motherName', 'maternal': 'motherName',
    'mata ka naam': 'motherName', 'mata naam': 'motherName',
    'mata': 'motherName', 'maa ka naam': 'motherName',

    // ── dob ──
    'date of birth': 'dob', 'dob': 'dob', 'birth date': 'dob',
    'birthday': 'dob', 'bday': 'dob', 'born on': 'dob', 'birth day': 'dob',
    'date birth': 'dob', 'janam tithi': 'dob', 'janam din': 'dob',
    'janm tithi': 'dob', 'fecha de nacimiento': 'dob',

    // ── gender ──
    'gender': 'gender', 'sex': 'gender', 'male female': 'gender',
    'ling': 'gender', 'linga': 'gender', 'genero': 'gender',

    // ── nationality ──
    'nationality': 'nationality', 'citizenship': 'nationality',
    'country of origin': 'nationality', 'rashtriyata': 'nationality',
    'nacionalidad': 'nationality',

    // ── religion ──
    'religion': 'religion', 'faith': 'religion', 'religious': 'religion',
    'dharm': 'religion', 'dharma': 'religion', 'mazhab': 'religion',

    // ── category ──
    'category': 'category', 'caste': 'category', 'reservation': 'category',
    'social category': 'category', 'sc st obc': 'category',
    'jaati': 'category', 'varg': 'category', 'samudaya': 'category',

    // ── maritalStatus ──
    'marital status': 'maritalStatus', 'married': 'maritalStatus',
    'single married': 'maritalStatus', 'vaivaahik sthiti': 'maritalStatus',

    // ── email ──
    'email': 'email', 'e mail': 'email', 'email address': 'email',
    'email id': 'email', 'mail id': 'email', 'mail': 'email',
    'email adress': 'email', 'e-mail': 'email',
    'correo electronico': 'email', 'courriel': 'email',

    // ── phone ──
    'phone': 'phone', 'mobile': 'phone', 'cell': 'phone',
    'contact number': 'phone', 'telephone': 'phone', 'tel': 'phone',
    'phone number': 'phone', 'mobile number': 'phone', 'mobile no': 'phone',
    'contact no': 'phone', 'calling number': 'phone', 'cell phone': 'phone',
    'fone': 'phone', 'mob no': 'phone', 'mob': 'phone', 'phno': 'phone',
    'ph no': 'phone', 'ph number': 'phone', 'telefono': 'phone',
    'mobile num': 'phone', 'contact num': 'phone',
    'samparka': 'phone', 'durbhash': 'phone',

    // ── altPhone ──
    'alternate phone': 'altPhone', 'alt phone': 'altPhone',
    'secondary phone': 'altPhone', 'other phone': 'altPhone',
    'landline': 'altPhone', 'whatsapp': 'altPhone',
    'emergency contact': 'altPhone', 'emergency number': 'altPhone',
    'alternate mobile': 'altPhone', 'other mobile': 'altPhone',
    'vaikalpik number': 'altPhone',

    // ── address ──
    'address': 'address', 'street': 'address', 'address line': 'address',
    'residential address': 'address', 'permanent address': 'address',
    'correspondence address': 'address', 'current address': 'address',
    'locality': 'address', 'house no': 'address', 'house number': 'address',
    'location': 'address', 'venue': 'address', 'area': 'address',
    'adress': 'address', 'addres': 'address', 'addr': 'address',
    'adres': 'address', 'adrress': 'address', 'addresss': 'address',
    'pata': 'address', 'thikana': 'address', 'niwas': 'address',
    'sthan': 'address', 'jagah': 'address', 'niwas sthan': 'address',
    'mailing address': 'address', 'postal address': 'address',
    'delivery address': 'address', 'shipping address': 'address',
    'billing address': 'address', 'home address': 'address',
    'office address': 'address', 'work address': 'address',
    'communication address': 'address', 'direccion': 'address',
    'adresse': 'address', 'full address': 'address',
    'present address': 'address', 'flat no': 'address',
    'building': 'address', 'colony': 'address', 'mohalla': 'address',
    'village': 'address', 'gaon': 'address', 'gram': 'address',

    // ── city ──
    'city': 'city', 'town': 'city', 'district': 'city', 'place': 'city',
    'shehar': 'city', 'zila': 'city', 'jila': 'city', 'nagar': 'city',
    'ciudad': 'city', 'ville': 'city',

    // ── state ──
    'state': 'state', 'province': 'state', 'region': 'state',
    'rajya': 'state', 'pradesh': 'state', 'estado': 'state',

    // ── pincode ──
    'pin code': 'pincode', 'zip code': 'pincode', 'zip': 'pincode',
    'postal code': 'pincode', 'pin': 'pincode', 'pincode': 'pincode',
    'postcode': 'pincode', 'post code': 'pincode',
    'pin no': 'pincode', 'codigo postal': 'pincode',

    // ── country ──
    'country': 'country', 'nation': 'country', 'desh': 'country',
    'pais': 'country', 'pays': 'country',

    // ── Education ──
    '10th percent': 'tenthPercent', '10th marks': 'tenthPercent',
    '10th percentage': 'tenthPercent', 'ssc marks': 'tenthPercent',
    'ssc percentage': 'tenthPercent', 'ssc percent': 'tenthPercent',
    'ssc': 'tenthPercent', 'matric': 'tenthPercent', 'matric marks': 'tenthPercent',
    'matriculation': 'tenthPercent', '10th score': 'tenthPercent',
    '10th cgpa': 'tenthPercent', '10th grade': 'tenthPercent',
    'class 10': 'tenthPercent', 'class x': 'tenthPercent',
    'class ten': 'tenthPercent', 'dasvin': 'tenthPercent',
    '10th result': 'tenthPercent', 'high school marks': 'tenthPercent',
    'high school percentage': 'tenthPercent',
    'secondary marks': 'tenthPercent', 'secondary percentage': 'tenthPercent',
    'board exam 10': 'tenthPercent', '10 marks': 'tenthPercent',

    '12th percent': 'twelfthPercent', '12th marks': 'twelfthPercent',
    '12th percentage': 'twelfthPercent', 'hsc marks': 'twelfthPercent',
    'hsc percentage': 'twelfthPercent', 'hsc percent': 'twelfthPercent',
    'hsc': 'twelfthPercent', 'intermediate': 'twelfthPercent',
    'inter marks': 'twelfthPercent', 'inter percentage': 'twelfthPercent',
    '12th score': 'twelfthPercent', '12th cgpa': 'twelfthPercent',
    '12th grade': 'twelfthPercent', 'class 12': 'twelfthPercent',
    'class xii': 'twelfthPercent', 'class twelve': 'twelfthPercent',
    'barahvin': 'twelfthPercent', '12th result': 'twelfthPercent',
    'senior secondary marks': 'twelfthPercent',
    'senior secondary percentage': 'twelfthPercent',
    'higher secondary marks': 'twelfthPercent',
    'board exam 12': 'twelfthPercent', '12 marks': 'twelfthPercent',
    'plus two': 'twelfthPercent', '+2 marks': 'twelfthPercent',

    'college name': 'collegeName', 'university': 'collegeName',
    'institute': 'collegeName', 'institution': 'collegeName',
    'school name': 'collegeName', 'college': 'collegeName',
    'academic institution': 'collegeName', 'vidyalaya': 'collegeName',
    'mahavidyalaya': 'collegeName', 'vishwavidyalaya': 'collegeName',
    'alma mater': 'collegeName',

    'degree': 'degree', 'qualification': 'degree', 'course': 'degree',
    'programme': 'degree', 'program': 'degree',
    'highest qualification': 'degree', 'education level': 'degree',
    'yogyata': 'degree', 'shiksha': 'degree',

    'branch': 'branch', 'specialization': 'branch', 'specialisation': 'branch',
    'stream': 'branch', 'major': 'branch', 'department': 'branch',
    'subject': 'branch', 'field of study': 'branch', 'discipline': 'branch',
    'vishay': 'branch', 'vibhag': 'branch',

    'year of passing': 'yearOfPassing', 'graduation year': 'yearOfPassing',
    'passing year': 'yearOfPassing', 'batch': 'yearOfPassing',
    'year of completion': 'yearOfPassing', 'passing out': 'yearOfPassing',
    'pass out year': 'yearOfPassing', 'uttiirn varsh': 'yearOfPassing',

    'roll no': 'rollNumber', 'roll number': 'rollNumber',
    'registration no': 'rollNumber', 'registration number': 'rollNumber',
    'enrollment no': 'rollNumber', 'enrollment number': 'rollNumber',
    'student id': 'rollNumber', 'exam roll': 'rollNumber',
    'seat no': 'rollNumber', 'seat number': 'rollNumber',
    'hall ticket': 'rollNumber', 'admit card no': 'rollNumber',
    'prn': 'rollNumber', 'prn number': 'rollNumber',

    // ── Professional ──
    'company': 'company', 'organization': 'company', 'employer': 'company',
    'current company': 'company', 'firm': 'company', 'workplace': 'company',
    'sansthan': 'company', 'empresa': 'company',

    'designation': 'designation', 'job title': 'designation',
    'position': 'designation', 'role': 'designation',
    'current role': 'designation', 'pad': 'designation',

    'experience': 'experience', 'years of experience': 'experience',
    'work experience': 'experience', 'total experience': 'experience',
    'anubhav': 'experience', 'experiencia': 'experience',

    'skills': 'skills', 'key skills': 'skills', 'technical skills': 'skills',
    'competencies': 'skills', 'expertise': 'skills', 'kaushal': 'skills',

    'linkedin': 'linkedin', 'linked in': 'linkedin',
    'github': 'github', 'git hub': 'github', 'portfolio': 'github',
    'website': 'website', 'personal site': 'website', 'blog': 'website',
    'personal website': 'website', 'personal url': 'website',

    // ── Identity ──
    'aadhaar': 'aadhaar', 'aadhar': 'aadhaar', 'adhar': 'aadhaar',
    'uid': 'aadhaar', 'aadhaar no': 'aadhaar', 'aadhaar number': 'aadhaar',
    'aadhaar card': 'aadhaar', 'aadhar number': 'aadhaar',
    'aadhar no': 'aadhaar', 'aadhar card': 'aadhaar',

    'pan': 'pan', 'pan card': 'pan', 'pan number': 'pan', 'pan no': 'pan',
    'permanent account': 'pan', 'permanent account number': 'pan',

    'voter id': 'voterId', 'election card': 'voterId', 'epic': 'voterId',
    'voter card': 'voterId', 'matdata patra': 'voterId',

    'passport': 'passport', 'passport no': 'passport', 'passport number': 'passport',
  };

  /**
   * Normalize text for matching: lowercase, remove punctuation,
   * collapse whitespace, strip common suffixes
   */
  function normalizeText(text) {
    return text
      .toLowerCase()
      .replace(/[*:?()[\]{}<>'".,;!@#$%^&+=~`|\\\/]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Check if any synonym from the map matches any signal text.
   * Returns the fieldKey if found, null otherwise.
   */
  function matchSynonym(text) {
    if (!text || text.length < 2) return null;
    const normalized = normalizeText(text);

    // Direct lookup
    if (SYNONYM_MAP[normalized]) return SYNONYM_MAP[normalized];

    // Check if text contains any synonym
    for (const [phrase, key] of Object.entries(SYNONYM_MAP)) {
      if (phrase.length >= 3 && normalized.includes(phrase)) return key;
    }

    // Check each word from the text against single-word synonyms
    const words = normalized.split(' ').filter(w => w.length >= 2);
    for (const word of words) {
      if (SYNONYM_MAP[word]) return SYNONYM_MAP[word];
    }

    return null;
  }

  /**
   * Simple edit distance check for typo tolerance (max 1-2 char difference)
   */
  function isSimilar(a, b) {
    if (a === b) return true;
    if (Math.abs(a.length - b.length) > 2) return false;
    if (a.length < 3 || b.length < 3) return a === b;

    let diffs = 0;
    const longer = a.length >= b.length ? a : b;
    const shorter = a.length >= b.length ? b : a;

    let j = 0;
    for (let i = 0; i < longer.length && j < shorter.length; i++) {
      if (longer[i] !== shorter[j]) {
        diffs++;
        if (diffs > 2) return false;
        if (longer.length > shorter.length) continue;
      }
      j++;
    }
    return diffs <= 2;
  }

  /**
   * Fuzzy synonym check: tries to match even with typos
   */
  function fuzzyMatchSynonym(text) {
    if (!text || text.length < 3) return null;
    const normalized = normalizeText(text);
    const words = normalized.split(' ').filter(w => w.length >= 3);

    for (const word of words) {
      for (const [phrase, key] of Object.entries(SYNONYM_MAP)) {
        if (phrase.length >= 3 && isSimilar(word, phrase)) return key;
      }
    }
    return null;
  }

  function scoreField(signals, rule) {
    let score = 0;
    if (signals.autocomplete && rule.autocomplete.includes(signals.autocomplete)) score += 50;
    if (rule.inputTypes.includes(signals.type)) score += 15;
    for (const pattern of rule.patterns) {
      if (pattern.test(signals.name)) score += 30;
      if (pattern.test(signals.id)) score += 28;
      if (pattern.test(signals.label)) score += 35;
      if (pattern.test(signals.placeholder)) score += 20;
      if (pattern.test(signals.ariaLabel)) score += 22;
      if (pattern.test(signals.ariaLabelledBy)) score += 22;
      if (pattern.test(signals.title)) score += 15;
      if (pattern.test(signals.nearbyText)) score += 10;
      if (pattern.test(signals.tableHeader)) score += 12;
    }
    if (rule.fallbackPatterns) {
      for (const p of rule.fallbackPatterns) {
        if (p.test(signals.label)) score += 8;
        if (p.test(signals.placeholder)) score += 5;
      }
    }
    return score;
  }

  function matchFieldRuleBased(el) {
    const signals = extractLabel(el);
    let best = null, bestScore = 0;

    // Layer 1: Regex pattern scoring (existing)
    for (const rule of FIELD_RULES) {
      const s = scoreField(signals, rule);
      if (s > bestScore) { bestScore = s; best = rule; }
    }

    // Layer 2: Synonym dictionary matching (NEW)
    if (bestScore < CONFIG.MIN_RULE_CONFIDENCE) {
      const allTexts = [
        signals.label, signals.placeholder, signals.ariaLabel,
        signals.name, signals.id, signals.title,
        signals.nearbyText, signals.tableHeader, signals.ariaLabelledBy
      ];

      for (const text of allTexts) {
        if (!text) continue;
        const synonymKey = matchSynonym(text);
        if (synonymKey) {
          const synonymRule = FIELD_RULES.find(r => r.key === synonymKey);
          if (synonymRule) {
            const weight = (text === signals.label) ? 35 : (text === signals.placeholder) ? 25 : 20;
            if (weight > bestScore) { bestScore = weight; best = synonymRule; }
          }
          break;
        }
      }
    }

    // Layer 3: Fuzzy/typo tolerance (NEW)
    if (bestScore < CONFIG.MIN_RULE_CONFIDENCE) {
      const allTexts = [signals.label, signals.placeholder, signals.name, signals.id, signals.nearbyText];
      for (const text of allTexts) {
        if (!text) continue;
        const fuzzyKey = fuzzyMatchSynonym(text);
        if (fuzzyKey) {
          const fuzzyRule = FIELD_RULES.find(r => r.key === fuzzyKey);
          if (fuzzyRule) {
            bestScore = 18; // Just above threshold
            best = fuzzyRule;
          }
          break;
        }
      }
    }

    return {
      match: bestScore >= CONFIG.MIN_RULE_CONFIDENCE && best ? { key: best.key, confidence: Math.min(bestScore, 100) } : null,
      signals,
      bestScore
    };
  }

  /* ══════════════════════════════════════════════════════════
     4. AI FALLBACK (via background.js — SECURE)
     ══════════════════════════════════════════════════════════ */

  // In-memory cache for AI results
  const aiCache = new Map();

  // SessionStorage cache key prefix
  const SESSION_CACHE_PREFIX = 'autofill_ai_';

  function getSessionCache(key) {
    try {
      const val = sessionStorage.getItem(SESSION_CACHE_PREFIX + key);
      return val ? JSON.parse(val) : null;
    } catch (e) { return null; }
  }

  function setSessionCache(key, value) {
    try {
      sessionStorage.setItem(SESSION_CACHE_PREFIX + key, JSON.stringify(value));
    } catch (e) { /* storage full */ }
  }

  async function queryGeminiAI(unmatchedFields) {
    if (unmatchedFields.length === 0) return [];

    // Check in-memory and session cache
    const uncached = [];
    const cachedResults = [];

    for (const f of unmatchedFields) {
      const cacheKey = f.signals._bestLabel;
      if (aiCache.has(cacheKey)) {
        cachedResults.push({ index: f.index, key: aiCache.get(cacheKey) });
      } else {
        const sessionResult = getSessionCache(cacheKey);
        if (sessionResult) {
          aiCache.set(cacheKey, sessionResult);
          cachedResults.push({ index: f.index, key: sessionResult });
        } else {
          uncached.push(f);
        }
      }
    }

    if (uncached.length === 0) return cachedResults;

    // Build request for background.js proxy
    const fields = uncached.map(f => ({
      index: f.index,
      label: f.signals._bestLabel,
      name: f.signals.name,
      id: f.signals.id,
      type: f.signals.type,
      placeholder: f.signals.placeholder
    }));

    try {
      const response = await chrome.runtime.sendMessage({
        action: 'GEMINI_MAP_FIELDS',
        fields: fields,
        dataKeys: ALL_DATA_KEYS
      });

      if (response && response.results) {
        const aiResults = [];
        for (const item of response.results) {
          // Find the uncached field by 1-based index
          const idx = item.index - 1;
          if (idx >= 0 && idx < uncached.length && item.key && ALL_DATA_KEYS.includes(item.key)) {
            const cacheKey = uncached[idx].signals._bestLabel;
            aiCache.set(cacheKey, item.key);
            setSessionCache(cacheKey, item.key);
            aiResults.push({ index: uncached[idx].index, key: item.key });
          }
        }
        debugLog(`🤖 AI mapped ${aiResults.length}/${uncached.length} fields`);
        return [...cachedResults, ...aiResults];
      }

      return cachedResults;
    } catch (e) {
      console.warn('[AutoFill AI] Failed:', e.message);
      return cachedResults;
    }
  }

  /* ══════════════════════════════════════════════════════════
     5. SMART FILL LOGIC
     ══════════════════════════════════════════════════════════ */

  function fillField(el, value) {
    if (!value || value === '') return false;

    // Handle contenteditable
    if (el.getAttribute('contenteditable') === 'true') {
      if (el.textContent && el.textContent.trim().length > 0) return false;
      el.textContent = value;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    }

    // Skip if user has already typed
    if (el.value && el.value.trim().length > 0) {
      debugLog(`⏭ Skipping ${el.name || el.id || 'field'} — already has value`);
      return false;
    }

    const tagName = el.tagName.toLowerCase();
    const type = (el.getAttribute('type') || 'text').toLowerCase();

    if (tagName === 'select') return fillSelect(el, value);
    if (type === 'checkbox' || type === 'radio') return fillCheckboxRadio(el, value);

    // Focus first for framework detection
    el.focus();
    el.dispatchEvent(new Event('focus', { bubbles: true }));

    // Text-like inputs & textarea — native setter for React
    try {
      const proto = tagName === 'textarea' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const nativeSetter = Object.getOwnPropertyDescriptor(proto, 'value').set;
      nativeSetter.call(el, value);
    } catch (e) {
      el.value = value;
    }

    // Dispatch full event sequence for framework compatibility
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'a' }));
    el.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: 'a' }));
    el.dispatchEvent(new Event('blur', { bubbles: true }));

    return true;
  }

  function fillSelect(el, value) {
    const valLower = value.toLowerCase().trim();
    let bestOption = null, bestScore = 0;

    for (const opt of el.options) {
      if (!opt.value && opt.value !== '0') continue;
      const optValue = opt.value.toLowerCase().trim();
      const optText = opt.textContent.trim().toLowerCase();

      if (optValue === valLower || optText === valLower) {
        bestOption = opt; bestScore = 100; break;
      }
      let score = 0;
      if (optText.includes(valLower)) score = 60;
      else if (valLower.includes(optText) && optText.length > 1) score = 50;
      else if (optValue.includes(valLower)) score = 40;
      if (score > bestScore) { bestScore = score; bestOption = opt; }
    }

    if (bestOption && bestScore >= 40) {
      el.value = bestOption.value;
      el.dispatchEvent(new Event('change', { bubbles: true }));
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    }
    return false;
  }

  function fillCheckboxRadio(el, value) {
    const valLower = value.toLowerCase().trim();
    const elValue = (el.value || '').toLowerCase().trim();
    const elLabel = (el.getAttribute('aria-label') || '').toLowerCase();
    const parentText = el.parentElement ? el.parentElement.textContent.trim().toLowerCase() : '';

    const elId = el.getAttribute('id');
    let labelText = '';
    if (elId) {
      try {
        const lbl = document.querySelector(`label[for="${CSS.escape(elId)}"]`);
        if (lbl) labelText = lbl.textContent.trim().toLowerCase();
      } catch (e) { /* skip */ }
    }

    if (elValue === valLower || elLabel.includes(valLower) || parentText.includes(valLower) || labelText.includes(valLower)) {
      el.checked = true;
      el.dispatchEvent(new Event('change', { bubbles: true }));
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    }
    return false;
  }

  /* ══════════════════════════════════════════════════════════
     6. VISUAL FEEDBACK
     ══════════════════════════════════════════════════════════ */

  function highlightField(el, status) {
    el.classList.add('smartfill-highlight');
    el.classList.add(status === 'filled' ? 'smartfill-filled' : 'smartfill-skipped');

    const tooltip = document.createElement('div');
    tooltip.className = 'smartfill-tooltip';
    tooltip.textContent = status === 'filled' ? '✓ Auto-filled' : '⚠ Skipped';

    if (el.parentElement) {
      el.parentElement.style.position = el.parentElement.style.position || 'relative';
      el.parentElement.appendChild(tooltip);
    }

    setTimeout(() => {
      el.classList.remove('smartfill-highlight', 'smartfill-filled', 'smartfill-skipped');
      tooltip.remove();
    }, 4000);
  }

  /* ══════════════════════════════════════════════════════════
     7. DEBUG TOOLS
     ══════════════════════════════════════════════════════════ */

  function debugLog(...args) {
    if (CONFIG.DEBUG) console.log('[AutoFill]', ...args);
  }

  function debugTable(detectedFields) {
    if (!CONFIG.DEBUG) return;
    const tableData = detectedFields.map(f => ({
      'Element': `<${f.el.tagName.toLowerCase()}> ${f.el.name || f.el.id || '(no name)'}`,
      'Best Label': f.signals._bestLabel.slice(0, 50),
      'Matched Key': f.matchedKey || '❌ UNMATCHED',
      'Source': f.source || '-',
      'Confidence': f.confidence || 0,
      'Value': (f.el.value || '').slice(0, 20)
    }));
    console.log('%c[AutoFill] Field Detection Report', 'font-size:14px;font-weight:bold;color:#4cd964;');
    console.table(tableData);
    console.log(`Total: ${detectedFields.length} fields | Matched: ${detectedFields.filter(f => f.matchedKey).length} | Unmatched: ${detectedFields.filter(f => !f.matchedKey).length}`);
  }

  function debugHighlightAll(fields) {
    if (!CONFIG.DEBUG) return;
    fields.forEach(f => {
      if (!f.matchedKey) {
        f.el.style.outline = '2px dashed red';
        f.el.title = `[AutoFill DEBUG] Unmatched | Label: "${f.signals._bestLabel}"`;
        setTimeout(() => { f.el.style.outline = ''; f.el.title = ''; }, 6000);
      }
    });
  }

  /* ══════════════════════════════════════════════════════════
     TRANSLATION (via background.js — SECURE)
     ══════════════════════════════════════════════════════════ */

  async function translateProfileIfNeeded(data) {
    const langAttr = document.documentElement.lang || '';
    const pageTextSample = document.body.innerText.substring(0, 1500).replace(/\s+/g, ' ');

    let isEnglish = true;
    if (langAttr && !langAttr.toLowerCase().startsWith('en') && langAttr.length >= 2) {
      isEnglish = false;
    } else if (/[^\u0000-\u024F\u1E00-\u1EFF\s\w\d.,!?@#&()\[\]{}:;"'-]/i.test(pageTextSample)) {
      isEnglish = false;
    }

    if (isEnglish) return data;

    const targetLang = langAttr || null;
    debugLog(`🌍 Non-English form detected. Target language: ${targetLang || 'auto-detect'}`);

    // Cache check
    const dataHash = btoa(JSON.stringify(data).slice(0, 50));
    const cacheKey = `translation_${langAttr || 'detected'}_${dataHash}`;
    const cached = await chrome.storage.local.get(cacheKey);
    if (cached[cacheKey]) {
      debugLog('✅ Using cached profile translation');
      return { ...data, ...cached[cacheKey] };
    }

    debugLog('🤖 Asking Gemini to translate profile via background...');
    try {
      const response = await chrome.runtime.sendMessage({
        action: 'GEMINI_TRANSLATE',
        data: data,
        targetLang: targetLang,
        pageSample: pageTextSample.substring(0, 300)
      });

      if (response && response.translated && Object.keys(response.translated).length > 0) {
        const finalData = { ...data, ...response.translated };
        await chrome.storage.local.set({ [cacheKey]: response.translated });
        debugLog('🎉 Profile translation complete & cached');
        return finalData;
      }
    } catch (e) {
      console.warn('[AutoFill] Profile translation failed:', e);
    }
    return data;
  }

  /* ══════════════════════════════════════════════════════════
     MAIN FILL HANDLER
     ══════════════════════════════════════════════════════════ */

  async function fillForm(originalData, documents) {
    const formType = detectFormType();
    debugLog(`📋 Form type: ${formType}`);

    const data = await translateProfileIfNeeded(originalData);
    pendingFillData = data;

    // 1. Collect ALL fields
    const allFields = collectFields(document);
    debugLog(`🔍 Found ${allFields.length} total fields`);

    // 2. Filter visible
    const visibleFields = allFields.filter(el => {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 || rect.height > 0 || el.offsetParent !== null;
    });
    debugLog(`👁 ${visibleFields.length} visible fields`);

    // 3. Rule-based matching
    const detected = [];
    const unmatched = [];

    for (let i = 0; i < visibleFields.length; i++) {
      const el = visibleFields[i];
      const { match, signals } = matchFieldRuleBased(el);
      const entry = { el, signals, index: i, matchedKey: null, confidence: 0, source: null };

      if (match) {
        entry.matchedKey = match.key;
        entry.confidence = match.confidence;
        entry.source = 'rules';
      } else if (signals._bestLabel && signals._bestLabel.length > 1) {
        unmatched.push({ index: i, signals });
      }
      detected.push(entry);
    }

    debugLog(`✅ Rule-matched: ${detected.filter(d => d.matchedKey).length} | ❓ Unmatched: ${unmatched.length}`);

    // 4. AI fallback (batched)
    if (unmatched.length > 0) {
      const batches = [];
      for (let i = 0; i < unmatched.length; i += CONFIG.AI_BATCH_SIZE) {
        batches.push(unmatched.slice(i, i + CONFIG.AI_BATCH_SIZE));
      }
      for (const batch of batches) {
        try {
          const aiResults = await queryGeminiAI(batch);
          for (const result of aiResults) {
            const entry = detected[result.index];
            if (entry && !entry.matchedKey) {
              entry.matchedKey = result.key;
              entry.confidence = 70;
              entry.source = 'ai';
            }
          }
        } catch (e) {
          debugLog('⚠ AI batch failed:', e.message);
        }
      }
    }

    // 5. Debug
    debugTable(detected);
    debugHighlightAll(detected);

    // 6. Fill fields
    const usedKeys = new Set();
    let filled = 0, skipped = 0;
    const details = [];

    const toFill = detected.filter(d => d.matchedKey).sort((a, b) => b.confidence - a.confidence);

    for (const item of toFill) {
      if (usedKeys.has(item.matchedKey) && item.confidence < 60) continue;
      if (!isFieldRelevant(item.matchedKey, formType)) { skipped++; continue; }

      const value = data[item.matchedKey];
      if (value && fillField(item.el, value)) {
        highlightField(item.el, 'filled');
        usedKeys.add(item.matchedKey);
        filled++;
        details.push({ key: item.matchedKey, confidence: item.confidence, source: item.source, label: item.signals._bestLabel.slice(0, 50), status: 'filled' });
      } else {
        highlightField(item.el, 'skipped');
        skipped++;
        details.push({ key: item.matchedKey, confidence: item.confidence, source: item.source, label: item.signals._bestLabel.slice(0, 50), status: 'skipped' });
      }
    }

    // 7. File upload auto-fill
    let filesFilled = 0;
    if (typeof FileHandler !== 'undefined') {
      try {
        const fileFields = FileHandler.detectFileFields();
        debugLog(`📎 Found ${fileFields.length} file upload fields`);

        if (fileFields.length > 0) {
          let docs = documents;
          if (!docs || Object.keys(docs).length === 0) {
            debugLog('📂 Fetching documents directly from chrome.storage.local...');
            docs = await fetchDocumentsFromStorage();
          }

          if (docs && Object.keys(docs).length > 0) {
            for (const fileField of fileFields) {
              if (!fileField.matchedKey) continue;
              const doc = docs[fileField.matchedKey];
              if (!doc || !doc.dataUrl) continue;
              if (fileField.element.files && fileField.element.files.length > 0) continue;

              try {
                const file = dataUrlToFile(doc.dataUrl, doc.name, doc.type);
                const success = FileHandler.setFileToInput(fileField.element, file);
                if (success) {
                  highlightField(fileField.element, 'filled');
                  filesFilled++;
                  debugLog(`📄 Auto-uploaded: ${doc.name} → ${fileField.matchedKey}`);
                  details.push({ key: fileField.matchedKey, confidence: 90, source: 'document', label: doc.name, status: 'file-filled' });
                }
              } catch (fileErr) {
                debugLog(`⚠ Failed to set file for ${fileField.matchedKey}:`, fileErr.message);
              }
            }
          }
        }
      } catch (e) {
        debugLog('⚠ File upload auto-fill error:', e.message);
      }
    }

    debugLog(`🎉 Fill complete: ${filled} fields, ${filesFilled} files, ${skipped} skipped`);
    return { fieldsFilled: filled, fieldsSkipped: skipped, filesFilled, formType, details };
  }

  function dataUrlToFile(dataUrl, fileName, mimeType) {
    const parts = dataUrl.split(',');
    const mime = mimeType || parts[0].match(/:(.*?);/)?.[1] || 'application/octet-stream';
    const b64 = parts[1];
    const byteStr = atob(b64);
    const ab = new ArrayBuffer(byteStr.length);
    const ia = new Uint8Array(ab);
    for (let i = 0; i < byteStr.length; i++) ia[i] = byteStr.charCodeAt(i);
    return new File([ab], fileName || 'document', { type: mime, lastModified: Date.now() });
  }

  async function fetchDocumentsFromStorage() {
    try {
      const allData = await chrome.storage.local.get(null);
      const docMeta = allData['doc_meta'] || {};
      const documents = {};
      for (const [key, meta] of Object.entries(docMeta)) {
        let dataUrl = '';
        for (let c = 0; c < meta.chunks; c++) {
          const chunk = allData[`doc_chunk_${key}_${c}`];
          if (chunk) dataUrl += chunk;
        }
        if (dataUrl) {
          documents[key] = { name: meta.name, size: meta.size, type: meta.type, dataUrl };
        }
      }
      debugLog(`📦 Loaded ${Object.keys(documents).length} documents from storage`);
      return documents;
    } catch (e) {
      debugLog('⚠ Failed to fetch documents from storage:', e.message);
      return {};
    }
  }

  /* ── Preview Handler ── */
  async function previewForm() {
    const formType = detectFormType();
    const allFields = collectFields(document);
    const visibleFields = allFields.filter(el => {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 || rect.height > 0 || el.offsetParent !== null;
    });

    const detected = [];
    const unmatched = [];

    for (let i = 0; i < visibleFields.length; i++) {
      const el = visibleFields[i];
      const { match, signals } = matchFieldRuleBased(el);
      const entry = { el, signals, index: i, matchedKey: null, confidence: 0, source: null };

      if (match) {
        entry.matchedKey = match.key;
        entry.confidence = match.confidence;
        entry.source = 'rules';
        highlightField(el, 'filled');
      } else if (signals._bestLabel && signals._bestLabel.length > 1) {
        unmatched.push({ index: i, signals });
      }
      detected.push(entry);
    }

    if (unmatched.length > 0) {
      try {
        const aiResults = await queryGeminiAI(unmatched);
        for (const result of aiResults) {
          const entry = detected[result.index];
          if (entry && !entry.matchedKey) {
            entry.matchedKey = result.key;
            entry.confidence = 70;
            entry.source = 'ai';
            highlightField(entry.el, 'filled');
          }
        }
      } catch (e) { /* silent fail */ }
    }

    detected.filter(d => !d.matchedKey).forEach(d => highlightField(d.el, 'skipped'));
    debugTable(detected);

    const fields = detected.filter(d => d.matchedKey)
      .map(d => ({ key: d.matchedKey, confidence: d.confidence, source: d.source, label: d.signals._bestLabel.slice(0, 50) }));

    return { fieldsDetected: fields.length, totalFields: visibleFields.length, formType, fields };
  }

  /* ══════════════════════════════════════════════════════════
     MESSAGE LISTENER
     ══════════════════════════════════════════════════════════ */

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'CONTENT_FILL') {
      fillForm(message.data, message.documents || {}).then(sendResponse).catch(err => {
        console.error('[AutoFill] Fill error:', err);
        sendResponse({ error: err.message });
      });
      return true;
    }

    if (message.action === 'CONTENT_PREVIEW') {
      previewForm().then(sendResponse).catch(err => {
        console.error('[AutoFill] Preview error:', err);
        sendResponse({ error: err.message });
      });
      return true;
    }
  });

  /* ══════════════════════════════════════════════════════════
     INIT
     ══════════════════════════════════════════════════════════ */

  setupMutationObserver();
  debugLog('✅ AUTO Form Fill v2.0 content script loaded on', window.location.href);

})();
