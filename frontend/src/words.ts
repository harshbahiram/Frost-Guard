import type { Lang } from "./model";
const words: Record<string, string> = {
  email_pending: "भेजने की प्रतीक्षा|पाठवण्याची प्रतीक्षा",
  "Data and privacy": "डेटा और गोपनीयता|माहिती व गोपनीयता",
  "Your email is managed by Cognito. Farm details and coordinates are stored in AWS Sydney. Rounded coordinates are used to request weather.":
    "ईमेल Cognito में है। खेत और स्थान AWS Sydney में सहेजे जाते हैं। मौसम के लिए लगभग स्थान भेजा जाता है।|ईमेल Cognito मध्ये आहे. शेत व स्थान AWS Sydney मध्ये जतन होते. हवामानासाठी जवळचे स्थान पाठवले जाते.",
  "AI chat sends your question and up to three earlier questions to Bedrock. Do not include personal details. Alerts expire after 30 days and stored voice clips after 7 days.":
    "एआई चैट आपका सवाल और तीन पिछले सवाल Bedrock को भेजती है। निजी जानकारी न लिखें। सूचनाएँ ३० दिन और आवाज़ रिकॉर्डिंग ७ दिन बाद हटती हैं।|एआय संवाद तुमचा प्रश्न व तीन मागील प्रश्न Bedrock कडे पाठवतो. वैयक्तिक माहिती लिहू नका. सूचना ३० दिवसांनी व आवाज ७ दिवसांनी कालबाह्य होतो.",
  "Use the notification preferences to pause alerts or stop email. Browser voice features may use your browser's speech service.":
    "सूचना सेटिंग से अलर्ट या ईमेल बंद करें। ब्राउज़र आवाज़ सुविधा अपनी सेवा उपयोग कर सकती है।|सूचना सेटिंगमधून सूचना किंवा ईमेल बंद करा. ब्राउझर आवाज सुविधा त्याची सेवा वापरू शकते.",

  "Service is being configured. Please return later.":
    "सेवा तैयार की जा रही है। बाद में आएँ।|सेवा तयार होत आहे. नंतर भेट द्या.",
  "Hourly question limit reached. Try again later.":
    "प्रश्नों की प्रति घंटा सीमा पूरी हुई। बाद में पूछें।|तासाची प्रश्न मर्यादा पूर्ण झाली. नंतर विचारा.",
  "Voice input uses your browser speech service.":
    "आवाज़ इनपुट ब्राउज़र सेवा का उपयोग करता है।|आवाज इनपुट ब्राउझर सेवा वापरतो.",
  "Microphone unavailable. Type your question.":
    "माइक्रोफ़ोन उपलब्ध नहीं। सवाल लिखें।|मायक्रोफोन उपलब्ध नाही. प्रश्न लिहा.",
  "Stop recording": "रिकॉर्डिंग बंद करें|रेकॉर्डिंग थांबवा",
  "Speak question": "सवाल बोलें|प्रश्न बोला",
  Cancel: "रद्द करें|रद्द करा",
  "Use up to 20 entries of 60 characters per category.":
    "हर श्रेणी में अधिकतम २० नाम, ६० अक्षर।|प्रत्येक वर्गात जास्तीत जास्त २० नावे, ६० अक्षरे.",
  "Other animals (comma separated)":
    "अन्य पशु (अल्पविराम से अलग)|इतर प्राणी (स्वल्पविरामाने वेगळे)",
  "Other crops (comma separated)":
    "अन्य फसलें (अल्पविराम से अलग)|इतर पिके (स्वल्पविरामाने वेगळी)",
  "Save your farm location for accurate weather forecasts. You can update it anytime.":
    "मौसम के लिए खेत का स्थान सहेजें। आप इसे बदल सकते हैं।|हवामानासाठी शेताचे स्थान जतन करा. ते कधीही बदलू शकता.",
  "Email delivery depends on the configured email service. Web inbox alerts remain available.":
    "ईमेल सेवा की उपलब्धता पर निर्भर है। वेब इनबॉक्स उपलब्ध रहेगा।|ईमेल सेवेनुसार वितरण होते. वेब इनबॉक्स उपलब्ध राहील.",
  email_unavailable: "उपलब्ध नहीं|उपलब्ध नाही",
  email_sent: "भेजा गया|पाठवले",
  "Email delivery": "ईमेल भेजना|ईमेल वितरण",
  "Email alerts": "ईमेल सूचनाएँ|ईमेल सूचना",
  "Receive a notification while this site is open. Your alerts stay in the inbox.":
    "साइट खुली होने पर सूचना पाएँ। सूचनाएँ इनबॉक्स में रहेंगी।|साइट उघडी असताना सूचना मिळवा. सूचना इनबॉक्समध्ये राहतील.",
  "Browser notifications unavailable.":
    "ब्राउज़र सूचनाएँ उपलब्ध नहीं।|ब्राउझर सूचना उपलब्ध नाहीत.",
  "Disable browser notifications": "ब्राउज़र सूचना बंद करें|ब्राउझर सूचना बंद करा",
  "Enable browser notifications": "ब्राउज़र सूचना चालू करें|ब्राउझर सूचना सुरू करा",
  "Browser notifications": "ब्राउज़र सूचनाएँ|ब्राउझर सूचना",
  "Notification preferences": "सूचना सेटिंग|सूचना प्राधान्ये",
  "AI can reorder trusted guidance. Personal details are excluded.":
    "एआई विश्वसनीय सलाह को प्राथमिकता देता है। निजी जानकारी नहीं भेजी जाती।|एआय विश्वसनीय सल्ल्याला प्राधान्य देतो. वैयक्तिक माहिती पाठवली जात नाही.",
  "AI-prioritized guidance":
    "एआई प्राथमिकता वाली सलाह|एआय प्राधान्य असलेले मार्गदर्शन",
  "AI alert prioritization": "एआई सलाह प्राथमिकता|एआय सल्ला प्राधान्य",
  "Minimum alert risk": "न्यूनतम खतरा|किमान धोका",
  "Frost alerts": "पाले की सूचनाएँ|दंवाच्या सूचना",
  "Weather unavailable": "मौसम उपलब्ध नहीं|हवामान उपलब्ध नाही",
  "Edit farm and preferences": "खेत और सेटिंग बदलें|शेत व सेटिंग बदला",
  Paused: "रुका|थांबवले",
  Disabled: "बंद|बंद",
  Enabled: "चालू|सुरू",
  Forecast: "पूर्वानुमान|अंदाज",
  "Farm assistant": "कृषि सहायक|शेती सहाय्यक",
  "Ask assistant": "सहायक से पूछें|सहाय्यकाला विचारा",
  "Good morning": "सुप्रभात|सुप्रभात",
  "Good afternoon": "नमस्ते|नमस्कार",
  "Good evening": "शुभ संध्या|शुभ संध्याकाळ",
  "Current forecast": "अभी का पूर्वानुमान|आताचा अंदाज",
  "Cloud cover": "बादल|ढग",
  "Clear sky": "साफ आसमान|निरभ्र आकाश",
  "Partly cloudy": "हल्के बादल|अंशतः ढगाळ",
  Cloudy: "बादल छाए हैं|ढगाळ",
  "Farm status": "खेत की स्थिति|शेताची स्थिती",
  "View farm": "खेत देखें|शेती पहा",
  "View all": "सभी देखें|सर्व पहा",
  "Next 24 hours": "अगले 24 घंटे|पुढील २४ तास",
  "Hourly details": "हर घंटे की जानकारी|तासानुसार माहिती",
  "Hourly temperature": "प्रति घंटा तापमान|तासानुसार तापमान",
  "Frost risk by crop": "फसल पर पाले का खतरा|पिकानुसार दंवाचा धोका",
  Risk: "खतरा|धोका",
  Time: "समय|वेळ",
  "All hours": "सभी घंटे|सर्व तास",
  "At risk": "जोखिम वाले घंटे|धोक्याचे तास",
  "Ask about your farm…": "खेती के बारे में पूछें…|शेतीबद्दल विचारा…",
  "Hi! How can I help with your farm?":
    "नमस्ते! मैं आपकी खेती में कैसे मदद कर सकता हूँ?|नमस्कार! मी तुम्हाला शेतीत कशी मदत करू शकतो?",
  "How does drip irrigation work?":
    "ड्रिप सिंचाई कैसे काम करती है?|ठिबक सिंचन कसे काम करते?",
  "How do I test my soil?": "मिट्टी की जाँच कैसे करें?|माती परीक्षण कसे करावे?",
  "What is my frost risk?":
    "मेरे खेत में पाले का खतरा क्या है?|माझ्या शेतात दंवाचा धोका किती आहे?",
  Close: "बंद करें|बंद करा",
  "New chat": "नई बातचीत|नवीन संवाद",
  Copy: "कॉपी करें|प्रत करा",
  Copied: "कॉपी किया|प्रत केली",
  "Local guide": "स्थानीय गाइड|स्थानिक मार्गदर्शक",
  "Local fallback": "स्थानीय उत्तर|स्थानिक उत्तर",
  "General AI guidance": "सामान्य एआई सलाह|सर्वसाधारण एआय मार्गदर्शन",
  "Farm data": "खेत का डेटा|शेतीची माहिती",
  "Thinking…": "सोच रहा हूँ…|विचार करत आहे…",
  "See your forecast, track frost risk and get answers to everyday farming questions.":
    "मौसम देखें, पाले के खतरे को समझें और खेती के सवाल पूछें।|अंदाज पहा, दंवाचा धोका जाणून घ्या आणि शेतीविषयी प्रश्न विचारा.",
  "Start exploring": "शुरू करें|सुरू करा",
  "Show more": "और देखें|आणखी पहा",
  "Show less": "कम देखें|कमी पहा",
  "For the next 48 hours": "अगले 48 घंटों के लिए|पुढील ४८ तासांसाठी",
  "All times in IST": "सभी समय IST में|सर्व वेळा IST मध्ये",
  "See a frost warning before the temperature drops.":
    "तापमान गिरने से पहले पाले की चेतावनी पाएँ।|तापमान कमी होण्याआधी दंवाची सूचना मिळवा.",
  "Ask about crops, soil or livestock.":
    "फसल, मिट्टी या पशुओं के बारे में पूछें।|पिके, माती किंवा पशुधनाबद्दल विचारा.",
  "Ask a question": "सवाल पूछें|प्रश्न विचारा",
  "Latest alert": "हाल की सूचना|नवीनतम सूचना",
  "Your web alerts will appear here.": "वेब सूचनाएँ यहाँ आएँगी।|वेब सूचना इथे दिसतील.",
  "How it works": "यह कैसे काम करता है|हे कसे काम करते",
  Account: "खाता|खाते",
  "Select language": "भाषा चुनें|भाषा निवडा",
  "Sign in to ask farm questions.":
    "खेती के सवाल पूछने के लिए साइन इन करें।|प्रश्न विचारण्यासाठी साइन इन करा.",
  "Check your field before acting.":
    "पहले खेत की स्थिति जाँचें।|आधी शेताची परिस्थिती तपासा.",
  "Last 3 questions may go to Bedrock. Avoid personal details.":
    "पिछले 3 प्रश्न Bedrock को भेजे जा सकते हैं। निजी जानकारी न लिखें।|मागील ३ प्रश्न Bedrock कडे जाऊ शकतात. वैयक्तिक माहिती लिहू नका.",
  "Open forecast": "पूर्वानुमान देखें|अंदाज पहा",
  "Day 1": "दिन 1|दिवस १",
  "Day 2": "दिन 2|दिवस २",
  "Calm conditions": "शांत मौसम|शांत हवामान",
  "How can I protect my crops tonight?":
    "आज रात फसलों को कैसे बचाऊँ?|आज रात्री पिकांचे संरक्षण कसे करावे?",
  "Low risk": "कम खतरा|कमी धोका",
  "Medium risk": "मध्यम खतरा|मध्यम धोका",
  "High risk": "अधिक खतरा|जास्त धोका",
  "Clear chat": "बातचीत मिटाएँ|संवाद मिटवा",
  "Hello! Sign in for personal farm guidance.":
    "नमस्ते! खेती के लिए साइन इन करें।|नमस्कार! शेतीच्या मार्गदर्शनासाठी साइन इन करा.",

  "Farm overview": "खेत का विवरण|शेतीचा आढावा",
  Overview: "सारांश|आढावा",
  Alerts: "सूचनाएँ|सूचना",
  Ask: "सलाह|विचारा",
  "My farm": "मेरा खेत|माझी शेती",
  Exit: "बाहर जाएँ|बाहेर पडा",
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
};
export const languages = { en: "English", hi: "हिन्दी", mr: "मराठी" };
export function translate(lang: Lang) {
  return (key: string) =>
    lang === "en" ? key : words[key]?.split("|")[lang === "hi" ? 0 : 1] || key;
}
export type T = ReturnType<typeof translate>;
