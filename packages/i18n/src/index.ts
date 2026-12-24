import type { Locale } from '@pamch/shared-types';

export const dictionaries = {
  en: {
    brandName: 'Punjab Ayurved Medical College and Hospital',
    brandShort: 'PAMCH',
    tagline: 'Established 2008 · Sri Ganganagar, Rajasthan',
    nav: {
      home: 'Home',
      about: 'About',
      academics: 'Academics',
      admissions: 'Admissions',
      hospital: 'Hospital',
      freeConsult: 'Video Consultation',
      pharmacy: 'Order Medicines',
      ncism: 'NCISM Disclosure',
      portal: 'My Orders & Rx',
      admin: 'Admin',
      contact: 'Contact',
      login: 'Sign In',
      search: 'Search',
    },
    emergency: {
      banner:
        'Medical emergency? Do not use online consultation. Call 108 (Ambulance) or 112 (Emergency) immediately.',
    },
    common: {
      placeholderTag: 'TO BE PROVIDED',
      readMore: 'Read more',
      submit: 'Submit',
      cancel: 'Cancel',
      freeFee: 'Free (₹0)',
      rxRequired: 'Prescription Required',
      scheduleE1: 'Schedule E(1) — Strict Prescription Only',
      preLaunchNotice:
        'Online pharmacy ordering is currently OFF pending licence verification.',
    },
  },
  hi: {
    brandName: 'पंजाब आयुर्वेद मेडिकल कॉलेज एवं चिकित्सालय',
    brandShort: 'PAMCH',
    tagline: 'स्थापना 2008 · श्री गंगानगर, राजस्थान',
    nav: {
      home: 'मुख्य पृष्ठ',
      about: 'परिचय',
      academics: 'शिक्षा',
      admissions: 'प्रवेश',
      hospital: 'चिकित्सालय',
      freeConsult: 'वीडियो परामर्श',
      pharmacy: 'दवा ऑर्डर करें',
      ncism: 'NCISM प्रकटीकरण',
      portal: 'मेरे ऑर्डर एवं पर्ची',
      admin: 'एडमिन',
      contact: 'संपर्क',
      login: 'लॉगिन',
      search: 'खोजें',
    },
    emergency: {
      banner:
        'आपातकालीन स्थिति में ऑनलाइन परामर्श का उपयोग न करें। तुरंत 108 (एम्बुलेंस) या 112 पर कॉल करें।',
    },
    common: {
      placeholderTag: 'प्रदान किया जाना शेष',
      readMore: 'और पढ़ें',
      submit: 'जमा करें',
      cancel: 'रद्द करें',
      freeFee: 'निःशुल्क (₹0)',
      rxRequired: 'प्रिस्क्रिप्शन आवश्यक',
      scheduleE1: 'अनुसूची E(1) — केवल प्रिस्क्रिप्शन पर',
      preLaunchNotice:
        'लाइसेंस सत्यापन लंबित होने के कारण ऑनलाइन फार्मेसी ऑर्डर अभी बंद है।',
    },
  },
  pa: {
    // Punjabi scaffold — full verified translation pending college sign-off
    brandName: 'ਪੰਜਾਬ ਆਯੁਰਵੇਦ ਮੈਡੀਕਲ ਕਾਲਜ ਅਤੇ ਹਸਪਤਾਲ',
    brandShort: 'PAMCH',
    tagline: 'ਸਥਾਪਨਾ 2008 · ਸ੍ਰੀ ਗੰਗਾਨਗਰ, ਰਾਜਸਥਾਨ',
    nav: {
      home: 'ਮੁੱਖ ਪੰਨਾ',
      about: 'ਬਾਰੇ',
      academics: 'ਸਿੱਖਿਆ',
      admissions: 'ਦਾਖਲਾ',
      hospital: 'ਹਸਪਤਾਲ',
      freeConsult: 'ਵੀਡੀਓ ਸਲਾਹ',
      pharmacy: 'ਦਵਾਈਆਂ ਮੰਗਵਾਓ',
      ncism: 'NCISM ਵੇਰਵੇ',
      portal: 'ਮੇਰੇ ਆਰਡਰ',
      admin: 'ਐਡਮਿਨ',
      contact: 'ਸੰਪਰਕ',
      login: 'ਲੌਗਇਨ',
      search: 'ਖੋਜੋ',
    },
    emergency: {
      banner:
        'ਐਮਰਜੈਂਸੀ ਵਿੱਚ ਆਨਲਾਈਨ ਸਲਾਹ ਨਾ ਲਓ। ਤੁਰੰਤ 108 ਜਾਂ 112 ਤੇ ਕਾਲ ਕਰੋ।',
    },
    common: {
      placeholderTag: 'TO BE PROVIDED',
      readMore: 'ਹੋਰ ਪੜ੍ਹੋ',
      submit: 'ਜਮ੍ਹਾਂ ਕਰੋ',
      cancel: 'ਰੱਦ ਕਰੋ',
      freeFee: 'ਮੁਫ਼ਤ (₹0)',
      rxRequired: 'ਪ੍ਰਿਸਕ੍ਰਿਪਸ਼ਨ ਲਾਜ਼ਮੀ',
      scheduleE1: 'Schedule E(1) — ਕੇਵਲ ਪ੍ਰਿਸਕ੍ਰਿਪਸ਼ਨ',
      preLaunchNotice: 'ਲਾਇਸੈਂਸ ਤਸਦੀਕ ਤੱਕ ਆਨਲਾਈਨ ਫਾਰਮੇਸੀ ਬੰਦ ਹੈ।',
    },
  },
} as const;

export type Dictionary = (typeof dictionaries)['en'];

export function getDictionary(locale: Locale = 'en') {
  return dictionaries[locale] ?? dictionaries.en;
}

/** Formats integer paise into INR string (e.g., 15000 -> "₹150.00"). */
export function formatPaiseToINR(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}

/** Formats a UTC Date or ISO string in IST (Asia/Kolkata). */
export function formatDateIST(
  value: Date | string,
  options: Intl.DateTimeFormatOptions = {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  },
): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    ...options,
  }).format(date);
}

export function formatDateTimeIST(value: Date | string): string {
  return formatDateIST(value, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}
