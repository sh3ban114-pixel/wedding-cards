// قراءة بيانات العريس المطلوب من الرابط: ?g=saad
window.card = (function () {
  var q = new URLSearchParams(location.search), slug = (q.get("g") || "").toLowerCase();
  var root = new URL("..", document.currentScript.src).href;
  var valid = /^[a-z0-9][a-z0-9-]{0,39}$/.test(slug);
  function parts(d) {
    var m = /^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d:\d\d))?$/.exec(d.startsAt || "");
    if (!m) return null;
    var day = new Date(Date.UTC(+m[1], m[2] - 1, +m[3]));
    if (day.getUTCMonth() !== m[2] - 1 || day.getUTCDate() !== +m[3]) return null;
    return { date: m[1] + "-" + m[2] + "-" + m[3], time: m[4] || "", weekday: new Intl.DateTimeFormat("ar", { weekday: "long", timeZone: "UTC" }).format(day) };
  }
  return {
    slug: slug, root: root, valid: valid, preview: q.has("preview"),
    folder: root + "grooms/" + slug + "/",
    parts: parts,
    dayLines: function (d) {
      var p = parts(d);
      return [p ? p.weekday : "", d.dayHijri, d.dayGregorian].filter(Boolean);
    },
    place: function (d) {
      return [d.venue, d.city].filter(function (x, i) { return x && (i === 0 || !(d.venue || "").includes(x)); }).join("، ");
    },
    load: async function () {
      if (this.preview) {
        var saved = JSON.parse(localStorage.getItem("card-preview") || "null");
        if (saved) { saved.data.photoUrl = saved.photo || ""; return saved.data; }
      }
      if (!valid) { var bad = Error("no card"); bad.status = 404; throw bad; }
      var r = await fetch(this.folder + "data.json", { cache: "no-cache" });
      if (!r.ok) { var e = Error("http " + r.status); e.status = r.status; throw e; }
      var d = await r.json();
      d.photoUrl = d.photo ? this.folder + encodeURIComponent(d.photo) : "";
      return d;
    }
  };
})();
