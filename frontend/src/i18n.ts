export type LangCode = 'EN' | 'HI' | 'MR';

const LANG_STORAGE_KEY = 'ns_tours_lang';

export function getSavedLang(): LangCode {
  const saved = localStorage.getItem(LANG_STORAGE_KEY);
  if (saved === 'HI' || saved === 'MR' || saved === 'EN') return saved;
  return 'EN';
}

export function saveLang(lang: LangCode) {
  localStorage.setItem(LANG_STORAGE_KEY, lang);
}

/**
 * Converts backend status codes into clear, scannable status labels
 */
export function formatSimpleStatus(status: string, lang: LangCode): {
  label: string;
  colorClass: string;
} {
  const s = String(status || '').toUpperCase();

  if (s === 'BILL_VERIFIED' || s === 'RESOLVED') {
    return {
      label:
        lang === 'HI'
          ? 'पूरा हो गया (बिल जमा)'
          : lang === 'MR'
          ? 'पूर्ण झाले (बिल जमा)'
          : 'Completed · Bill Saved',
      colorClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    };
  }

  if (s.includes('APPROVED')) {
    return {
      label:
        lang === 'HI'
          ? 'मंजूर — बिल फोटो डालें'
          : lang === 'MR'
          ? 'मंजूर — बिल फोटो टाका'
          : 'Approved · Upload Bill Photo',
      colorClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    };
  }

  if (s === 'REJECTED') {
    return {
      label:
        lang === 'HI'
          ? 'नामंजूर (रद्द)'
          : lang === 'MR'
          ? 'नामंजूर (रद्द)'
          : 'Declined by Owner',
      colorClass: 'bg-red-50 text-red-800 border-red-200',
    };
  }

  return {
    label:
      lang === 'HI'
        ? 'मालिक की मंजूरी बाकी है'
        : lang === 'MR'
        ? 'मालकाची मंजुरी बाकी आहे'
        : 'Pending Owner Approval',
    colorClass: 'bg-amber-50 text-amber-900 border-amber-200',
  };
}

export function formatDocType(raw: string): string {
  const map: Record<string, string> = {
    PUC_CERTIFICATE: 'PUC Certificate',
    COMPREHENSIVE_INSURANCE: 'Comprehensive Insurance',
    FITNESS_CERTIFICATE: 'Fitness Certificate',
    NATIONAL_PERMIT: 'National Permit',
    STATE_PERMIT: 'State Permit',
    RC_BOOK: 'RC Book',
    ROAD_TAX: 'Road Tax',
  };
  const key = String(raw || '').toUpperCase().trim();
  if (map[key]) return map[key];
  return key
    .split('_')
    .filter(Boolean)
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(' ');
}

