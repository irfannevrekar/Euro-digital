/**
 * The lines every Gemini voice reads on the internal comparison page (/api/voice/lab). The
 * Hindi, regional and English ones are sentences of the owner's master prompt, so a voice is
 * judged on what it will have to say. Fixed on the server: the page sends only a script's id.
 */
export interface LabScript {
  id: string;
  label: string;
  /** Locale the voice is conditioned on for this line. */
  locale: string;
  /** How the line is to be spoken; every voice gets the same words. */
  manner: string;
  text: string;
}

export const labScripts: LabScript[] = [
  { id: "hindi", label: "Hindi", locale: "hi-IN", manner: "natural, warm, neutral urban Hindi", text: "जी, आप थोड़ा बताइए कि अभी आप अपना काम कैसे सँभाल रहे हैं? फिर मैं आपको एक आसान तरीका बताती हूँ।" },
  { id: "hinglish", label: "Hinglish", locale: "hi-IN", manner: "relaxed professional Mumbai Hinglish", text: "अच्छा, तो अभी आपका पूरा follow-up manually हो रहा है? इसे हम automate कर सकते हैं, और वो आपके CRM से भी connect हो जाएगा।" },
  { id: "numbers", label: "Hinglish: price and time", locale: "hi-IN", manner: "clear, a little slower for the figures", text: "Plan दो हज़ार नौ सौ निन्यानवे रुपये का है, और demo सुबह साढ़े दस बजे रख सकते हैं।" },
  { id: "lucknow", label: "Lucknow Hindi", locale: "hi-IN", manner: "soft, courteous Lucknow Hindi, not exaggerated", text: "जी ज़रूर, आप ज़रा बताइए कि आपको किस तरह की सहूलियत चाहिए?" },
  { id: "bhojpuri", label: "Bhojpuri", locale: "hi-IN", manner: "natural Bhojpuri, not exaggerated", text: "जी, रउआ बताईं, रउआ के अपना बिजनेस खातिर कइसन सुविधा चाहीं?" },
  { id: "marathi", label: "Marathi", locale: "mr", manner: "natural conversational Marathi", text: "हो, नक्कीच. तुम्हाला तुमच्या व्यवसायासाठी नेमकी कोणती सुविधा हवी आहे?" },
  { id: "odia", label: "Odia", locale: "or", manner: "natural conversational Odia", text: "ହଁ, ନିଶ୍ଚୟ। ଆପଣଙ୍କ ବ୍ୟବସାୟ ପାଇଁ କେଉଁ ପ୍ରକାରର ସୁବିଧା ଦରକାର, ଟିକେ କହିବେ?" },
  { id: "telugu", label: "Telugu", locale: "te", manner: "natural conversational Telugu", text: "తప్పకుండా. మీ వెబ్‌సైట్‌లో ఎవరైనా వివరాలు నమోదు చేస్తే, మా AI వారికి వెంటనే కాల్ చేయగలదు." },
  { id: "english-in", label: "Indian English", locale: "en-IN", manner: "clear professional Indian English", text: "Sure, I can arrange a quick demo for you. What time would be convenient?" },
  { id: "english-gb", label: "British English", locale: "en-GB", manner: "contemporary standard British English, not exaggerated", text: "Of course. Would you like me to arrange a quick demonstration for you this afternoon?" },
];
