/* First-touch / last-touch lead attribution. Loaded from Base.astro.
   Never throws into a form submit: every public function is wrapped. */
(function () {
  var STORE = "epay-attr";
  var SESSION = "epay-attr-session";
  var DAYS = 90;
  var PAGE_CAP = 15;
  var AI = [
    [/chatgpt\.com|chat\.openai\.com/i, "ChatGPT"],
    [/perplexity\.ai/i, "Perplexity"],
    [/claude\.ai/i, "Claude"],
    [/gemini\.google\.com|bard\.google\.com/i, "Gemini"],
    [/copilot\.microsoft\.com|bing\.com\/chat/i, "Copilot"],
    [/grok\.com|x\.ai/i, "Grok"],
  ];
  var PERSONAL = /^(email|e-mail|phone|tel|name|first_name|last_name|ssn|dob|token|password|auth)$/i;

  function safe(fn, fallback) {
    try { return fn(); } catch (e) { return fallback; }
  }

  function hostOf(url) {
    return safe(function () { return new URL(url).hostname.replace(/^www\./, ""); }, "");
  }

  function aiFrom(value) {
    var s = String(value || "");
    for (var i = 0; i < AI.length; i++) if (AI[i][0].test(s)) return AI[i][1];
    var u = s.toLowerCase();
    if (u.indexOf("chatgpt") !== -1) return "ChatGPT";
    if (u.indexOf("perplexity") !== -1) return "Perplexity";
    if (u.indexOf("claude") !== -1) return "Claude";
    if (u.indexOf("gemini") !== -1 || u.indexOf("bard") !== -1) return "Gemini";
    if (u.indexOf("copilot") !== -1) return "Copilot";
    if (u.indexOf("grok") !== -1) return "Grok";
    return "";
  }

  function cleanQuery(search) {
    return safe(function () {
      var params = new URLSearchParams(search || "");
      var keep = [];
      params.forEach(function (v, k) {
        if (PERSONAL.test(k)) return;
        if (/@/.test(v) || /\d{7,}/.test(v.replace(/\D/g, "")) && /phone|tel/i.test(k)) return;
        keep.push(encodeURIComponent(k) + "=" + encodeURIComponent(v).slice(0, 80));
      });
      return keep.length ? "?" + keep.join("&") : "";
    }, "");
  }

  function classify(referrer, utmSource, utmMedium) {
    if (utmSource) {
      return {
        source: utmSource,
        medium: utmMedium || "utm",
        ai: aiFrom(utmSource) || aiFrom(utmMedium),
      };
    }
    var host = hostOf(referrer);
    if (!host) return { source: "Direct", medium: "direct", ai: "" };
    if (host === location.hostname.replace(/^www\./, "") || host === "epaypos.net") {
      return { source: "Internal", medium: "internal", ai: "" };
    }
    var ai = aiFrom(referrer) || aiFrom(host);
    if (ai) return { source: ai, medium: "ai-assistant", ai: ai };
    if (/google\./i.test(host) || /bing\./i.test(host) || /yahoo\./i.test(host) || /duckduckgo\./i.test(host)) {
      return { source: host, medium: "organic", ai: "" };
    }
    return { source: host, medium: "referral", ai: "" };
  }

  function read() {
    return safe(function () {
      var raw = localStorage.getItem(STORE);
      if (!raw) return null;
      var saved = JSON.parse(raw);
      if ((Date.now() - (saved.ft_time_ms || 0)) / 86400000 > DAYS) {
        localStorage.removeItem(STORE);
        return null;
      }
      return saved;
    }, null);
  }

  function write(data) {
    safe(function () { localStorage.setItem(STORE, JSON.stringify(data)); });
  }

  function landingPath() {
    return location.pathname + cleanQuery(location.search);
  }

  function capture() {
    var data = read() || {};
    var params = new URLSearchParams(location.search);
    var utm = {
      source: params.get("utm_source") || "",
      medium: params.get("utm_medium") || "",
      campaign: params.get("utm_campaign") || "",
      content: params.get("utm_content") || "",
      term: params.get("utm_term") || "",
    };
    var ref = document.referrer || "";
    var touch = classify(ref, utm.source, utm.medium);
    var external = touch.medium !== "internal" && touch.medium !== "direct";
    var now = Date.now();

    if (!data.ft_time_ms) {
      data.ft_source = touch.source;
      data.ft_medium = touch.medium;
      data.ft_campaign = utm.campaign;
      data.ft_content = utm.content;
      data.ft_term = utm.term;
      data.ft_referrer = hostOf(ref);
      data.ft_landing = landingPath();
      data.ft_ai_platform = touch.ai;
      data.ft_time_ms = now;
      data.ft_time = new Date(now).toISOString();
    }

    if (external || utm.source) {
      data.lt_source = touch.source;
      data.lt_medium = touch.medium;
      data.lt_campaign = utm.campaign;
      data.lt_content = utm.content;
      data.lt_term = utm.term;
      data.lt_referrer = hostOf(ref);
      data.lt_landing = landingPath();
      data.lt_ai_platform = touch.ai;
      data.lt_time = new Date(now).toISOString();
    } else if (!data.lt_source) {
      data.lt_source = data.ft_source;
      data.lt_medium = data.ft_medium;
      data.lt_campaign = data.ft_campaign;
      data.lt_content = data.ft_content;
      data.lt_term = data.ft_term;
      data.lt_referrer = data.ft_referrer;
      data.lt_landing = data.ft_landing;
      data.lt_ai_platform = data.ft_ai_platform;
      data.lt_time = data.ft_time;
    }

    var session = safe(function () { return sessionStorage.getItem(SESSION); }, null);
    if (!session) {
      data.visit_count = (data.visit_count || 0) + 1;
      safe(function () { sessionStorage.setItem(SESSION, "1"); });
      data.session_pages = [];
    }
    var pages = data.session_pages || [];
    var path = location.pathname;
    if (pages[pages.length - 1] !== path) pages.push(path);
    data.session_pages = pages.slice(-PAGE_CAP);
    if (path.indexOf("/offers/half-off-software") === 0) {
      data.offer_source = "/offers/half-off-software/";
    }
    write(data);
    return data;
  }

  function snapshot() {
    var data = capture() || {};
    return {
      ft_source: data.ft_source || "",
      ft_medium: data.ft_medium || "",
      ft_campaign: data.ft_campaign || "",
      ft_content: data.ft_content || "",
      ft_term: data.ft_term || "",
      ft_referrer: data.ft_referrer || "",
      ft_landing: data.ft_landing || "",
      ft_ai_platform: data.ft_ai_platform || "",
      ft_time: data.ft_time || "",
      lt_source: data.lt_source || "",
      lt_medium: data.lt_medium || "",
      lt_campaign: data.lt_campaign || "",
      lt_content: data.lt_content || "",
      lt_term: data.lt_term || "",
      lt_referrer: data.lt_referrer || "",
      lt_landing: data.lt_landing || "",
      lt_ai_platform: data.lt_ai_platform || "",
      visit_count: String(data.visit_count || ""),
      session_pages: (data.session_pages || []).join(" > "),
      submit_page: location.pathname,
      offer_source: data.offer_source || "",
    };
  }

  function fill(form) {
    var snap = snapshot();
    Object.keys(snap).forEach(function (key) {
      var el = form.querySelector('[name="' + key + '"]');
      if (el) el.value = snap[key];
    });
    var submitPage = form.querySelector('[name="submit_page"]');
    if (submitPage) submitPage.value = location.pathname;
    return snap;
  }

  function note(form) {
    var snap = fill(form || document.createElement("form"));
    var button = form && form.querySelector('[name="source_button"]');
    var firstLabel = snap.ft_ai_platform || snap.ft_source || "Direct";
    var lastLabel = snap.lt_ai_platform || snap.lt_source || firstLabel;
    var firstDiffers = firstLabel !== lastLabel || (snap.ft_referrer && snap.lt_referrer && snap.ft_referrer !== snap.lt_referrer);
    var parts = [
      "Source: " + lastLabel +
        (snap.lt_referrer ? " (" + snap.lt_referrer + " / " + (snap.lt_medium || "") + ")" : ""),
      firstDiffers
        ? "First touch: " + firstLabel +
          (snap.ft_referrer ? " (" + snap.ft_referrer + " / " + (snap.ft_medium || "") + ")" : "")
        : "",
      "First landing: " + (snap.ft_landing || ""),
      "Submitted on: " + (snap.submit_page || location.pathname),
      button && button.value ? "Button: " + button.value : "",
      "Visits: " + (snap.visit_count || "1"),
      snap.ft_time ? "First visit: " + snap.ft_time.slice(0, 10) : "",
      snap.session_pages ? "Pages: " + snap.session_pages : "",
      snap.offer_source ? "Offer: " + snap.offer_source : "",
    ].filter(Boolean);
    var text = parts.join(" · ");
    return text.length > 900 ? text.slice(0, 897) + "..." : text;
  }

  function details() {
    var snap = snapshot();
    return [
      ["First source", snap.ft_source],
      ["First AI platform", snap.ft_ai_platform],
      ["First landing", snap.ft_landing],
      ["Last source", snap.lt_source],
      ["Last AI platform", snap.lt_ai_platform],
      ["Referrer", snap.lt_referrer || snap.ft_referrer],
      ["UTM campaign", snap.lt_campaign || snap.ft_campaign],
      ["Visits", snap.visit_count],
      ["Pages viewed", snap.session_pages],
      ["Submit page", snap.submit_page],
      ["Offer source", snap.offer_source],
    ];
  }

  capture();
  window.epayAttr = { capture: capture, snapshot: snapshot, fill: fill, note: note, details: details };
})();
