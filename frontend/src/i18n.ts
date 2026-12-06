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
 * Converts technical backend status codes into simple everyday Traffic-Light labels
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
          ? '✅ पूरा हो गया (बिल जमा)'
          : lang === 'MR'
          ? '✅ पूर्ण झाले (बिल जमा)'
          : '✅ Completed (Bill Saved)',
      colorClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    };
  }

  if (s.includes('APPROVED')) {
    return {
      label:
        lang === 'HI'
          ? '🟢 मंजूर (पैसे पास) — बिल फोटो डालें'
          : lang === 'MR'
          ? '🟢 मंजूर (पैसे पास) — बिल फोटो टाका'
          : '🟢 Approved — Upload Bill Photo',
      colorClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    };
  }

  if (s === 'REJECTED') {
    return {
      label:
        lang === 'HI'
          ? '🔴 नामंजूर (रद्द)'
          : lang === 'MR'
          ? '🔴 नामंजूर (रद्द)'
          : '🔴 Cancelled by Owner',
      colorClass: 'bg-red-100 text-red-800 border-red-300',
    };
  }

  return {
    label:
      lang === 'HI'
        ? '🟡 मालिक की मंजूरी बाकी है'
        : lang === 'MR'
        ? '🟡 मालकाची मंजुरी बाकी आहे'
        : '🟡 Waiting for Owner Approval',
    colorClass: 'bg-amber-100 text-amber-900 border-amber-300',
  };
}

