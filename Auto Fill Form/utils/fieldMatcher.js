/**
 * Smart Auto Form Filler — Field Matcher Engine
 * Rule-based, weighted scoring system for mapping form fields to stored user data.
 */

const FieldMatcher = (() => {

  /* ──────────────────────────────────────────────
   * FIELD RULES DATABASE
   * Each rule: { key, patterns[], autocomplete[], inputTypes[], weight }
   * key: the stored-data key (must match keys in user profile)
   * ────────────────────────────────────────────── */
  const FIELD_RULES = [
    // ── Personal ──
    {
      key: 'fullName',
      patterns: [
        /\bfull[\s_-]?name\b/i, /\bname\b/i, /\byour[\s_-]?name\b/i,
        /\bapplicant[\s_-]?name\b/i, /\bcandidate[\s_-]?name\b/i,
        /\bstudent[\s_-]?name\b/i
      ],
      autocomplete: ['name', 'cc-name'],
      inputTypes: [],
      weight: 10
    },
    {
      key: 'firstName',
      patterns: [
        /\bfirst[\s_-]?name\b/i, /\bgiven[\s_-]?name\b/i, /\bfname\b/i,
        /\bfirst\b/i
      ],
      autocomplete: ['given-name'],
      inputTypes: [],
      weight: 12
    },
    {
      key: 'lastName',
      patterns: [
        /\blast[\s_-]?name\b/i, /\bsurname\b/i, /\bfamily[\s_-]?name\b/i,
        /\blname\b/i
      ],
      autocomplete: ['family-name'],
      inputTypes: [],
      weight: 12
    },
    {
      key: 'middleName',
      patterns: [/\bmiddle[\s_-]?name\b/i, /\bmname\b/i],
      autocomplete: ['additional-name'],
      inputTypes: [],
      weight: 12
    },
    {
      key: 'fatherName',
      patterns: [
        /\bfather[\s_-]?(?:'?s?\s*)?name\b/i, /\bdad[\s_-]?name\b/i,
        /\bfather\b/i, /\bpaternal\b/i, /\bguardian[\s_-]?name\b/i
      ],
      autocomplete: [],
      inputTypes: [],
      weight: 14
    },
    {
      key: 'motherName',
      patterns: [
        /\bmother[\s_-]?(?:'?s?\s*)?name\b/i, /\bmom[\s_-]?name\b/i,
        /\bmother\b/i, /\bmaternal\b/i
      ],
      autocomplete: [],
      inputTypes: [],
      weight: 14
    },
    {
      key: 'dob',
      patterns: [
        /\bdate[\s_-]?of[\s_-]?birth\b/i, /\bdob\b/i, /\bbirth[\s_-]?date\b/i,
        /\bbirthday\b/i, /\bb[\s_-]?day\b/i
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
      patterns: [/\breligion\b/i, /\bfaith\b/i],
      autocomplete: [],
      inputTypes: [],
      weight: 10
    },
    {
      key: 'category',
      patterns: [/\bcategory\b/i, /\bcaste\b/i, /\breservation\b/i, /\bsc[\s/]st[\s/]obc\b/i],
      autocomplete: [],
      inputTypes: [],
      weight: 10
    },
    {
      key: 'maritalStatus',
      patterns: [/\bmarital[\s_-]?status\b/i, /\bmarried\b/i],
      autocomplete: [],
      inputTypes: [],
      weight: 10
    },

    // ── Contact ──
    {
      key: 'email',
      patterns: [
        /\be[\s_-]?mail\b/i, /\bemail[\s_-]?address\b/i, /\bemail[\s_-]?id\b/i,
        /\bmail\b/i
      ],
      autocomplete: ['email'],
      inputTypes: ['email'],
      weight: 10
    },
    {
      key: 'phone',
      patterns: [
        /\bphone\b/i, /\bmobile\b/i, /\bcell\b/i, /\bcontact[\s_-]?number\b/i,
        /\btel\b/i, /\bphone[\s_-]?number\b/i, /\bmobile[\s_-]?number\b/i,
        /\bmobile[\s_-]?no\b/i
      ],
      autocomplete: ['tel', 'tel-national'],
      inputTypes: ['tel'],
      weight: 10
    },
    {
      key: 'altPhone',
      patterns: [
        /\balternate?\b.*\bphone\b/i, /\balt[\s_-]?phone\b/i,
        /\bsecondary[\s_-]?phone\b/i, /\bother[\s_-]?phone\b/i,
        /\blandline\b/i, /\bwhatsapp\b/i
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
        /\bcorrespondence[\s_-]?address\b/i, /\bcurrent[\s_-]?address\b/i
      ],
      autocomplete: ['street-address', 'address-line1'],
      inputTypes: [],
      weight: 8
    },
    {
      key: 'city',
      patterns: [/\bcity\b/i, /\btown\b/i, /\bdistrict\b/i],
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
        /\bpostal[\s_-]?code\b/i, /\bpin\b/i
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
        /\b10th\b.*\b(?:percent|marks|score|cgpa)\b/i,
        /\bssc\b.*\b(?:percent|marks)\b/i,
        /\bmatric\b/i, /\b10th[\s_-]?(?:%|percent)\b/i
      ],
      autocomplete: [],
      inputTypes: [],
      weight: 14
    },
    {
      key: 'twelfthPercent',
      patterns: [
        /\b12th\b.*\b(?:percent|marks|score|cgpa)\b/i,
        /\bhsc\b.*\b(?:percent|marks)\b/i,
        /\binter(?:mediate)?\b/i, /\b12th[\s_-]?(?:%|percent)\b/i
      ],
      autocomplete: [],
      inputTypes: [],
      weight: 14
    },
    {
      key: 'collegeName',
      patterns: [
        /\bcollege[\s_-]?name\b/i, /\buniversity\b/i, /\binstitut(?:e|ion)\b/i,
        /\bschool[\s_-]?name\b/i
      ],
      autocomplete: ['organization'],
      inputTypes: [],
      weight: 10
    },
    {
      key: 'degree',
      patterns: [
        /\bdegree\b/i, /\bqualification\b/i, /\bcourse\b/i, /\bprogram\b/i,
        /\bhighest[\s_-]?qualification\b/i
      ],
      autocomplete: [],
      inputTypes: [],
      weight: 10
    },
    {
      key: 'branch',
      patterns: [/\bbranch\b/i, /\bspeciali[sz]ation\b/i, /\bstream\b/i, /\bmajor\b/i],
      autocomplete: [],
      inputTypes: [],
      weight: 10
    },
    {
      key: 'yearOfPassing',
      patterns: [
        /\byear[\s_-]?of[\s_-]?passing\b/i, /\bgraduation[\s_-]?year\b/i,
        /\bpassing[\s_-]?year\b/i, /\bbatch\b/i, /\byear[\s_-]?of[\s_-]?completion\b/i
      ],
      autocomplete: [],
      inputTypes: [],
      weight: 12
    },
    {
      key: 'rollNumber',
      patterns: [
        /\broll[\s_-]?(?:no|number)\b/i, /\bregistration[\s_-]?(?:no|number)\b/i,
        /\benrollment[\s_-]?(?:no|number)\b/i, /\bstudent[\s_-]?id\b/i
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
        /\bcurrent[\s_-]?company\b/i, /\bfirm\b/i
      ],
      autocomplete: ['organization'],
      inputTypes: [],
      weight: 10
    },
    {
      key: 'designation',
      patterns: [
        /\bdesignation\b/i, /\bjob[\s_-]?title\b/i, /\bposition\b/i,
        /\brole\b/i, /\btitle\b/i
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
      patterns: [/\bskills\b/i, /\bkey[\s_-]?skills\b/i, /\btechnical[\s_-]?skills\b/i],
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
      patterns: [/\baa?dh?aar\b/i, /\buid\b/i, /\baadhaar[\s_-]?(?:no|number)\b/i],
      autocomplete: [],
      inputTypes: [],
      weight: 14
    },
    {
      key: 'pan',
      patterns: [/\bpan\b/i, /\bpan[\s_-]?(?:card|number|no)\b/i, /\bpermanent[\s_-]?account\b/i],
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

  /* ──────────────────────────────────────────────
   * SIGNAL EXTRACTORS
   * ────────────────────────────────────────────── */

  function getSignals(element) {
    const signals = {
      name: (element.getAttribute('name') || '').toLowerCase(),
      id: (element.getAttribute('id') || '').toLowerCase(),
      placeholder: (element.getAttribute('placeholder') || '').toLowerCase(),
      autocomplete: (element.getAttribute('autocomplete') || '').toLowerCase(),
      type: (element.getAttribute('type') || 'text').toLowerCase(),
      ariaLabel: (element.getAttribute('aria-label') || '').toLowerCase(),
      label: '',
      nearbyText: ''
    };

    // Find associated label
    const id = element.getAttribute('id');
    if (id) {
      const label = document.querySelector(`label[for="${id}"]`);
      if (label) signals.label = label.textContent.trim().toLowerCase();
    }

    // Check parent label
    const parentLabel = element.closest('label');
    if (parentLabel) {
      signals.label = parentLabel.textContent.trim().toLowerCase();
    }

    // Nearby text (previous sibling, parent text)
    const prev = element.previousElementSibling;
    if (prev) signals.nearbyText = prev.textContent.trim().toLowerCase().slice(0, 100);

    // Check for wrapping div/span with text
    const parent = element.parentElement;
    if (parent) {
      const parentText = Array.from(parent.childNodes)
        .filter(n => n.nodeType === 3)
        .map(n => n.textContent.trim())
        .join(' ').toLowerCase();
      if (parentText) signals.nearbyText += ' ' + parentText;
    }

    return signals;
  }

  /* ──────────────────────────────────────────────
   * SCORING ENGINE
   * ────────────────────────────────────────────── */

  function scoreField(signals, rule) {
    let score = 0;
    const allText = [
      signals.name, signals.id, signals.placeholder,
      signals.ariaLabel, signals.label, signals.nearbyText
    ].join(' ');

    // Autocomplete match (highest weight)
    if (signals.autocomplete && rule.autocomplete.includes(signals.autocomplete)) {
      score += 50;
    }

    // Input type match
    if (rule.inputTypes.includes(signals.type)) {
      score += 15;
    }

    // Pattern matching across all text signals
    for (const pattern of rule.patterns) {
      if (pattern.test(signals.name)) score += 30;
      if (pattern.test(signals.id)) score += 28;
      if (pattern.test(signals.label)) score += 35;
      if (pattern.test(signals.placeholder)) score += 20;
      if (pattern.test(signals.ariaLabel)) score += 18;
      if (pattern.test(signals.nearbyText)) score += 8;
    }

    return score;
  }

  /* ──────────────────────────────────────────────
   * PUBLIC API
   * ────────────────────────────────────────────── */

  /**
   * Match a single form element to the best user-data key
   * Returns: { key, confidence, signals } or null
   */
  function match(element) {
    const signals = getSignals(element);
    let bestMatch = null;
    let bestScore = 0;

    for (const rule of FIELD_RULES) {
      const score = scoreField(signals, rule);
      if (score > bestScore) {
        bestScore = score;
        bestMatch = rule;
      }
    }

    const MIN_CONFIDENCE = 15;
    if (bestScore >= MIN_CONFIDENCE && bestMatch) {
      return {
        key: bestMatch.key,
        confidence: Math.min(bestScore, 100),
        signals: signals
      };
    }

    return null;
  }

  /**
   * Match all form elements in one pass
   * Returns: Map<Element, { key, confidence }>
   */
  function matchAll(elements) {
    const results = new Map();
    const usedKeys = new Set();

    // First pass: score everything
    const scored = [];
    for (const el of elements) {
      const result = match(el);
      if (result) {
        scored.push({ element: el, ...result });
      }
    }

    // Sort by confidence (highest first) to avoid duplicate key assignments
    scored.sort((a, b) => b.confidence - a.confidence);

    for (const item of scored) {
      // Allow same key for genuinely different fields (like multiple address lines)
      // but avoid filling the same data into many unrelated fields
      if (!usedKeys.has(item.key) || item.confidence > 60) {
        results.set(item.element, { key: item.key, confidence: item.confidence });
        usedKeys.add(item.key);
      }
    }

    return results;
  }

  return { match, matchAll, FIELD_RULES };
})();

if (typeof window !== 'undefined') {
  window.FieldMatcher = FieldMatcher;
}
