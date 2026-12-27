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

// Header account button on every page that has the main menu:
// logged out -> lime "Login / Register" button; logged in -> "My Dashboard" with the customer's initial.
(function () {
  function addAccountLink() {
    var nav = document.getElementById("nav");
    if (!nav || nav.querySelector(".nav-account")) return;
    var KEY = "qevnix_customer_token";
    var token = function () { try { return sessionStorage.getItem(KEY) || ""; } catch (e) { return ""; } };

    var style = document.createElement("style");
    style.textContent =
      ".nav a.nav-account{display:inline-flex;align-items:center;gap:9px;background:#b9e36c;color:#152033;font-weight:800;border-radius:11px;padding:10px 18px;box-shadow:0 6px 16px rgba(120,160,40,.30);text-decoration:none;white-space:nowrap;transition:background .15s,transform .15s}" +
      ".nav a.nav-account:hover{background:#a8d45a;color:#152033;transform:translateY(-1px)}" +
      ".nav-avatar{width:24px;height:24px;border-radius:50%;background:#152033;color:#fff;display:inline-grid;place-items:center;font-size:12px;font-weight:800}" +
      ".nav-account-m{display:none}" +
      "@media(min-width:901px) and (max-width:1260px){.nav a.nav-account{padding:9px 13px;font-size:13px;gap:7px}.nav .nav-cta{padding:10px 13px}.header-in{gap:12px}.nav{gap:14px}.nav a{font-size:13px}.nav-avatar{width:20px;height:20px;font-size:11px}}" +
      "@media(min-width:901px) and (max-width:1100px){.nav a[href*=\"domain-hosting\"],.nav a[href*=\"#work\"],.nav a[href*=\"hospital-websites\"]{display:none}}" +
      "@media(max-width:900px){.nav a.nav-account{justify-content:center;margin-top:14px;padding:15px 18px;font-size:17px;box-shadow:none}" +
      ".nav-account-m{display:inline-flex;align-items:center;gap:7px;margin-left:auto;margin-right:10px;min-height:44px;padding:0 16px;border-radius:10px;background:#b9e36c;color:#152033;font-weight:800;font-size:15px;font-family:inherit;text-decoration:none;white-space:nowrap}}" +
      "@media(min-width:901px){.nav a[href=\"manage-subscription.html\"]{display:none}}";
    document.head.appendChild(style);

    var link = document.createElement("a");
    link.className = "nav-account";
    var mobile = document.createElement("a");
    mobile.className = "nav-account-m";
    var initial = "";
    var render = function (signedIn) {
      link.href = mobile.href = "customer-portal.html";
      var avatar = initial ? '<span class="nav-avatar">' + initial + "</span>" : "";
      link.innerHTML = signedIn ? avatar + "My Dashboard" : "Login / Register";
      mobile.innerHTML = signedIn ? avatar + "Dashboard" : "Login";
    };
    render(Boolean(token()));
    nav.insertBefore(link, nav.querySelector(".nav-cta"));
    var toggle = document.querySelector(".menu-toggle");
    if (toggle && toggle.parentNode) toggle.parentNode.insertBefore(mobile, toggle);

    // Check the saved login; an expired one goes back to "Login / Register"
    if (token() && window.fetch) {
      window.fetch("/api/me", { headers: { Authorization: "Bearer " + token() } })
        .then(function (r) {
          if (r.status === 401) { try { sessionStorage.removeItem(KEY); } catch (e) {} initial = ""; render(false); return null; }
          return r.json();
        })
        .then(function (d) { if (d && d.customer && d.customer.name) { initial = String(d.customer.name).trim().charAt(0).toUpperCase().replace(/[<>&"]/g, ""); render(true); } })
        .catch(function () {});
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addAccountLink);
  else addAccountLink();
})();
