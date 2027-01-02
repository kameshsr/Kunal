(function () {
  var C = window.SHOP_CONFIG, P = window.PRODUCTS;
  var $ = function (id) { return document.getElementById(id); };
  var money = function (n) { return C.currency + n; };
  var isSet = function (v) { return v && v.indexOf("PLACEHOLDER") !== 0; };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); };
  var KEY = "kt_cart";
  var cart = {};
  try { cart = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { cart = {}; }

  $("shop-name").textContent = C.name;
  $("delivery-note").textContent = "🚚 " + C.deliveryArea + "  ·  📍 " + C.address;
  $("footer-addr").textContent = C.name + " (" + C.nameEn + "), " + C.address;
  if (!isSet(C.whatsappNumber) || !isSet(C.upiId)) $("config-warning").hidden = false;

  // कार्ट की key: बिना रंग वाले सामान में "id", रंग वाले में "id|रंग"
  var picked = {};
  function colorsOf(p) { return p.colors || []; }
  function keyOf(p) { return picked[p.id] ? p.id + "|" + picked[p.id] : p.id; }
  function find(key) { var id = key.split("|")[0]; return P.filter(function (p) { return p.id === id; })[0]; }
  function colorName(key) { var at = key.indexOf("|"); return at < 0 ? "" : key.slice(at + 1); }
  function findColor(p, name) { return colorsOf(p).filter(function (c) { return c.name === name; })[0]; }
  function soldOut(p) {
    return !!p.soldOut || (colorsOf(p).length > 0 && colorsOf(p).every(function (c) { return c.soldOut; }));
  }
  // यह सामान अभी ऑर्डर क्यों नहीं हो सकता ("" मतलब हो सकता है)
  function problem(key) {
    var p = find(key), name = colorName(key), color = findColor(p, name);
    if (soldOut(p) || (color && color.soldOut)) return "स्टॉक में नहीं है";
    if (name && !color) return "यह रंग अब नहीं मिलता";
    if (!name && colorsOf(p).length) return "ऊपर रंग चुनकर फिर से डालें";
    return "";
  }

  function fullName(key) {
    var p = find(key), name = colorName(key);
    return p.name + (p.packSize ? " (" + p.packSize + ")" : "") + (name ? " (रंग: " + name + ")" : "");
  }
  function save() { localStorage.setItem(KEY, JSON.stringify(cart)); }
  function inCart() { return Object.keys(cart).filter(find); }
  function canOrder(key) { return !problem(key); }
  function total() {
    return inCart().filter(canOrder).reduce(function (s, key) { return s + find(key).price * cart[key]; }, 0);
  }
  function change(key, d) {
    if (d > 0 && problem(key)) return;
    cart[key] = (cart[key] || 0) + d;
    if (cart[key] <= 0) delete cart[key];
    save(); render();
  }

  function pick(p, name) {
    var color = findColor(p, name), card = $("card-" + p.id);
    picked[p.id] = name;
    card.querySelectorAll(".color").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.color === name)); });
    card.querySelector("img").src = color.image || p.image;
    card.querySelector(".color-label").textContent = "रंग: " + name;
    card.querySelector(".color-label").classList.remove("ask");
    render();
  }

  function colorsHtml(p) {
    if (!colorsOf(p).length) return "";
    return '<div class="color-label">' + (soldOut(p) ? "रंग" : "रंग चुनें") + '</div><div class="colors">' + colorsOf(p).map(function (c) {
      var off = p.soldOut || c.soldOut;
      return '<button type="button" class="color" aria-pressed="false" data-id="' + p.id + '" data-color="' + esc(c.name) + '"' + (off ? " disabled" : "") + '>' +
        (off ? '<s>' + esc(c.name) + '</s> <small>स्टॉक में नहीं</small>' : esc(c.name)) + '</button>';
    }).join("") + '</div>';
  }

  function cardHtml(p) {
    return '<div class="card' + (soldOut(p) ? " sold-out" : "") + '" id="card-' + p.id + '"><img src="' + esc(p.image) + '" alt="' + esc(p.name) + '" loading="lazy">' +
      '<div class="body"><h3>' + esc(p.name) + '</h3>' +
      (p.packSize ? '<div class="pack">' + esc(p.packSize) + '</div>' : '') + '<div class="price">' + money(p.price) + '</div>' +
      colorsHtml(p) + '<div class="qty" id="q-' + p.id + '"></div></div></div>';
  }

  function qtyButton(key, d, label) {
    return '<button type="button" data-key="' + esc(key) + '" data-d="' + d + '">' + label + '</button>';
  }

  function renderProducts() {
    var cats = window.CATEGORIES.slice();
    P.forEach(function (p) { if (cats.indexOf(p.category) < 0) cats.push(p.category); });
    $("products").innerHTML = cats.map(function (c) {
      var items = P.filter(function (p) { return p.category === c; });
      return items.length ? '<h2 class="cat">' + esc(c) + '</h2><div class="grid">' + items.map(cardHtml).join("") + '</div>' : "";
    }).join("");
  }

  function render() {
    P.forEach(function (p) {
      var key = keyOf(p), q = canOrder(key) && cart[key] || 0, el = $("q-" + p.id);
      if (soldOut(p)) { el.innerHTML = '<b class="sold-note">स्टॉक में नहीं</b>'; return; }
      el.innerHTML = q === 0
        ? '<button type="button" class="btn" style="border-radius:8px;width:100%;height:auto" data-add="' + p.id + '">कार्ट में डालें</button>'
        : qtyButton(key, -1, "−") + '<b>' + q + '</b>' + qtyButton(key, 1, "+");
    });
    var keys = inCart();
    $("cart-count").textContent = keys.filter(canOrder).reduce(function (s, key) { return s + cart[key]; }, 0);
    $("cart-lines").innerHTML = keys.length === 0 ? "<p>कार्ट खाली है।</p>" : keys.map(function (key) {
      var why = problem(key), name = '<div class="line"><span>' + esc(fullName(key)) + ' × ' + cart[key];
      if (why) return name + '<br><b class="why">' + why + '</b></span><button type="button" class="remove" data-key="' + esc(key) + '" data-d="' + -cart[key] + '">हटाएँ</button></div>';
      return name + '</span><span class="qty">' + qtyButton(key, -1, "−") + qtyButton(key, 1, "+") + '</span>' +
        '<b>' + money(find(key).price * cart[key]) + '</b></div>';
    }).join("");
    $("cart-total").textContent = money(total());
    updateUpi();
  }

  function payMode() { return document.querySelector('input[name="pay"]:checked').value; }

  function updateUpi() {
    var show = payMode() === "UPI";
    $("upi-box").hidden = !show;
    $("upi-id-text").textContent = isSet(C.upiId) ? C.upiId : "(अभी सेट नहीं)";
    if (C.upiQrImage) { $("upi-qr").src = C.upiQrImage; $("upi-qr").hidden = false; }
    var t = total(), link = $("upi-link");
    if (isSet(C.upiId) && t > 0) {
      link.href = "upi://pay?pa=" + encodeURIComponent(C.upiId) + "&pn=" + encodeURIComponent(C.nameEn) +
        "&am=" + t + "&cu=INR&tn=" + encodeURIComponent(C.nameEn + " order");
      link.style.pointerEvents = ""; link.style.opacity = "";
      link.textContent = "UPI ऐप से " + money(t) + " पेमेंट करें";
    } else {
      link.removeAttribute("href"); link.style.pointerEvents = "none"; link.style.opacity = ".5";
      link.textContent = "UPI ऐप से पेमेंट करें";
    }
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.key) change(b.dataset.key, Number(b.dataset.d));
    else if (b.dataset.color) pick(find(b.dataset.id), b.dataset.color);
    else if (b.dataset.add) {
      var p = find(b.dataset.add);
      if (colorsOf(p).length && !picked[p.id]) {
        var label = $("card-" + p.id).querySelector(".color-label");
        label.textContent = "पहले रंग चुनें";
        label.classList.add("ask");
      } else change(keyOf(p), 1);
    }
  });

  document.querySelectorAll('input[name="pay"]').forEach(function (r) { r.addEventListener("change", updateUpi); });

  $("copy-upi").addEventListener("click", function () {
    if (isSet(C.upiId) && navigator.clipboard) navigator.clipboard.writeText(C.upiId);
  });

  $("send-order").addEventListener("click", function () {
    var msg = $("form-msg"); msg.textContent = "";
    var keys = inCart();
    var name = $("cname").value.trim(), phone = $("cphone").value.trim(), addr = $("caddr").value.trim();
    if (keys.length === 0) { msg.textContent = "कृपया पहले कार्ट में सामान डालें।"; return; }
    var stuck = keys.filter(problem)[0];
    if (stuck) { msg.textContent = fullName(stuck) + ": " + problem(stuck) + "। कृपया इसे कार्ट से हटाएँ।"; return; }
    if (!name || !phone || !addr) { msg.textContent = "कृपया नाम, मोबाइल नंबर और पता भरें।"; return; }
    if (!/^[6-9]\d{9}$/.test(phone.replace(/\D/g, "").slice(-10))) { msg.textContent = "कृपया सही 10 अंकों का मोबाइल नंबर डालें।"; return; }
    if (!isSet(C.whatsappNumber)) { msg.textContent = "दुकान का WhatsApp नंबर अभी सेट नहीं है।"; return; }

    var lines = ["*नया ऑर्डर — " + C.name + "*", ""];
    keys.forEach(function (key, i) { lines.push((i + 1) + ". " + fullName(key) + " × " + cart[key] + " = " + money(find(key).price * cart[key])); });
    lines.push("", "*कुल: " + money(total()) + "*",
      "पेमेंट: " + (payMode() === "UPI" ? "UPI" : "कैश ऑन डिलीवरी"), "",
      "नाम: " + name, "मोबाइल: " + phone, "पता: " + addr);
    window.open("https://wa.me/" + C.whatsappNumber + "?text=" + encodeURIComponent(lines.join("\n")), "_blank");
  });

  renderProducts(); render();
  // एक ही रंग बचा हो तो उसे पहले से चुन देते हैं
  P.forEach(function (p) {
    var left = soldOut(p) ? [] : colorsOf(p).filter(function (c) { return !c.soldOut; });
    if (left.length === 1) pick(p, left[0].name);
  });
})();