export const APP_I18N: Record<LangCode, Record<string, string>> = {
  EN: {
    appSub: 'Fuel approvals, live GPS & 10th-of-month settlement',
    portalHeading: 'Fleet Operations Portal',
    portalSub: 'Sign in to manage vehicles, approvals, live GPS, and monthly settlements.',
    downloadApp: 'Install App',
    driverLoginTab: 'Driver',
    ownerLoginTab: 'Owner',
    newCompanyTab: 'Register',
    mobileLabel: '10-Digit Mobile Number',
    pinLabel: '4-Digit PIN',
    loginDriverBtn: 'Sign In to Driver App',
    loginOwnerBtn: 'Sign In to Owner Dashboard',

    // Driver Tabs & Cards
    tabActions: 'Actions',
    tabChat: 'Owner Chat',
    tapAnyButton: 'Select a request below to submit immediately:',
    fuelCard: 'Request Fuel',
    fuelSub: 'Log odometer & amount',
    maintCard: 'Garage Repair',
    maintSub: 'Up to ₹500 auto-approved',
    emergencyCard: 'Breakdown Help',
    emergencySub: 'Tyre, battery & roadside support',
    salaryCard: 'Pay & Advance',
    salarySub: '10th monthly settlement',
    tollCard: 'FASTag / Toll',
    tollSub: 'Submit toll receipt',
    docsCard: 'Vehicle Papers',
    docsSub: 'PUC, insurance & permit',
    chatTitle: 'Owner Chat & Request Status',
    typeMessage: 'Write a message or record voice...',
    sendBtn: 'Send',
    recordVoice: 'Voice',
    recording: 'Send Voice',
    uploadBill: 'Upload Final Bill Photo',
    tapAmount: '1. Select Amount (₹)',
    tapProblem: '1. Select Issue',
    tapReason: '2. Select Reason',
    takePhotoOptional: 'Attach Photo (Optional)',
    submitNow: 'Submit Request',

    // Owner Navigation Tabs
    ownerTab1: 'Messages & Approvals',
    ownerTab2: 'Drivers & Vehicles',
    ownerTab3: 'Monthly Settlement',
    ownerTab4: 'Google Sheet',
    pendingApprovalsTitle: 'Pending Approvals',
    noPending: 'No pending approvals.',
    approveBtn: 'Approve',
    rejectBtn: 'Decline',
  },
  HI: {
    appSub: 'फ्यूल मंजूरी, लाइव GPS और 10 तारीख का हिसाब',
    portalHeading: 'फ्लीट संचालन पोर्टल',
    portalSub: 'गाड़ियां, मंजूरी, लाइव GPS और महीने का हिसाब देखने के लिए लॉगिन करें।',
    downloadApp: 'ऐप इंस्टॉल करें',
    driverLoginTab: 'ड्राइवर',
    ownerLoginTab: 'मालिक',
    newCompanyTab: 'नई कंपनी',
    mobileLabel: '10 अंकों का मोबाइल नंबर',
    pinLabel: '4 अंकों का पिन (PIN)',
    loginDriverBtn: 'ड्राइवर ऐप खोलें',
    loginOwnerBtn: 'मालिक डैशबोर्ड खोलें',

    // Driver Tabs & Cards
    tabActions: 'काम के बटन',
    tabChat: 'मालिक चैट',
    tapAnyButton: 'तुरंत भेजने के लिए नीचे कोई विकल्प चुनें:',
    fuelCard: 'फ्यूल (ईंधन) मांगें',
    fuelSub: 'रुपये चुनें और भेजें',
    maintCard: 'गैरेज रिपेयर',
    maintSub: '₹500 तक तुरंत पास',
    emergencyCard: 'ब्रेकडाउन मदद',
    emergencySub: 'टायर, बैटरी और मदद',
    salaryCard: 'पगार और एडवांस',
    salarySub: '10 तारीख हिसाब',
    tollCard: 'फास्टैग / टोल',
    tollSub: 'टोल पर्ची भेजें',
    docsCard: 'गाड़ी के कागज़ात',
    docsSub: 'पीयूसी, बीमा, फिटनेस',
    chatTitle: 'मालिक से बातचीत और स्टेटस',
    typeMessage: 'संदेश लिखें या माइक दबाकर बोलें...',
    sendBtn: 'भेजें',
    recordVoice: 'बोलें',
    recording: 'आवाज़ भेजें',
    uploadBill: 'पक्के बिल का फोटो अपलोड करें',
    tapAmount: '1. रकम चुनें (₹)',
    tapProblem: '1. समस्या चुनें',
    tapReason: '2. कारण चुनें',
    takePhotoOptional: 'फोटो जोड़ें (वैकल्पिक)',
    submitNow: 'अभी भेजें',

    // Owner Navigation Tabs
    ownerTab1: 'चैट और मंजूरी',
    ownerTab2: 'ड्राइवर और गाड़ियां',
    ownerTab3: 'महीने का हिसाब',
    ownerTab4: 'गूगल शीट',
    pendingApprovalsTitle: 'मंजूरी के लिए रुके काम',
    noPending: 'सभी काम मंजूर हो चुके हैं। कुछ भी बाकी नहीं है।',
    approveBtn: 'मंजूर करें',
    rejectBtn: 'रद्द करें',
  },
  MR: {
    appSub: 'इंधन मंजुरी, लाईव्ह GPS आणि १० तारखेचा हिशोब',
    portalHeading: 'फ्लीट संचालन पोर्टल',
    portalSub: 'गाड्या, मंजुरी, लाईव्ह GPS आणि महिन्याचा हिशोब पाहण्यासाठी लॉगिन करा.',
    downloadApp: 'ॲप इन्स्टॉल करा',
    driverLoginTab: 'ड्रायव्हर',
    ownerLoginTab: 'मालक',
    newCompanyTab: 'नवीन कंपनी',
    mobileLabel: '१० अंकी मोबाईल नंबर',
    pinLabel: '४ अंकी पिन (PIN)',
    loginDriverBtn: 'ड्रायव्हर ॲप उघडा',
    loginOwnerBtn: 'मालक डॅशबोर्ड उघडा',

    // Driver Tabs & Cards
    tabActions: 'कामाची बटणे',
    tabChat: 'मालक चॅट',
    tapAnyButton: 'लगेच पाठवण्यासाठी खालील पर्याय निवडा:',
    fuelCard: 'इंधन (Fuel) मागणी',
    fuelSub: 'रक्कम निवडा आणि पाठवा',
    maintCard: 'गॅरेज रिपेअर',
    maintSub: '₹५०० पर्यंत लगेच पास',
    emergencyCard: 'ब्रेकडाऊन मदत',
    emergencySub: 'टायर, बॅटरी आणि मदत',
    salaryCard: 'पगार आणि उचल',
    salarySub: '१० तारखेचा हिशोब',
    tollCard: 'फास्टॅग / टोल',
    tollSub: 'टोल पावती पाठवा',
    docsCard: 'गाडीची कागदपत्रे',
    docsSub: 'पीयूसी, इन्शुरन्स, फिटनेस',
    chatTitle: 'मालकासोबत चॅट आणि स्टेटस',
    typeMessage: 'मेसेज लिहा किंवा माईक दाबून बोला...',
    sendBtn: 'पाठवा',
    recordVoice: 'बोला',
    recording: 'आवाज पाठवा',
    uploadBill: 'पक्क्या बिलाचा फोटो अपलोड करा',
    tapAmount: '१. रक्कम निवडा (₹)',
    tapProblem: '१. समस्या निवडा',
    tapReason: '२. कारण निवडा',
    takePhotoOptional: 'फोटो जोडा (पर्यायी)',
    submitNow: 'आता पाठवा',

    // Owner Navigation Tabs
    ownerTab1: 'चॅट आणि मंजुरी',
    ownerTab2: 'ड्रायव्हर आणि गाड्या',
    ownerTab3: 'महिन्याचा हिशोब',
    ownerTab4: 'गुगल शीट',
    pendingApprovalsTitle: 'तुमच्या मंजुरीसाठी प्रलंबित कामे',
    noPending: 'सर्व कामे मंजूर झाली आहेत.',
    approveBtn: 'मंजूर करा',
    rejectBtn: 'रद्द करा',
  },
};

export const DRIVER_I18N = APP_I18N;
