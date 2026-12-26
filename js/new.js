(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var LABELS = {
    slug: "الاسم في الرابط (إنجليزي)", family: "العنوان", groom: "اسم العريس", groomSurname: "بقية الاسم", father: "الداعي",
    inviteText: "نص الدعوة", dayHijri: "التاريخ الهجري", dayGregorian: "التاريخ الميلادي", startsAt: "موعد العد التنازلي",
    venue: "القاعة", city: "المدينة", map: "رابط الخريطة", phone: "جوال الاستفسار", blessing: "عبارة الختام"
  };
  var fields = $("#fields"), inputs = {}, photo = null;
  Object.keys(LABELS).forEach(function (k) {
    var label = document.createElement("label"), input = document.createElement("input");
    label.textContent = LABELS[k]; input.name = k; input.maxLength = 300;
    if (["slug", "startsAt", "map", "phone"].includes(k)) input.dir = "ltr";
    label.append(input); $("#inputs").append(label); inputs[k] = input;
  });

  function read() {
    var d = {};
    Object.keys(LABELS).forEach(function (k) { d[k] = inputs[k].value.trim(); });
    d.slug = d.slug.toLowerCase();
    if (photo) { d.photo = photo.name; d.photoStyle = photo.style; d.photoRatio = photo.ratio; }
    return d;
  }
  function problems(d) {
    var out = [];
    if (!/^[a-z0-9][a-z0-9-]{0,39}$/.test(d.slug)) out.push("الاسم في الرابط: حروف إنجليزية صغيرة وأرقام و - فقط.");
    if (d.slug === "example") out.push("اختر اسمًا غير example.");
    if (!d.groom) out.push("اسم العريس ناقص.");
    if (!d.venue) out.push("القاعة ناقصة.");
    if (!window.card.parts(d)) out.push("الموعد يجب أن يكون مثل 2027-01-12T21:00 أو 2027-01-12.");
    if (d.map && !/^https?:\/\//i.test(d.map)) out.push("رابط الخريطة يجب أن يبدأ بـ https://");
    return out;
  }
  function check() {
    var d = read(), p = window.card.parts(d), list = problems(d);
    $("#problems").replaceChildren.apply($("#problems"), list.map(function (t) { var x = document.createElement("div"); x.textContent = "• " + t; return x; }));
    $("#weekday").textContent = p ? "هذا التاريخ يوافق " + p.weekday + "؛ تأكد أنه نفس اليوم في الكرت." + (p.date < new Date().toISOString().slice(0, 10) ? " تنبيه: التاريخ مضى." : "") : "";
    return list.length ? null : d;
  }
  $("#copy").addEventListener("click", async function () {
    try { await navigator.clipboard.writeText($("#prompt").textContent); $("#copy").textContent = "تم النسخ"; }
    catch (e) { getSelection().selectAllChildren($("#prompt")); $("#copy").textContent = "النص محدد، انسخه"; }
  });
  $("#paste").addEventListener("submit", function (e) {
    e.preventDefault();
    var text = this.elements.json.value, d;
    try { d = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)); }
    catch (err) { $("#status").textContent = "لم أتعرف على البيانات. انسخ رد ChatGPT كاملًا من { إلى }."; return; }
    $("#status").textContent = "";
    Object.keys(LABELS).forEach(function (k) { inputs[k].value = d[k] == null ? "" : String(d[k]).trim(); });
    fields.hidden = false; $("#done").hidden = true; check();
    fields.scrollIntoView();
  });
  fields.addEventListener("input", function () { $("#done").hidden = true; check(); });

  function blobOf(canvas, type) { return new Promise(function (r) { canvas.toBlob(r, type, 0.86); }); }
  $("#photo").addEventListener("change", async function () {
    photo = null;
    if (!this.files[0]) return;
    try {
      var img = await createImageBitmap(this.files[0], { imageOrientation: "from-image" });
      var k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      var x = c.getContext("2d"); x.drawImage(img, 0, 0, c.width, c.height);
      // خلفية شفافة = صورة مقصوصة تُعرض مثل التصميم الأصلي، وإلا فداخل إطار
      var px = x.getImageData(0, 0, c.width, c.height).data, clear = 0;
      for (var i = 3; i < px.length; i += 4) if (px[i] < 16) clear++;
      var cut = clear > px.length / 4 * 0.05, blob = await blobOf(c, cut ? "image/webp" : "image/jpeg");
      photo = { blob: blob, name: "photo." + { "image/webp": "webp", "image/png": "png", "image/jpeg": "jpg" }[blob.type], style: cut ? "cutout" : "framed", ratio: +(c.width / c.height).toFixed(4) };
      $("#status").textContent = "";
    } catch (e) { this.value = ""; $("#status").textContent = "تعذّرت قراءة الصورة. جرّب JPG أو PNG."; }
  });
  $("#preview").addEventListener("click", async function () {
    var d = check(), tab;
    if (!d) return;
    tab = window.open("", "_blank");
    var url = photo ? await new Promise(function (r) { var f = new FileReader(); f.onload = function () { r(f.result); }; f.readAsDataURL(photo.blob); }) : "";
    try { localStorage.setItem("card-preview", JSON.stringify({ data: d, photo: url })); }
    catch (e) { if (tab) tab.close(); $("#status").textContent = "الصورة كبيرة على المعاينة. جرّب صورة أصغر."; return; }
    var href = "../?preview=1&g=" + d.slug;
    if (tab) tab.location.href = new URL(href, location.href).href; else location.href = href;
  });
  function save(blob, name) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
  }
  fields.addEventListener("submit", function (e) {
    e.preventDefault();
    var d = check();
    if (!d) return;
    save(new Blob([JSON.stringify(d, null, 2) + "\n"], { type: "application/json" }), "data.json");
    if (photo) setTimeout(function () { save(photo.blob, photo.name); }, 600);
    $("#upload").href = "https://github.com/" + window.SITE.repo + "/upload/main/grooms/" + d.slug;
    $("#email").textContent = d.slug + "@groom.invalid";
    $("#sql").textContent = "select public.add_card('" + d.slug + "');";
    $("#link").textContent = window.card.root + "?g=" + d.slug;
    $("#done").hidden = false; $("#done").scrollIntoView();
  });
})();
