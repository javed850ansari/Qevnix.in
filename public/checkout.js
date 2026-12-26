// QEVNIX checkout: customers must create an account (or log in) first, then pay with Razorpay Standard Checkout.
// The browser only sends a plan code and a mobile number. Amounts and customer details are decided on the server.
(() => {
  const buttons = document.querySelectorAll(".qx-pay");
  if (!buttons.length) return;
  const TOKEN_KEY = "qevnix_customer_token";
  const rupees = n => "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const getToken = () => { try { return sessionStorage.getItem(TOKEN_KEY) || ""; } catch (e) { return ""; } };
  const setToken = t => { try { t ? sessionStorage.setItem(TOKEN_KEY, t) : sessionStorage.removeItem(TOKEN_KEY); } catch (e) {} };
  let catalog = null, lastFocus = null, current = null, account = null, mode = "register";

  const style = document.createElement("style");
  style.textContent = ".qx-tabs{display:flex;gap:8px;margin-top:16px}.qx-tab{flex:1;min-height:44px;border:1px solid #c7cfc2;background:#fff;border-radius:8px;font:700 15px inherit;cursor:pointer}.qx-tab[aria-selected=true]{background:#152033;color:#fff;border-color:#152033}.qx-who{margin-top:14px;padding:12px 14px;background:#f2f5ef;border-radius:8px;font-size:14px;color:#33425a}.qx-link{background:none;border:0;color:#152033;text-decoration:underline;cursor:pointer;font:inherit;padding:0}";
  document.head.appendChild(style);

  const modal = document.createElement("div");
  modal.className = "qx-modal"; modal.hidden = true;
  modal.innerHTML = `
    <div class="qx-backdrop" data-close></div>
    <div class="qx-dialog" role="dialog" aria-modal="true" aria-labelledby="qxTitle">
      <button class="qx-x" type="button" aria-label="Close" data-close>&times;</button>
      <h3 id="qxTitle"></h3>
      <p class="qx-sub" id="qxSub"></p>
      <p class="qx-test" id="qxTest" hidden>Test mode: no real money is charged.</p>

      <section id="qxAuth" hidden>
        <p class="qx-sub"><b>Step 1 of 2:</b> create your account or log in. You will use it to track your project.</p>
        <div class="qx-tabs" role="tablist">
          <button class="qx-tab" type="button" role="tab" data-tab="register">Create account</button>
          <button class="qx-tab" type="button" role="tab" data-tab="login">Log in</button>
        </div>
        <form id="qxAuthForm" novalidate>
          <label data-only="register">Your name<input name="name" autocomplete="name"></label>
          <label>Email<input name="email" type="email" autocomplete="username"></label>
          <label data-only="register">Mobile number<input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="10-digit number"></label>
          <label>Password<input name="password" type="password" autocomplete="current-password" placeholder="At least 8 characters"></label>
          <p class="form-error" id="qxAuthError" role="alert" hidden></p>
          <button class="qx-submit" type="submit" id="qxAuthSubmit"></button>
        </form>
      </section>

      <section id="qxPay" hidden>
        <p class="qx-who">Paying as <b id="qxWho"></b>. <button class="qx-link" type="button" id="qxSwitch">Not you? Log out</button></p>
        <form id="qxForm" novalidate>
          <label id="qxPhoneRow" hidden>Mobile number<input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="10-digit number"></label>
          <fieldset class="qx-options" id="qxOptions" hidden>
            <legend>How would you like to pay?</legend>
            <label class="qx-radio"><input type="radio" name="option" value="full" checked><span><b>Pay in full</b><small id="qxFull"></small></span></label>
            <label class="qx-radio"><input type="radio" name="option" value="advance"><span><b>Pay 50% advance</b><small id="qxAdvance"></small></span></label>
          </fieldset>
          <p class="form-error" id="qxError" role="alert" hidden></p>
          <button class="qx-submit" type="submit" id="qxSubmit">Continue to secure payment</button>
          <small class="form-note">Payments are processed securely by Razorpay. See our <a href="terms.html">Terms</a> and <a href="refund-policy.html">Refund Policy</a>.</small>
        </form>
      </section>
    </div>`;
  document.body.appendChild(modal);
  const $ = sel => modal.querySelector(sel);
  const authForm = $("#qxAuthForm"), authErr = $("#qxAuthError"), authSubmit = $("#qxAuthSubmit");
  const form = $("#qxForm"), err = $("#qxError"), submit = $("#qxSubmit");

  const showError = msg => { err.textContent = msg; err.hidden = !msg; };
  const showAuthError = msg => { authErr.textContent = msg; authErr.hidden = !msg; };
  const busy = (on, label) => { submit.disabled = on; submit.textContent = on ? label : "Continue to secure payment"; };

  async function request(method, url, body, auth) {
    const headers = { "Content-Type": "application/json" };
    if (auth && getToken()) headers.Authorization = "Bearer " + getToken();
    const r = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(d.error || "Something went wrong. Please try again."); e.status = r.status; throw e; }
    return d;
  }

  function setMode(m) {
    mode = m;
    modal.querySelectorAll(".qx-tab").forEach(t => t.setAttribute("aria-selected", String(t.dataset.tab === m)));
    modal.querySelectorAll("[data-only]").forEach(el => { el.hidden = el.dataset.only !== m; });
    authForm.elements.password.autocomplete = m === "register" ? "new-password" : "current-password";
    authSubmit.textContent = m === "register" ? "Create account and continue" : "Log in and continue";
    showAuthError("");
  }
  const showAuth = (msg) => { $("#qxPay").hidden = true; $("#qxAuth").hidden = false; setMode(mode); showAuthError(msg || ""); authForm.elements.email.focus(); };
  const showPay = () => {
    $("#qxAuth").hidden = true; $("#qxPay").hidden = false;
    $("#qxWho").textContent = `${account.name} (${account.email})`;
    const hasPhone = String(account.phone || "").replace(/\D/g, "").slice(-10).length === 10;
    $("#qxPhoneRow").hidden = hasPhone;
    showError(""); busy(false);
  };

  const open = async button => {
    lastFocus = button;
    const code = button.dataset.planCode, type = button.dataset.paymentType;
    if (!catalog) {
      try { catalog = (await (await fetch("/api/products")).json()).products; } catch (e) { catalog = []; }
    }
    const item = catalog.find(p => p.code === code);
    current = { code, type, amount: item && item.amount };
    $("#qxTitle").textContent = item ? item.label.replace(/ \((starting|monthly starting) price\)/, "") : "QEVNIX payment";
    const isSub = type === "subscription";
    $("#qxSub").textContent = isSub
      ? (item ? `${rupees(item.amount)} per month including GST, billed monthly. ` : "Billed monthly. ") + "Cancellation terms are in our Terms and Refund Policy."
      : (item ? `Package price: ${rupees(item.amount)} + GST (${item.gstRate}%): ${rupees(item.gstAmount)}. Total: ${rupees(item.totalWithGst)}.` : "");
    $("#qxOptions").hidden = isSub;
    if (!isSub && item) { $("#qxFull").textContent = `Pay ${rupees(item.totalWithGst)} (including GST)`; $("#qxAdvance").textContent = `${rupees(item.totalWithGst / 2)} now (50% including GST), balance later`; }
    modal.hidden = false; document.body.classList.add("qx-lock");

    account = null;
    if (getToken()) {
      try { account = (await request("GET", "/api/me", null, true)).customer; } catch (e) { setToken(""); }
    }
    if (account) showPay(); else showAuth();
  };
  const close = () => { modal.hidden = true; document.body.classList.remove("qx-lock"); if (lastFocus) lastFocus.focus(); };
  modal.addEventListener("click", e => {
    if (e.target.hasAttribute("data-close")) close();
    if (e.target.dataset && e.target.dataset.tab) setMode(e.target.dataset.tab);
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !modal.hidden) close(); });
  buttons.forEach(b => b.addEventListener("click", () => open(b)));

  $("#qxSwitch").addEventListener("click", async () => {
    try { await request("POST", "/api/auth/logout", null, true); } catch (e) {}
    setToken(""); account = null; mode = "login"; showAuth();
  });

  // Step 1: create account / log in
  authForm.addEventListener("submit", async e => {
    e.preventDefault(); showAuthError("");
    const f = authForm.elements;
    const name = f.name.value.trim(), email = f.email.value.trim(), phone = f.phone.value.replace(/\D/g, "").slice(-10), password = f.password.value;
    if (mode === "register" && name.length < 2) return showAuthError("Please enter your name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showAuthError("Please enter a valid email address.");
    if (mode === "register" && phone.length !== 10) return showAuthError("Please enter a valid 10-digit mobile number.");
    if (password.length < 8) return showAuthError("Password must be at least 8 characters.");
    authSubmit.disabled = true; authSubmit.textContent = "Please wait…";
    try {
      const d = mode === "register"
        ? await request("POST", "/api/auth/register", { name, email, phone, password })
        : await request("POST", "/api/auth/login", { email, password });
      setToken(d.token); account = d.customer; f.password.value = "";
      showPay();
    } catch (ex) { showAuthError(ex.message); }
    authSubmit.disabled = false; setMode(mode);
  });

  // Step 2: pay
  form.addEventListener("submit", async e => {
    e.preventDefault(); showError("");
    const phone = ($("#qxPhoneRow").hidden ? account.phone : form.elements.phone.value) || "";
    const phone10 = String(phone).replace(/\D/g, "").slice(-10);
    if (phone10.length !== 10) return showError("Please enter a valid 10-digit mobile number.");
    if (!window.Razorpay) return showError("The payment window could not load. Check your internet connection and try again.");
    const isSub = current.type === "subscription";
    busy(true, "Please wait…");
    try {
      const d = await request("POST", isSub ? "/api/subscriptions/create" : "/api/payments/create-order", {
        planCode: current.code,
        paymentOption: (form.elements.option && form.elements.option.value) || "full",
        customer: { phone: phone10 }
      }, true);
      if (d.mode === "test") $("#qxTest").hidden = false;
      const options = {
        key: d.keyId, name: "QEVNIX", description: d.description,
        prefill: d.prefill, theme: { color: "#152033" },
        modal: { ondismiss: () => busy(false) },
        handler: async resp => {
          busy(true, "Confirming payment…");
          try {
            if (isSub) {
              const v = await request("POST", "/api/subscriptions/verify", resp);
              location.href = "subscription-return.html?subscription_id=" + encodeURIComponent(v.subscriptionId);
            } else {
              const v = await request("POST", "/api/payments/verify", resp);
              location.href = "payment-return.html?order_id=" + encodeURIComponent(v.orderId);
            }
          } catch (ex) {
            busy(false);
            showError(ex.message + " If money was debited, please message us on WhatsApp with your payment ID: " + (resp.razorpay_payment_id || ""));
          }
        }
      };
      if (isSub) options.subscription_id = d.subscriptionId;
      else { options.order_id = d.orderId; options.amount = d.amount; options.currency = d.currency; }
      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", r => { busy(false); showError((r.error && r.error.description) || "Payment failed. Please try again."); });
      rzp.open();
    } catch (ex) {
      busy(false);
      if (ex.status === 401) { setToken(""); account = null; mode = "login"; showAuth("Your session has ended. Please log in again."); }
      else showError(ex.message);
    }
  });
})();
