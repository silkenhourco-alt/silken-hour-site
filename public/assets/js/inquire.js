/* Silken Hour — inquiry form.
   Checks answers in the browser for quick feedback, sends them to /api/inquire
   (the server checks everything again), shows a loading state that blocks
   double-clicks, and keeps every answer in place if sending fails. */
(function () {
  "use strict";

  var form = document.getElementById("inquiry-form");
  if (!form) return;

  var alertBox = document.getElementById("form-alert");
  var statusLine = document.getElementById("form-status");
  var thanks = document.getElementById("thanks");
  var button = document.getElementById("submit-button");
  var buttonLabel = button.querySelector(".button__label");
  var spinner = button.querySelector(".button__spinner");
  var ENDPOINT = form.getAttribute("action") || "/api/inquire";
  var DRAFT_KEY = "silken-hour-inquiry-draft";
  var startedAt = Date.now();
  var sending = false;

  form.setAttribute("novalidate", "");

  /* ---------- helpers ---------- */
  var field = function (name) { return form.elements[name]; };
  var value = function (name) {
    var el = field(name);
    return el && typeof el.value === "string" ? el.value.trim() : "";
  };
  var checked = function (name) { var el = field(name); return !!(el && el.checked); };

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  /* ---------- conditional fields ---------- */
  function updateConditionals() {
    form.querySelectorAll("[data-show-when]").forEach(function (wrap) {
      var rule = wrap.getAttribute("data-show-when").split("=");
      var allowed = rule[1].split("|");
      var show = allowed.indexOf(value(rule[0])) !== -1;
      wrap.hidden = !show;
      wrap.querySelectorAll("input, textarea, select").forEach(function (el) { el.disabled = !show; });
    });
    // "Date flexible" and "Still deciding" make their partner field optional
    form.querySelectorAll("[data-relaxes]").forEach(function (box) {
      var target = field(box.getAttribute("data-relaxes"));
      if (target) target.required = !box.checked;
    });
  }

  /* ---------- validation (mirrors netlify/lib/inquiry.mjs) ---------- */
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var PHONE_RE = /^[0-9+().\-\s]*(?:(?:ext\.?|x)\s*[0-9]{1,6})?$/i;
  var LIMITS = {
    name: 120, email: 254, eventTypeDetail: 160, location: 160, partnerName: 120, phone: 40,
    venue: 200, additionalDates: 1000, budget: 60, referralDetail: 160, message: 5000,
  };

  function validate() {
    var errors = {};
    if (!value("name")) errors.name = "Enter your name.";
    if (!value("email")) errors.email = "Enter your email address.";
    else if (!EMAIL_RE.test(value("email"))) errors.email = "Enter an email address like name@example.com.";
    if (!value("eventType")) errors.eventType = "Choose the type of event.";

    var date = value("eventDate");
    if (!date && !checked("dateFlexible")) {
      errors.eventDate = "Choose your event date, or tick “Date flexible or still being decided”.";
    } else if (date) {
      var parsed = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(date + "T12:00:00") : null;
      if (!parsed || isNaN(parsed.getTime())) errors.eventDate = "Enter a real date, like 12 June 2027.";
      else if (date < todayISO()) errors.eventDate = "Choose a date that hasn’t passed yet.";
      else if (parsed.getFullYear() > new Date().getFullYear() + 10) errors.eventDate = "Choose a date within the next 10 years.";
    }

    if (!value("location") && !checked("locationUndecided")) {
      errors.location = "Enter the city or region, or tick “Still deciding”.";
    }

    var phone = value("phone");
    if (phone && (!PHONE_RE.test(phone) || (phone.match(/\d/g) || []).length < 7)) {
      errors.phone = "Enter a phone number using numbers, spaces, brackets, dashes or a plus sign.";
    }

    Object.keys(LIMITS).forEach(function (name) {
      if (!errors[name] && value(name).length > LIMITS[name]) {
        errors[name] = "Keep this under " + LIMITS[name].toLocaleString("en-CA") + " characters.";
      }
    });
    return errors;
  }

  /* ---------- showing and clearing errors ---------- */
  function wrapperFor(name) { return form.querySelector('[data-field="' + name + '"]'); }
  function focusTarget(name) {
    if (name === "services") return form.querySelector('input[name="services"]');
    return field(name) && field(name).focus ? field(name) : null;
  }

  function setFieldError(name, message) {
    var wrap = wrapperFor(name);
    if (!wrap) return;
    var err = wrap.querySelector(".field__error");
    wrap.classList.toggle("is-invalid", !!message);
    var controls = name === "services" ? form.querySelectorAll('input[name="services"]') : [field(name)];
    Array.prototype.forEach.call(controls, function (c) {
      if (!c || !c.setAttribute) return;
      if (message) c.setAttribute("aria-invalid", "true"); else c.removeAttribute("aria-invalid");
    });
    if (err) { err.textContent = message || ""; err.hidden = !message; }
  }

  function clearAllErrors() {
    form.querySelectorAll("[data-field]").forEach(function (w) { setFieldError(w.getAttribute("data-field"), ""); });
    hideAlert();
  }

  function hideAlert() { alertBox.hidden = true; alertBox.replaceChildren(); }

  function showAlert(title, items, extra) {
    alertBox.replaceChildren();
    var h = document.createElement("p");
    h.className = "form-alert__title";
    h.textContent = title;
    alertBox.appendChild(h);
    if (items && items.length) {
      var ul = document.createElement("ul");
      items.forEach(function (it) {
        var li = document.createElement("li");
        var a = document.createElement("a");
        a.href = "#" + (focusTarget(it.name) ? focusTarget(it.name).id : "");
        a.textContent = it.text;
        a.addEventListener("click", function (e) {
          var t = focusTarget(it.name);
          if (t) { e.preventDefault(); t.focus(); t.scrollIntoView({ block: "center" }); }
        });
        li.appendChild(a);
        ul.appendChild(li);
      });
      alertBox.appendChild(ul);
    }
    if (extra) {
      var p = document.createElement("p");
      p.textContent = extra;
      p.style.marginTop = "0.5rem";
      alertBox.appendChild(p);
    }
    alertBox.hidden = false;
    alertBox.focus({ preventScroll: true });
    alertBox.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  function showErrors(errors) {
    clearAllErrors();
    var names = Object.keys(errors);
    var order = Array.prototype.map.call(form.querySelectorAll("[data-field]"), function (w) { return w.getAttribute("data-field"); });
    names.sort(function (a, b) { return order.indexOf(a) - order.indexOf(b); });
    names.forEach(function (n) { setFieldError(n, errors[n]); });
    var items = names.map(function (n) { return { name: n, text: errors[n] }; });
    showAlert(names.length === 1 ? "One answer needs a look." : names.length + " answers need a look.", items);
  }

  /* ---------- loading state ---------- */
  function setSending(on) {
    sending = on;
    button.disabled = on;
    button.setAttribute("aria-disabled", on ? "true" : "false");
    form.setAttribute("aria-busy", on ? "true" : "false");
    spinner.hidden = !on;
    buttonLabel.textContent = on ? "Sending…" : "Send my inquiry";
    statusLine.textContent = on ? "Sending your inquiry." : "";
  }

  /* ---------- collecting answers ---------- */
  function collect() {
    var data = {};
    ["name", "email", "eventType", "eventTypeDetail", "eventDate", "location", "partnerName", "phone", "venue",
     "additionalDates", "coverageHours", "budget", "referral", "referralDetail", "message", "website_url"
    ].forEach(function (n) {
      var el = field(n);
      data[n] = el && !el.disabled ? el.value.trim() : "";
    });
    data.dateFlexible = checked("dateFlexible");
    data.locationUndecided = checked("locationUndecided");
    data.services = Array.prototype.filter.call(form.querySelectorAll('input[name="services"]'), function (b) { return b.checked; })
      .map(function (b) { return b.value; });
    data.elapsedMs = Date.now() - startedAt;
    data.page = location.pathname;
    return data;
  }

  /* ---------- draft (kept for this browser tab only) ---------- */
  var saveTimer;
  function saveDraft() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try {
        var d = collect();
        delete d.website_url; delete d.elapsedMs; delete d.page;
        sessionStorage.setItem(DRAFT_KEY, JSON.stringify(d));
      } catch (e) { /* storage unavailable: answers still stay on the page */ }
    }, 250);
  }
  function restoreDraft() {
    var d;
    try { d = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "null"); } catch (e) { d = null; }
    if (!d || typeof d !== "object") return;
    Object.keys(d).forEach(function (n) {
      var el = field(n);
      if (n === "services" && Array.isArray(d.services)) {
        form.querySelectorAll('input[name="services"]').forEach(function (b) { b.checked = d.services.indexOf(b.value) !== -1; });
      } else if (el && el.type === "checkbox") {
        el.checked = !!d[n];
      } else if (el && typeof d[n] === "string" && "value" in el) {
        el.value = d[n];
      }
    });
  }
  function clearDraft() { try { sessionStorage.removeItem(DRAFT_KEY); } catch (e) {} }

  /* ---------- submit ---------- */
  function fail(message) {
    setSending(false);
    showAlert("Your inquiry wasn’t sent.", null, message);
    statusLine.textContent = "Your inquiry wasn’t sent. Your answers are still in the form.";
  }

  function succeed() {
    clearDraft();
    setSending(false);
    form.hidden = true;
    thanks.hidden = false;
    document.title = "Thank you | Silken Hour";
    thanks.focus({ preventScroll: true });
    thanks.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (sending) return;

    var errors = validate();
    if (Object.keys(errors).length) { showErrors(errors); return; }
    clearAllErrors();
    setSending(true);

    var controller = typeof AbortController === "function" ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, 20000) : null;

    fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(collect()),
      signal: controller ? controller.signal : undefined,
      credentials: "same-origin",
    })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (body) { return { status: res.status, ok: res.ok, body: body }; });
      })
      .then(function (r) {
        if (r.ok && r.body && r.body.ok) return succeed();
        if (r.status === 422 && r.body && r.body.errors) { setSending(false); return showErrors(r.body.errors); }
        if (r.status === 429) return fail("Several inquiries were sent from this connection in a short time. Wait a minute, then select “Send my inquiry” again.");
        if (r.body && r.body.message) return fail(r.body.message);
        fail("Your answers are still here. Select “Send my inquiry” to try again. If it keeps happening, wait a few minutes and try once more.");
      })
      .catch(function () {
        fail("We couldn’t reach Silken Hour just now, so nothing was sent. Your answers are still here. Check your connection, then select “Send my inquiry” to try again.");
      })
      .then(function () { if (timer) clearTimeout(timer); });
  });

  /* ---------- wiring ---------- */
  form.addEventListener("input", function (e) {
    saveDraft();
    var wrap = e.target.closest("[data-field]");
    if (wrap && wrap.classList.contains("is-invalid")) {
      var name = wrap.getAttribute("data-field");
      var errs = validate();
      if (!errs[name]) setFieldError(name, "");
    }
  });
  form.addEventListener("change", function (e) {
    updateConditionals();
    saveDraft();
    var relax = e.target.getAttribute && e.target.getAttribute("data-relaxes");
    if (relax && e.target.checked) setFieldError(relax, "");
  });

  var dateInput = field("eventDate");
  if (dateInput) dateInput.min = todayISO();

  restoreDraft();
  // A link like /inquire?add=spotlight pre-selects Silken Spotlight
  try {
    if (new URLSearchParams(location.search).get("add") === "spotlight") {
      var spot = document.getElementById("f-service-spotlight");
      if (spot) spot.checked = true;
    }
  } catch (e) {}
  updateConditionals();

  form.dataset.ready = "true";
})();
