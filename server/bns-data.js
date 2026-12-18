'use strict';
/*
 * Built-in BNS 2023 (Bharatiya Nyaya Sanhita, 2023) reference table.
 *
 * IMPORTANT: this is a curated subset of commonly used sections for quick
 * look-up in a record-keeping tool. Section numbers, titles and the
 * cognizable / bailable / punishment indicators MUST be verified against the
 * official gazette text and BNSS First Schedule before being relied on.
 * Where a section has sub-sections with different treatment the value is
 * 'v' (varies) and `pun` shows the indicative maximum of the base offence.
 *
 * Row: [section, title_en, title_mr, title_hi, is_offence(1/0), cognizable, bailable, pun]
 *   cognizable / bailable : 'y' | 'n' | 'v' (varies by sub-section) | 'na' (not applicable)
 *   pun : null | 'var' | 'fine' | 'death' | 'life' | '<N>y' (years) | '<N>m' (months)
 *         'death' means "death or life imprisonment"; 'life' means "up to life imprisonment".
 */
const ROWS = [
  // ---- Preliminary / general provisions (not offences in themselves) ----
  ['1', 'Short title, commencement and application', 'संक्षिप्त नाव, प्रारंभ व लागू होणे', 'संक्षिप्त नाम, प्रारंभ और लागू होना', 0, 'na', 'na', null],
  ['2', 'Definitions', 'व्याख्या', 'परिभाषाएँ', 0, 'na', 'na', null],
  ['3', 'General explanations', 'सर्वसाधारण स्पष्टीकरणे', 'साधारण स्पष्टीकरण', 0, 'na', 'na', null],
  ['4', 'Punishments (list of kinds of punishment)', 'शिक्षांचे प्रकार', 'दंडों के प्रकार', 0, 'na', 'na', null],
  ['34', 'Things done in private defence', 'स्वसंरक्षणार्थ केलेल्या गोष्टी', 'निजी प्रतिरक्षा में किए गए कार्य', 0, 'na', 'na', null],
  ['35', 'Right of private defence of the body and of property', 'शरीर व मालमत्तेच्या स्वसंरक्षणाचा हक्क', 'शरीर और संपत्ति की निजी प्रतिरक्षा का अधिकार', 0, 'na', 'na', null],
  ['45', 'Abettor (definition)', 'दुष्प्रेरक (व्याख्या)', 'दुष्प्रेरक (परिभाषा)', 0, 'na', 'na', null],
  ['46', 'Abetment of a thing (definition)', 'एखाद्या गोष्टीचे दुष्प्रेरण (व्याख्या)', 'किसी बात का दुष्प्रेरण (परिभाषा)', 0, 'na', 'na', null],
  ['49', 'Punishment of abetment if the act abetted is committed', 'दुष्प्रेरित कृत्य घडल्यास दुष्प्रेरणाची शिक्षा', 'दुष्प्रेरित कार्य होने पर दुष्प्रेरण का दंड', 1, 'v', 'v', 'var'],
  ['61', 'Criminal conspiracy', 'गुन्हेगारी कट', 'आपराधिक षड्यंत्र', 1, 'v', 'v', 'var'],
  ['62', 'Punishment for attempting to commit offences punishable with imprisonment', 'कारावासाची शिक्षा असलेले गुन्हे करण्याचा प्रयत्न केल्यास शिक्षा', 'कारावास से दंडनीय अपराध करने के प्रयत्न का दंड', 1, 'v', 'v', 'var'],

  // ---- Offences against women and children ----
  ['63', 'Rape (definition)', 'बलात्कार (व्याख्या)', 'बलात्कार (परिभाषा)', 0, 'na', 'na', null],
  ['64', 'Punishment for rape', 'बलात्काराची शिक्षा', 'बलात्कार के लिए दंड', 1, 'y', 'n', 'life'],
  ['65', 'Punishment for rape in certain cases (e.g. victim under 16 / 12 years)', 'विशिष्ट प्रकरणांत बलात्काराची शिक्षा', 'कुछ मामलों में बलात्कार का दंड', 1, 'y', 'n', 'death'],
  ['66', 'Punishment for causing death or persistent vegetative state of the victim of rape', 'बलात्काराच्या पीडितेचा मृत्यू किंवा कायमची निष्क्रिय अवस्था घडवल्यास शिक्षा', 'बलात्कार पीड़िता की मृत्यु या स्थायी निष्क्रिय अवस्था का दंड', 1, 'y', 'n', 'death'],
  ['70', 'Gang rape', 'सामूहिक बलात्कार', 'सामूहिक बलात्कार', 1, 'y', 'n', 'life'],
  ['74', 'Assault or criminal force to woman with intent to outrage her modesty', 'महिलेचा विनयभंग करण्याच्या हेतूने हल्ला किंवा बळाचा वापर', 'महिला की लज्जा भंग करने के आशय से हमला या आपराधिक बल', 1, 'y', 'n', '5y'],
  ['75', 'Sexual harassment', 'लैंगिक छळ', 'यौन उत्पीड़न', 1, 'y', 'v', '3y'],
  ['76', 'Assault or use of criminal force to woman with intent to disrobe', 'महिलेला विवस्त्र करण्याच्या हेतूने हल्ला किंवा बळाचा वापर', 'महिला को निर्वस्त्र करने के आशय से हमला या आपराधिक बल', 1, 'y', 'n', '7y'],
  ['77', 'Voyeurism', 'चोरून पाहणे/चित्रीकरण (व्हॉयरिझम)', 'दृश्यरतिकता (वॉयूरिज़्म)', 1, 'y', 'v', '7y'],
  ['78', 'Stalking', 'पाठलाग (स्टॉकिंग)', 'पीछा करना (स्टॉकिंग)', 1, 'y', 'v', '5y'],
  ['79', 'Word, gesture or act intended to insult the modesty of a woman', 'महिलेच्या लज्जेचा अपमान करण्याच्या हेतूने शब्द, हावभाव किंवा कृती', 'महिला की लज्जा का अपमान करने के आशय से शब्द, अंगविक्षेप या कार्य', 1, 'y', 'y', '3y'],
  ['80', 'Dowry death', 'हुंडाबळी', 'दहेज मृत्यु', 1, 'y', 'n', 'life'],
  ['82', 'Marrying again during lifetime of husband or wife (bigamy)', 'पती/पत्नी हयात असताना पुन्हा विवाह (द्विभार्या/द्विपतित्व)', 'पति या पत्नी के जीवनकाल में पुनः विवाह (द्विविवाह)', 1, 'n', 'y', '7y'],
  ['85', 'Husband or relative of husband subjecting a woman to cruelty', 'पती किंवा पतीच्या नातेवाईकाकडून महिलेवर क्रूरता', 'पति या पति के रिश्तेदार द्वारा महिला के प्रति क्रूरता', 1, 'y', 'n', '3y'],
  ['86', 'Cruelty (definition)', 'क्रूरता (व्याख्या)', 'क्रूरता (परिभाषा)', 0, 'na', 'na', null],
  ['87', 'Kidnapping, abducting or inducing woman to compel her marriage', 'विवाहास भाग पाडण्यासाठी महिलेचे अपहरण/पळवणे', 'विवाह के लिए विवश करने हेतु महिला का व्यपहरण/अपहरण', 1, 'y', 'n', '10y'],
  ['93', 'Exposure and abandonment of child under twelve years', 'बारा वर्षांखालील मुलाला सोडून देणे', 'बारह वर्ष से कम आयु के शिशु का परित्याग', 1, 'y', 'y', '7y'],

  // ---- Offences affecting the human body ----
  ['100', 'Culpable homicide (definition)', 'सदोष मनुष्यवध (व्याख्या)', 'आपराधिक मानव वध (परिभाषा)', 0, 'na', 'na', null],
  ['101', 'Murder (definition)', 'खून (व्याख्या)', 'हत्या (परिभाषा)', 0, 'na', 'na', null],
  ['103', 'Punishment for murder', 'खुनाची शिक्षा', 'हत्या के लिए दंड', 1, 'y', 'n', 'death'],
  ['105', 'Punishment for culpable homicide not amounting to murder', 'खून नसलेल्या सदोष मनुष्यवधाची शिक्षा', 'हत्या की कोटि में न आने वाले आपराधिक मानव वध का दंड', 1, 'y', 'n', 'life'],
  ['106', 'Causing death by negligence (incl. hit-and-run)', 'निष्काळजीपणामुळे मृत्यू घडवणे (हिट-अँड-रनसह)', 'उपेक्षा से मृत्यु कारित करना (हिट-एंड-रन सहित)', 1, 'y', 'v', '10y'],
  ['107', 'Abetment of suicide of child or person of unsound mind', 'मूल किंवा मनोविकल व्यक्तीच्या आत्महत्येस दुष्प्रेरणा', 'बालक या विकृतचित्त व्यक्ति की आत्महत्या का दुष्प्रेरण', 1, 'y', 'n', 'life'],
  ['108', 'Abetment of suicide', 'आत्महत्येस दुष्प्रेरणा', 'आत्महत्या का दुष्प्रेरण', 1, 'y', 'n', '10y'],
  ['109', 'Attempt to murder', 'खुनाचा प्रयत्न', 'हत्या का प्रयत्न', 1, 'y', 'n', 'death'],
  ['110', 'Attempt to commit culpable homicide', 'सदोष मनुष्यवधाचा प्रयत्न', 'आपराधिक मानव वध का प्रयत्न', 1, 'y', 'n', '7y'],
  ['111', 'Organised crime', 'संघटित गुन्हेगारी', 'संगठित अपराध', 1, 'y', 'n', 'death'],
  ['112', 'Petty organised crime', 'किरकोळ संघटित गुन्हेगारी', 'छोटे संगठित अपराध', 1, 'y', 'n', '7y'],
  ['113', 'Terrorist act', 'दहशतवादी कृत्य', 'आतंकवादी कृत्य', 1, 'y', 'n', 'death'],
  ['114', 'Hurt (definition)', 'दुखापत (व्याख्या)', 'चोट (परिभाषा)', 0, 'na', 'na', null],
  ['115', 'Voluntarily causing hurt', 'स्वेच्छेने दुखापत करणे', 'स्वेच्छा से चोट पहुँचाना', 1, 'v', 'y', '1y'],
  ['116', 'Grievous hurt (definition)', 'गंभीर दुखापत (व्याख्या)', 'घोर उपहति (परिभाषा)', 0, 'na', 'na', null],
  ['117', 'Voluntarily causing grievous hurt', 'स्वेच्छेने गंभीर दुखापत करणे', 'स्वेच्छा से घोर उपहति कारित करना', 1, 'y', 'v', '7y'],
  ['118', 'Voluntarily causing hurt or grievous hurt by dangerous weapons or means', 'धोकादायक शस्त्र/साधनांनी स्वेच्छेने दुखापत किंवा गंभीर दुखापत', 'खतरनाक आयुधों या साधनों से स्वेच्छा से चोट या घोर उपहति', 1, 'y', 'v', '3y'],
  ['119', 'Voluntarily causing hurt or grievous hurt to extort property', 'मालमत्ता उकळण्यासाठी स्वेच्छेने दुखापत', 'संपत्ति उद्दापित करने के लिए स्वेच्छा से चोट या घोर उपहति', 1, 'y', 'n', 'life'],
  ['124', 'Voluntarily causing grievous hurt by use of acid etc.', 'अॅसिड इत्यादींचा वापर करून गंभीर दुखापत', 'अम्ल आदि के प्रयोग से घोर उपहति कारित करना', 1, 'y', 'n', 'life'],
  ['125', 'Act endangering life or personal safety of others', 'इतरांचे जीवन किंवा वैयक्तिक सुरक्षा धोक्यात आणणारे कृत्य', 'दूसरों के जीवन या वैयक्तिक सुरक्षा को संकट में डालने वाला कार्य', 1, 'v', 'v', '3y'],
  ['126', 'Wrongful restraint', 'सदोष अटकाव', 'सदोष अवरोध', 1, 'n', 'y', '1m'],
  ['127', 'Wrongful confinement', 'सदोष डांबून ठेवणे', 'सदोष परिरोध', 1, 'v', 'v', '1y'],
  ['128', 'Force (definition)', 'बळ (व्याख्या)', 'बल (परिभाषा)', 0, 'na', 'na', null],
  ['129', 'Criminal force (definition)', 'गुन्हेगारी बळ (व्याख्या)', 'आपराधिक बल (परिभाषा)', 0, 'na', 'na', null],
  ['130', 'Assault (definition)', 'हल्ला (व्याख्या)', 'हमला (परिभाषा)', 0, 'na', 'na', null],
  ['131', 'Punishment for assault or criminal force otherwise than on grave provocation', 'गंभीर प्रक्षोभाशिवाय हल्ला किंवा गुन्हेगारी बळाची शिक्षा', 'गंभीर प्रकोपन के बिना हमले या आपराधिक बल का दंड', 1, 'n', 'y', '3m'],
  ['132', 'Assault or criminal force to deter public servant from discharge of duty', 'लोकसेवकाला कर्तव्यापासून परावृत्त करण्यासाठी हल्ला किंवा बळाचा वापर', 'लोक सेवक को कर्तव्य से रोकने के लिए हमला या आपराधिक बल', 1, 'y', 'n', '5y'],
  ['133', 'Assault or criminal force with intent to dishonour a person', 'व्यक्तीचा अपमान करण्याच्या हेतूने हल्ला किंवा बळाचा वापर', 'किसी व्यक्ति का अपमान करने के आशय से हमला या आपराधिक बल', 1, 'n', 'y', '2y'],
  ['137', 'Kidnapping', 'अपहरण (पळवून नेणे)', 'व्यपहरण', 1, 'y', 'n', '7y'],
  ['138', 'Abduction (definition)', 'अपहरण/पळवणे (व्याख्या)', 'अपहरण (परिभाषा)', 0, 'na', 'na', null],
  ['139', 'Kidnapping or maiming a child for purposes of begging', 'भीक मागण्यासाठी मुलाचे अपहरण किंवा विकलांग करणे', 'भीख मँगवाने के प्रयोजन से बालक का व्यपहरण या विकलांग करना', 1, 'y', 'n', 'life'],
  ['140', 'Kidnapping or abducting in order to murder or for ransom', 'खुनासाठी किंवा खंडणीसाठी अपहरण', 'हत्या या फिरौती के लिए व्यपहरण या अपहरण', 1, 'y', 'n', 'death'],
  ['143', 'Trafficking of person', 'मानवी तस्करी', 'व्यक्ति का दुर्व्यापार (ट्रैफिकिंग)', 1, 'y', 'n', 'life'],

  // ---- Public tranquillity and public order ----
  ['189', 'Unlawful assembly', 'बेकायदेशीर जमाव', 'विधिविरुद्ध जमाव', 1, 'y', 'y', '6m'],
  ['190', 'Every member of unlawful assembly guilty of offence committed in prosecution of common object', 'समान उद्देशासाठी केलेल्या गुन्ह्याबद्दल जमावातील प्रत्येक सदस्य दोषी', 'सामान्य उद्देश्य के अभियोजन में किए अपराध के लिए जमाव का प्रत्येक सदस्य दोषी', 1, 'v', 'v', 'var'],
  ['191', 'Rioting', 'दंगा', 'बलवा (दंगा)', 1, 'y', 'y', '2y'],
  ['194', 'Affray', 'मारामारी (अफ्रे)', 'उपद्रव (affray)', 1, 'n', 'y', '1m'],
  ['196', 'Promoting enmity between different groups on grounds of religion, race, place of birth etc.', 'धर्म, वंश, जन्मस्थान इत्यादींच्या आधारे गटांमध्ये शत्रुत्व वाढवणे', 'धर्म, मूलवंश, जन्मस्थान आदि के आधार पर समूहों में शत्रुता बढ़ाना', 1, 'y', 'n', '3y'],

  // ---- Public servants / evidence ----
  ['221', 'Obstructing public servant in discharge of public functions', 'लोकसेवकाच्या कामात अडथळा आणणे', 'लोक सेवक के कार्य में बाधा डालना', 1, 'n', 'y', '3m'],
  ['223', 'Disobedience to order duly promulgated by public servant', 'लोकसेवकाने रीतसर काढलेल्या आदेशाची अवज्ञा', 'लोक सेवक द्वारा विधिवत प्रख्यापित आदेश की अवज्ञा', 1, 'y', 'y', '6m'],
  ['229', 'Punishment for false evidence', 'खोट्या पुराव्याची शिक्षा', 'मिथ्या साक्ष्य के लिए दंड', 1, 'n', 'y', '7y'],

  // ---- Public health, safety, decency, religion ----
  ['270', 'Public nuisance (definition)', 'सार्वजनिक उपद्रव (व्याख्या)', 'लोक न्यूसेंस (परिभाषा)', 0, 'na', 'na', null],
  ['274', 'Adulteration of food or drink intended for sale', 'विक्रीसाठीच्या अन्न/पेयात भेसळ', 'बिक्री के लिए खाद्य या पेय में मिलावट', 1, 'n', 'y', '6m'],
  ['281', 'Rash driving or riding on a public way', 'सार्वजनिक रस्त्यावर निष्काळजीपणे/भरधाव वाहन चालवणे', 'लोक मार्ग पर उतावलेपन से वाहन चलाना', 1, 'y', 'y', '6m'],
  ['292', 'Punishment for public nuisance in cases not otherwise provided', 'इतरत्र तरतूद नसलेल्या सार्वजनिक उपद्रवाची शिक्षा', 'अन्यथा अनुपबंधित मामलों में लोक न्यूसेंस का दंड', 1, 'n', 'y', 'fine'],
  ['294', 'Sale etc. of obscene books', 'अश्लील पुस्तकांची विक्री इत्यादी', 'अश्लील पुस्तकों आदि की बिक्री', 1, 'y', 'y', '2y'],
  ['296', 'Obscene acts and songs in public', 'सार्वजनिक ठिकाणी अश्लील कृत्ये व गाणी', 'सार्वजनिक स्थान पर अश्लील कार्य और गाने', 1, 'y', 'y', '3m'],
  ['298', 'Injuring or defiling place of worship with intent to insult a religion', 'धर्माचा अपमान करण्यासाठी प्रार्थनास्थळाची हानी/विटंबना', 'धर्म का अपमान करने के आशय से उपासना स्थल को क्षति या अपवित्र करना', 1, 'v', 'v', '2y'],
  ['299', 'Deliberate and malicious acts intended to outrage religious feelings', 'धार्मिक भावना दुखावण्याच्या हेतूने जाणीवपूर्वक कृत्ये', 'धार्मिक भावनाओं को आहत करने के आशय से किए गए विद्वेषपूर्ण कार्य', 1, 'y', 'n', '3y'],

  // ---- Offences against property ----
  ['303', 'Theft', 'चोरी', 'चोरी', 1, 'y', 'n', '3y'],
  ['304', 'Snatching', 'हिसकावून नेणे (स्नॅचिंग)', 'झपटमारी (स्नैचिंग)', 1, 'y', 'n', '3y'],
  ['305', 'Theft in a dwelling house, means of transportation or place of worship', 'निवासस्थान, वाहतुकीचे साधन किंवा प्रार्थनास्थळातील चोरी', 'आवास गृह, परिवहन साधन या उपासना स्थल में चोरी', 1, 'y', 'n', '7y'],
  ['306', 'Theft by clerk or servant of property in possession of master', 'कारकून/नोकराने मालकाच्या मालमत्तेची केलेली चोरी', 'लिपिक या सेवक द्वारा स्वामी की संपत्ति की चोरी', 1, 'y', 'n', '7y'],
  ['308', 'Extortion', 'खंडणी उकळणे', 'उद्दापन (जबरन वसूली)', 1, 'y', 'n', '7y'],
  ['309', 'Robbery', 'जबरी चोरी (रॉबरी)', 'लूट', 1, 'y', 'n', '10y'],
  ['310', 'Dacoity', 'दरोडा', 'डकैती', 1, 'y', 'n', 'life'],
  ['314', 'Dishonest misappropriation of property', 'मालमत्तेचा अप्रामाणिक गैरवापर', 'संपत्ति का बेईमानी से दुर्विनियोग', 1, 'n', 'y', '2y'],
  ['316', 'Criminal breach of trust', 'फौजदारी विश्वासघात', 'आपराधिक न्यास भंग', 1, 'y', 'n', '5y'],
  ['317', 'Stolen property (receiving / retaining)', 'चोरीची मालमत्ता (स्वीकारणे/बाळगणे)', 'चोरी की संपत्ति (प्राप्त करना / रखना)', 1, 'y', 'y', '3y'],
  ['318', 'Cheating', 'फसवणूक', 'छल (धोखाधड़ी)', 1, 'v', 'v', '7y'],
  ['319', 'Cheating by personation', 'तोतयागिरीने फसवणूक', 'प्रतिरूपण द्वारा छल', 1, 'y', 'y', '5y'],
  ['324', 'Mischief', 'नासधूस', 'रिष्टि (तोड़-फोड़)', 1, 'v', 'v', '6m'],
  ['329', 'Criminal trespass and house-trespass', 'फौजदारी अतिक्रमण व घरात अतिक्रमण', 'आपराधिक अतिचार और गृह-अतिचार', 1, 'n', 'y', '1y'],
  ['331', 'Punishment for house-trespass or house-breaking', 'घरात अतिक्रमण किंवा घरफोडीची शिक्षा', 'गृह-अतिचार या गृहभेदन का दंड', 1, 'v', 'v', '3y'],
  ['336', 'Forgery', 'बनावटगिरी', 'कूटरचना (जालसाजी)', 1, 'v', 'v', '2y'],
  ['338', 'Forgery of valuable security, will, etc.', 'मौल्यवान दस्तऐवज/मृत्युपत्र इत्यादींची बनावटगिरी', 'मूल्यवान प्रतिभूति, वसीयत आदि की कूटरचना', 1, 'y', 'n', 'life'],
  ['340', 'Forged document or electronic record and using it as genuine', 'बनावट दस्तऐवज/इलेक्ट्रॉनिक अभिलेख व तो खरा म्हणून वापरणे', 'कूटरचित दस्तावेज़ या इलेक्ट्रॉनिक अभिलेख और उसे असली के रूप में उपयोग करना', 1, 'v', 'v', 'var'],

  // ---- Criminal intimidation, insult, defamation ----
  ['351', 'Criminal intimidation', 'फौजदारी धमकी', 'आपराधिक अभित्रास (धमकी)', 1, 'n', 'y', '7y'],
  ['352', 'Intentional insult with intent to provoke breach of the peace', 'शांतताभंगास चिथावणी देण्यासाठी जाणीवपूर्वक अपमान', 'शांति भंग कराने के आशय से साशय अपमान', 1, 'n', 'y', '2y'],
  ['353', 'Statements conducing to public mischief', 'सार्वजनिक अशांतता निर्माण करणारी विधाने', 'लोक रिष्टि को बढ़ावा देने वाले कथन', 1, 'y', 'n', '3y'],
  ['356', 'Defamation', 'मानहानी', 'मानहानि', 1, 'n', 'y', '2y'],
];

module.exports = ROWS.map(r => ({
  section: r[0], title_en: r[1], title_mr: r[2], title_hi: r[3],
  is_offence: r[4], cognizable: r[5], bailable: r[6], pun: r[7],
}));
