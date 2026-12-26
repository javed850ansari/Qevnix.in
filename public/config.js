// QEVNIX frontend -> Cloudflare Worker API routing.
(function () {
  var host = location.hostname.toLowerCase();
  var local = host === "localhost" || host === "127.0.0.1";
  var BACKEND = "https://qevnix-api.javed850ansari.workers.dev";
  var base = local ? "" : BACKEND;
  window.QEVNIX_API_BASE = base;
  if (!base || !window.fetch) return;

  var originalFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    try {
      if (typeof input === "string" && input.indexOf("/api/") === 0) {
        input = base + input;
      } else if (input instanceof URL && input.pathname.indexOf("/api/") === 0) {
        input = new URL(input.pathname + input.search + input.hash, base);
      }
    } catch (e) {
      // Leave non-API requests unchanged.
    }
    return originalFetch(input, init);
  };
})();

// Header link: "Login / Register" (or "My Dashboard" when signed in) on every page that has the main menu.
(function () {
  function addAccountLink() {
    var nav = document.getElementById("nav");
    if (!nav || nav.querySelector(".nav-account")) return;
    var KEY = "qevnix_customer_token";
    var token = function () { try { return sessionStorage.getItem(KEY) || ""; } catch (e) { return ""; } };
  
    var style = document.createElement("style");
    style.textContent = ".nav a.nav-account{font-weight:700;border:1.5px solid currentColor;border-radius:999px;padding:7px 16px;white-space:nowrap}";
    document.head.appendChild(style);
  
    var link = document.createElement("a");
    link.className = "nav-account";
    var render = function (signedIn) {
      link.href = "customer-portal.html";
      link.textContent = signedIn ? "My Dashboard" : "Login / Register";
    };
    render(Boolean(token()));
    nav.insertBefore(link, nav.querySelector(".nav-cta"));
  
    // If the saved login has expired, go back to "Login / Register"
    if (token() && window.fetch) {
      window.fetch("/api/me", { headers: { Authorization: "Bearer " + token() } })
        .then(function (r) { if (r.status === 401) { try { sessionStorage.removeItem(KEY); } catch (e) {} render(false); } })
        .catch(function () {});
    }
  
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addAccountLink);
  else addAccountLink();
})();
