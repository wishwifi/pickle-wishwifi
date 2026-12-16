(function () {
  "use strict";

  var cfg = window.PICKLE_CONFIG || {};
  var CAT_LABEL = {
    blog: "블로그·콘텐츠",
    life: "생활·행정",
    money: "쇼핑·재테크",
    auto: "자동화·루틴"
  };

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /* ---------- copy ---------- */
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-1000px";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy") ? resolve() : reject(new Error("copy failed"));
      } catch (e) {
        reject(e);
      } finally {
        document.body.removeChild(ta);
      }
    });
  }

  function flash(btn, ok) {
    var original = btn.getAttribute("data-label") || btn.textContent;
    btn.setAttribute("data-label", original);
    btn.textContent = ok ? "복사됨 ✓" : "복사 실패";
    btn.classList.toggle("copied", !!ok);
    setTimeout(function () {
      btn.textContent = original;
      btn.classList.remove("copied");
    }, 1600);
  }

  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-copy]");
    if (!btn) return;
    e.preventDefault();
    var text = btn.getAttribute("data-copy");
    copyText(text).then(
      function () { flash(btn, true); },
      function () { flash(btn, false); }
    );
  });

  /* ---------- recipes ---------- */
  var grid = document.getElementById("recipe-grid");
  if (grid && window.PICKLE_RECIPES) {
    var state = { cat: "all", q: "" };
    var chips = document.getElementById("recipe-chips");
    var search = document.getElementById("recipe-search");
    var countEl = document.getElementById("recipe-count");
    var emptyEl = document.getElementById("recipe-empty");

    (window.PICKLE_CATEGORIES || []).forEach(function (c) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.textContent = c.label;
      b.setAttribute("aria-pressed", c.id === "all" ? "true" : "false");
      b.addEventListener("click", function () {
        state.cat = c.id;
        Array.prototype.forEach.call(chips.querySelectorAll(".chip"), function (x) {
          x.setAttribute("aria-pressed", x === b ? "true" : "false");
        });
        render();
      });
      chips.appendChild(b);
    });

    // 카드에 펼치기 동작을 붙인다. 정적 HTML(index.html에 미리 렌더된 카드)과
    // JS로 새로 만든 카드가 같은 함수를 쓴다.
    function wire(el) {
      var expand = el.querySelector(".expand-btn");
      if (expand) {
        expand.addEventListener("click", function () {
          var open = el.classList.toggle("open");
          this.setAttribute("aria-expanded", open ? "true" : "false");
          this.textContent = open ? "접기" : "프롬프트 전체 보기";
        });
      }
      return el;
    }

    function card(r) {
      var el = document.createElement("article");
      el.className = "card";
      el.id = "recipe-" + r.id;
      el.innerHTML =
        '<div class="card-top">' +
          '<span class="tag cat-' + esc(r.cat) + '">' + esc(CAT_LABEL[r.cat] || "레시피") + "</span>" +
          (r.best ? '<span class="tag badge-best">추천</span>' : "") +
          '<span class="meta">' + esc(r.difficulty) + " · 약 " + esc(r.minutes) + "분</span>" +
        "</div>" +
        "<h3>" + esc(r.title) + "</h3>" +
        '<p class="summary">' + esc(r.summary) + "</p>" +
        '<div class="prompt">' + esc(r.prompt) + "</div>" +
        '<div class="tags">' + (r.tags || []).map(function (t) { return "<span>" + esc(t) + "</span>"; }).join("") + "</div>" +
        '<div class="card-foot">' +
          '<button type="button" class="expand-btn" aria-expanded="false">프롬프트 전체 보기</button>' +
          '<button type="button" class="btn btn-primary btn-sm copy-btn" data-copy="' + esc(r.prompt) + '">프롬프트 복사</button>' +
        "</div>";

      return wire(el);
    }

    function render() {
      var q = state.q.trim().toLowerCase();
      var list = window.PICKLE_RECIPES.filter(function (r) {
        if (state.cat !== "all" && r.cat !== state.cat) return false;
        if (!q) return true;
        var hay = [r.title, r.summary, r.prompt, (r.tags || []).join(" "), CAT_LABEL[r.cat] || ""].join(" ").toLowerCase();
        return hay.indexOf(q) !== -1;
      });
      grid.innerHTML = "";
      list.forEach(function (r) { grid.appendChild(card(r)); });
      if (countEl) countEl.textContent = list.length + "개 레시피";
      if (emptyEl) emptyEl.hidden = list.length !== 0;
    }

    if (search) {
      search.addEventListener("input", function () {
        state.q = this.value;
        render();
      });
    }

    // index.html에 미리 렌더된 카드가 있으면 다시 그리지 않고 이벤트만 붙인다
    // (크롤러가 읽는 정적 HTML을 그대로 두고, 화면 깜빡임도 없앤다).
    if (grid.getAttribute("data-prerendered") === "true" && grid.querySelector(".card")) {
      Array.prototype.forEach.call(grid.querySelectorAll(".card"), wire);
      if (countEl) countEl.textContent = window.PICKLE_RECIPES.length + "개 레시피";
      if (emptyEl) emptyEl.hidden = true;
    } else {
      render();
    }
  }

  /* ---------- community (GitHub Issues) ---------- */
  var comm = document.getElementById("community-grid");
  if (comm) {
    var noteEl = document.getElementById("community-notice");
    var refreshBtn = document.getElementById("community-refresh");
    var repo = cfg.repo || "wishwifi/pickle-wishwifi";
    var API = "https://api.github.com/repos/" + repo + "/issues?state=open&per_page=30&sort=created&direction=desc";
    var CACHE_KEY = "pickle-ideas:" + repo;

    function skeletons() {
      comm.innerHTML = "";
      for (var i = 0; i < 3; i++) {
        var s = document.createElement("div");
        s.className = "skeleton";
        comm.appendChild(s);
      }
    }

    function renderIssues(items) {
      comm.innerHTML = "";
      if (!items.length) {
        comm.innerHTML = '<div class="empty" style="grid-column:1/-1">아직 올라온 아이디어가 없어요. 첫 번째 아이디어를 남겨 주세요!</div>';
        return;
      }
      items.forEach(function (it) {
        var labels = (it.labels || []).map(function (l) { return l.name; }).filter(function (n) { return n.indexOf("cat:") === 0; });
        var cat = labels.length ? labels[0].replace("cat:", "") : "";
        var el = document.createElement("article");
        el.className = "issue";
        var body = (it.body || "").replace(/\r/g, "");
        el.innerHTML =
          '<div class="card-top">' +
            (cat ? '<span class="tag cat-' + esc(cat) + '">' + esc(CAT_LABEL[cat] || cat) + "</span>" : '<span class="tag">아이디어</span>') +
            '<span class="meta">' + esc(new Date(it.created_at).toLocaleDateString("ko-KR")) + "</span>" +
          "</div>" +
          '<h3><a href="' + esc(it.html_url) + '" target="_blank" rel="noopener nofollow">' + esc(it.title) + "</a></h3>" +
          '<div class="body">' + esc(body.slice(0, 600)) + "</div>" +
          '<div class="issue-meta">' +
            '<span class="avatar">' + (it.user && it.user.avatar_url ? '<img src="' + esc(it.user.avatar_url) + '" alt="" width="22" height="22" loading="lazy">' : "🙂") + "</span>" +
            "<span>@" + esc((it.user && it.user.login) || "guest") + "</span>" +
            "<span>👍 " + esc(it.reactions ? it.reactions["+1"] || 0 : 0) + "</span>" +
            "<span>💬 " + esc(it.comments || 0) + "</span>" +
          "</div>" +
          '<div class="issue-actions">' +
            '<a class="btn btn-ghost btn-sm" href="' + esc(it.html_url) + '" target="_blank" rel="noopener nofollow">GitHub에서 보기</a>' +
            '<a class="btn btn-ghost btn-sm" href="' + esc(it.html_url) + '#issuecomment-new" target="_blank" rel="noopener nofollow">댓글 달기</a>' +
          "</div>";
        comm.appendChild(el);
      });
    }

    function load(force) {
      noteEl.hidden = true;
      var cached = null;
      try {
        cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || "null");
      } catch (e) { cached = null; }
      if (!force && cached && Date.now() - cached.t < 10 * 60 * 1000) {
        renderIssues(cached.items);
        return;
      }
      skeletons();
      fetch(API, { headers: { Accept: "application/vnd.github+json" } })
        .then(function (r) {
          if (r.status === 403 || r.status === 429) throw new Error("rate");
          if (!r.ok) throw new Error("http " + r.status);
          return r.json();
        })
        .then(function (data) {
          var items = data.filter(function (x) { return !x.pull_request; });
          try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), items: items })); } catch (e) {}
          renderIssues(items);
        })
        .catch(function (err) {
          comm.innerHTML = "";
          if (cached) {
            renderIssues(cached.items);
            noteEl.textContent = "GitHub에서 새 아이디어를 잠시 불러오지 못해 최근 목록을 보여 주고 있어요.";
            noteEl.hidden = false;
            return;
          }
          comm.innerHTML =
            '<div class="empty" style="grid-column:1/-1">' +
            "지금은 아이디어 목록을 불러오지 못했어요. 잠시 뒤 새로고침하시거나 " +
            '<a href="https://github.com/' + esc(repo) + '/issues" target="_blank" rel="noopener">GitHub에서 직접 보기</a>를 눌러 주세요.' +
            "</div>";
          noteEl.textContent = err.message === "rate" ? "GitHub 조회 한도에 걸렸어요. 잠시 뒤 다시 시도해 주세요." : "네트워크 오류로 목록을 불러오지 못했어요.";
          noteEl.hidden = false;
        });
    }

    if (refreshBtn) refreshBtn.addEventListener("click", function () { load(true); });

    var newBtn = document.getElementById("community-new");
    if (newBtn) {
      newBtn.href = "https://github.com/" + repo + "/issues/new?template=pickle-idea.yml";
    }
    load(false);
  }

  /* ---------- invite link ---------- */
  // 페이지에 박아 둔 초대 버튼은 config.js 값으로 맞춘다(설정 한 곳만 고치면 되도록).
  Array.prototype.forEach.call(document.querySelectorAll("[data-invite]"), function (a) {
    if (cfg.inviteUrl) {
      a.href = cfg.inviteUrl;
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener");
    }
  });

  var inviteWrap = document.getElementById("invite-slot");
  if (inviteWrap) {
    if (cfg.inviteUrl) {
      inviteWrap.innerHTML =
        '<div class="invite-box"><div><p>아래 버튼은 이 사이트 운영자의 초대 링크입니다. 이 링크로 친구가 <b>신규 가입을 마치면</b> 양쪽 모두 전체 초기화 티켓을 받아요.</p>' +
        '<span class="small">가입 화면에서 초대 코드가 자동으로 채워집니다.</span></div>' +
        '<a class="btn btn-green btn-lg" href="' + esc(cfg.inviteUrl) + '" target="_blank" rel="noopener">🥒 피클 초대 링크로 시작하기 <span class="btn-note">초기화 티켓 받기</span></a></div>';
    } else {
      inviteWrap.innerHTML =
        '<div class="invite-box"><p>초대 링크는 피클 앱에서 바로 확인할 수 있어요. <b>마이 피클 → 일일 사용량 한도 → 한도 초기화 티켓 → 초기화 티켓 획득하기 → 친구 초대</b> 순서로 들어가면 내 링크가 나옵니다.</p>' +
        '<span class="small">운영자 초대 링크는 준비 중이에요.</span></div>';
    }
  }

  /* ---------- year ---------- */
  var y = document.getElementById("year");
  if (y) y.textContent = String(new Date().getFullYear());
})();
