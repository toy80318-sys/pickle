/* =========================================================
   계산기랩 (CalcLab) — 공통 스크립트
   의존성 없음. 모든 계산기는 이 파일의 CL 도우미를 씁니다.
   ========================================================= */
(function () {
  "use strict";

  var CL = {};

  /* ---------- 숫자 · 표시 ---------- */
  CL.int = function (v) {
    if (typeof v === "number") return isFinite(v) ? v : 0;
    var s = String(v == null ? "" : v).replace(/[^\d.-]/g, "");
    var n = parseFloat(s);
    return isFinite(n) ? n : 0;
  };
  CL.round = function (n) { return Math.round(n + 1e-9); };
  CL.fmt = function (n) {
    var v = CL.round(CL.int(n));
    return v.toLocaleString("ko-KR");
  };
  CL.won = function (n) { return CL.fmt(n) + "원"; };
  CL.manwon = function (n) {
    var v = CL.int(n);
    if (Math.abs(v) >= 100000000) {
      return (v / 100000000).toFixed(v % 100000000 === 0 ? 0 : 2).replace(/\.?0+$/, "") + "억원";
    }
    if (Math.abs(v) >= 10000) {
      return (v / 10000).toFixed(v % 10000 === 0 ? 0 : 1).replace(/\.?0+$/, "") + "만원";
    }
    return CL.won(v);
  };
  CL.pct = function (n, digits) {
    var d = digits == null ? 2 : digits;
    return (Math.round(CL.int(n) * Math.pow(10, d)) / Math.pow(10, d)).toFixed(d).replace(/\.?0+$/, "") + "%";
  };

  /* ---------- 영문 페이지(en/) 표기 ---------- */
  CL.num = function (n, digits) {
    var d = digits == null ? 0 : digits;
    return Number(CL.int(n) || 0).toLocaleString("en-US", {
      minimumFractionDigits: d,
      maximumFractionDigits: d
    });
  };
  CL.money = function (n, digits) {
    var d = digits == null ? 0 : digits;
    return "$" + CL.num(n, d);
  };
  // 소수 값을 그대로 살리고 싶을 때 (크레딧 단가 등)
  CL.float = function (v) {
    var s = String(v == null ? "" : v).replace(/[^\d.]/g, "");
    var n = parseFloat(s);
    return isFinite(n) ? n : 0;
  };

  /* ---------- 세율 ---------- */
  // 2026년 종합소득세 과세표준 구간 (소득세법 제55조, 2023년 개정 구간 유지)
  CL.BRACKETS = [
    { upTo: 14000000, rate: 0.06, deduct: 0, label: "1,400만원 이하" },
    { upTo: 50000000, rate: 0.15, deduct: 1260000, label: "1,400만~5,000만원" },
    { upTo: 88000000, rate: 0.24, deduct: 5760000, label: "5,000만~8,800만원" },
    { upTo: 150000000, rate: 0.35, deduct: 15440000, label: "8,800만~1.5억원" },
    { upTo: 300000000, rate: 0.38, deduct: 19940000, label: "1.5억~3억원" },
    { upTo: 500000000, rate: 0.40, deduct: 25940000, label: "3억~5억원" },
    { upTo: 1000000000, rate: 0.42, deduct: 35940000, label: "5억~10억원" },
    { upTo: Infinity, rate: 0.45, deduct: 65940000, label: "10억원 초과" }
  ];

  // 누진세액 (산출세액). 과세표준 → 세액
  CL.incomeTax = function (base) {
    var b = Math.max(0, CL.int(base));
    for (var i = 0; i < CL.BRACKETS.length; i++) {
      var br = CL.BRACKETS[i];
      if (b <= br.upTo) {
        return Math.max(0, b * br.rate - br.deduct);
      }
    }
    return 0;
  };
  // 해당 과세표준에 적용되는 한계세율
  CL.marginalRate = function (base) {
    var b = Math.max(0, CL.int(base));
    for (var i = 0; i < CL.BRACKETS.length; i++) {
      if (b <= CL.BRACKETS[i].upTo) return CL.BRACKETS[i].rate;
    }
    return 0.45;
  };
  // 근로소득공제 (2026년: 한도 2,000만원)
  CL.earnedIncomeDeduction = function (gross) {
    var g = Math.max(0, CL.int(gross));
    var d;
    if (g <= 5000000) d = g * 0.7;
    else if (g <= 15000000) d = 3500000 + (g - 5000000) * 0.4;
    else if (g <= 45000000) d = 7500000 + (g - 15000000) * 0.15;
    else if (g <= 100000000) d = 12000000 + (g - 45000000) * 0.05;
    else d = 14750000 + (g - 100000000) * 0.02;
    return Math.min(d, 20000000);
  };

  /* ---------- 4대보험 (2026년 근로자 부담) ---------- */
  CL.RATES_2026 = {
    pension: 0.0475,          // 국민연금 근로자 4.75% (총 9.5%)
    pensionCap: 6590000,      // 기준소득월액 상한 (2026.7~2027.6)
    pensionFloor: 410000,     // 기준소득월액 하한
    health: 0.03595,          // 건강보험 근로자 3.595% (총 7.19%)
    ltcRatio: 0.1314,         // 장기요양 = 건강보험료 × 13.14% (요율 0.9448%)
    employment: 0.009         // 고용보험(실업급여) 근로자 0.9%
  };

  /* ---------- 입력 도우미 ---------- */
  // 콤마 자동 포맷
  CL.formatInput = function (el) {
    var dec = el.classList.contains("dec");
    var raw = el.value;
    var caretEnd = el.selectionStart === raw.length;
    var clean = dec
      ? raw.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1")
      : raw.replace(/[^\d]/g, "");
    if (dec) {
      var parts = clean.split(".");
      clean = parts[0].replace(/^0+(?=\d)/, "");
      if (parts.length > 1) clean += "." + parts[1].slice(0, 2);
    } else {
      clean = clean.replace(/^0+(?=\d)/, "");
    }
    if (clean === "" || clean === ".") { el.value = ""; return; }
    var num = dec ? clean : Number(clean);
    el.value = dec ? clean : num.toLocaleString("ko-KR");
    if (caretEnd) {
      try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) {}
    }
  };
  CL.val = function (id) {
    var el = document.getElementById(id);
    if (!el) return 0;
    return CL.int(el.value);
  };
  CL.checked = function (id) {
    var el = document.getElementById(id);
    return !!(el && el.checked);
  };

  CL.setError = function (el, msg) {
    if (!el) return;
    var field = el.closest(".field");
    var box = field && field.querySelector(".error");
    if (msg) {
      el.setAttribute("aria-invalid", "true");
      if (box) box.textContent = msg;
      if (field) field.classList.add("has-error");
    } else {
      el.removeAttribute("aria-invalid");
      if (field) field.classList.remove("has-error");
    }
  };

  CL.toast = function (msg) {
    var t = document.getElementById("cl-toast");
    if (!t) {
      t = document.createElement("div");
      t.id = "cl-toast";
      t.className = "toast";
      t.setAttribute("role", "status");
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add("is-on");
    clearTimeout(t._tm);
    t._tm = setTimeout(function () { t.classList.remove("is-on"); }, 2200);
  };

  CL.copy = function (text, okMsg) {
    var done = function () { CL.toast(okMsg || "결과를 복사했어요"); };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, function () { fallback(); });
    } else {
      fallback();
    }
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); done(); } catch (e) { CL.toast("복사에 실패했어요"); }
      document.body.removeChild(ta);
    }
  };
  // 결과 카드의 텍스트를 그대로 복사
  CL.copyResult = function (rootId) {
    var root = document.getElementById(rootId || "result");
    if (!root) return;
    var lines = [];
    var title = document.querySelector("h1");
    if (title) lines.push(title.textContent.trim());
    root.querySelectorAll(".rrow").forEach(function (row) {
      var k = row.querySelector(".k"), v = row.querySelector(".v");
      if (k && v) lines.push(k.textContent.trim() + ": " + v.textContent.trim());
    });
    lines.push("— 계산기랩(CalcLab)에서 계산");
    CL.copy(lines.join("\n"));
  };
  CL.copyText = function (id) {
    var el = document.getElementById(id);
    if (el) CL.copy((el.innerText || el.textContent).trim());
  };

  /* ---------- 초기화 ---------- */
  function initNav() {
    var btn = document.querySelector(".nav-toggle");
    var nav = document.getElementById("site-nav");
    if (!btn || !nav) return;
    btn.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.addEventListener("click", function (e) {
      if (e.target.tagName === "A") nav.classList.remove("is-open");
    });
  }

  function initInputs() {
    document.querySelectorAll("input.num").forEach(function (el) {
      if (el.dataset.comma === "off") return;
      el.addEventListener("input", function () { CL.formatInput(el); });
      el.addEventListener("blur", function () {
        if (el.value === "" && el.dataset.default) el.value = el.dataset.default;
      });
      if (el.value) CL.formatInput(el);
    });
    // 날짜 기본값 (오늘)
    document.querySelectorAll('input[type="date"][data-today]').forEach(function (el) {
      if (!el.value) {
        var d = new Date();
        el.value = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
        el.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
  }

  function initCopyButtons() {
    document.querySelectorAll("[data-copy-result]").forEach(function (btn) {
      btn.addEventListener("click", function () { CL.copyResult(btn.dataset.copyResult); });
    });
    document.querySelectorAll("[data-copy-text]").forEach(function (btn) {
      btn.addEventListener("click", function () { CL.copyText(btn.dataset.copyText); });
    });
  }

  function initToolSearch() {
    var input = document.getElementById("tool-search");
    if (!input) return;
    var cards = Array.prototype.slice.call(document.querySelectorAll("[data-tool-card]"));
    var chips = Array.prototype.slice.call(document.querySelectorAll("[data-filter]"));
    var empty = document.getElementById("search-empty");
    var count = document.getElementById("result-count");
    var state = { q: "", cat: "all" };

    function apply() {
      var q = state.q.trim().toLowerCase();
      var shown = 0;
      cards.forEach(function (card) {
        var hay = (card.dataset.keywords || "") + " " + card.textContent.toLowerCase();
        var okQ = !q || hay.toLowerCase().indexOf(q) !== -1;
        var okC = state.cat === "all" || card.dataset.cat === state.cat;
        var show = okQ && okC;
        card.classList.toggle("is-hidden", !show);
        if (show) shown++;
      });
      if (empty) empty.classList.toggle("is-on", shown === 0);
      if (count) count.textContent = shown;
    }

    input.addEventListener("input", function () { state.q = input.value; apply(); });
    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        chips.forEach(function (c) { c.classList.remove("is-on"); c.setAttribute("aria-pressed", "false"); });
        chip.classList.add("is-on");
        chip.setAttribute("aria-pressed", "true");
        state.cat = chip.dataset.filter;
        apply();
      });
    });
    // "/" 로 검색창 포커스
    document.addEventListener("keydown", function (e) {
      if (e.key === "/" && document.activeElement !== input && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
        e.preventDefault();
        input.focus();
      }
    });
    // URL 파라미터 (?q=, ?cat=)
    var params = new URLSearchParams(location.search);
    if (params.get("q")) { input.value = params.get("q"); state.q = params.get("q"); }
    if (params.get("cat")) {
      var target = chips.find(function (c) { return c.dataset.filter === params.get("cat"); });
      if (target) target.click();
    }
    apply();
  }

  function initTabs() {
    document.querySelectorAll("[data-tabs]").forEach(function (wrap) {
      var buttons = wrap.querySelectorAll("[data-tab]");
      var panels = document.querySelectorAll("[data-tab-panel]");
      buttons.forEach(function (btn) {
        btn.addEventListener("click", function () {
          buttons.forEach(function (b) { b.classList.remove("is-on"); b.setAttribute("aria-selected", "false"); });
          btn.classList.add("is-on");
          btn.setAttribute("aria-selected", "true");
          panels.forEach(function (p) {
            p.style.display = p.id === btn.dataset.tab ? "" : "none";
          });
        });
      });
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initNav();
    initInputs();
    initCopyButtons();
    initToolSearch();
    initTabs();
  });

  window.CL = CL;
})();
