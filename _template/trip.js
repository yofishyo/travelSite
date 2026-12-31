/* ===========================================================
   travelSite 行程樣版共用行為（index.html / prep.html）
   - 勾選清單：狀態存 localStorage，key = <body data-trip>.checks
   - [data-copy]：點一下複製當地文字（貼進地圖 App）
   - nav：依捲動位置高亮目前區塊
   - #topBtn：回到頂端（窄螢幕只在往上捲／到頁尾時出現）
   明暗與字級由 ../assets/theme.js 負責。
   =========================================================== */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------- 勾選清單 ---------------- */
  var trip = document.body.getAttribute("data-trip") || "trip";
  var KEY = trip + ".checks";
  var state = {};
  try { state = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { state = {}; }
  [].forEach.call(document.querySelectorAll('.chk input[type="checkbox"]'), function (box) {
    if (state[box.id]) box.checked = true;
    box.addEventListener("change", function () {
      if (box.checked) state[box.id] = 1; else delete state[box.id];
      try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    });
  });

  /* ---------------- 點擊複製 ---------------- */
  var toastEl = null, toastTimer = null;
  function flash(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "toast";
      toastEl.setAttribute("role", "status");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("on"); }, 1600);
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-1000px";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }
  function report(text, ok) { flash(ok ? "已複製　" + text : "複製失敗，請長按選取"); }
  document.addEventListener("click", function (ev) {
    var el = ev.target && ev.target.closest ? ev.target.closest("[data-copy]") : null;
    if (!el) return;
    var text = (el.textContent || "").replace(/\s+/g, " ").trim();
    if (!text) return;
    ev.preventDefault(); /* 避免點到 label 裡的文字時順手勾掉 checkbox */
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () { report(text, true); },
        function () { report(text, legacyCopy(text)); }
      );
    } else {
      report(text, legacyCopy(text));
    }
  });

  /* ---------------- nav 高亮 ---------------- */
  var links = [].slice.call(document.querySelectorAll('nav .navin a[href^="#"]'));
  var targets = links.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); });
  var strip = document.querySelector(".navin");

  var current = null;
  function markActive(el) {
    if (el === current) return;
    current = el;
    var on = null;
    links.forEach(function (a, i) {
      var hit = targets[i] === el;
      a.classList.toggle("on", hit);
      if (hit) on = a;
    });
    if (on && strip) {
      var l = on.offsetLeft, r = l + on.offsetWidth;
      if (l < strip.scrollLeft || r > strip.scrollLeft + strip.clientWidth) {
        strip.scrollTo({ left: Math.max(0, l - 12), behavior: reduceMotion ? "auto" : "smooth" });
      }
    }
  }
  /* 目前區塊＝「頂端已經捲過視窗 30% 那條線」的最後一個區塊。
     不能用「第一個還看得到的區塊」：跳到 4/29 時，上一個區塊（總覽）的底部
     通常還露在畫面上方，會被誤判成目前位置。捲到頁尾時選最後一個。
     點選 nav 後鎖定在點到的那個，直到使用者自己捲動（滾輪／觸控／鍵盤）才解除，
     避免頁尾短區塊（例如點「對照」時「備案」也在畫面內）被搶走。 */
  var clickLock = false, navTicking = false;
  function pickActive() {
    navTicking = false;
    if (clickLock) return;
    var line = window.innerHeight * 0.3;
    var atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
    var pick = null;
    for (var i = 0; i < targets.length; i++) {
      var t = targets[i];
      if (!t) continue;
      if (atEnd || t.getBoundingClientRect().top <= line) pick = t;
    }
    markActive(pick || targets[0]);
  }
  function unlock() { if (clickLock) { clickLock = false; pickActive(); } }
  if (links.length) {
    window.addEventListener("scroll", function () {
      if (!navTicking) { navTicking = true; requestAnimationFrame(pickActive); }
    }, { passive: true });
    window.addEventListener("resize", pickActive);
    ["wheel", "touchstart", "keydown"].forEach(function (ev) {
      window.addEventListener(ev, unlock, { passive: true });
    });
    links.forEach(function (a, i) {
      a.addEventListener("click", function () {
        if (!targets[i]) return;
        clickLock = true;
        markActive(targets[i]);
      });
    });
    pickActive();
  }

  /* ---------------- 回到頂端 ---------------- */
  var topBtn = document.getElementById("topBtn");
  if (topBtn) {
    var wide = window.matchMedia("(min-width: 900px)");
    var lastY = window.scrollY, ticking = false, goingUp = false;

    function update() {
      ticking = false;
      var y = window.scrollY;
      var vh = window.innerHeight;
      var docH = document.documentElement.scrollHeight;
      if (Math.abs(y - lastY) > 6) { goingUp = y < lastY; lastY = y; }
      var atEnd = y + vh >= docH - 80;
      var show = y > vh * 0.8 && (wide.matches || goingUp || atEnd);
      topBtn.classList.toggle("on", show);
    }
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener("resize", update);
    topBtn.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
      topBtn.blur();
    });
    update();
  }
})();
