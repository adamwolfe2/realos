(function () {
  "use strict";

  // LeaseStack chatbot embed.
  //
  // Usage:
  //   <script src="https://www.leasestack.co/embed/chatbot.js"
  //           data-slug="<your-slug>" defer></script>
  //
  // Zero deps. Shadow DOM for style isolation. Works on any host platform
  // (Wix, WordPress, Vercel, static HTML). Mirrors the Telegraph Commons
  // chatbot template: quick actions grid, live inventory greeting,
  // contextual quick reply chips, inline lead capture bubble.

  if (typeof window === "undefined") return;
  if (window.__leasestackChatbotLoaded) return;
  window.__leasestackChatbotLoaded = true;

  var script = document.currentScript ||
    (function () {
      var all = document.getElementsByTagName("script");
      for (var i = all.length - 1; i >= 0; i--) {
        if ((all[i].src || "").indexOf("/embed/chatbot.js") !== -1) return all[i];
      }
      return null;
    })();

  if (!script) return;

  var slug = script.getAttribute("data-slug");
  if (!slug) {
    console.warn("[leasestack chatbot] missing data-slug");
    return;
  }

  // Optional per-property embed: a multi-property tenant adds
  // data-property="<property-slug>" so this building gets its OWN chatbot
  // config + correct lead attribution (instead of the server guessing from the
  // page URL). Passed to BOTH config and chat so they stay in lockstep.
  var propertySlug = script.getAttribute("data-property") || null;
  // Untagged: send the page (host + path, no query) so the server resolves
  // the building the same way /chat does from pageUrl, and never serves
  // another building's rent or persona.
  var propertyQS = propertySlug
    ? "&property=" + encodeURIComponent(propertySlug)
    : "&page=" + encodeURIComponent(window.location.hostname + window.location.pathname);

  // Apex → www pin (mirrors public/embed/popup.js): Vercel auto-
  // redirects leasestack.co → www.leasestack.co with HTTP 307, and
  // those redirect responses do NOT carry Access-Control-Allow-Origin
  // headers. A cross-origin fetch from a customer site that hits the
  // apex would 307 → no CORS header on the redirect → blocked. The
  // route handlers DO set CORS correctly, but the browser never reaches
  // them. Rewrite leasestack.co → www.leasestack.co before deriving the
  // origin so fetches land on the canonical host directly.
  var scriptUrl = new URL(script.src, window.location.href);
  var origin = scriptUrl.origin === "https://leasestack.co"
    ? "https://leasestack.co"
    : scriptUrl.origin;
  var CONFIG_URL = origin + "/api/public/chatbot/config?slug=" + encodeURIComponent(slug) + propertyQS;
  var LISTINGS_URL = origin + "/api/public/chatbot/listings-summary?slug=" + encodeURIComponent(slug) + propertyQS;
  var CHAT_URL = origin + "/api/public/chatbot/chat";
  var LEAD_URL = origin + "/api/public/chatbot/lead";
  var INBOX_URL = origin + "/api/public/chatbot/inbox";

  // Operator-engagement inbox poll. Only runs once this browser tab has an
  // actual conversation (operators can only target sessions that exist
  // server-side), so idle page views on customer sites cost zero requests.
  // 5s instead of the portal widget's 3s — this runs on third-party sites.
  var INBOX_POLL_MS = 5000;
  var SESSION_KEY = "leasestack.chatbot.embed.session.v1";

  // --- First-touch traffic attribution (shared verbatim with popup.js) ------
  // Remembers where this visitor first arrived from (UTM tags, ad click ids,
  // an external referrer) in this site's localStorage for 90 days, and sends
  // it as `touch` with chats and leads. Server side: lib/attribution/touch.ts.
  // `first` is the first touch that carried a signal (a plain direct visit is
  // upgraded by a later tagged one); `last` is the latest tagged touch.
  var LS_TOUCH_KEY = "ls_touch";
  var LS_TOUCH_TTL_MS = 90 * 24 * 60 * 60 * 1000;
  function lsTouchHasSignal(t) {
    return !!(t && (t.referrer || t.utmSource || t.utmMedium || t.utmCampaign ||
      t.gclid || t.fbclid || t.msclkid || t.zgRef));
  }
  function lsCaptureTouch() {
    try {
      var q = new URLSearchParams(window.location.search);
      var g = function (k) { var v = q.get(k); return v ? v.slice(0, 300) : null; };
      var ref = null;
      try {
        var bare = function (h) { return String(h || "").toLowerCase().replace(/^www\./, ""); };
        var rh = document.referrer ? bare(new URL(document.referrer).hostname) : "";
        // Same site (www or not) and our own / PMS / scheduling hops are not
        // traffic sources: a visitor returning from AppFolio is not a referral.
        var self = rh === bare(window.location.hostname) ||
          /(^|\.)(appfolio\.com|leasestack\.co|calendly\.com|vercel\.app)$/.test(rh);
        if (rh && !self) ref = document.referrer.slice(0, 2048);
      } catch (e) { ref = null; }
      var t = {
        ts: Date.now(),
        landingUrl: window.location.href.slice(0, 2048),
        referrer: ref,
        utmSource: g("utm_source"), utmMedium: g("utm_medium"),
        utmCampaign: g("utm_campaign"), utmTerm: g("utm_term"),
        utmContent: g("utm_content"), gclid: g("gclid"), fbclid: g("fbclid"),
        msclkid: g("msclkid"), zgRef: g("zgRef")
      };
      var stored = null;
      try { stored = JSON.parse(window.localStorage.getItem(LS_TOUCH_KEY) || "null"); } catch (e) { stored = null; }
      if (!stored || !stored.first || Date.now() - (stored.first.ts || 0) > LS_TOUCH_TTL_MS) {
        stored = { first: t, last: lsTouchHasSignal(t) ? t : null };
      } else if (lsTouchHasSignal(t)) {
        if (!lsTouchHasSignal(stored.first)) stored.first = t;
        stored.last = t;
      }
      try { window.localStorage.setItem(LS_TOUCH_KEY, JSON.stringify(stored)); } catch (e) { /* private mode: still send this page's touch */ }
      return stored;
    } catch (e) {
      return null;
    }
  }
  var lsTouch = lsCaptureTouch();
  // Hand the first touch's campaign tag to AppFolio links that already carry
  // `source=` (showing/apply links on client sites), so a renter who books
  // straight in AppFolio comes back through the sync credited to the ad
  // campaign (lib/integrations/ad-lead-source.ts sourceFromCampaignKey).
  // Guarded so the chatbot and popup embeds on one page bind it once.
  if (lsTouch && lsTouch.first && lsTouch.first.utmCampaign && !window.__lsAppfolioSource) {
    window.__lsAppfolioSource = true;
    var lsCampaign = lsTouch.first.utmCampaign;
    var lsTagAppfolio = function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[href*="appfolio.com"]') : null;
      if (!a) return;
      try {
        var u = new URL(a.href);
        if (!u.searchParams.has("source")) return;
        u.searchParams.set("source", lsCampaign);
        a.href = u.toString();
      } catch (err) {
        console.warn("[leasestack] could not tag AppFolio link", err);
      }
    };
    document.addEventListener("click", lsTagAppfolio, true);
    document.addEventListener("auxclick", lsTagAppfolio, true);
    // Right-click "Open in new tab" fires neither click event.
    document.addEventListener("contextmenu", lsTagAppfolio, true);
  }
  // --- end first-touch attribution -----------------------------------------
  var SESSION_ACTIVE_KEY = "leasestack.chatbot.embed.active.v1";

  var EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.-]+/;
  var EMAIL_STRICT_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  // Contextual chip buckets. First match wins, fall through to DEFAULT_CHIPS.
  var CHIP_BUCKETS = [
    {
      test: /\b(tour|visit|walk[- ]?through|see the|show me)\b/i,
      chips: ["Request a tour", "Current availability", "Amenities"],
    },
    {
      test: /(rate|price|\$|rent|cost|how much)/i,
      chips: ["Current availability", "What's included?", "Request a tour"],
    },
    {
      test: /\b(apply|application|lease)\b/i,
      chips: ["Start application", "Request a tour", "Room types"],
    },
    {
      test: /\b(room|bed|bedroom|floor ?plan|studio)\b/i,
      chips: ["Shared rooms", "Private rooms", "Current availability"],
    },
    {
      test: /\b(location|campus|close|near|walk|neighborhood|transit|bus|bart)\b/i,
      chips: ["Nearby dining", "Public transit", "Current availability"],
    },
  ];
  var DEFAULT_CHIPS = [
    "Tell me about amenities",
    "How close is campus?",
    "What's included?",
  ];

  var state = {
    open: false,
    teaserShown: false,
    teaserDismissed: false,
    sending: false,
    sessionId: persistedSessionId(),
    history: [],
    // True once the operator-engagement inbox poll loop is running.
    inboxPolling: false,
    config: null,
    // PRE_CHAT gate: when true, the intro form is rendered in place of the
    // normal messages/composer surface and the sessionId is assigned by the
    // server after the lead is captured.
    needsIntro: false,
    introSubmitting: false,
    // Inline lead capture: injected as a chat bubble ~800ms after first AI
    // reply when captureMode is ON_INTENT. Skipped if we already passively
    // detected an email.
    inlineLeadShown: false,
    leadCaptured: false,
    leadSubmitting: false,
    // Assistant replies completed this session. The inline lead card waits
    // for the second one — see the send handler for why.
    assistantReplies: 0,
  };

  var shadow = null;
  var root = null;
  var elements = {};

  // Load config with retry-and-backoff on transient failures (429, 5xx,
  // network blips). Pre-fix the embed silently bailed on 429 because the
  // success path parsed res.json() unconditionally — a 429 body shaped
  // { error: "..." } has no `enabled: true` so the widget vanished with
  // only an obscure console.warn. Now we surface the HTTP status, retry
  // with exponential backoff (1s → 2s → 4s, capped at 3 attempts), and
  // emit a final clear error if the embed remains unable to load.
  //
  // data-preview="1": the portal's live preview (iframe on /portal/chatbot).
  // Config arrives by postMessage from the parent instead of the network,
  // the panel renders open and fills the frame, and nothing is sent, so
  // operators see the real widget without creating conversations.
  var PREVIEW = script.getAttribute("data-preview") === "1";
  if (PREVIEW) {
    window.addEventListener("message", function (e) {
      if (e.source !== window.parent || !e.data) return;
      if (e.data.type === "leasestack:preview") remountPreview(e.data.config);
      if (e.data.type === "leasestack:preview-reply") previewReply(String(e.data.text || ""), !!e.data.error);
    });
    window.parent.postMessage({ type: "leasestack:preview-ready" }, "*");
  } else {
    loadConfig(0);
  }

  var previewPending = null;
  function previewReply(text, isError) {
    var el = previewPending;
    previewPending = null;
    state.sending = false;
    if (elements.send) elements.send.disabled = false;
    if (!el) return;
    el.classList.remove("rec-streaming");
    el.innerHTML = renderMarkdown(text);
    if (isError) el.style.opacity = "0.7";
    else state.history.push({ role: "assistant", content: text });
    elements.messages.scrollTop = elements.messages.scrollHeight;
    renderChips();
  }

  function remountPreview(cfg) {
    previewPending = null;
    state.sending = false;
    var old = document.getElementById("leasestack-chatbot-host");
    if (old) old.remove();
    state.config = cfg;
    state.history = [];
    state.open = false;
    state.teaserDismissed = false;
    state.inlineLeadShown = false;
    state.leadCaptured = false;
    state.assistantReplies = 0;
    elements = {};
    mount();
    var fill = document.createElement("style");
    fill.textContent =
      ".rec-panel { width: min(400px, calc(100vw - 32px)) !important; height: min(640px, calc(100vh - 104px)) !important; max-height: none !important; right: 0 !important; bottom: 72px !important; border-radius: 16px !important; }";
    shadow.appendChild(fill);
    state.open = true;
    root.classList.add("rec-open");
    fetchListingsSummary();
  }

  function loadConfig(attempt) {
    fetch(CONFIG_URL, { method: "GET", credentials: "omit" })
      .then(function (res) {
        // Retryable: rate limited or transient server error. Read the
        // Retry-After header so we honor the server's intended backoff,
        // capped at 10s so a misconfigured limiter can't pin us forever.
        if (res.status === 429 || (res.status >= 500 && res.status < 600)) {
          if (attempt >= 3) {
            console.warn(
              "[leasestack chatbot] config endpoint returned " +
                res.status +
                " after " +
                (attempt + 1) +
                " attempts — widget disabled. If this persists, check the LeaseStack rate-limit / Upstash env vars in Vercel."
            );
            return null;
          }
          var hint = parseInt(res.headers.get("retry-after") || "", 10);
          var waitMs = Math.min(
            10_000,
            Math.max(
              isFinite(hint) ? hint * 1000 : 0,
              1000 * Math.pow(2, attempt)
            )
          );
          setTimeout(function () { loadConfig(attempt + 1); }, waitMs);
          return null;
        }
        if (!res.ok) {
          console.warn(
            "[leasestack chatbot] config fetch failed with HTTP " + res.status
          );
          return null;
        }
        return res.json();
      })
      .then(function (cfg) {
        if (!cfg) return; // retry scheduled or terminal error already logged
        if (!cfg.enabled) return; // operator disabled chatbot or wrong slug
        state.config = cfg;
        ensureAnalytics(cfg);
        mount();
        fetchListingsSummary();
      })
      .catch(function (err) {
        if (attempt >= 3) {
          console.warn(
            "[leasestack chatbot] config fetch failed after retries:",
            err
          );
          return;
        }
        // Network-level error: retry with same backoff curve.
        var waitMs = 1000 * Math.pow(2, attempt);
        setTimeout(function () { loadConfig(attempt + 1); }, waitMs);
      });
  }

  // Lazy-load gtag.js with the tenant's GA4 measurement ID iff the host page
  // doesn't already have GTM (window.dataLayer) or gtag installed. This means
  // a tenant who only configures a measurement ID in the LeaseStack portal
  // still gets chatbot_opened / chatbot_lead_captured firing into their GA4
  // property — no GTM container required.
  function ensureAnalytics(cfg) {
    if (!cfg.ga4MeasurementId) return;
    if (Array.isArray(window.dataLayer)) return;
    if (typeof window.gtag === "function") return;
    var id = String(cfg.ga4MeasurementId).trim();
    if (!/^G-[A-Z0-9]+$/i.test(id)) return;

    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", id, { send_page_view: false });

    var s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(id);
    document.head.appendChild(s);
  }

  function mount() {
    var host = document.createElement("div");
    host.id = "leasestack-chatbot-host";
    host.style.all = "initial";
    document.body.appendChild(host);
    shadow = host.attachShadow({ mode: "closed" });

    var style = document.createElement("style");
    style.textContent = css(state.config);
    shadow.appendChild(style);

    root = document.createElement("div");
    root.className = "rec-root";
    root.innerHTML = markup(state.config);
    shadow.appendChild(root);

    elements.teaser = root.querySelector(".rec-teaser");
    elements.teaserClose = root.querySelector(".rec-teaser-close");
    elements.launcher = root.querySelector(".rec-launcher");
    elements.panel = root.querySelector(".rec-panel");
    elements.panelClose = root.querySelector(".rec-panel-close");
    elements.messages = root.querySelector(".rec-messages");
    elements.chips = root.querySelector(".rec-chips");
    elements.form = root.querySelector(".rec-form");
    elements.input = root.querySelector(".rec-input");
    elements.send = root.querySelector(".rec-send");
    elements.intro = root.querySelector(".rec-intro");
    elements.actions = root.querySelector(".rec-actions");

    elements.launcher.addEventListener("click", function () {
      if (state.open) closePanel(); else openPanel("button");
    });
    elements.panelClose.addEventListener("click", closePanel);
    elements.teaserClose.addEventListener("click", function (e) {
      e.stopPropagation();
      dismissTeaser();
    });
    elements.teaser.addEventListener("click", function (e) {
      if (e.target === elements.teaserClose) return;
      dismissTeaser();
      openPanel("bubble");
    });
    elements.form.addEventListener("submit", onSubmit);

    wireQuickActions();

    // A previous page in this tab already had a live conversation — resume
    // the engagement poll so operator messages still reach this visitor.
    // That also means any PRE_CHAT intro was already completed (chat can't
    // start without it), so don't ask for contact info a second time.
    if (sessionWasActive()) startInboxPolling();

    state.needsIntro =
      state.config.captureMode === "PRE_CHAT" && !sessionWasActive();
    if (state.needsIntro) {
      setupIntroForm();
    } else {
      renderGreeting();
    }

    // Honor the operator-configured idle trigger (chatbotIdleTriggerSeconds,
    // exposed as cfg.idleTriggerSeconds by /api/public/chatbot/config):
    //   0         -> teaser disabled, never scheduled
    //   >0        -> scheduled after that many seconds
    //   undefined -> preserve the historical 4500ms default
    var idleTriggerSeconds = state.config.idleTriggerSeconds;
    if (idleTriggerSeconds === 0) {
      // Teaser explicitly disabled by the operator.
    } else {
      var idleTriggerMs =
        typeof idleTriggerSeconds === "number" && idleTriggerSeconds > 0
          ? idleTriggerSeconds * 1000
          : 4500;
      setTimeout(function () {
        if (!state.open && !state.teaserDismissed) showTeaser();
      }, idleTriggerMs);
    }
  }

  // --- Live inventory follow-up message ------------------------------------
  // Optional second message sent right after the greeting on first open.
  // Driven by an OPERATOR-EDITABLE template (state.config.followUpMessage)
  // configured in /portal/chatbot. Supports placeholders that the widget
  // interpolates against live inventory data:
  //   {property_name}    — the matched property's name
  //   {starting_rent}    — lowest available rent (formatted with commas)
  //   {open_count}       — number of currently-available units
  //   {next_available}   — readable date the next unit opens up
  //
  // If followUpMessage is null/empty the operator has chosen to suppress
  // the second message — only the greeting is sent. If the template
  // contains placeholders that resolve to empty (e.g. {starting_rent}
  // when no listings are available), the entire message is skipped to
  // avoid awkward "starting at $/mo" copy.
  function fetchListingsSummary() {
    var template = state.config.followUpMessage;
    if (!template || typeof template !== "string" || !template.trim()) return;
    if (state.needsIntro) return;

    fetch(LISTINGS_URL, { method: "GET", credentials: "omit" })
      .then(function (res) {
        return res.ok ? res.json() : null;
      })
      .then(function (body) {
        var inventory = body || {};
        var openCount = typeof inventory.openCount === "number" ? inventory.openCount : 0;
        var lowestRent =
          typeof inventory.lowestRent === "number" && inventory.lowestRent > 0
            ? inventory.lowestRent
            : null;
        var nextAvailable = inventory.nextAvailable || "";

        var brandName = state.config.brandName || "us";
        var startingRent = lowestRent
          ? lowestRent.toLocaleString()
          : "";

        // Placeholder sub. Case-insensitive, all instances replaced.
        var resolved = template
          .replace(/\{property_name\}/gi, brandName)
          .replace(/\{starting_rent\}/gi, startingRent)
          .replace(/\{open_count\}/gi, String(openCount))
          .replace(/\{next_available\}/gi, nextAvailable);

        // Bail if the template mentioned starting_rent but we have no
        // rent — avoids "starting at $/mo" with a dangling dollar sign.
        if (/\{starting_rent\}/i.test(template) && !startingRent) return;
        if (/\{open_count\}/i.test(template) && openCount <= 0) return;

        // Tidy up any double-spaces left behind by an unresolved
        // placeholder.
        resolved = resolved.replace(/\s{2,}/g, " ").trim();
        if (!resolved) return;

        appendMessage("assistant", resolved);
        renderChips();
      })
      .catch(function () { /* fall back to greeting only */ });
  }

  // --- Quick Actions grid --------------------------------------------------
  function wireQuickActions() {
    if (!elements.actions) return;
    var tourBtn = elements.actions.querySelector(".rec-action-tour");
    var availBtn = elements.actions.querySelector(".rec-action-availability");
    var contactBtn = elements.actions.querySelector(".rec-action-contact");

    if (tourBtn) {
      tourBtn.addEventListener("click", function () {
        if (state.sending || state.needsIntro) return;
        send("I'd like to schedule a tour");
      });
    }
    if (availBtn && state.config.primaryCtaUrl) {
      availBtn.setAttribute("href", state.config.primaryCtaUrl);
    }
    if (contactBtn) {
      var href = state.config.phoneNumber
        ? "tel:" + state.config.phoneNumber
        : state.config.contactEmail
          ? "mailto:" + state.config.contactEmail
          : null;
      if (href) contactBtn.setAttribute("href", href);
    }
  }

  function setupIntroForm() {
    root.classList.add("rec-intro-mode");
    var introForm = elements.intro.querySelector(".rec-intro-form");
    var errEl = elements.intro.querySelector(".rec-intro-error");
    if (introForm && !introForm.__recBound) {
      introForm.__recBound = true;
      introForm.addEventListener("submit", function (e) {
        e.preventDefault();
        if (errEl) errEl.textContent = "";
        submitIntro(introForm, errEl);
      });
    }
  }

  function submitIntro(formEl, errEl) {
    if (PREVIEW) {
      if (errEl) errEl.textContent = "Preview only. Visitors see this form before chatting.";
      return;
    }
    if (state.introSubmitting) return;
    var firstName = (formEl.querySelector('[name="firstName"]').value || "").trim();
    var email = (formEl.querySelector('[name="email"]').value || "").trim();
    var phoneEl = formEl.querySelector('[name="phone"]');
    var phone = phoneEl ? (phoneEl.value || "").trim() : "";
    var submitBtn = formEl.querySelector(".rec-intro-submit");

    if (!firstName) {
      if (errEl) errEl.textContent = "Please enter your name.";
      return;
    }
    if (!EMAIL_STRICT_RE.test(email)) {
      if (errEl) errEl.textContent = "Please enter a valid email.";
      return;
    }

    state.introSubmitting = true;
    if (submitBtn) submitBtn.disabled = true;

    submitLead({ firstName: firstName, email: email, phone: phone })
      .then(function (data) {
        if (!data || !data.sessionId) {
          throw new Error("Missing sessionId in response");
        }
        state.sessionId = data.sessionId;
        try {
          window.sessionStorage.setItem(SESSION_KEY, data.sessionId);
        } catch (_) { /* ignore */ }
        markSessionActive();
        state.needsIntro = false;
        state.leadCaptured = true;
        root.classList.remove("rec-intro-mode");
        renderGreeting();
        fireAnalytics("chatbot_lead_captured", { via: "pre_chat" });
        setTimeout(function () {
          if (elements.input) elements.input.focus();
        }, 50);
      })
      .catch(function (err) {
        console.warn("[leasestack chatbot] intro lead failed:", err);
        if (errEl) {
          errEl.textContent = "Couldn't start chat — please try again.";
        }
      })
      .then(function () {
        state.introSubmitting = false;
        if (submitBtn) submitBtn.disabled = false;
      });
  }

  function submitLead(payload) {
    if (PREVIEW) return Promise.reject(new Error("Preview only"));
    return fetch(LEAD_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "omit",
      body: JSON.stringify({
        slug: slug,
        firstName: payload.firstName,
        email: payload.email,
        phone: payload.phone || undefined,
        pageUrl: window.location.href,
        property: propertySlug || undefined,
        touch: lsTouch || undefined,
      }),
    }).then(function (res) {
      if (!res.ok) {
        return res.text().then(function (t) {
          throw new Error("HTTP " + res.status + ": " + t);
        });
      }
      return res.json();
    });
  }

  function renderGreeting() {
    appendMessage("assistant", state.config.greeting, { animate: false });
    renderChips();
  }

  // --- Contextual quick reply chips ----------------------------------------
  function renderChips() {
    if (!elements.chips) return;
    elements.chips.innerHTML = "";
    if (state.sending) return;
    var last = lastAssistantText();
    if (!last) return;
    var bucket = null;
    for (var i = 0; i < CHIP_BUCKETS.length; i++) {
      if (CHIP_BUCKETS[i].test.test(last)) {
        bucket = CHIP_BUCKETS[i];
        break;
      }
    }
    var chips = bucket ? bucket.chips : DEFAULT_CHIPS;
    chips.forEach(function (label) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "rec-chip";
      btn.textContent = label;
      btn.addEventListener("click", function () {
        if (state.sending || state.needsIntro) return;
        send(label);
      });
      elements.chips.appendChild(btn);
    });
  }

  function lastAssistantText() {
    var nodes = elements.messages.querySelectorAll(".rec-msg-assistant");
    if (!nodes.length) return null;
    return nodes[nodes.length - 1].textContent || null;
  }

  // --- First-party visitor id ----------------------------------------------
  // A LeaseStack-owned cookie set on the TENANT's own domain. Deliberately
  // not a third-party/vendor id: we removed the first-party pixel in April,
  // and the remaining vendor pixel resolves households rather than people, so
  // nothing it returns can be trusted to name someone. This id claims only
  // one thing — "the same browser was here before" — which is enough to stop
  // re-asking a returning visitor for contact info they already gave us.
  //
  // `ls_vid` is the same cookie name popup.js has been reading since April
  // (it has been sending null ever since the pixel that wrote it was
  // removed), so writing it here revives that path too.
  //
  // NOT an identity. Any name or email reached through this must be treated
  // as inferred, and must never be dropped into an email greeting.
  var VISITOR_COOKIE = "ls_vid";
  var VISITOR_COOKIE_DAYS = 180;

  function readCookie(name) {
    try {
      var pairs = document.cookie ? document.cookie.split(";") : [];
      for (var i = 0; i < pairs.length; i++) {
        var idx = pairs[i].indexOf("=");
        var k = idx === -1 ? pairs[i].trim() : pairs[i].slice(0, idx).trim();
        if (k === name) {
          return idx === -1 ? "" : decodeURIComponent(pairs[i].slice(idx + 1));
        }
      }
    } catch (_) { /* ignore */ }
    return undefined;
  }

  // --- Per-tab session id + operator-engagement inbox ----------------------
  // The session id is persisted in sessionStorage so a visitor who chats on
  // one page and navigates to another keeps the SAME conversation — and stays
  // reachable by an operator engagement. Previously it was minted fresh on
  // every page load, so any engagement sent after a navigation targeted a
  // dead session and silently never delivered (the "false Sent" bug).
  function persistedSessionId() {
    try {
      var existing = window.sessionStorage.getItem(SESSION_KEY);
      if (existing) return existing;
    } catch (_) { /* storage blocked — fall through to per-load id */ }
    var fresh = randomUuid();
    try {
      window.sessionStorage.setItem(SESSION_KEY, fresh);
    } catch (_) { /* ignore */ }
    return fresh;
  }

  // Called once this session has a server-side conversation (first chat reply
  // or PRE_CHAT intro). Flags the tab so a later page load resumes polling,
  // and starts the inbox loop.
  function markSessionActive() {
    try {
      window.sessionStorage.setItem(SESSION_ACTIVE_KEY, "1");
    } catch (_) { /* ignore */ }
    startInboxPolling();
  }

  function sessionWasActive() {
    try {
      return window.sessionStorage.getItem(SESSION_ACTIVE_KEY) === "1";
    } catch (_) {
      return false;
    }
  }

  // Poll /api/public/chatbot/inbox for operator-pushed engagements and render
  // them as assistant turns (mirrors components/chatbot/proactive-widget.tsx).
  // The server atomically marks rows DELIVERED on read, so `since` is only an
  // advisory skip hint. Errors are swallowed and the loop keeps going.
  //
  // Backoff: this runs on third-party sites against a 60 req/min/IP public
  // limiter, so a handful of visitors behind one office NAT must not saturate
  // it. Empty responses decay 5s → 15s → 30s; any engagement (or a new chat
  // message) snaps back to 5s. 429/errors back off to the 30s ceiling.
  var INBOX_POLL_STEPS = [INBOX_POLL_MS, 15000, 30000];
  var inboxLastSeen = null;
  var inboxPollStep = 0;

  function startInboxPolling() {
    inboxPollStep = 0; // fresh activity — poll eagerly again
    if (state.inboxPolling) return;
    state.inboxPolling = true;
    setTimeout(pollInbox, INBOX_POLL_MS);
  }

  function scheduleNextPoll() {
    setTimeout(pollInbox, INBOX_POLL_STEPS[inboxPollStep]);
  }

  function pollInbox() {
    if (document.hidden) {
      // Tab is backgrounded — skip the request, keep the loop alive.
      scheduleNextPoll();
      return;
    }
    var url =
      INBOX_URL +
      "?sessionId=" + encodeURIComponent(state.sessionId) +
      (inboxLastSeen ? "&since=" + encodeURIComponent(inboxLastSeen) : "");
    fetch(url, { method: "GET", credentials: "omit", cache: "no-store" })
      .then(function (res) {
        if (!res.ok) {
          // Rate limited or transient server error — back off to ceiling.
          inboxPollStep = INBOX_POLL_STEPS.length - 1;
          return null;
        }
        return res.json();
      })
      .then(function (body) {
        if (!body) return;
        var engagements = body.engagements || [];
        if (!engagements.length) {
          // Quiet tick — decay toward the ceiling.
          inboxPollStep = Math.min(
            inboxPollStep + 1,
            INBOX_POLL_STEPS.length - 1
          );
          return;
        }
        inboxPollStep = 0;
        var shouldOpen = false;
        engagements.forEach(function (e) {
          appendMessage("assistant", e.message);
          state.history.push({ role: "assistant", content: e.message });
          if (e.openWidget) shouldOpen = true;
        });
        inboxLastSeen = engagements[engagements.length - 1].createdAt;
        if (!state.open) {
          if (shouldOpen) openPanel("engagement");
          else showTeaser();
        }
        fireAnalytics("chatbot_engagement_received", {
          count: engagements.length,
        });
      })
      .catch(function () {
        // Network blip — back off to ceiling, next tick retries.
        inboxPollStep = INBOX_POLL_STEPS.length - 1;
      })
      .then(scheduleNextPoll);
  }

  function readOrCreateVisitorId() {
    try {
      var existing = readCookie(VISITOR_COOKIE);
      if (existing) return existing;
      var id = randomUuid();
      var expires = new Date(
        Date.now() + VISITOR_COOKIE_DAYS * 24 * 60 * 60 * 1000,
      ).toUTCString();
      // Lax so it survives a normal click-through from Google or an ad.
      // Secure only on https, otherwise a local http page can't set it.
      var secure = location.protocol === "https:" ? "; Secure" : "";
      document.cookie =
        VISITOR_COOKIE + "=" + encodeURIComponent(id) +
        "; expires=" + expires + "; path=/; SameSite=Lax" + secure;
      // Only claim the id if the write actually stuck. A visitor with cookies
      // blocked should stay anonymous rather than get a fresh "returning"
      // id on every single page load, which would poison the join.
      return readCookie(VISITOR_COOKIE) ? id : undefined;
    } catch (_) {
      return undefined;
    }
  }

  // --- Inline lead capture bubble ------------------------------------------
  function maybeInjectInlineLeadCapture() {
    if (state.inlineLeadShown) return;
    if (state.leadCaptured) return;
    if (state.needsIntro) return;
    if (state.config.captureMode !== "ON_INTENT") return;

    state.inlineLeadShown = true;

    var wrap = document.createElement("div");
    wrap.className = "rec-lead-card";
    wrap.innerHTML =
      '<button class="rec-lead-close" aria-label="Dismiss">&times;</button>' +
      '<div class="rec-lead-heading">Want me to follow up? Drop your info:</div>' +
      '<form class="rec-lead-form" novalidate>' +
      '  <input class="rec-lead-input" name="firstName" type="text" placeholder="Your name" autocomplete="name" required maxlength="120" />' +
      '  <input class="rec-lead-input" name="email" type="email" placeholder="Email" autocomplete="email" required maxlength="200" />' +
      '  <input class="rec-lead-input" name="phone" type="tel" placeholder="Phone (optional)" autocomplete="tel" maxlength="40" />' +
      '  <div class="rec-lead-error" role="alert" aria-live="polite"></div>' +
      '  <button class="rec-lead-submit" type="submit">Send it</button>' +
      "</form>";
    elements.messages.appendChild(wrap);
    elements.messages.scrollTop = elements.messages.scrollHeight;

    var form = wrap.querySelector(".rec-lead-form");
    var errEl = wrap.querySelector(".rec-lead-error");
    var closeBtn = wrap.querySelector(".rec-lead-close");
    closeBtn.addEventListener("click", function () {
      wrap.remove();
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (state.leadSubmitting) return;
      errEl.textContent = "";
      var firstName = (form.querySelector('[name="firstName"]').value || "").trim();
      var email = (form.querySelector('[name="email"]').value || "").trim();
      var phone = (form.querySelector('[name="phone"]').value || "").trim();
      if (!firstName) { errEl.textContent = "Please enter your name."; return; }
      if (!EMAIL_STRICT_RE.test(email)) { errEl.textContent = "Please enter a valid email."; return; }
      state.leadSubmitting = true;
      var submitBtn = form.querySelector(".rec-lead-submit");
      submitBtn.disabled = true;
      submitLead({ firstName: firstName, email: email, phone: phone })
        .then(function () {
          state.leadCaptured = true;
          fireAnalytics("chatbot_lead_captured", { via: "form" });
          wrap.innerHTML =
            '<div class="rec-lead-success">Thanks! The team will reach out shortly.</div>';
        })
        .catch(function (err) {
          console.warn("[leasestack chatbot] inline lead failed:", err);
          errEl.textContent = "Couldn't save that — try again?";
        })
        .then(function () {
          state.leadSubmitting = false;
          if (submitBtn) submitBtn.disabled = false;
        });
    });
  }

  function openPanel(source) {
    state.open = true;
    dismissTeaser();
    root.classList.add("rec-open");
    if (PREVIEW) return;
    fireAnalytics("chatbot_opened", { source: source || "button" });
    setTimeout(function () {
      if (elements.input) elements.input.focus();
    }, 50);
  }

  function closePanel() {
    state.open = false;
    root.classList.remove("rec-open");
  }

  // True when the host page has its own fixed/sticky overlay (cookie banner,
  // promo bar) where the teaser would render. Our root sits at max z-index,
  // so showing the teaser there would cover the banner's buttons. Probed
  // while the teaser is still display:none, so we see the host page.
  function hostOverlayUnderTeaser() {
    if (!document.elementsFromPoint) return false;
    var phone = window.innerWidth <= 480;
    var y = window.innerHeight - (phone ? 110 : 40);
    var xs = [window.innerWidth - 40, window.innerWidth - 160];
    for (var i = 0; i < xs.length; i++) {
      var hits = document.elementsFromPoint(xs[i], y);
      for (var j = 0; j < hits.length; j++) {
        var el = hits[j];
        if (el.id === "leasestack-chatbot-host" || root.contains(el)) continue;
        for (var n = el; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
          var pos = window.getComputedStyle(n).position;
          if (pos === "fixed" || pos === "sticky") return true;
        }
        break; // topmost host element is in normal flow: area is clear
      }
    }
    return false;
  }

  var teaserDeferrals = 0;
  function showTeaser() {
    if (state.teaserDismissed || state.open) return;
    // ponytail: polls every 3s for up to 2 min, then gives up; event hooks
    // per consent tool if a host banner ever outlasts that.
    if (hostOverlayUnderTeaser()) {
      if (teaserDeferrals++ < 40) setTimeout(showTeaser, 3000);
      return;
    }
    state.teaserShown = true;
    root.classList.add("rec-teaser-visible");
  }

  function dismissTeaser() {
    state.teaserDismissed = true;
    root.classList.remove("rec-teaser-visible");
  }

  function onSubmit(e) {
    e.preventDefault();
    if (state.sending) return;
    var text = (elements.input.value || "").trim();
    if (!text) return;
    elements.input.value = "";
    send(text);
  }

  function send(text) {
    if (PREVIEW) {
      // The portal parent answers (signed in, nothing persisted) and posts
      // the reply back; see previewReply.
      state.sending = true;
      elements.send.disabled = true;
      appendMessage("user", text);
      state.history.push({ role: "user", content: text });
      if (elements.chips) elements.chips.innerHTML = "";
      previewPending = appendMessage("assistant", "", { streaming: true });
      window.parent.postMessage({ type: "leasestack:preview-send", history: state.history }, "*");
      return;
    }
    state.sending = true;
    elements.send.disabled = true;
    appendMessage("user", text);
    state.history.push({ role: "user", content: text });
    if (elements.chips) elements.chips.innerHTML = "";

    // Passive email regex. If the user typed their email in chat, fire the
    // analytics event (server still persists the Lead + Resend notification).
    if (!state.leadCaptured && EMAIL_RE.test(text)) {
      state.leadCaptured = true;
      fireAnalytics("chatbot_lead_captured", { via: "regex" });
    }

    var assistantEl = appendMessage("assistant", "", { streaming: true });

    fetch(CHAT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "omit",
      body: JSON.stringify({
        slug: slug,
        sessionId: state.sessionId,
        messages: state.history,
        pageUrl: window.location.href,
        property: propertySlug || undefined,
        touch: lsTouch || undefined,
        // Stable per-browser id so a returning visitor's new conversation can
        // be joined to their previous ones. sessionId only lives for the tab
        // (sessionStorage), so without this a person who chatted last week
        // comes back as a stranger and gets asked for an email we already have.
        visitorHash: readOrCreateVisitorId(),
      }),
    })
      .then(function (res) {
        if (!res.ok) {
          return res.text().then(function (t) {
            throw new Error("HTTP " + res.status + ": " + t);
          });
        }
        if (!res.body) throw new Error("No response body");
        var reader = res.body.getReader();
        var decoder = new TextDecoder();
        var acc = "";
        function pump() {
          return reader.read().then(function (chunk) {
            if (chunk.done) return acc;
            acc += decoder.decode(chunk.value, { stream: true });
            assistantEl.textContent = acc;
            elements.messages.scrollTop = elements.messages.scrollHeight;
            return pump();
          });
        }
        return pump();
      })
      .then(function (acc) {
        assistantEl.classList.remove("rec-streaming");
        // Streaming used textContent on each chunk so partial markdown
        // doesn't render half-parsed; once the message is final, swap to
        // markdown HTML so **bold**, line breaks, and links render.
        if (acc) assistantEl.innerHTML = renderMarkdown(acc);
        state.history.push({ role: "assistant", content: acc });
        // The chat POST created/updated the server-side conversation, so this
        // session is now targetable by operator engagements — start polling.
        markSessionActive();
        // Consider the inline lead capture card once the visitor has come
        // back for a SECOND exchange. It used to fire 800ms after the FIRST
        // reply, which put a 3-field form in front of someone who had asked
        // exactly one question — prod capture rate in that bucket was 1.9%
        // (1 of 54), versus 100% for anyone who reached a fourth turn. The
        // card isn't the problem, its timing was: it now lands on visitors
        // who have shown they're staying. Skipped if leadCaptured or OFF.
        state.assistantReplies += 1;
        if (state.assistantReplies === 2) {
          setTimeout(maybeInjectInlineLeadCapture, 800);
        }
      })
      .catch(function (err) {
        console.warn("[leasestack chatbot] send failed:", err);
        assistantEl.classList.remove("rec-streaming");
        assistantEl.textContent =
          "Sorry, something went wrong. Please try again or reach us directly.";
      })
      .then(function () {
        state.sending = false;
        elements.send.disabled = false;
        renderChips();
        if (elements.input) elements.input.focus();
      });
  }

  function appendMessage(role, content, opts) {
    opts = opts || {};
    var el = document.createElement("div");
    el.className = "rec-msg rec-msg-" + role;
    if (opts.streaming) el.classList.add("rec-streaming");
    // User messages stay as plain text (no markdown surface area).
    // Assistant messages render a tiny safe markdown subset so that **bold**,
    // *italic*, line breaks, and bullets don't show as raw asterisks.
    if (role === "assistant") {
      el.innerHTML = renderMarkdown(content);
    } else {
      el.textContent = content;
    }
    elements.messages.appendChild(el);
    elements.messages.scrollTop = elements.messages.scrollHeight;
    return el;
  }

  // Minimal markdown renderer. Escapes HTML first, then converts:
  //   **bold** *italic* `code` [text](url) plus newlines and "- " bullets.
  // This avoids pulling in a parser library and keeps the embed at zero deps.
  function renderMarkdown(raw) {
    if (raw == null) return "";
    var s = escapeHtml(String(raw));
    // Code spans first so we don't double-process their contents.
    s = s.replace(/`([^`]+)`/g, "<code>$1</code>");
    // Bold before italic (** before *), otherwise "*" inside "**" gets eaten.
    s = s.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
    // Markdown links — only allow http(s) and mailto for safety.
    s = s.replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/g,
      '<a href="$2" target="_blank" rel="noreferrer noopener">$1</a>'
    );
    // Bare URLs: the bot is told to write plain prose, so tour links arrive
    // unwrapped. Anchors built above are preceded by a quote, never matched.
    s = s.replace(
      /(^|[\s(])(https?:\/\/[^\s<)]*[^\s<).,!?;:])/g,
      '$1<a href="$2" target="_blank" rel="noreferrer noopener">$2</a>'
    );
    // Bullet lines: "- foo" → "• foo"
    s = s.replace(/(^|\n)\s*[-*]\s+/g, "$1• ");
    // Newlines → <br>
    s = s.replace(/\n/g, "<br>");
    return s;
  }

  // --- Analytics -----------------------------------------------------------
  // Push to window.dataLayer (GTM) with window.gtag fallback. No-op when
  // neither is present. Parent-page analytics stays decoupled from the embed
  // shadow DOM; this fires on the HOST window.
  function fireAnalytics(event, params) {
    try {
      if (Array.isArray(window.dataLayer)) {
        var entry = { event: event };
        if (params) {
          for (var k in params) {
            if (Object.prototype.hasOwnProperty.call(params, k)) entry[k] = params[k];
          }
        }
        window.dataLayer.push(entry);
        return;
      }
      if (typeof window.gtag === "function") {
        window.gtag("event", event, params || {});
      }
    } catch (_) { /* ignore */ }
  }

  // The sessionId doubles as the bearer credential for the public inbox
  // endpoint, so it must always come from a CSPRNG. randomUUID is missing in
  // insecure contexts (plain-http host pages), but getRandomValues is
  // available everywhere we support — no Math.random fallback.
  function randomUuid() {
    if (window.crypto && window.crypto.randomUUID) {
      return window.crypto.randomUUID();
    }
    var bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
    bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant 10
    var hex = [];
    for (var i = 0; i < 16; i++) {
      hex.push((bytes[i] + 0x100).toString(16).slice(1));
    }
    return (
      hex.slice(0, 4).join("") + "-" +
      hex.slice(4, 6).join("") + "-" +
      hex.slice(6, 8).join("") + "-" +
      hex.slice(8, 10).join("") + "-" +
      hex.slice(10, 16).join("")
    );
  }

  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function markup(cfg) {
    var brand = escapeHtml(cfg.brandName || "Chat");
    var persona = escapeHtml(cfg.personaName || "Leasing");
    var teaser = escapeHtml(cfg.teaserText || "Questions? I'm here.");
    var avatar = cfg.avatarUrl ? escapeHtml(cfg.avatarUrl) : "";
    // User-icon fallback used when avatarUrl is null OR the image fails
    // to load. Reporter feedback (Norman, screenshot 2026-05-20): the
    // previous brand-colored dot fallback let the underlying logo bleed
    // through when the image was a transparent PNG, which looked like
    // a broken render. Switched to an explicit white-on-brand person
    // glyph that reads unambiguously as "no photo set" even with no
    // network. SVG is inlined so there's no second request.
    var FALLBACK_AVATAR_HTML =
      '<div class="rec-avatar rec-avatar-fallback" aria-hidden="true">' +
        '<svg viewBox="0 0 24 24" width="60%" height="60%" fill="none" ' +
        'stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
        'stroke-linejoin="round">' +
        '<circle cx="12" cy="8" r="3.5"/>' +
        '<path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>' +
        '</svg>' +
      '</div>';
    // The `onerror` handler swaps the broken <img> for the same user-
    // icon fallback we render when avatarUrl is null. Real-world tenants
    // occasionally paste a website URL into the logo field — that loads
    // as HTML and renders the browser's broken-image icon, which looks
    // unprofessional in the teaser. The single-quote double-escape lets
    // the handler live inside the outer attribute string we build by
    // concatenation.
    var fallbackForOnError = FALLBACK_AVATAR_HTML
      .replace(/"/g, "&quot;")
      .replace(/'/g, "\\'");
    var avatarMarkup = avatar
      ? '<img class="rec-avatar" src="' + avatar + '" alt="" ' +
        'onerror="this.outerHTML=\'' + fallbackForOnError + '\'" />'
      : FALLBACK_AVATAR_HTML;
    var avatarWithDot =
      '<div class="rec-avatar-wrap">' + avatarMarkup +
      '<span class="rec-online-dot" aria-hidden="true"></span></div>';

    // The first action button is always "Schedule a Tour", so if the tenant
    // (mistakenly) configured primaryCtaText to also say "Schedule a Tour",
    // collapse the second button to a generic "Availability" so we don't
    // render two buttons with the identical label.
    var rawCtaLabel = (cfg.primaryCtaText || "Availability").trim();
    var ctaLabel = escapeHtml(
      /tour|schedule/i.test(rawCtaLabel) ? "Availability" : rawCtaLabel
    );
    var hasAvailability = !!cfg.primaryCtaUrl;
    var hasContact = !!(cfg.phoneNumber || cfg.contactEmail);

    var actionsHtml =
      '<div class="rec-actions">' +
      '  <button type="button" class="rec-action rec-action-tour">' +
      '    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>' +
      '    <span>Schedule a Tour</span>' +
      '  </button>' +
      (hasAvailability
        ? '<a class="rec-action rec-action-availability" target="_blank" rel="noreferrer">' +
          '  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8"/><path d="M5 10v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V10"/></svg>' +
          '  <span>' + ctaLabel + '</span>' +
          '</a>'
        : "") +
      (hasContact
        ? '<a class="rec-action rec-action-contact">' +
          '  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>' +
          '  <span>Contact</span>' +
          '</a>'
        : "") +
      '</div>';

    var actionCount =
      1 + (hasAvailability ? 1 : 0) + (hasContact ? 1 : 0);

    return (
      '<div class="rec-teaser" role="button" aria-label="Open chat">' +
      '  <button class="rec-teaser-close" aria-label="Dismiss">&times;</button>' +
      (avatar ? '' : '  ' + avatarMarkup) +
      '  <div class="rec-teaser-text">' + teaser + "</div>" +
      "</div>" +
      '<button class="rec-launcher' + (avatar ? ' rec-launcher-face' : '') + '" aria-label="Open chat with ' + persona + '">' +
      (avatar
        ? '  <img class="rec-launcher-img" src="' + avatar + '" alt="" onerror="this.parentNode.classList.remove(\'rec-launcher-face\');this.remove();">' +
          '  <span class="rec-launcher-dot" aria-hidden="true"></span>'
        : '') +
      '  <svg class="rec-launcher-icon" width="22" height="22" viewBox="0 0 24 24" fill="none">' +
      '    <path d="M4 5h16v11H7l-3 3V5z" fill="currentColor"/>' +
      "  </svg>" +
      "</button>" +
      '<div class="rec-panel" data-actions="' + actionCount + '" role="dialog" aria-label="' + brand + ' chat">' +
      '  <header class="rec-header">' +
      '    ' + avatarWithDot +
      '    <div class="rec-titles">' +
      '      <div class="rec-title">' + persona + ' <span class="rec-title-brand">· ' + brand + "</span></div>" +
      '      <div class="rec-subtitle"><span class="rec-dot"></span>AI assistant · Replies instantly</div>' +
      "    </div>" +
      '    <button class="rec-panel-close" aria-label="Close">&times;</button>' +
      "  </header>" +
      actionsHtml +
      '  <div class="rec-messages" role="log"></div>' +
      '  <div class="rec-chips"></div>' +
      '  <div class="rec-intro">' +
      '    <form class="rec-intro-form" novalidate>' +
      '      <div class="rec-intro-heading">Tell us a bit about you to get started.</div>' +
      '      <label class="rec-intro-field">' +
      '        <span class="rec-intro-label">Your name</span>' +
      '        <input class="rec-intro-input" name="firstName" type="text" autocomplete="name" required maxlength="120" />' +
      '      </label>' +
      '      <label class="rec-intro-field">' +
      '        <span class="rec-intro-label">Email</span>' +
      '        <input class="rec-intro-input" name="email" type="email" autocomplete="email" required maxlength="200" />' +
      '      </label>' +
      '      <label class="rec-intro-field">' +
      '        <span class="rec-intro-label">Phone (optional)</span>' +
      '        <input class="rec-intro-input" name="phone" type="tel" autocomplete="tel" maxlength="40" />' +
      '      </label>' +
      '      <div class="rec-intro-error" role="alert" aria-live="polite"></div>' +
      '      <button class="rec-intro-submit" type="submit">Start chat</button>' +
      '    </form>' +
      '  </div>' +
      '  <form class="rec-form">' +
      '    <input class="rec-input" type="text" placeholder="Type a message..." autocomplete="off" />' +
      '    <button class="rec-send" type="submit" aria-label="Send">' +
      '      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">' +
      '        <path d="M3 20l18-8L3 4v6l13 2-13 2v6z" fill="currentColor"/>' +
      "      </svg>" +
      "    </button>" +
      "  </form>" +
      "</div>"
    );
  }

  function css(cfg) {
    var color = cfg.brandColor || "#111111";
    return (
      ".rec-root { --rec-color: " + color + "; position: fixed; inset: auto 16px 16px auto; z-index: 2147483000; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #111; }" +
      "@supports (bottom: env(safe-area-inset-bottom)) { .rec-root { bottom: max(16px, calc(16px + env(safe-area-inset-bottom))); } }" +
      ".rec-launcher { all: unset; cursor: pointer; width: 56px; height: 56px; border-radius: 999px; background: var(--rec-color); color: #fff; display: flex; align-items: center; justify-content: center; box-shadow: 0 8px 24px rgba(0,0,0,0.18); transition: transform .15s ease; }" +
      ".rec-launcher:hover { transform: scale(1.05); }" +
      ".rec-launcher-face { position: relative; width: 60px; height: 60px; background: #fff; padding: 0; border: 3px solid #fff; box-sizing: border-box; }" +
      ".rec-launcher-face .rec-launcher-img { width: 100%; height: 100%; border-radius: 999px; object-fit: cover; display: block; }" +
      ".rec-launcher-face .rec-launcher-icon { display: none; }" +
      ".rec-launcher-dot { display: none; }" +
      ".rec-launcher-face .rec-launcher-dot { display: block; position: absolute; right: 1px; bottom: 1px; width: 13px; height: 13px; border-radius: 999px; background: #34d399; border: 2px solid #fff; }" +
      // The teaser hugs its text (max-content), capped at 280px. It needs an
      // explicit width: an absolutely-positioned box inside the 60px root
      // otherwise shrinks to min-content and wraps one word per line.
      ".rec-teaser { position: absolute; right: 72px; bottom: 8px; width: max-content; max-width: min(280px, calc(100vw - 96px)); background: #fff; border: 1px solid rgba(0,0,0,0.08); border-radius: 14px; padding: 10px 32px 10px 12px; display: none; align-items: center; gap: 10px; box-shadow: 0 8px 24px rgba(0,0,0,0.14); cursor: pointer; font-size: 13px; line-height: 1.4; box-sizing: border-box; }" +
      ".rec-root.rec-teaser-visible .rec-teaser { display: flex; }" +
      // Phones: sit above the launcher, not beside it, so the teaser never
      // covers a host site's bottom call/tour bar.
      "@media (max-width: 480px) { .rec-teaser { right: 0; bottom: 72px; max-width: min(280px, calc(100vw - 32px)); } }" +
      ".rec-teaser-text { flex: 1; min-width: 0; word-wrap: break-word; overflow-wrap: anywhere; }" +
      ".rec-teaser-close { all: unset; position: absolute; top: 4px; right: 6px; cursor: pointer; font-size: 16px; color: #888; padding: 2px 6px; line-height: 1; }" +
      ".rec-avatar { width: 28px; height: 28px; border-radius: 999px; object-fit: cover; flex-shrink: 0; }" +
      // Fallback glyph used when avatarUrl is null/broken. Solid brand
      // background + white stroke so it reads as an intentional anonymous
      // user, not a missing image.
      ".rec-avatar-fallback { background: var(--rec-color); color: #fff; display: inline-flex; align-items: center; justify-content: center; }" +
      ".rec-avatar-fallback svg { display: block; }" +
      ".rec-avatar-wrap { position: relative; flex-shrink: 0; }" +
      ".rec-avatar-wrap .rec-avatar { width: 40px; height: 40px; border: 2px solid rgba(255,255,255,0.4); }" +
      ".rec-online-dot { position: absolute; bottom: -2px; right: -2px; width: 12px; height: 12px; border-radius: 999px; background: #34d399; border: 2px solid #fff; }" +
      ".rec-panel { position: absolute; right: 0; bottom: 72px; width: 400px; max-width: calc(100vw - 32px); height: 640px; max-height: calc(100vh - 100px); max-height: calc(100dvh - 100px); background: #fff; border: 1px solid rgba(0,0,0,0.08); border-radius: 16px; box-shadow: 0 16px 48px rgba(0,0,0,0.24); display: none; flex-direction: column; overflow: hidden; }" +
      ".rec-root.rec-open .rec-panel { display: flex; }" +
      // Subtle in-palette gradient — previously this faded to a hard-coded
      // navy `#1a1a2e` which produced a muddy dark hue on the right side
      // for warm brand colors (gold/yellow/orange). Now it darkens the
      // brand color itself by ~22%, so the header stays on-brand for any
      // tenant. `color-mix` is supported in all modern browsers we target.
      ".rec-header { display: flex; align-items: center; gap: 10px; padding: 14px 14px 12px; background: linear-gradient(135deg, var(--rec-color), color-mix(in srgb, var(--rec-color) 78%, #000)); color: #fff; }" +
      ".rec-titles { flex: 1; min-width: 0; }" +
      ".rec-title { font-weight: 600; font-size: 14px; }" +
      ".rec-title-brand { font-weight: 400; opacity: 0.85; }" +
      ".rec-subtitle { font-size: 11px; opacity: 0.9; display: flex; align-items: center; gap: 6px; margin-top: 2px; }" +
      ".rec-subtitle .rec-dot { width: 6px; height: 6px; border-radius: 999px; background: #34d399; }" +
      ".rec-panel-close { all: unset; cursor: pointer; margin-left: auto; font-size: 22px; color: rgba(255,255,255,0.85); padding: 2px 8px; line-height: 1; }" +
      ".rec-panel-close:hover { color: #fff; }" +
      ".rec-actions { display: grid; gap: 8px; padding: 10px 12px; border-bottom: 1px solid rgba(0,0,0,0.06); background: #fff; }" +
      ".rec-panel[data-actions='1'] .rec-actions { grid-template-columns: 1fr; }" +
      ".rec-panel[data-actions='2'] .rec-actions { grid-template-columns: 1fr 1fr; }" +
      ".rec-panel[data-actions='3'] .rec-actions { grid-template-columns: 1fr 1fr 1fr; }" +
      ".rec-action { all: unset; cursor: pointer; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; padding: 8px 4px; border: 1px solid rgba(0,0,0,0.12); border-radius: 10px; font-size: 11px; font-weight: 500; color: #374151; background: #fff; text-align: center; text-decoration: none; }" +
      ".rec-action:hover { background: #f8fafc; }" +
      ".rec-messages { flex: 1; overflow-y: auto; padding: 14px; display: flex; flex-direction: column; gap: 8px; background: #fafafa; }" +
      ".rec-msg { max-width: 82%; padding: 8px 12px; border-radius: 12px; font-size: 14px; line-height: 1.45; white-space: pre-wrap; word-wrap: break-word; }" +
      ".rec-msg-assistant { align-self: flex-start; background: #fff; border: 1px solid rgba(0,0,0,0.06); }" +
      ".rec-msg-user { align-self: flex-end; background: var(--rec-color); color: #fff; }" +
      ".rec-streaming::after { content: '\\2022'; animation: rec-blink 1s infinite; margin-left: 4px; }" +
      "@keyframes rec-blink { 0%, 60% { opacity: 1; } 61%, 100% { opacity: 0.2; } }" +
      ".rec-chips { display: flex; flex-wrap: wrap; gap: 6px; padding: 0 14px 10px; background: #fafafa; }" +
      ".rec-chip { all: unset; cursor: pointer; font-size: 12px; padding: 6px 12px; border-radius: 999px; border: 1px solid rgba(0,0,0,0.14); background: #fff; color: #374151; }" +
      ".rec-chip:hover { background: #f1f5f9; }" +
      ".rec-lead-card { background: #fff; border: 1px solid rgba(0,0,0,0.08); border-radius: 12px; padding: 14px 14px 12px; margin-top: 4px; position: relative; box-shadow: 0 2px 8px rgba(0,0,0,0.04); }" +
      ".rec-lead-close { position: absolute; top: 6px; right: 8px; all: unset; cursor: pointer; font-size: 18px; color: #9ca3af; padding: 2px 6px; line-height: 1; }" +
      ".rec-lead-heading { font-size: 13px; font-weight: 500; color: #111; margin-bottom: 8px; }" +
      ".rec-lead-form { display: flex; flex-direction: column; gap: 6px; }" +
      ".rec-lead-input { border: 1px solid rgba(0,0,0,0.14); border-radius: 8px; padding: 8px 10px; font-size: 13px; font-family: inherit; background: #fff; outline: none; color: #111; }" +
      ".rec-lead-input:focus { border-color: var(--rec-color); }" +
      ".rec-lead-error { color: #b91c1c; font-size: 11px; min-height: 14px; }" +
      ".rec-lead-submit { all: unset; cursor: pointer; background: var(--rec-color); color: #fff; text-align: center; padding: 9px 12px; border-radius: 8px; font-size: 13px; font-weight: 600; margin-top: 2px; }" +
      ".rec-lead-submit[disabled] { opacity: 0.6; cursor: not-allowed; }" +
      ".rec-lead-success { font-size: 13px; color: #065f46; text-align: center; padding: 4px 0; }" +
      ".rec-form { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-top: 1px solid rgba(0,0,0,0.06); background: #fff; }" +
      "@supports (bottom: env(safe-area-inset-bottom)) { .rec-form { padding-bottom: max(10px, calc(10px + env(safe-area-inset-bottom))); } }" +
      ".rec-input { flex: 1; border: 1px solid rgba(0,0,0,0.12); border-radius: 999px; padding: 10px 14px; font-size: 16px; outline: none; }" +
      "@media (min-width: 481px) { .rec-input { font-size: 14px; } }" +
      ".rec-input:focus { border-color: var(--rec-color); }" +
      ".rec-send { all: unset; cursor: pointer; width: 36px; height: 36px; border-radius: 999px; background: var(--rec-color); color: #fff; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }" +
      ".rec-send[disabled] { opacity: 0.5; cursor: not-allowed; }" +
      ".rec-intro { display: none; flex: 1; overflow-y: auto; padding: 18px 16px; background: #fafafa; }" +
      ".rec-root.rec-intro-mode .rec-intro { display: block; }" +
      ".rec-root.rec-intro-mode .rec-messages { display: none; }" +
      ".rec-root.rec-intro-mode .rec-chips { display: none; }" +
      ".rec-root.rec-intro-mode .rec-form { display: none; }" +
      ".rec-root.rec-intro-mode .rec-actions { display: none; }" +
      ".rec-intro-form { display: flex; flex-direction: column; gap: 10px; }" +
      ".rec-intro-heading { font-size: 13px; color: #333; margin-bottom: 4px; line-height: 1.45; }" +
      ".rec-intro-field { display: flex; flex-direction: column; gap: 4px; }" +
      ".rec-intro-label { font-size: 11px; color: #666; text-transform: uppercase; letter-spacing: 0.04em; }" +
      ".rec-intro-input { border: 1px solid rgba(0,0,0,0.14); border-radius: 8px; padding: 9px 11px; font-size: 14px; outline: none; font-family: inherit; background: #fff; color: #111; }" +
      ".rec-intro-input:focus { border-color: var(--rec-color); }" +
      ".rec-intro-error { color: #b91c1c; font-size: 12px; min-height: 16px; }" +
      ".rec-intro-submit { all: unset; cursor: pointer; background: var(--rec-color); color: #fff; text-align: center; padding: 11px 14px; border-radius: 10px; font-size: 14px; font-weight: 600; margin-top: 4px; }" +
      ".rec-intro-submit[disabled] { opacity: 0.6; cursor: not-allowed; }" +
      "@media (max-width: 480px) { .rec-panel { width: calc(100vw - 16px); right: -8px; bottom: 68px; height: calc(100vh - 100px); height: calc(100dvh - 100px); max-height: 720px; border-radius: 16px 16px 12px 12px; } }"
    );
  }
})();
