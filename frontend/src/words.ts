import type { Lang } from "./model";
const words: Record<string, string> = {
  "Farm overview": "खेत का विवरण|शेतीचा आढावा",
  Overview: "सारांश|आढावा",
  Alerts: "सूचनाएँ|सूचना",
  Ask: "सलाह|विचारा",
  "My farm": "मेरा खेत|माझी शेती",
  Exit: "बाहर जाएँ|बाहेर पडा",
  Demo: "डेमो|नमुना",
  "Sample data": "नमूना डेटा|नमुना माहिती",
  "Frost risk": "पाले का खतरा|दंवाचा धोका",
  High: "अधिक|जास्त",
  Medium: "मध्यम|मध्यम",
  Low: "कम|कमी",
  "48-hour low": "48 घंटों का न्यूनतम|४८ तासांतील किमान",
  Temperature: "तापमान|तापमान",
  "Next 48 hours": "अगले 48 घंटे|पुढील ४८ तास",
  "Risk windows": "खतरे की अवधि|धोक्याचा कालावधी",
  "No elevated risk in this forecast.":
    "इस पूर्वानुमान में खतरा कम है।|या अंदाजात धोका कमी आहे.",
  Wind: "हवा|वारा",
  Cloud: "बादल|ढग",
  "Crop risk": "फसल का खतरा|पिकांचा धोका",
  Updated: "अपडेट|अद्ययावत",
  Refresh: "अपडेट करें|नवीन माहिती",
  "Simulate cold wave": "शीतलहर का डेमो|थंडीच्या लाटेचा नमुना",
  "Reset weather": "मौसम रीसेट करें|हवामान पूर्ववत करा",
  "Check local conditions before acting.":
    "पहले स्थानीय स्थिति जाँचें।|आधी स्थानिक परिस्थिती तपासा.",
  "Stale forecast. New alerts are paused.":
    "पुराना पूर्वानुमान। नई सूचनाएँ रुकी हैं।|जुना अंदाज. नवीन सूचना थांबल्या आहेत.",
  "Create a farm": "खेत जोड़ें|शेती नोंदवा",
  "Save farm": "खेत सहेजें|जतन करा",
  "Use my location": "मेरा स्थान लें|माझे स्थान वापरा",
  Latitude: "अक्षांश|अक्षांश",
  Longitude: "देशांतर|रेखांश",
  Name: "नाम|नाव",
  Village: "गाँव|गाव",
  Crops: "फसलें|पिके",
  Livestock: "पशुधन|पशुधन",
  "Alert language": "सूचना की भाषा|सूचनेची भाषा",
  "Enter coordinates manually.": "स्थान खुद दर्ज करें।|स्थान स्वतः भरा.",
  "Choose at least one crop or animal.":
    "कम से कम एक फसल या पशु चुनें।|किमान एक पीक किंवा प्राणी निवडा.",
  "Check coordinates. Use up to 6 decimal places.":
    "अक्षांश और देशांतर जाँचें। 6 दशमलव तक भरें।|अक्षांश आणि रेखांश तपासा. ६ दशांशांपर्यंत भरा.",
  "I agree to store this farm profile and receive web alerts.":
    "मैं प्रोफ़ाइल सहेजने और वेब सूचनाएँ पाने के लिए सहमत हूँ।|माझी माहिती जतन करण्यास व वेब सूचना मिळवण्यास मी सहमत आहे.",
  "Use sample details. This demo clears when you leave.":
    "नमूना जानकारी भरें। बाहर जाने पर डेटा मिट जाएगा।|नमुना माहिती भरा. बाहेर पडल्यावर ती हटवली जाईल.",
  "You cannot edit this profile after saving.":
    "सहेजने के बाद बदलाव नहीं कर सकते।|जतन केल्यावर बदल करता येणार नाहीत.",
  tomato: "टमाटर|टोमॅटो",
  grape: "अंगूर|द्राक्ष",
  banana: "केला|केळी",
  papaya: "पपीता|पपई",
  nursery: "पौधशाला|रोपवाटिका",
  wheat: "गेहूँ|गहू",
  onion: "प्याज|कांदा",
  goat: "बकरी|शेळी",
  cattle: "मवेशी|गुरे",
  poultry: "मुर्गियाँ|कोंबड्या",
  sheep: "भेड़|मेंढ्या",
  "Farm alerts": "खेत की सूचनाएँ|शेतीच्या सूचना",
  "No alerts yet": "अभी कोई सूचना नहीं|अजून सूचना नाहीत",
  Listen: "सुनें|ऐका",
  Stop: "रोकें|थांबवा",
  "Voice unavailable. Read the text below.":
    "आवाज़ उपलब्ध नहीं। नीचे पढ़ें।|आवाज उपलब्ध नाही. खाली वाचा.",
  Source: "स्रोत|स्रोत",
  Simulated: "नमूना|नमुना",
  "View alerts": "सूचनाएँ देखें|सूचना पहा",
  "Ask Frost Guard": "फ्रॉस्ट गार्ड से पूछें|फ्रॉस्ट गार्डला विचारा",
  "How do I protect tomatoes and goats from frost?":
    "टमाटर और बकरियों को पाले से कैसे बचाएँ?|टोमॅटो आणि शेळ्यांना दंवापासून कसे वाचवावे?",
  "Can frost form above zero?":
    "क्या शून्य से ऊपर पाला पड़ सकता है?|शून्यापेक्षा जास्त तापमानात दंव पडू शकते का?",
  "Ask about frost, crops or livestock.":
    "पाले, फसलों या पशुओं के बारे में पूछें।|दंव, पिके किंवा पशुधन याबद्दल विचारा.",
  "Send question": "प्रश्न भेजें|प्रश्न पाठवा",
  "Keep personal details out of questions.":
    "प्रश्न में निजी जानकारी न लिखें।|प्रश्नात वैयक्तिक माहिती लिहू नका.",
  "Try again": "फिर कोशिश करें|पुन्हा प्रयत्न करा",
  "Something went wrong. Try again.":
    "कुछ गलत हुआ। फिर कोशिश करें।|त्रुटी आली. पुन्हा प्रयत्न करा.",
  "Open sample farm": "नमूना खेत देखें|नमुना शेती पहा",
  "Early warning for farmers": "किसानों के लिए पूर्व चेतावनी|शेतकऱ्यांसाठी पूर्वसूचना",
  "See frost coming.": "पाले का पूर्वानुमान पाएँ।|दंवाचा अंदाज मिळवा.",
  "Protect your farm.": "अपना खेत बचाएँ।|शेतीचे रक्षण करा.",
  "See when temperatures could drop, which crops are at risk and how to prepare your farm.":
    "तापमान कब गिर सकता है, किन फसलों को खतरा है और क्या तैयारी करें, जानें।|तापमान कधी कमी होईल, कोणत्या पिकांना धोका आहे आणि काय तयारी करावी ते जाणून घ्या.",
  "Sign in": "साइन इन करें|साइन इन करा",
  "Create account": "खाता बनाएँ|खाते उघडा",
  "Confirm email": "ईमेल सत्यापित करें|ईमेल तपासा",
  Email: "ईमेल|ईमेल",
  Password: "पासवर्ड|पासवर्ड",
  "Email code": "ईमेल कोड|ईमेल कोड",
  "Send code again": "कोड फिर भेजें|कोड पुन्हा पाठवा",
  "Forgot password?": "पासवर्ड भूल गए?|पासवर्ड विसरलात?",
  "Reset password": "पासवर्ड बदलें|पासवर्ड बदला",
  "Send code": "कोड भेजें|कोड पाठवा",
  Back: "वापस|मागे",
  "Hourly forecast": "हर घंटे का पूर्वानुमान|तासानुसार अंदाज",
  "Voice alerts": "आवाज़ में सूचनाएँ|आवाजात सूचना",
  "Farm guidance": "कृषि सलाह|शेतीविषयक सल्ला",
  "See the next two days in Indian time.":
    "अगले दो दिन भारतीय समय में देखें।|पुढील दोन दिवस भारतीय वेळेनुसार पहा.",
  "Listen in your preferred language.": "अपनी भाषा में सुनें।|तुमच्या भाषेत ऐका.",
  "Read answers with sources.": "स्रोतों के साथ जवाब पढ़ें।|संदर्भांसह उत्तरे वाचा.",
  "Local demo": "स्थानीय डेमो|स्थानिक नमुना",
  Forecast: "पूर्वानुमान|अंदाज",
  "No high or medium risk in the next 48 hours.":
    "अगले 48 घंटों में कम खतरा है।|पुढील ४८ तासांत धोका कमी आहे.",
  "Forecast minimum": "अनुमानित न्यूनतम|अंदाजित किमान",
  "View forecast": "पूर्वानुमान देखें|अंदाज पहा",
  "New alert": "नई सूचना|नवीन सूचना",
  "Review before saving": "सहेजने से पहले जाँचें|जतन करण्यापूर्वी तपासा",
  "Cold threshold": "कम तापमान|कमी तापमान",
  "Cool temperature": "ठंडा मौसम|थंड हवामान",
  "Sensitive crop": "संवेदनशील फसल|संवेदनशील पीक",
  "Clear, calm night": "साफ, शांत रात|निरभ्र, शांत रात्र",
  "Above watch threshold": "तापमान सामान्य सीमा में|तापमान मर्यादेच्या वर",
  "Already in inbox": "पहले से मौजूद|आधीच उपलब्ध",
  "Sign in again": "फिर साइन इन करें|पुन्हा साइन इन करा",
  "Browser voice": "ब्राउज़र की आवाज़|ब्राउझरचा आवाज",
  "Sample farm": "नमूना खेत|नमुना शेती",
};
export const languages = { en: "English", hi: "हिन्दी", mr: "मराठी" };
export function translate(lang: Lang) {
  return (key: string) =>
    lang === "en" ? key : words[key]?.split("|")[lang === "hi" ? 0 : 1] || key;
}
export type T = ReturnType<typeof translate>;
