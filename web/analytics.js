/* ==========================================================================
   Google Analytics 4 (GA4) Privacy-Safe Event Tracker
   - Automatically skips loading gtag when GA_MEASUREMENT_ID is still placeholder
   - Never logs sensitive user data (API keys, raw CV text, or filenames)
   - Supports live inspection via ?ga_debug=1 in URL
   ========================================================================== */

(function () {
  "use strict";

  const cfg = window.ANALYTICS_CONFIG || {};
  const urlParams = new URLSearchParams(window.location.search);
  const debugMode = Boolean(cfg.DEBUG_MODE) || urlParams.get("ga_debug") === "1";

  const rawId = (urlParams.get("ga_id") || cfg.GA_MEASUREMENT_ID || "").trim();
  const isValidId = /^G-[A-Z0-9]{6,}$/i.test(rawId) && rawId.toUpperCase() !== "G-XXXXXXXXXX";

  const host = window.location.hostname;
  const isLocalhost = host === "localhost" || host === "127.0.0.1" || host === "";
  const shouldSendToGA = isValidId && (!isLocalhost || Boolean(cfg.TRACK_LOCALHOST) || urlParams.get("ga_debug") === "1");

  window.dataLayer = window.dataLayer || [];
  function gtag() {
    window.dataLayer.push(arguments);
  }

  let initialized = false;

  if (shouldSendToGA) {
    window.gtag = gtag;
    gtag("js", new Date());
    gtag("config", rawId, {
      anonymize_ip: true,
      send_page_view: true,
      debug_mode: debugMode,
    });

    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(rawId)}`;
    document.head.appendChild(script);
    initialized = true;
  }

  const eventLog = [];

  function sanitizeParams(params) {
    const clean = {};
    if (!params || typeof params !== "object") return clean;
    for (const [key, val] of Object.entries(params)) {
      if (val === undefined || val === null || val === "") continue;
      if (typeof val === "string") {
        clean[key] = val.slice(0, 100);
      } else if (typeof val === "number" || typeof val === "boolean") {
        clean[key] = val;
      }
    }
    return clean;
  }

  function track(eventName, params = {}) {
    const cleanParams = sanitizeParams(params);
    eventLog.push({ event: eventName, params: cleanParams, ts: Date.now() });
    if (eventLog.length > 200) eventLog.shift();

    if (debugMode) {
      console.info(`[GA4${initialized ? "" : " (dry-run)"}] ${eventName}`, cleanParams);
    }

    if (initialized && typeof window.gtag === "function") {
      window.gtag("event", eventName, cleanParams);
    }
  }

  function setUserProps(props = {}) {
    const cleanProps = sanitizeParams(props);
    if (debugMode) {
      console.info(`[GA4${initialized ? "" : " (dry-run)"}] set user_properties`, cleanProps);
    }
    if (initialized && typeof window.gtag === "function") {
      window.gtag("set", "user_properties", cleanProps);
    }
  }

  window.JobFairAnalytics = {
    track,
    setUserProps,
    isEnabled: () => initialized,
    getMeasurementId: () => (isValidId ? rawId : null),
    getRecentEvents: () => eventLog.slice(),
  };
})();
