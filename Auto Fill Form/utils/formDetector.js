/**
 * Smart Auto Form Filler — Form Type Detector
 * Detects the context/type of form to enable smart, relevant filling.
 */

const FormDetector = (() => {

  const FORM_TYPES = {
    COLLEGE: {
      name: 'College / Education',
      icon: '🎓',
      urlKeywords: [
        'admission', 'college', 'university', 'edu', 'student', 'enroll',
        'academic', 'school', 'exam', 'semester', 'registration'
      ],
      headingKeywords: [
        'admission', 'enrollment', 'registration', 'student', 'applicant',
        'academic', 'college', 'university', 'exam', 'scholarship'
      ],
      relevantFields: [
        'fullName', 'firstName', 'lastName', 'fatherName', 'motherName',
        'dob', 'gender', 'email', 'phone', 'address', 'city', 'state',
        'pincode', 'nationality', 'religion', 'category',
        'tenthPercent', 'twelfthPercent', 'collegeName', 'degree', 'branch',
        'yearOfPassing', 'rollNumber', 'aadhaar'
      ]
    },
    JOB: {
      name: 'Job Application',
      icon: '💼',
      urlKeywords: [
        'career', 'job', 'apply', 'recruit', 'hiring', 'talent',
        'position', 'vacancy', 'opportunity', 'application', 'hr',
        'linkedin', 'indeed', 'naukri', 'glassdoor'
      ],
      headingKeywords: [
        'job', 'career', 'apply', 'application', 'position', 'resume',
        'cover letter', 'experience', 'qualification', 'candidate'
      ],
      relevantFields: [
        'fullName', 'firstName', 'lastName', 'email', 'phone',
        'address', 'city', 'state', 'pincode', 'country',
        'company', 'designation', 'experience', 'skills',
        'collegeName', 'degree', 'yearOfPassing',
        'linkedin', 'github', 'website'
      ]
    },
    GOVERNMENT: {
      name: 'Government Form',
      icon: '🏛️',
      urlKeywords: [
        'gov', 'nic', 'govt', 'sarkari', 'rti', 'passport',
        'aadhar', 'aadhaar', 'pan', 'voter', 'ration', 'certificate',
        'digilocker', 'umang'
      ],
      headingKeywords: [
        'government', 'identity', 'verification', 'aadhaar', 'pan',
        'voter', 'passport', 'certificate', 'document', 'citizen'
      ],
      relevantFields: [
        'fullName', 'firstName', 'lastName', 'middleName',
        'fatherName', 'motherName', 'dob', 'gender',
        'email', 'phone', 'address', 'city', 'state', 'pincode',
        'nationality', 'religion', 'category', 'maritalStatus',
        'aadhaar', 'pan', 'voterId', 'passport'
      ]
    },
    GENERIC: {
      name: 'General Form',
      icon: '📋',
      urlKeywords: [],
      headingKeywords: [],
      relevantFields: null // null = all fields
    }
  };

  /**
   * Detect form type from page context
   */
  function detect() {
    const url = window.location.href.toLowerCase();
    const title = document.title.toLowerCase();

    // Gather heading text
    const headings = Array.from(document.querySelectorAll('h1, h2, h3, .heading, .title'))
      .map(el => el.textContent.trim().toLowerCase())
      .join(' ');

    const allText = url + ' ' + title + ' ' + headings;

    let bestType = 'GENERIC';
    let bestScore = 0;

    for (const [type, config] of Object.entries(FORM_TYPES)) {
      if (type === 'GENERIC') continue;

      let score = 0;

      for (const kw of config.urlKeywords) {
        if (url.includes(kw)) score += 3;
      }

      for (const kw of config.headingKeywords) {
        if (allText.includes(kw)) score += 2;
      }

      if (score > bestScore) {
        bestScore = score;
        bestType = type;
      }
    }

    // Only return specific type if confidence is above threshold
    if (bestScore < 4) bestType = 'GENERIC';

    return {
      type: bestType,
      ...FORM_TYPES[bestType],
      score: bestScore
    };
  }

  /**
   * Check if a field key is relevant for the detected form type
   */
  function isFieldRelevant(fieldKey, formType) {
    const config = FORM_TYPES[formType];
    if (!config || !config.relevantFields) return true; // generic = all relevant
    return config.relevantFields.includes(fieldKey);
  }

  return { detect, isFieldRelevant, FORM_TYPES };
})();

if (typeof window !== 'undefined') {
  window.FormDetector = FormDetector;
}
