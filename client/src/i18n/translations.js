export const translations = {
  en: {
    brand: 'GUARDIAN',
    subtitle: 'THE THREAT WITHIN',
    tagline: 'Your Safety. Your Control.',
    nav: {
      overview: 'Dashboard',
      contacts: 'Trusted Contacts',
      location: 'Live GPS & Safe Places',
      timer: 'Safety Timer',
      history: 'Emergency History',
      notifications: 'Notifications',
      profile: 'Profile & Settings',
      responder: 'Responder Portal',
      admin: 'Admin Management',
      logout: 'Logout',
    },
    sos: {
      activateBtn: 'ACTIVATE SOS',
      holdHint: 'Hold 2.5s or Tap Sequence',
      cancelCountdown: 'Cancel SOS',
      call112: 'Call 112 (India Emergency)',
    },
    common: {
      save: 'Save Changes',
      cancel: 'Cancel',
      loading: 'Loading...',
      verified: 'Verified',
      unverified: 'Unverified',
      pending: 'Pending',
    },
  },
  hi: {
    brand: 'गार्जियन',
    subtitle: 'THE THREAT WITHIN',
    tagline: 'आपकी सुरक्षा। आपका नियंत्रण।',
    nav: {
      overview: 'डैशबोर्ड',
      contacts: 'विश्वसनीय संपर्क',
      location: 'लाइव GPS और सुरक्षित स्थान',
      timer: 'सुरक्षा टाइमर',
      history: 'आपातकालीन इतिहास',
      notifications: 'सूचनाएं',
      profile: 'प्रोफ़ाइल और सेटिंग्स',
      responder: 'रिस्पॉन्डर पोर्टल',
      admin: 'प्रशासन प्रबंधन',
      logout: 'लॉग आउट',
    },
    sos: {
      activateBtn: 'SOS सक्रिय करें',
      holdHint: '2.5 सेकंड दबाएं या टैप करें',
      cancelCountdown: 'SOS रद्द करें',
      call112: '112 पर कॉल करें (आपातकालीन)',
    },
    common: {
      save: 'परिवर्तन सहेजें',
      cancel: 'रद्द करें',
      loading: 'लोड हो रहा है...',
      verified: 'सत्यापित',
      unverified: 'असत्यापित',
      pending: 'लंबित',
    },
  },
};

export function getTranslator(lang = 'en') {
  return translations[lang] || translations.en;
}
