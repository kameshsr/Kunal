// पैनल में सेव किए सामान की जानकारी Meesho की Excel (.xlsx) में भरता है।
// कौन सी जानकारी किस कॉलम में जाए: meesho/columns.json
(function () {
  "use strict";
  var REPO = "kameshsr/Kunal";
  var NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  var $ = function (id) { return document.getElementById(id); };
  var text = function (v) { return v === undefined || v === null ? "" : String(v).trim(); };
  var same = function (v) { return text(v).toLowerCase().replace(/\s+/g, " "); };

  // ---------- .xlsx एक zip है: सिर्फ़ बदली हुई फ़ाइलें दोबारा लिखते हैं, बाकी वैसी ही रहती हैं ----------
  var CRC = new Uint32Array(256).map(function (_, n) {
    for (var k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n;
  });
  function crc32(bytes) {
    var c = -1;
    for (var i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return (c ^ -1) >>> 0;
  }

  function readZip(buffer) {
    var view = new DataView(buffer), end = buffer.byteLength - 22, entries = [];
    while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) throw new Error("This is not an .xlsx file. Choose the file you downloaded from Meesho.");
    var count = view.getUint16(end + 10, true), at = view.getUint32(end + 16, true);
    for (var i = 0; i < count; i++) {
      var nameLength = view.getUint16(at + 28, true), local = view.getUint32(at + 42, true);
      var start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      entries.push({
        name: new TextDecoder().decode(new Uint8Array(buffer, at + 46, nameLength)),
        method: view.getUint16(at + 10, true), crc: view.getUint32(at + 16, true), size: view.getUint32(at + 24, true),
        data: new Uint8Array(buffer, start, view.getUint32(at + 20, true))
      });
      at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    }
    return entries;
  }

  async function readText(entry) {
    if (entry.method === 0) return new TextDecoder().decode(entry.data);
    var stream = new Blob([entry.data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Response(stream).text();
  }

  function writeText(entry, value) {
    entry.data = new TextEncoder().encode(value);
    entry.method = 0;
    entry.size = entry.data.length;
    entry.crc = crc32(entry.data);
  }

  function writeZip(entries) {
    var parts = [], directory = [], offset = 0, directorySize = 0;
    function header(entry, central) {
      var name = new TextEncoder().encode(entry.name), base = central ? 46 : 30;
      var bytes = new Uint8Array(base + name.length), view = new DataView(bytes.buffer), p = central ? 6 : 4;
      view.setUint32(0, central ? 0x02014b50 : 0x04034b50, true);
      if (central) view.setUint16(4, 20, true);
      view.setUint16(p, 20, true);
      view.setUint16(p + 2, 0x0800, true);
      view.setUint16(p + 4, entry.method, true);
      view.setUint16(p + 8, 0x21, true);
      view.setUint32(p + 10, entry.crc, true);
      view.setUint32(p + 14, entry.data.length, true);
      view.setUint32(p + 18, entry.size, true);
      view.setUint16(p + 22, name.length, true);
      if (central) view.setUint32(42, entry.offset, true);
      bytes.set(name, base);
      return bytes;
    }
    entries.forEach(function (entry) {
      var head = header(entry, false);
      entry.offset = offset;
      parts.push(head, entry.data);
      offset += head.length + entry.data.length;
    });
    entries.forEach(function (entry) {
      var head = header(entry, true);
      directory.push(head);
      directorySize += head.length;
    });
    var end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, entries.length, true);
    end.setUint16(10, entries.length, true);
    end.setUint32(12, directorySize, true);
    end.setUint32(16, offset, true);
    return new Blob(parts.concat(directory, [end.buffer]),
      { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }

  // ---------- Excel की शीट ----------
  function parse(xml) {
    var doc = new DOMParser().parseFromString(xml, "application/xml");
    if (doc.getElementsByTagName("parsererror").length) throw new Error("This Excel file can't be read. Download it from Meesho again.");
    return doc;
  }
  var all = function (node, tag) { return Array.from(node.getElementsByTagNameNS(NS, tag)); };
  var columnOf = function (ref) { return ref.replace(/\d+/g, ""); };
  var columnNumber = function (letters) {
    return letters.split("").reduce(function (n, c) { return n * 26 + c.charCodeAt(0) - 64; }, 0);
  };
  // फ़ोनेटिक (rPh) छोड़कर लिखा हुआ टेक्स्ट
  function textOf(node) {
    return all(node, "t").filter(function (t) { return t.parentNode.localName !== "rPh"; })
      .map(function (t) { return t.textContent; }).join("");
  }

  async function openTemplate(buffer) {
    var entries = readZip(buffer);
    var entry = function (name) { return entries.find(function (e) { return e.name === name; }); };
    var load = async function (name) {
      if (!entry(name)) throw new Error("This Excel file is not Meesho's template. Choose the file you downloaded from Meesho.");
      return parse(await readText(entry(name)));
    };
    var workbook = await load("xl/workbook.xml"), rels = await load("xl/_rels/workbook.xml.rels");
    var strings = entry("xl/sharedStrings.xml") ? await load("xl/sharedStrings.xml") : null;
    var words = strings ? all(strings, "si").map(textOf) : [];
    var targets = {};
    Array.from(rels.getElementsByTagName("Relationship")).forEach(function (r) {
      targets[r.getAttribute("Id")] = r.getAttribute("Target").replace(/^\/?(xl\/)?/, "xl/");
    });
    var sheetPath = function (test) {
      var sheet = all(workbook, "sheet").find(function (s) { return test(s.getAttribute("name")); });
      return sheet && targets[sheet.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id")];
    };
    var read = function (cell) {
      if (!cell) return "";
      var v = all(cell, "v")[0];
      if (cell.getAttribute("t") === "s") return v ? words[+v.textContent] : "";
      return cell.getAttribute("t") === "inlineStr" ? textOf(cell) : v ? v.textContent : "";
    };
    var cellsOf = function (row) {
      var cells = {};
      all(row, "c").forEach(function (c) { cells[columnOf(c.getAttribute("r"))] = c; });
      return cells;
    };

    var path = sheetPath(function (name) { return /fill this/i.test(name); });
    if (!path) throw new Error("This Excel file has no \"Fill this\" sheet. Choose the bulk template you downloaded from Meesho.");
    var sheet = await load(path), rows = all(sheet, "row");
    // कॉलम के नाम उस पंक्ति में हैं जिसमें "Product Name" है; ठीक ऊपर "* Compulsory Field" लिखा होता है
    var firstLine = function (cell) { return text(text(read(cell)).split("\n")[0]); };
    var headerAt = rows.slice(0, 12).findIndex(function (row) {
      return all(row, "c").some(function (c) { return same(firstLine(c)) === "product name"; });
    });
    if (headerAt < 0) throw new Error("The column names were not found in this Excel file. Meesho may have changed its template.");
    var header = cellsOf(rows[headerAt]), above = headerAt ? cellsOf(rows[headerAt - 1]) : {};
    var headerRow = +rows[headerAt].getAttribute("r"), next = rows[headerAt + 1];
    var hasTutorialRow = next && all(next, "c").some(function (c) { return /^tutorial/i.test(text(read(c))); });

    var columns = Object.keys(header).map(function (letter) {
      return { letter: letter, name: firstLine(header[letter]), compulsory: /compulsory/i.test(read(above[letter])), choices: null };
    }).filter(function (c) { return c.name && !/^(fields|error status|error message)/i.test(c.name); });

    // "Validation Sheet": पहली पंक्ति में कॉलम का नाम, तीसरी से मान्य विकल्प
    var listPath = sheetPath(function (name) { return /validation/i.test(name); });
    if (listPath) {
      var lists = {};
      all(await load(listPath), "row").forEach(function (row) {
        var number = +row.getAttribute("r"), cells = cellsOf(row);
        Object.keys(cells).forEach(function (letter) {
          var value = text(read(cells[letter]));
          if (number === 1) lists[letter] = { name: same(value), choices: [] };
          else if (number > 2 && value && lists[letter]) lists[letter].choices.push(value);
        });
      });
      columns.forEach(function (c) {
        var list = Object.values(lists).find(function (l) { return l.name === same(c.name); });
        if (list && list.choices.length) c.choices = list.choices;
      });
    }
    return {
      entries: entries, entry: entry, path: path, sheet: sheet, strings: strings, rows: rows, columns: columns,
      read: read, cellsOf: cellsOf, firstRow: headerRow + (hasTutorialRow ? 2 : 1)
    };
  }

  async function saveTemplate(book, lines) {
    var table = book.strings && book.strings.documentElement, added = 0, total = table ? all(table, "si").length : 0;
    var nameColumn = book.columns.find(function (c) { return same(c.name) === "product name"; }).letter;
    var data = all(book.sheet, "sheetData")[0];
    var dataRows = book.rows.filter(function (r) { return +r.getAttribute("r") >= book.firstRow; });

    // साझा फ़ॉर्मूला एक सेल से हटे तो बाकी टूट जाते हैं, इसलिए ऐसे फ़ॉर्मूले पूरी शीट से हटाते हैं
    dataRows.forEach(function (row) {
      all(row, "c").forEach(function (c) { if (all(c, "f").some(function (f) { return f.getAttribute("t") === "shared"; })) clear(c); });
    });
    var used = dataRows.filter(function (row) { return text(book.read(book.cellsOf(row)[nameColumn])); })
      .map(function (row) { return +row.getAttribute("r"); });
    var number = used.length ? Math.max.apply(null, used) + 1 : book.firstRow;

    function clear(cell) {
      while (cell.firstChild) cell.removeChild(cell.firstChild);
      cell.removeAttribute("t");
    }
    function put(cell, value) {
      var v = book.sheet.createElementNS(NS, "v");
      clear(cell);
      if (value === "") return;
      if (typeof value === "number") v.textContent = String(value);
      else {
        // कुछ Excel में शब्दों की साझा सूची नहीं होती; तब शब्द सेल में ही लिखते हैं
        var doc = table ? book.strings : book.sheet;
        var si = doc.createElementNS(NS, table ? "si" : "is"), t = doc.createElementNS(NS, "t");
        t.setAttribute("xml:space", "preserve");
        t.textContent = value;
        si.appendChild(t);
        if (!table) {
          cell.setAttribute("t", "inlineStr");
          cell.appendChild(si);
          return;
        }
        table.appendChild(si);
        cell.setAttribute("t", "s");
        v.textContent = String(total + added++);
      }
      cell.appendChild(v);
    }

    lines.forEach(function (line) {
      var row = dataRows.find(function (r) { return +r.getAttribute("r") === number; });
      if (!row) {
        row = book.sheet.createElementNS(NS, "row");
        row.setAttribute("r", number);
        data.insertBefore(row, all(data, "row").find(function (r) { return +r.getAttribute("r") > number; }) || null);
      }
      var cells = book.cellsOf(row);
      book.columns.forEach(function (column) {
        if (!(column.letter in line)) return;
        var cell = cells[column.letter];
        if (!cell) {
          if (line[column.letter] === "") return;
          cell = book.sheet.createElementNS(NS, "c");
          cell.setAttribute("r", column.letter + number);
          row.insertBefore(cell, all(row, "c").find(function (c) {
            return columnNumber(columnOf(c.getAttribute("r"))) > columnNumber(column.letter);
          }) || null);
        }
        put(cell, line[column.letter]);
      });
      number++;
    });

    var xml = function (doc) {
      return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
        new XMLSerializer().serializeToString(doc.documentElement);
    };
    if (table) {
      table.setAttribute("uniqueCount", total + added);
      if (table.hasAttribute("count")) table.setAttribute("count", +table.getAttribute("count") + added);
      writeText(book.entry("xl/sharedStrings.xml"), xml(book.strings));
    }
    writeText(book.entry(book.path), xml(book.sheet));
    // calcChain पुराने फ़ॉर्मूलों की सूची है; Excel इसे ख़ुद दोबारा बना लेता है
    if (book.entry("xl/calcChain.xml")) {
      for (var file of ["[Content_Types].xml", "xl/_rels/workbook.xml.rels"]) {
        var part = book.entry(file);
        writeText(part, (await readText(part)).replace(/<(Override|Relationship)\b[^>]*calcChain[^>]*?(\/>|><\/\1>)/g, ""));
      }
    }
    return writeZip(book.entries.filter(function (e) { return e.name !== "xl/calcChain.xml"; }));
  }

  // ---------- सामान की जानकारी ----------
  function detailsOf(product, shop) {
    var m = product.meesho || {}, sizes = (m.sizes || []).filter(function (s) { return text(s.size); });
    var links = (m.photoLinks || []).filter(text), more = {};
    (m.more || []).forEach(function (x) { if (text(x.column)) more[same(x.column)] = text(x.value); });
    var measured = text(m.productLength) || text(m.productWidth) || text(m.productHeight);
    return (sizes.length ? sizes : [{}]).map(function (s) {
      return {
        more: more,
        values: Object.assign({}, m, shop, {
          title: text(m.title) || text(product.nameEn),
          size: text(s.size), stock: s.stock,
          dimensionUnit: measured ? "cm" : "",
          importerName: same(m.country) === "india" ? "Not Required" : "",
          importerAddress: same(m.country) === "india" ? "Not Required" : "",
          importerPincode: same(m.country) === "india" ? "Not Required" : "",
          photo1: links[0], photo2: links[1], photo3: links[2], photo4: links[3],
          styleId: product.id,
          sku: product.id + (sizes.length > 1 ? "-" + text(s.size).replace(/\s+/g, "") : "")
        })
      };
    });
  }

  function emptyFields(product, shop, map) {
    var found = [];
    detailsOf(product, shop).forEach(function (d) {
      map.forEach(function (m) {
        if (!m.optional && !text(d.values[m.field]) && !d.more[same(m.column)] && found.indexOf(m.label) < 0) found.push(m.label);
      });
    });
    return found;
  }

  // एक सामान की पंक्तियाँ और जो बातें उसे देखनी हैं
  function linesFor(product, shop, map, columns) {
    var notes = [], note = function (s) { if (notes.indexOf(s) < 0) notes.push(s); };
    var lines = detailsOf(product, shop).map(function (d) {
      var line = {};
      columns.forEach(function (c) {
        var m = map.find(function (x) { return same(x.column) === same(c.name); });
        var value = d.more[same(c.name)] || (m ? d.values[m.field] : "");
        value = typeof value === "number" ? value : text(value);
        if (value === "") {
          // आयातक सिर्फ़ विदेशी सामान के लिए चाहिए, इसलिए देश खाली हो तो सिर्फ़ देश पूछते हैं
          if (m && /^importer/.test(m.field) && !text(d.values.country)) return;
          // Meesho के अपने फ़ॉर्मूले (जैसे कम दाम) अपने-आप न भर जाएँ
          if (m) line[c.letter] = "";
          if (c.compulsory) note(c.name + ": empty. Meesho needs it.");
          return;
        }
        if (c.choices) {
          var choice = c.choices.find(function (x) { return same(x) === same(value); });
          if (!choice) {
            line[c.letter] = "";
            note(c.name + ": \"" + value + "\" is not in Meesho's list, so I left it empty. " +
              (c.choices.length <= 40 ? "Choose from: " + c.choices.join(", ") : "Choose it from the dropdown in the Excel."));
            return;
          }
          value = choice;
        }
        line[c.letter] = !c.choices && typeof value === "string" && /^[1-9]\d{0,8}$/.test(value) ? Number(value) : value;
      });
      var v = d.values;
      if (v.price && v.mrp && v.price >= v.mrp) note("Meesho Price must be less than MRP.");
      if (v.price && v.returnsPrice && v.returnsPrice >= v.price) note("The lower price with fewer returns must be less than the Meesho price.");
      return line;
    });
    // पैनल में लिखा वह कॉलम जो इस Excel में है ही नहीं
    ((product.meesho || {}).more || []).forEach(function (x) {
      if (text(x.column) && !columns.some(function (c) { return same(c.name) === same(x.column); }))
        note("This Excel has no column called \"" + text(x.column) + "\", so that value was not used.");
    });
    return { lines: lines, notes: notes };
  }

  // ---------- पेज ----------
  async function getJson(url) {
    var r = await fetch(url);
    if (!r.ok) throw new Error("GitHub answered " + r.status);
    return r.json();
  }
  async function loadProducts() {
    // commit के पते से पढ़ने पर हमेशा सबसे नया सेव मिलता है
    var api = "https://api.github.com/repos/" + REPO;
    var sha = (await getJson(api + "/commits/main")).sha;
    var raw = "https://raw.githubusercontent.com/" + REPO + "/" + sha + "/";
    var files = (await getJson(api + "/contents/products?ref=" + sha)).filter(function (f) { return /\.json$/.test(f.name); });
    var results = await Promise.all([getJson(raw + "meesho/columns.json"), getJson(raw + "meesho/shop.json")]
      .concat(files.map(function (f) { return getJson(raw + "products/" + encodeURIComponent(f.name)); })));
    return {
      map: results[0], shop: results[1],
      products: results.slice(2).map(function (p, i) { return Object.assign({}, p, { id: files[i].name.replace(/\.json$/, "") }); })
        .sort(function (a, b) { return (a.order || 1e9) - (b.order || 1e9) || (a.id < b.id ? -1 : 1); })
    };
  }
  function add(parent, tag, content, className) {
    var node = document.createElement(tag);
    if (content) node.textContent = content;
    if (className) node.className = className;
    parent.appendChild(node);
    return node;
  }

  var saved, file;
  function chosen() {
    return saved ? saved.products.filter(function (p) { var box = $("p-" + p.id); return box && box.checked; }) : [];
  }
  function refresh() { $("fill").disabled = !(file && chosen().length); }

  function showProducts() {
    var box = $("products");
    box.textContent = "";
    saved.products.forEach(function (p) {
      var empty = emptyFields(p, saved.shop, saved.map);
      var label = add(box, "label", "", "pick"), input = add(label, "input"), words = add(label, "span");
      input.type = "checkbox";
      input.id = "p-" + p.id;
      input.addEventListener("change", refresh);
      add(words, "b", text(p.name));
      var started = Object.values(p.meesho || {}).some(function (v) { return Array.isArray(v) ? v.length : text(v); });
      if (!started) add(words, "small", "No Meesho details in the panel yet");
      else if (empty.length) add(words, "small", "Still empty in the panel: " + empty.join(", "));
      else add(words, "small", "Ready", "ok");
    });
  }

  $("file").addEventListener("change", function () {
    file = $("file").files[0];
    $("error").textContent = "";
    $("report").textContent = "";
    refresh();
  });

  $("fill").addEventListener("click", async function () {
    var report = $("report");
    $("error").textContent = "";
    report.textContent = "";
    $("fill").disabled = true;
    try {
      if (!window.DecompressionStream) throw new Error("This browser is too old for this page. Please use the latest Chrome.");
      var book = await openTemplate(await file.arrayBuffer());
      var lines = [], results = chosen().map(function (p) {
        var r = linesFor(p, saved.shop, saved.map, book.columns);
        lines = lines.concat(r.lines);
        return { name: text(p.name), notes: r.notes };
      });
      var url = URL.createObjectURL(await saveTemplate(book, lines)), link = document.createElement("a");
      link.href = url;
      link.download = file.name.replace(/\.xlsx$/i, "") + "-filled.xlsx";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
      add(report, "p", "Your file is downloaded: " + link.download + " (" + lines.length + (lines.length === 1 ? " row" : " rows") + "). Open it and check it before you upload it to Meesho.", "ok");
      results.forEach(function (r) {
        add(report, "h3", r.name);
        if (!r.notes.length) return add(report, "p", "Everything Meesho needs is filled.", "ok");
        var list = add(report, "ul");
        r.notes.forEach(function (n) { add(list, "li", n); });
      });
    } catch (e) {
      $("error").textContent = e.message;
    }
    refresh();
  });

  loadProducts().then(function (data) { saved = data; showProducts(); refresh(); }).catch(function (e) {
    $("products").textContent = "";
    add($("products"), "p", "Your products could not be loaded (" + e.message + "). Check your internet, wait a few minutes and open this page again.");
  });
})();
