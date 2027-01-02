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

  function fullName(p) { return p.name + (p.packSize ? " (" + p.packSize + ")" : ""); }
  function save() { localStorage.setItem(KEY, JSON.stringify(cart)); }
  function find(id) { return P.filter(function (p) { return p.id === id; })[0]; }
  function total() {
    return Object.keys(cart).reduce(function (s, id) { var p = find(id); return p ? s + p.price * cart[id] : s; }, 0);
  }
  function change(id, d) {
    cart[id] = (cart[id] || 0) + d;
    if (cart[id] <= 0) delete cart[id];
    save(); render();
  }
  window.ktChange = change;

  function cardHtml(p) {
    return '<div class="card"><img src="' + esc(p.image) + '" alt="' + esc(p.name) + '" loading="lazy">' +
      '<div class="body"><h3>' + esc(p.name) + '</h3>' +
      (p.packSize ? '<div class="pack">' + esc(p.packSize) + '</div>' : '') + '<div class="price">' + money(p.price) + '</div>' +
      '<div class="qty" id="q-' + p.id + '"></div></div></div>';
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
      var q = cart[p.id] || 0, el = $("q-" + p.id);
      el.innerHTML = q === 0
        ? '<button class="btn" style="border-radius:8px;width:100%;height:auto" onclick="ktChange(\'' + p.id + '\',1)">कार्ट में डालें</button>'
        : '<button onclick="ktChange(\'' + p.id + '\',-1)">−</button><b>' + q + '</b><button onclick="ktChange(\'' + p.id + '\',1)">+</button>';
    });
    var ids = Object.keys(cart).filter(find);
    $("cart-count").textContent = ids.reduce(function (s, id) { return s + cart[id]; }, 0);
    $("cart-lines").innerHTML = ids.length === 0 ? "<p>कार्ट खाली है।</p>" : ids.map(function (id) {
      var p = find(id);
      return '<div class="line"><span>' + esc(fullName(p)) + ' × ' + cart[id] + '</span>' +
        '<span class="qty"><button onclick="ktChange(\'' + id + '\',-1)">−</button><button onclick="ktChange(\'' + id + '\',1)">+</button></span>' +
        '<b>' + money(p.price * cart[id]) + '</b></div>';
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

  document.querySelectorAll('input[name="pay"]').forEach(function (r) { r.addEventListener("change", updateUpi); });

  $("copy-upi").addEventListener("click", function () {
    if (isSet(C.upiId) && navigator.clipboard) navigator.clipboard.writeText(C.upiId);
  });

  $("send-order").addEventListener("click", function () {
    var msg = $("form-msg"); msg.textContent = "";
    var ids = Object.keys(cart).filter(find);
    var name = $("cname").value.trim(), phone = $("cphone").value.trim(), addr = $("caddr").value.trim();
    if (ids.length === 0) { msg.textContent = "कृपया पहले कार्ट में सामान डालें।"; return; }
    if (!name || !phone || !addr) { msg.textContent = "कृपया नाम, मोबाइल नंबर और पता भरें।"; return; }
    if (!/^[6-9]\d{9}$/.test(phone.replace(/\D/g, "").slice(-10))) { msg.textContent = "कृपया सही 10 अंकों का मोबाइल नंबर डालें।"; return; }
    if (!isSet(C.whatsappNumber)) { msg.textContent = "दुकान का WhatsApp नंबर अभी सेट नहीं है।"; return; }

    var lines = ["*नया ऑर्डर — " + C.name + "*", ""];
    ids.forEach(function (id, i) { var p = find(id); lines.push((i + 1) + ". " + fullName(p) + " × " + cart[id] + " = " + money(p.price * cart[id])); });
    lines.push("", "*कुल: " + money(total()) + "*",
      "पेमेंट: " + (payMode() === "UPI" ? "UPI" : "कैश ऑन डिलीवरी"), "",
      "नाम: " + name, "मोबाइल: " + phone, "पता: " + addr);
    window.open("https://wa.me/" + C.whatsappNumber + "?text=" + encodeURIComponent(lines.join("\n")), "_blank");
  });

  renderProducts(); render();
})();
