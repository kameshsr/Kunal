# कुणाल ट्रेडर्स — वेबसाइट

सादी static साइट: कोई database या server नहीं। ग्राहक कार्ट भरता है और ऑर्डर WhatsApp पर दुकान के नंबर पर खुल जाता है। पेमेंट UPI या कैश ऑन डिलीवरी।

## क्या बदलना है
- `config.js` — WhatsApp नंबर, UPI ID, UPI QR फ़ोटो, पता
- `products.js` — सामान, दाम, फ़ोटो
- `images/` — असली फ़ोटो यहाँ रखें (अभी placeholder SVG हैं)

## चलाना
कोई build नहीं। लोकल में: `python3 -m http.server` फिर http://localhost:8000
होस्टिंग: फ़ोल्डर को Vercel / Netlify / GitHub Pages पर वैसे ही डाल दें।
