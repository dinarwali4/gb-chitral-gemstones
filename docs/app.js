/* Gilgit-Baltistan & Chitral gemstone prospectivity: map, tables, validation and figures.
   All data comes from ./data/*.json, built by scripts/build_public_data.py from the project's own files.
   Prospect positions are snapped to a 0.05 degree grid (about 5.5 km); exact points are not published. */
(function () {
  "use strict";
  var root = document.documentElement;

  // ---------- theme (kept in this browser only) ----------
  function stored() { try { return localStorage.getItem("gem-theme"); } catch (e) { return null; } }
  function apply(t) { if (t === "light" || t === "dark") root.setAttribute("data-theme", t); else root.removeAttribute("data-theme"); }
  apply(stored());
  document.getElementById("theme").addEventListener("click", function () {
    var dark = root.getAttribute("data-theme") ? root.getAttribute("data-theme") === "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches;
    apply(dark ? "light" : "dark");
    try { localStorage.setItem("gem-theme", dark ? "light" : "dark"); } catch (e) { /* private mode */ }
  });

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fmt(v, nd) { return v == null ? "—" : Number(v).toFixed(nd == null ? 1 : nd); }
  function get(url) { return fetch(url, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(url + " " + r.status); return r.json(); }); }
  function verdictClass(v) { v = (v || "").toUpperCase(); return v.indexOf("GO") === 0 ? "go" : v.indexOf("RESTRICTED") === 0 ? "restricted" : "caution"; }
  function shortReg(r) { r = r || ""; return r.split(":")[0]; }

  // ---------- active section in the nav ----------
  var links = Array.prototype.slice.call(document.querySelectorAll(".nav a"));
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) links.forEach(function (a) { a.classList.toggle("on", a.getAttribute("href") === "#" + e.target.id); });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    document.querySelectorAll("main section[id]").forEach(function (s) { io.observe(s); });
  }

  Promise.all([get("data/facts.json"), get("data/greenfield.json"), get("data/subcores.json"),
               get("data/prospectivity.json"), get("data/sutures.geojson"), get("data/deposits_summary.json")])
    .then(function (d) { render(d[0], d[1], d[2], d[3], d[4], d[5]); })
    .catch(function (e) {
      document.getElementById("load-error").hidden = false;
      document.getElementById("load-error").textContent = "Some data could not be loaded (" + e.message + "). Reload the page to try again.";
    });

  function render(facts, gf, sc, pro, sut, dep) {
    // headline numbers
    document.getElementById("stats").innerHTML = facts.headline.map(function (h) {
      return "<li><b>" + esc(h.value) + "</b><span>" + esc(h.label) + "</span></li>";
    }).join("");
    tests(facts);
    bars(facts);
    greenfield(gf.items);
    subcores(sc.items);
    deposits(dep);
    map(gf.items, sc.items, pro, sut);
    figures(facts.figures);
    document.getElementById("limits-list").innerHTML = facts.limits.map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("");
    document.querySelectorAll("[data-fact]").forEach(function (el) {
      var v = facts.inline[el.getAttribute("data-fact")];
      if (v != null) el.textContent = v;
    });
  }

  // ---------- validation ----------
  function tests(facts) {
    var order = { pass: 0, partial: 1, fail: 2, not_run: 3 };
    document.getElementById("tests").innerHTML = facts.tests.slice().sort(function (a, b) { return order[a.outcome] - order[b.outcome]; })
      .map(function (t) {
        var word = { pass: "Held up", partial: "Held in part", fail: "Did not hold", not_run: "Not yet tested" }[t.outcome];
        return '<li class="' + esc(t.outcome) + '"><p class="t-head"><span class="t-out">' + word + "</span><strong>" + esc(t.test) +
          "</strong></p><p>" + esc(t.detail) + '</p><p class="t-src">' + esc(t.source) + "</p></li>";
      }).join("");
  }
  function bars(facts) {
    document.getElementById("bars").innerHTML = facts.auc_bars.map(function (b) {
      var pct = Math.max(0, Math.min(1, (b.auc - 0.3) / 0.7)) * 100;           // axis 0.3 to 1.0
      var chance = (0.5 - 0.3) / 0.7 * 100;
      return '<div class="bar"><span>' + esc(b.label) + '</span><span class="bar-track" role="img" aria-label="' +
        esc(b.label + ": AUC " + b.auc) + '"><span class="bar-fill' + (b.baseline ? " base" : "") + '" style="width:' + pct.toFixed(1) +
        '%"></span><span class="bar-chance" style="left:' + chance.toFixed(1) + '%" title="0.5 = chance"></span></span><b>' +
        Number(b.auc).toFixed(3) + "</b></div>";
    }).join("");
  }

  // ---------- tables ----------
  function greenfield(items) {
    var tb = document.querySelector("#gf-table tbody");
    var sel = document.getElementById("gf-filter");
    var belts = Array.from(new Set(items.map(function (i) { return i.belt; }))).sort();
    sel.innerHTML = '<option value="">All belts</option>' + belts.map(function (b) { return "<option>" + esc(b) + "</option>"; }).join("");
    function draw() {
      var v = sel.value, bed = document.getElementById("gf-bedrock").checked;
      tb.innerHTML = items.filter(function (i) { return (!v || i.belt === v) && (!bed || (i.slope_deg >= 12)); }).map(function (i) {
        return "<tr><td><b>" + esc(i.id) + "</b></td><td>" + esc(i.belt) + "</td><td>" + esc(i.archetype) + '</td><td class="num">' +
          fmt(i.pu_pct) + '%</td><td class="num">' + fmt(i.ci95_pct[0]) + "–" + fmt(i.ci95_pct[1]) + '%</td><td class="num">' + fmt(i.slope_deg) +
          "°</td><td>" + esc(shortReg(i.regulatory)) + '</td><td class="num">' + fmt(i.pa_km) + ' km</td><td class="num">' + fmt(i.road_km, 2) +
          " km</td><td>" + esc(i.snow_window) + "</td></tr>";
      }).join("");
    }
    sel.addEventListener("change", draw);
    document.getElementById("gf-bedrock").addEventListener("change", draw);
    draw();
  }
  function subcores(items) {
    var tb = document.querySelector("#sc-table tbody");
    var sel = document.getElementById("sc-filter");
    function draw() {
      var v = sel.value;
      tb.innerHTML = items.filter(function (i) { return !v || verdictClass(i.verdict) === v; }).map(function (i) {
        return "<tr><td><b>" + esc(i.id) + "</b></td><td>" + esc(i.belt) + '</td><td class="num">' + fmt(i.pu_pct) + "%</td><td>" + esc(i.archetype) +
          '</td><td><span class="pill ' + verdictClass(i.verdict) + '">' + esc((i.verdict || "").split(":")[0]) + "</span></td><td>" +
          esc(shortReg(i.regulatory)) + "</td><td>" + esc(i.glof) + "</td><td>" + esc(i.avalanche) + "</td><td>" + esc(i.bedrock) + "</td></tr>";
      }).join("");
    }
    sel.addEventListener("change", draw);
    draw();
  }
  function deposits(dep) {
    var names = { pegmatite: "Granitic pegmatite (aquamarine, tourmaline, topaz)", hydrothermal: "Hydrothermal / Alpine cleft (quartz, fluorite, apatite)",
      marble_ruby: "Marble-hosted (ruby, spinel)", ultramafic_peridot: "Ultramafic (peridot)", emerald_suture: "Suture-zone emerald" };
    document.getElementById("dep-types").innerHTML = Object.keys(dep.by_type).map(function (k) {
      return "<tr><td>" + esc(names[k] || k) + '</td><td class="num">' + esc(dep.by_type[k]) + "</td></tr>";
    }).join("");
    document.getElementById("dep-belts").innerHTML = Object.keys(dep.by_belt).map(function (k) {
      return "<tr><td>" + esc(k) + '</td><td class="num">' + esc(dep.by_belt[k]) + "</td></tr>";
    }).join("");
  }

  // ---------- map ----------
  function colour(p) {             // 0..100 → blue · teal · yellow · orange · red
    var stops = [[10, [29, 53, 87]], [30, [42, 157, 143]], [45, [233, 196, 106]], [55, [244, 162, 97]], [65, [231, 111, 81]]];
    if (p <= stops[0][0]) return "rgb(" + stops[0][1] + ")";
    for (var i = 1; i < stops.length; i++) {
      if (p <= stops[i][0]) {
        var a = stops[i - 1], b = stops[i], t = (p - a[0]) / (b[0] - a[0]);
        return "rgb(" + a[1].map(function (c, j) { return Math.round(c + (b[1][j] - c) * t); }) + ")";
      }
    }
    return "rgb(" + stops[stops.length - 1][1] + ")";
  }
  function map(gf, sc, pro, sut) {
    if (typeof L === "undefined") { document.getElementById("map").textContent = "The map library could not be loaded."; return; }
    var m = L.map("map", { scrollWheelZoom: false, minZoom: 6, maxZoom: 11 }).setView([35.85, 73.9], 7);
    var topo = L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", { maxZoom: 15,
      attribution: "Map: &copy; OpenTopoMap (CC-BY-SA), data &copy; OpenStreetMap contributors, SRTM", opacity: 0.55 }).addTo(m);
    var osm = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 15,
      attribution: "&copy; OpenStreetMap contributors" });
    var half = 0.025;
    var heat = L.layerGroup(pro.items.map(function (c) {
      return L.rectangle([[c.lat - half, c.lon - half], [c.lat + half, c.lon + half]],
        { stroke: false, fillColor: colour(c.mean_pct), fillOpacity: 0.85 })
        .bindTooltip("Mean prospectivity " + esc(c.mean_pct) + "% (max " + esc(c.max_pct) + "%), " + esc(c.cells) + " bare-rock cells");
    })).addTo(m);
    var belts = L.layerGroup(pro.belts.map(function (b) {
      return L.rectangle([[b.bbox[1], b.bbox[0]], [b.bbox[3], b.bbox[2]]], { color: "#18231e", weight: 1.5, dashArray: "5 4", fill: false })
        .bindTooltip(esc(b.name), { permanent: false });
    })).addTo(m);
    var faults = L.geoJSON(sut, { filter: function (f) { return f.geometry && f.geometry.type !== "Point"; },
      style: function () { return { color: "#9b1d1d", weight: 3, opacity: .95 }; },
      onEachFeature: function (f, l) {
        var p = f.properties;
        l.bindPopup('<div class="pop"><h4>' + esc(p.name) + "</h4><table><tr><td>Type</td><td>" + esc(p.structure_type) +
          "</td></tr><tr><td>Age</td><td>" + esc(p.age_ma) + " Ma</td></tr><tr><td>Length</td><td>" + esc(p.length_km) +
          " km</td></tr><tr><td>Controls</td><td>" + esc(p.gemstone_controls) + "</td></tr></table></div>");
      } }).addTo(m);
    var gfl = L.layerGroup(gf.map(function (g) {
      return L.circleMarker([g.lat_approx, g.lon_approx], { radius: 8, color: "#fff", weight: 2, fillColor: "#7b3f8f", fillOpacity: .95 })
        .bindPopup('<div class="pop"><h4>' + esc(g.id) + " · " + esc(g.archetype) + "</h4><table><tr><td>Belt</td><td>" + esc(g.belt) +
          "</td></tr><tr><td>Prospectivity</td><td>" + fmt(g.pu_pct) + "% (95% interval " + fmt(g.ci95_pct[0]) + "–" + fmt(g.ci95_pct[1]) +
          "%)</td></tr><tr><td>Slope</td><td>" + fmt(g.slope_deg) + "°" + (g.slope_deg < 12 ? " (flat: likely valley fill, not bedrock)" : "") +
          "</td></tr><tr><td>Legal</td><td>" + esc(shortReg(g.regulatory)) + ", " + fmt(g.pa_km) + " km to nearest protected area</td></tr><tr><td>Field window</td><td>" +
          esc(g.snow_window) + "</td></tr><tr><td>Position</td><td>approximate (about 5.5 km)</td></tr></table></div>");
    })).addTo(m);
    var scl = L.layerGroup(sc.map(function (s) {
      var c = { go: "#4A7526", caution: "#d08a2b", restricted: "#a3221c" }[verdictClass(s.verdict)];
      return L.circleMarker([s.lat_approx, s.lon_approx], { radius: 5, color: "#fff", weight: 1.5, fillColor: c, fillOpacity: .95 })
        .bindPopup('<div class="pop"><h4>' + esc(s.id) + "</h4><table><tr><td>Belt</td><td>" + esc(s.belt) + "</td></tr><tr><td>Prospectivity</td><td>" +
          fmt(s.pu_pct) + "%</td></tr><tr><td>Verdict</td><td>" + esc(s.verdict) + "</td></tr><tr><td>Hazards</td><td>GLOF " + esc(s.glof) +
          ", avalanche/rockfall " + esc(s.avalanche) + "</td></tr><tr><td>Position</td><td>approximate (about 5.5 km)</td></tr></table></div>");
    }));
    var layers = { heat: heat, belts: belts, faults: faults, gf: gfl, sc: scl };
    document.querySelectorAll("[data-layer]").forEach(function (cb) {
      cb.addEventListener("change", function () {
        var l = layers[cb.getAttribute("data-layer")];
        if (cb.checked) l.addTo(m); else m.removeLayer(l);
      });
    });
    var all = pro.belts.reduce(function (b, x) { return b.extend([[x.bbox[1], x.bbox[0]], [x.bbox[3], x.bbox[2]]]); }, L.latLngBounds([]));
    m.fitBounds(all, { padding: [20, 20] });
    L.control.layers({ "Terrain (OpenTopoMap)": topo, "Streets (OpenStreetMap)": osm }, null, { collapsed: true }).addTo(m);
    L.control.scale({ imperial: false }).addTo(m);
    m.on("focus", function () { m.scrollWheelZoom.enable(); });
    m.on("blur", function () { m.scrollWheelZoom.disable(); });
  }

  // ---------- figures ----------
  function figures(list) {
    var box = document.getElementById("figs");
    box.innerHTML = list.map(function (f, i) {
      return '<figure><a href="img/plates/' + esc(f.file) + '" data-i="' + i + '"><img loading="lazy" src="img/plates/' + esc(f.file) +
        '" alt="' + esc(f.alt) + '"></a><figcaption><b>' + esc(f.title) + "</b>" + esc(f.caption) + "</figcaption></figure>";
    }).join("");
    var dlg = document.getElementById("zoom"), img = dlg.querySelector("img"), cap = dlg.querySelector("span");
    box.addEventListener("click", function (e) {
      var a = e.target.closest("a[data-i]");
      if (!a || !dlg.showModal) return;
      e.preventDefault();
      var f = list[+a.getAttribute("data-i")];
      img.src = "img/plates/" + f.file; img.alt = f.alt; cap.textContent = f.title;
      dlg.showModal();
    });
    dlg.querySelector("button").addEventListener("click", function () { dlg.close(); });
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
  }
})();
