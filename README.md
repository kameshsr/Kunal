# कुणाल ट्रेडर्स — वेबसाइट

सादी static साइट: कोई database या server नहीं। ग्राहक कार्ट भरता है और ऑर्डर WhatsApp पर दुकान के नंबर पर खुल जाता है। पेमेंट UPI या कैश ऑन डिलीवरी।

## सामान जोड़ना (फ़ोन या कंप्यूटर से)
1. https://app.pagescms.org पर GitHub से साइन इन करें और `Kunal` खोलें।
2. **Products** → **Add a product**: नाम, दाम, हिस्सा और फ़ोटो भरें, फिर Save करें। डिब्बे या पैकेट वाले सामान में **Pack size** भी भरें, जैसे 1 kg या 200 ml। जितने चाहें उतने सामान जोड़ें।
3. एक सामान कई रंगों में हो तो **Colours** में हर रंग अलग से जोड़ें (फ़ोटो optional है)। ग्राहक रंग चुनकर ही ऑर्डर कर पाता है। दाम या डिज़ाइन अलग हो तो अलग सामान बनाएँ।
4. कुछ ख़त्म हो जाए तो **Sold out** पर टिक करें: पूरे सामान के लिए ऊपर वाला, एक रंग के लिए उस रंग के अंदर वाला। सामान दिखता रहेगा, पर ऑर्डर नहीं होगा। यह repo public है, इसलिए स्टॉक की गिनती यहाँ न लिखें।
5. आख़िर में **Publish to website** दबाएँ। सब कुछ एक साथ साइट पर आ जाएगा।

Save करने से साइट अपडेट नहीं होती (commit में `[skip netlify]` लिखा जाता है)। हर Publish में Netlify के 15 credits लगते हैं, और महीने में 300 मुफ़्त मिलते हैं। main में कोई PR merge करने पर भी साइट अपडेट होती है।

## Meesho की Excel भरना
1. Pages CMS में सामान खोलें और **Meesho details** भरें। **Meesho packing details** एक ही बार भरना है। यह repo public है: ख़रीद का दाम, बैंक, PAN या Enrolment ID यहाँ न लिखें।
2. Meesho के supplier panel में **Catalog Upload** → **Add Bulk Catalog** से अपनी category की Excel डाउनलोड करें।
3. साइट पर `/meesho.html` खोलें, उसी category के सामान चुनें, Excel चुनें और **Fill the Excel** दबाएँ। पेज बताता है कि क्या खाली रह गया।

पेज सेव की हुई जानकारी सीधे GitHub से पढ़ता है, इसलिए इसके लिए Publish दबाना ज़रूरी नहीं। Excel आपके ही फ़ोन या कंप्यूटर पर रहती है।

Meesho किसी कॉलम का नाम बदले तो सिर्फ़ `meesho/columns.json` में `column` बदलें। कॉलम Excel से नाम देखकर मिलाए जाते हैं, इसलिए उनका क्रम मायने नहीं रखता।

## कौन सी फ़ाइल क्या करती है
- `products/` — हर सामान की एक फ़ाइल
- `categories.json` — हिस्से, और साइट पर उनका क्रम
- `images/` — फ़ोटो
- `config.js` — WhatsApp नंबर, UPI ID, UPI QR फ़ोटो, पता
- `.pages.yml` — Pages CMS का फ़ॉर्म
- `meesho.html`, `meesho.js`, `meesho/` — Meesho की Excel भरने का पेज, कॉलमों का मिलान और पैक करने वाले का पता
- `products.js` — अपने-आप बनती है, हाथ से न बदलें
- `scripts/publish.py`, `.github/workflows/publish.yml` — Publish बटन का काम: सामान जाँचना, फ़ोटो छोटी करना, `products.js` बनाना

## चलाना
कोई build नहीं। लोकल में: `python3 -m http.server` फिर http://localhost:8000
हाथ से `products/` बदला हो तो पहले: `pip install pillow` और `python3 scripts/publish.py`