export const APP_I18N: Record<LangCode, Record<string, string>> = {
  EN: {
    appSub: 'Simple Driver & Owner App',
    downloadApp: 'Download App',
    driverLoginTab: 'Driver Login',
    ownerLoginTab: 'Owner Login',
    newCompanyTab: 'New Company',
    mobileLabel: '10-Digit Mobile Number',
    pinLabel: '4-Digit PIN',
    loginDriverBtn: 'Open My App',
    loginOwnerBtn: 'Open Owner Dashboard',
    quickDemoTitle: '⚡ 1-Tap Test Logins (No Typing Needed)',
    quickDemoSub: 'Tap any button below to open that screen immediately:',

    // Driver Tabs & Cards
    tabActions: '⚡ My Buttons',
    tabChat: '💬 Owner Chat & Status',
    tapAnyButton: 'Tap a button below (No typing needed):',
    fuelCard: '⛽ Request Fuel',
    fuelSub: 'Tap amount & send',
    maintCard: '🔧 Garage Repair',
    maintSub: 'Up to ₹500 Auto-Pass',
    emergencyCard: '🚨 Breakdown Help',
    emergencySub: 'Tyre / Battery / Help',
    salaryCard: '💵 Pay & Advance',
    salarySub: '10th Hisaab & Advance',
    tollCard: '🛣️ FASTag / Toll',
    tollSub: 'Send Toll Receipt',
    docsCard: '📄 Vehicle Papers',
    docsSub: 'PUC, Insurance, Permit',
    chatTitle: '💬 Chat & Request Status with Owner',
    typeMessage: 'Write message or tap Mic...',
    sendBtn: 'Send',
    recordVoice: '🎤 Speak',
    recording: '🔴 Send Voice',
    uploadBill: '📷 Take Photo of Final Bill',
    tapAmount: '1. Tap Amount (₹):',
    tapProblem: '1. Tap Problem:',
    tapReason: '2. Tap Reason:',
    takePhotoOptional: '📷 Take Photo (Optional)',
    submitNow: '✅ Send Now',

    // Owner 4 Simple Tabs
    ownerTab1: '💬 Chat & Approvals',
    ownerTab2: '👥 Drivers & Vehicles',
    ownerTab3: '📒 Monthly Hisaab & Logs',
    ownerTab4: '📊 Google Sheet',
    pendingApprovalsTitle: '⏳ Waiting for Your Approval',
    noPending: '🎉 All requests are approved! Nothing pending.',
    approveBtn: '✅ Approve',
    rejectBtn: '❌ Reject',
  },
  HI: {
    appSub: 'आसान ड्राइवर और मालिक ऐप',
    downloadApp: 'ऐप डाउनलोड करें',
    driverLoginTab: 'ड्राइवर लॉगिन',
    ownerLoginTab: 'मालिक लॉगिन',
    newCompanyTab: 'नई कंपनी',
    mobileLabel: '10 अंकों का मोबाइल नंबर',
    pinLabel: '4 अंकों का पिन (PIN)',
    loginDriverBtn: 'मेरा ऐप खोलें',
    loginOwnerBtn: 'मालिक डैशबोर्ड खोलें',
    quickDemoTitle: '⚡ 1-टैप टेस्ट लॉगिन (बिना टाइप किए खोलें)',
    quickDemoSub: 'नीचे किसी भी बटन को दबाकर तुरंत देखें:',

    // Driver Tabs & Cards
    tabActions: '⚡ काम के बटन',
    tabChat: '💬 मालिक चैट और स्टेटस',
    tapAnyButton: 'नीचे कोई भी बटन दबाएं (टाइप करने की ज़रूरत नहीं):',
    fuelCard: '⛽ फ्यूल (ईंधन) मांगें',
    fuelSub: 'रुपये चुनें और भेजें',
    maintCard: '🔧 गैरेज रिपेयर',
    maintSub: '₹500 तक तुरंत पास',
    emergencyCard: '🚨 गाड़ी ब्रेकडाउन मदद',
    emergencySub: 'टायर / बैटरी / मदद',
    salaryCard: '💵 पगार और एडवांस',
    salarySub: '10 तारीख हिसाब',
    tollCard: '🛣️ फास्टैग / टोल',
    tollSub: 'टोल पर्ची भेजें',
    docsCard: '📄 गाड़ी के कागज़ात',
    docsSub: 'पीयूसी, बीमा, फिटनेस',
    chatTitle: '💬 मालिक से बातचीत और स्टेटस',
    typeMessage: 'संदेश लिखें या माइक दबाकर बोलें...',
    sendBtn: 'भेजें',
    recordVoice: '🎤 बोलें',
    recording: '🔴 आवाज़ भेजें',
    uploadBill: '📷 पक्के बिल का फोटो खींचें',
    tapAmount: '1. रकम चुनें (₹):',
    tapProblem: '1. क्या काम है चुनें:',
    tapReason: '2. कारण चुनें:',
    takePhotoOptional: '📷 फोटो खींचें (अगर है)',
    submitNow: '✅ अभी भेजें',

    // Owner 4 Simple Tabs
    ownerTab1: '💬 चैट और मंजूरी (Approvals)',
    ownerTab2: '👥 ड्राइवर और गाड़ियां',
    ownerTab3: '📒 महीने का हिसाब (Hisaab)',
    ownerTab4: '📊 गूगल शीट (Sheet)',
    pendingApprovalsTitle: '⏳ आपकी मंजूरी के लिए रुके हुए काम',
    noPending: '🎉 सभी काम मंजूर हो चुके हैं! कुछ भी बाकी नहीं है।',
    approveBtn: '✅ मंजूर करें',
    rejectBtn: '❌ रद्द करें',
  },
  MR: {
    appSub: 'सोपे ड्रायव्हर आणि मालक ॲप',
    downloadApp: 'ॲप डाउनलोड करा',
    driverLoginTab: 'ड्रायव्हर लॉगिन',
    ownerLoginTab: 'मालक लॉगिन',
    newCompanyTab: 'नवीन कंपनी',
    mobileLabel: '१० अंकी मोबाईल नंबर',
    pinLabel: '४ अंकी पिन (PIN)',
    loginDriverBtn: 'माझे ॲप उघडा',
    loginOwnerBtn: 'मालक डॅशबोर्ड उघडा',
    quickDemoTitle: '⚡ १-टॅप टेस्ट लॉगिन (टाईप न करता उघडा)',
    quickDemoSub: 'खालील कोणतेही बटण दाबून लगेच पहा:',

    // Driver Tabs & Cards
    tabActions: '⚡ कामाची बटणे',
    tabChat: '💬 मालक चॅट आणि स्टेटस',
    tapAnyButton: 'खालील कोणतेही बटण दाबा (टाईप करण्याची गरज नाही):',
    fuelCard: '⛽ इंधन (Fuel) मागणी',
    fuelSub: 'रक्कम निवडा आणि पाठवा',
    maintCard: '🔧 गॅरेज रिपेअर',
    maintSub: '₹५०० पर्यंत लगेच पास',
    emergencyCard: '🚨 गाडी ब्रेकडाऊन मदत',
    emergencySub: 'टायर / बॅटरी / मदत',
    salaryCard: '💵 पगार आणि उचल (Advance)',
    salarySub: '१० तारखेचा हिशोब',
    tollCard: '🛣️ फास्टॅग / टोल',
    tollSub: 'टोल पावती पाठवा',
    docsCard: '📄 गाडीची कागदपत्रे',
    docsSub: 'पीयूसी, इन्शुरन्स, फिटनेस',
    chatTitle: '💬 मालकासोबत चॅट आणि स्टेटस',
    typeMessage: 'मेसेज लिहा किंवा माईक दाबून बोला...',
    sendBtn: 'पाठवा',
    recordVoice: '🎤 बोला',
    recording: '🔴 आवाज पाठवा',
    uploadBill: '📷 पक्क्या बिलाचा फोटो काढा',
    tapAmount: '१. रक्कम निवडा (₹):',
    tapProblem: '१. काय काम आहे निवडा:',
    tapReason: '२. कारण निवडा:',
    takePhotoOptional: '📷 फोटो काढा (असल्यास)',
    submitNow: '✅ आता पाठवा',

    // Owner 4 Simple Tabs
    ownerTab1: '💬 चॅट आणि मंजुरी (Approvals)',
    ownerTab2: '👥 ड्रायव्हर आणि गाड्या',
    ownerTab3: '📒 महिन्याचा हिशोब (Hisaab)',
    ownerTab4: '📊 गुगल शीट (Sheet)',
    pendingApprovalsTitle: '⏳ तुमच्या मंजुरीसाठी प्रलंबित कामे',
    noPending: '🎉 सर्व कामे मंजूर झाली आहेत!',
    approveBtn: '✅ मंजूर करा',
    rejectBtn: '❌ रद्द करा',
  },
};

export const DRIVER_I18N = APP_I18N;
