(function () {
  "use strict";
  var $ = function (s, root) { return (root || document).querySelector(s); };
  var asset = function (p) { return new URL("assets/" + p, document.baseURI).href; };
  var reduced = function () { return matchMedia("(prefers-reduced-motion: reduce)").matches; };
  var store = {
    get: function (k) { try { return localStorage.getItem(window.card.slug + ":" + k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(window.card.slug + ":" + k, v); } catch (e) {} }
  };

  // [المعرّف، يسار، أعلى، عرض، ارتفاع، النص المرسوم في الصورة] — النسب من خلفية البطاقة
  var PIECES = [
    ["family", 14, 3.07617, 72, 9.0332],
    ["prayer", 25.19548, 13.13477, 50.2172, 4.44336, "بارك الله لهما وبارك عليهما وجمع بينهما بخير"],
    ["welcome", 28.93136, 21.38672, 42.57168, 3.27148, "بكل الود والحب"],
    ["host", 29.36577, 24.95117, 43.26672, 3.27148, "تتشرف عائلة"],
    ["father", 17, 28.0, 66, 4.6],
    ["invite-revised", 27.54127, 33.05664, 44.91746, 2.49023, "بدعوتكم لحضور حفل زواج ابنهم"],
    ["name", 17, 36.8, 66, 12.6],
    ["surname", 20, 49.3, 60, 5.0],
    ["will", 33.70982, 55.12695, 32.49348, 3.56445, "وذلك بمشيئة الله تعالى"],
    ["date", 25, 59.66797, 50, 9.375],
    ["venue", 25, 69.92188, 50, 9.42383],
    ["flourish", 35.6212, 80.81055, 29.27889, 2.44141, ""],
    ["blessing", 26.67246, 84.61914, 46.1338, 5.37109, "والعاقبة لديكم بالأفراح"],
    ["contact", 22, 91.2, 56, 3.0]
  ];
  var CARD = null, info = {}, opened = false;

  function mapHref() {
    if (/^https?:\/\//i.test(info.map || "")) return info.map;
    return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(info.venue);
  }

  /* الموسيقى */
  (function () {
    var box = $(".invitation-sound"), audio = $("audio", box), btn = $("button", box), label = $("span", btn);
    var ICON = {
      play: '<circle cx="8" cy="18" r="4"></circle><path d="M12 18V2l7 4"></path>',
      pause: '<rect x="14" y="3" width="5" height="18" rx="1"></rect><rect x="5" y="3" width="5" height="18" rx="1"></rect>'
    };
    function playing(on) {
      btn.setAttribute("aria-pressed", String(on));
      $("svg", btn).innerHTML = on ? ICON.pause : ICON.play;
      label.textContent = on ? "إيقاف الموسيقى" : "تشغيل الموسيقى";
    }
    function failed(on) {
      var note = $("small", box);
      if (!on) { if (note) note.remove(); return; }
      if (note) return;
      note = document.createElement("small");
      note.setAttribute("role", "status");
      note.textContent = "تعذّر التشغيل. اضغط للمحاولة مجددًا.";
      box.append(note);
    }
    audio.addEventListener("play", function () { playing(true); });
    audio.addEventListener("pause", function () { playing(false); });
    audio.addEventListener("ended", function () { playing(false); });
    audio.addEventListener("error", function () { failed(true); playing(false); });
    btn.addEventListener("click", async function () {
      failed(false);
      if (!audio.paused) { audio.pause(); return; }
      try {
        if (audio.error) audio.load();
        await audio.play();
      } catch (e) {
        if (e.name !== "AbortError") failed(true);
      }
    });
  })();

  /* التمرير السينمائي — يتوقف فور تدخل الزائر */
  var gliding = null;
  function glide(el) {
    if (!el) return;
    if (gliding) gliding.abort();
    el.focus({ preventScroll: true });
    if (reduced()) { el.scrollIntoView({ behavior: "instant" }); return; }
    var ctl = gliding = new AbortController();
    ["touchstart", "wheel", "keydown", "pointerdown"].forEach(function (ev) {
      window.addEventListener(ev, function () { ctl.abort(); }, { signal: ctl.signal, passive: true });
    });
    var from = window.scrollY;
    var to = Math.min(document.documentElement.scrollHeight - innerHeight, from + el.getBoundingClientRect().top);
    var ms = Math.min(1450, 780 + Math.abs(to - from) * 0.33), start = performance.now();
    requestAnimationFrame(function step(now) {
      if (ctl.signal.aborted) return;
      var t = Math.max(0, Math.min(1, (now - start) / ms));
      window.scrollTo({ top: from + (to - from) * t * t * t * (t * (t * 6 - 15) + 10), behavior: "instant" });
      if (t < 1) requestAnimationFrame(step); else ctl.abort();
    });
  }

  /* العد التنازلي */
  function tick() {
    var host = $("#clock");
    if (!host) return;
    var left = Date.parse((/T/.test(info.startsAt) ? info.startsAt : info.startsAt + "T00:00") + ":00+03:00") - Date.now();
    if (!Number.isFinite(left)) { host.replaceChildren(); return; }
    if (left <= 0) {
      if (!host.dataset.done) {
        host.dataset.done = "1";
        host.innerHTML = "<p>بارك الله لهما وجمع بينهما في خير</p>";
      }
      return;
    }
    if (!$(".wedding-clock", host)) {
      delete host.dataset.done;
      host.innerHTML = '<section class="wedding-clock"><p></p><div role="timer" aria-label="الوقت المتبقي للزواج">' +
        "<span><b></b>إجمالي الأيام</span><span><b></b>إجمالي الساعات</span><span><b></b>إجمالي الدقائق</span></div></section>";
    }
    $("p", host).textContent = /T/.test(info.startsAt) ? "باقي على الحفل" : "باقي على يوم الزواج";
    var values = [Math.floor(left / 864e5), Math.floor(left / 36e5), Math.ceil(left / 6e4)];
    host.querySelectorAll("b").forEach(function (b, i) {
      var text = values[i].toLocaleString("ar-SA", { numberingSystem: "latn", useGrouping: true });
      if (b.textContent !== text) b.textContent = text;
    });
  }

  /* بطاقة الدعوة */
  var ICON = {
    date: '<path d="M8 2v4"></path><path d="M16 2v4"></path><rect width="18" height="18" x="3" y="4" rx="2"></rect><path d="M3 10h18"></path>',
    venue: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"></path><circle cx="12" cy="10" r="3"></circle>'
  };
  // النص المتغير لكل قطعة؛ null يعني استخدام الصورة الثابتة، و "" يعني عدم عرضها
  function pieceText(id) {
    switch (id) {
      case "family": return CARD.family || "";
      case "father": return CARD.father || "";
      case "name": return CARD.groom;
      case "surname": return CARD.groomSurname || "";
      case "date": return info.day;
      case "venue": return info.venue;
      case "contact": return CARD.phone ? "للاستفسار / " + CARD.phone : "";
      case "invite-revised": return CARD.inviteText || null;
      case "blessing": return CARD.blessing || null;
      default: return null;
    }
  }
  function pieceContent(piece) {
    var id = piece[0], text = pieceText(id), el;
    if (text === null || (piece[5] && text === piece[5])) {
      el = document.createElement("img");
      el.src = asset("invite/" + id + ".webp"); el.alt = piece[5];
      return el;
    }
    el = document.createElement("span");
    el.className = "ink ink-" + id;
    var words = document.createElement("span");
    words.className = "words";
    if (ICON[id]) el.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[id] + "</svg>";
    text.split("\n").forEach(function (line) { var s = document.createElement("span"); s.textContent = line; words.append(s); });
    el.append(words);
    return el;
  }
  // يصغّر النص الطويل حتى يدخل مكانه
  function fit(el) {
    var words = el.querySelector(".words");
    if (!words) return;
    var scale = 1;
    el.style.setProperty("--fit", 1);
    while (scale > 0.3 && (words.scrollWidth > words.clientWidth + 1 || words.offsetHeight > el.clientHeight + 1)) {
      scale -= 0.04;
      el.style.setProperty("--fit", scale);
    }
  }
  function fitAll() { document.querySelectorAll(".ink").forEach(fit); }
  function buildCard() {
    var card = $(".invite-art");
    PIECES.forEach(function (p) {
      if (pieceText(p[0]) === "") return;
      var id = p[0], el = document.createElement(id === "venue" || id === "contact" ? "a" : "div");
      el.className = "art-piece" + (id === "blessing" && !CARD.blessing ? " gilded" : "");
      el.dataset.piece = id;
      el.style.cssText = "left:" + p[1] + "%;top:" + p[2] + "%;width:" + p[3] + "%;height:" + p[4] + "%";
      el.style.setProperty("--ink", 'url("' + asset("invite/" + id + ".webp") + '")');
      if (id === "venue") { el.target = "_blank"; el.rel = "noreferrer"; }
      if (id === "contact") el.href = "tel:" + CARD.phone.replace(/[٠-٩]/g, function (d) { return d.charCodeAt(0) - 0x660; }).replace(/[^\d+]/g, "");
      el.append(pieceContent(p));
      card.append(el);
    });
    if (!("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.sort(function (a, b) { return a.boundingClientRect.top - b.boundingClientRect.top; });
      var n = 0;
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.style.setProperty("--delay", Math.min(n++ * 95, 550) + "ms");
        en.target.classList.add("in-view");
        io.unobserve(en.target);
      });
    }, { threshold: 0.35 });
    card.querySelectorAll(".art-piece").forEach(function (el) { el.classList.add("awaiting"); io.observe(el); });
  }

  // من ظهر اليوم التالي للزواج بتوقيت مكة تتحول الدعوة إلى ذكرى:
  // يختفي ما عليه data-before ويظهر ما عليه data-after
  function showMemories() {
    var noon = Date.parse(String(info.startsAt || "").slice(0, 10) + "T12:00:00+03:00");
    var over = Date.now() >= noon + 864e5;
    document.querySelectorAll("[data-after]").forEach(function (n) { n.hidden = !over; });
    document.querySelectorAll("[data-before]").forEach(function (n) { n.hidden = over; });
  }
  // يعكس تفاصيل الحفل الحالية على الصفحة المفتوحة
  function applyInfo() {
    showMemories();
    if (!opened) return;
    PIECES.forEach(function (p) {
      var el = $('[data-piece="' + p[0] + '"]');
      if (el && (p[0] === "date" || p[0] === "venue")) el.replaceChildren(pieceContent(p));
    });
    var venue = $('[data-piece="venue"]');
    if (venue) {
      venue.href = mapHref();
      venue.setAttribute("aria-label", "عرض " + info.venue + " في الخرائط");
    }
    fitAll();
    $(".venue-map-link").href = mapHref();
    var lines = (info.program || "").split("\n").filter(Boolean), box = $(".program");
    box.hidden = !lines.length;
    box.querySelectorAll("p").forEach(function (p) { p.remove(); });
    lines.forEach(function (line) { var p = document.createElement("p"); p.textContent = line; box.append(p); });
    tick();
  }

  /* تأكيد الحضور والتهنئة */
  function setupForm() {
    var form = $(".reply-sheet form"), name = $("#nm"), msg = $("#msg");
    var main = $(".primary-action", form), only = $(".message-only", form);
    var badge = $(".attended", form), status = $("[role=status]", form);
    var busy = false, attended = store.get("attended") === "1";
    name.value = store.get("guestName") || "";
    function refresh() {
      var has = !!msg.value.trim();
      badge.hidden = !attended;
      main.disabled = busy || (attended && !has);
      main.textContent = busy ? "جارٍ الحفظ…" : attended ? "إرسال التهنئة" : has ? "تأكيد حضوري وإرسال التهنئة" : "تأكيد حضوري";
      only.hidden = attended || !has;
      only.disabled = busy;
    }
    async function send(attending) {
      status.textContent = "";
      if (!name.value.trim() || (!attending && !msg.value.trim())) { status.textContent = "أدخل اسمك ونص التهنئة."; return; }
      if (window.card.preview) { status.textContent = "هذه معاينة فقط؛ لا يُحفظ الرد."; return; }
      if (!window.inviteApi.ready()) { status.textContent = "تسجيل الحضور غير مفعّل بعد."; return; }
      busy = true; refresh();
      try {
        var id = store.get("guestId") || crypto.randomUUID();
        store.set("guestId", id);
        await window.inviteApi.guest({ id: id, name: name.value, message: msg.value, attending: attending });
        store.set("guestName", name.value);
        if (attending) { store.set("attended", "1"); attended = true; }
        status.textContent = !attending ? "وصلت تهنئتك إلى " + CARD.groom + " باسمك."
          : msg.value.trim() ? "تم تأكيد حضورك ووصلت تهنئتك إلى " + CARD.groom + "." : "تم تأكيد حضورك. نسعد بلقائك!";
        msg.value = "";
      } catch (e) {
        status.textContent = "تعذّر الحفظ. حاول مرة أخرى.";
      } finally {
        busy = false; refresh();
      }
    }
    msg.addEventListener("input", refresh);
    form.addEventListener("submit", function (e) { e.preventDefault(); if (!busy) send(!attended); });
    only.addEventListener("click", function () { send(false); });
    refresh();
  }

  /* فتح الظرف */
  function open() {
    if (!CARD) return;
    if (opened) { glide($(".portrait-stage")); return; }
    opened = true;
    $(".cinema").append($("#after-open").content.cloneNode(true));
    personalize();
    buildCard(); applyInfo(); setupForm();
    if (document.fonts) document.fonts.ready.then(fitAll);
    addEventListener("resize", fitAll);
    setInterval(tick, 1000);
    var note = document.createElement("div");
    note.className = "opened-note";
    note.innerHTML = "<span>دعوة خاصة</span>";
    $(".scene").insertBefore(note, $(".private-link"));
    $(".scene").classList.add("playing");
    $(".scroll-cue").addEventListener("click", function () { glide($(".art-section")); });
    $(".chapter-button").addEventListener("click", function () { glide($(".guestbook")); });
    setTimeout(function () {
      glide($(".portrait-stage"));
      $(".portrait-stage").classList.add("reveal");
    }, reduced() ? 0 : 3850);
  }
  $(".stamp").addEventListener("click", open);
  $(".film-open").addEventListener("click", open);

  function each(sel, fn) { document.querySelectorAll(sel).forEach(fn); }
  function personalize() {
    var full = [CARD.groom, CARD.groomSurname].filter(Boolean).join(" ");
    each("[data-text=family]", function (n) { n.textContent = CARD.family || ""; });
    each("[data-text=groom]", function (n) { n.textContent = CARD.groom; });
    each("[data-text=surname]", function (n) { n.textContent = CARD.groomSurname || ""; });
    $(".memories-button").href = "memories/?g=" + window.card.slug;
    $(".invite-art").setAttribute("aria-label", "بطاقة زواج " + full);
    $("#nm").placeholder = "اسمك كما تحب أن يراه " + CARD.groom;
    $("#msg").placeholder = "اكتب كلمة تبقى ذكرى لـ" + CARD.groom + "…";
    var stage = $(".portrait-stage"), img = $(".groom-photo");
    if (!CARD.photoUrl) { stage.classList.add("no-photo"); $(".portrait-frame").remove(); return; }
    img.src = CARD.photoUrl; img.alt = "العريس " + full;
    stage.classList.add(CARD.photoStyle === "cutout" ? "cutout" : "framed");
    if (CARD.photoRatio > 0) $(".portrait-light").style.setProperty("--portrait-ratio", CARD.photoRatio);
    stage.style.setProperty("--portrait", 'url("' + CARD.photoUrl + '")');
  }
  window.card.load().then(function (data) {
    CARD = data;
    info = { day: window.card.dayLines(data).join("\n"), venue: window.card.place(data), map: data.map || "", startsAt: data.startsAt || "", program: data.program || "" };
    $(".film-title h1").textContent = data.family || [data.groom, data.groomSurname].filter(Boolean).join(" ");
    $(".drifting-signature").textContent = data.groom;
    $(".private-link").href = "groom/?g=" + window.card.slug;
    $(".memories-link").href = "memories/?g=" + window.card.slug;
    showMemories();
    $(".scene").classList.add("ready");
    if (window.card.preview || !window.inviteApi.ready()) return;
    // تعديلات العريس من لوحته لها الأولوية
    window.inviteApi.info().then(function (saved) {
      Object.keys(info).forEach(function (k) { if (saved[k]) info[k] = saved[k]; });
      applyInfo();
    }).catch(function () {});
  }).catch(function (e) {
    $(".film-title h1").textContent = e.status === 404 ? "الدعوة غير موجودة" : "تعذّر فتح الدعوة";
    $(".film-open").replaceChildren(e.status === 404 ? "تأكد من الرابط" : "أعد تحميل الصفحة");
    $(".film-open").disabled = true;
  });
})();
