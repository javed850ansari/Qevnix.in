/* QEVNIX product feed: shows a customer's products on their own website.
   <div id="qevnix-products"></div>
   <script src="https://qevnix.in/shop-embed.js" data-store="STORE_ID" async></script>
   Optional: data-whatsapp="91XXXXXXXXXX" adds an "Enquire on WhatsApp" button to every product. */
(function () {
  var me = document.currentScript || document.querySelector('script[data-store]');
  if (!me) return;
  var store = me.getAttribute("data-store"), api = me.getAttribute("data-api") || "https://qevnix-api.javed850ansari.workers.dev";
  var wa = (me.getAttribute("data-whatsapp") || "").replace(/\D/g, "");
  var box = document.getElementById(me.getAttribute("data-target") || "qevnix-products");
  if (!store || !box) return;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var css = document.createElement("style");
  css.textContent = ".qxp{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:20px;font-family:system-ui,-apple-system,'Segoe UI',sans-serif}.qxp-c{background:#fff;border:1px solid #e4e7e0;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 8px 24px -14px rgba(21,32,51,.25)}.qxp-i{aspect-ratio:4/3;background:#edf0e9}.qxp-i img{width:100%;height:100%;object-fit:cover;display:block}.qxp-b{padding:14px 16px 16px;display:flex;flex-direction:column;gap:6px;flex:1}.qxp-n{font-weight:700;font-size:16px;color:#152033;margin:0}.qxp-p{font-weight:800;font-size:18px;color:#2f5d0f}.qxp-d{color:#5b6674;font-size:14px;margin:0}.qxp-w{margin-top:auto;display:inline-block;text-align:center;padding:10px 12px;border-radius:10px;background:#152033;color:#fff;text-decoration:none;font-weight:700;font-size:14px}.qxp-e{color:#5b6674;text-align:center;padding:30px 0}";
  document.head.appendChild(css);
  fetch(api + "/api/shop/" + encodeURIComponent(store) + "/products").then(function (r) { return r.json(); }).then(function (d) {
    var list = d.products || [];
    if (!list.length) { box.innerHTML = '<p class="qxp-e">Products will appear here soon.</p>'; return; }
    box.innerHTML = '<div class="qxp">' + list.map(function (p) {
      var msg = encodeURIComponent("Hello, I am interested in: " + p.name);
      return '<article class="qxp-c"><div class="qxp-i">' + (p.image ? '<img loading="lazy" src="' + esc(p.image) + '" alt="' + esc(p.name) + '">' : "") + '</div><div class="qxp-b"><h3 class="qxp-n">' + esc(p.name) + "</h3>" +
        (p.price != null ? '<div class="qxp-p">₹' + Number(p.price).toLocaleString("en-IN") + "</div>" : "") + (p.description ? '<p class="qxp-d">' + esc(p.description) + "</p>" : "") +
        (wa ? '<a class="qxp-w" target="_blank" rel="noopener" href="https://wa.me/' + wa + "?text=" + msg + '">Enquire on WhatsApp</a>' : "") + "</div></article>";
    }).join("") + "</div>";
  }).catch(function () { box.innerHTML = '<p class="qxp-e">Products could not be loaded right now.</p>'; });
})();
