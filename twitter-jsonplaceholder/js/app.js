/**
 * Лента «Поток» на Vanilla JS (fetch к REST API).
 */
(function () {
  "use strict";

  var API_BASE = "https://jsonplaceholder.typicode.com";
  var POSTS_LIMIT = 28;

  /** Кэш комментариев по id поста после успешной загрузки */
  var commentsByPostId = {};

  var palette = ["#7dd3fc", "#fda4af", "#c4b5fd", "#fde68a", "#6ee7b7", "#fca5a5", "#93c5fd", "#fcd34d"];

  function $(selector, root) {
    return (root || document).querySelector(selector);
  }

  function showState(root, name) {
    var loading = $('[data-state="loading"]', root);
    var error = $('[data-state="error"]', root);
    var content = $('[data-state="content"]', root);
    if (loading) loading.classList.toggle("is-hidden", name !== "loading");
    if (error) error.classList.toggle("is-hidden", name !== "error");
    if (content) content.classList.toggle("is-hidden", name !== "content");
  }

  function initials(name) {
    if (!name || typeof name !== "string") return "?";
    var parts = name.trim().split(/\s+/);
    var a = parts[0] ? parts[0][0] : "";
    var b = parts[1] ? parts[1][0] : "";
    return (a + b).toUpperCase() || "?";
  }

  function handleFromEmail(email) {
    if (!email || typeof email !== "string") return "user";
    var at = email.indexOf("@");
    var local = at > 0 ? email.slice(0, at) : email;
    return local.replace(/[^a-zA-Z0-9_]/g, "").toLowerCase() || "user";
  }

  function avatarColor(seed) {
    var n = typeof seed === "number" ? seed : 0;
    return palette[Math.abs(n) % palette.length];
  }

  function stableEngagement(id, salt) {
    var x = (id * 31 + salt * 17) % 997;
    return 3 + (x % 220);
  }

  function formatRelativeMinutes(postId) {
    var m = (postId * 47) % 1440;
    if (m < 2) return "только что";
    if (m < 60) return m + " мин";
    var h = Math.floor(m / 60);
    return h + " ч";
  }

  function escapeAttr(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function createTweetElement(post, user) {
    var name = user && user.name ? user.name : "Неизвестный";
    var handle = handleFromEmail(user && user.email);
    var li = document.createElement("li");
    li.className = "tweet";
    li.setAttribute("data-post-id", String(post.id));

    var avatar = document.createElement("div");
    avatar.className = "tweet__avatar";
    avatar.textContent = initials(name);
    avatar.style.background = avatarColor(user && user.id ? user.id : post.userId);
    avatar.setAttribute("aria-hidden", "true");

    var main = document.createElement("div");
    main.className = "tweet__body";

    var meta = document.createElement("div");
    meta.className = "tweet__meta";

    var nameEl = document.createElement("a");
    nameEl.className = "tweet__name";
    nameEl.href = "#user-" + escapeAttr(String(post.userId));
    nameEl.textContent = name;

    var handleEl = document.createElement("span");
    handleEl.className = "tweet__handle";
    handleEl.textContent = "@" + handle;

    var dot = document.createElement("span");
    dot.className = "tweet__dot";
    dot.textContent = "·";

    var timeEl = document.createElement("span");
    timeEl.className = "tweet__time";
    timeEl.textContent = formatRelativeMinutes(post.id);

    meta.appendChild(nameEl);
    meta.appendChild(handleEl);
    meta.appendChild(dot);
    meta.appendChild(timeEl);

    if (post.title) {
      var topic = document.createElement("p");
      topic.className = "tweet__topic";
      topic.textContent = post.title;
      main.appendChild(meta);
      main.appendChild(topic);
    } else {
      main.appendChild(meta);
    }

    var text = document.createElement("p");
    text.className = "tweet__text";
    text.textContent = post.body || "";

    var actions = document.createElement("div");
    actions.className = "tweet__actions";

    var reposts = stableEngagement(post.id, 2);
    var likes = stableEngagement(post.id, 3);

    actions.appendChild(actionButton("Репост", reposts, repostIcon()));
    actions.appendChild(actionButton("Нравится", likes, likeIcon()));

    main.appendChild(text);
    main.appendChild(actions);
    main.appendChild(buildCommentsSection(post.id));

    li.appendChild(avatar);
    li.appendChild(main);
    return li;
  }

  function buildCommentsSection(postId) {
    var wrap = document.createElement("div");
    wrap.className = "tweet__comments";

    var toggleId = "tweet-comments-trigger-" + postId;
    var panelId = "tweet-comments-" + postId;

    var toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "tweet__comments-toggle";
    toggle.id = toggleId;
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-controls", panelId);

    var chevron = document.createElement("span");
    chevron.className = "tweet__comments-chevron";
    chevron.setAttribute("aria-hidden", "true");

    var label = document.createElement("span");
    label.className = "tweet__comments-label";
    label.textContent = "Показать комментарии";

    var countEl = document.createElement("span");
    countEl.className = "tweet__comments-count";
    countEl.setAttribute("hidden", "");

    toggle.appendChild(chevron);
    toggle.appendChild(label);
    toggle.appendChild(countEl);

    var panel = document.createElement("div");
    panel.id = panelId;
    panel.className = "tweet__comments-panel";
    panel.setAttribute("role", "region");
    panel.setAttribute("aria-labelledby", toggleId);
    panel.setAttribute("aria-live", "polite");
    panel.hidden = true;

    var loading = document.createElement("p");
    loading.className = "tweet__comments-loading";
    loading.setAttribute("role", "status");
    loading.hidden = true;
    loading.textContent = "Загрузка…";

    var list = document.createElement("ul");
    list.className = "tweet__comments-list";
    list.hidden = true;

    var empty = document.createElement("p");
    empty.className = "tweet__comments-empty";
    empty.hidden = true;
    empty.textContent = "Комментариев нет.";

    var errWrap = document.createElement("div");
    errWrap.className = "tweet__comments-error";
    errWrap.hidden = true;

    var errText = document.createElement("p");
    errText.className = "tweet__comments-error-text";

    var retry = document.createElement("button");
    retry.type = "button";
    retry.className = "btn btn--outline btn--sm tweet__comments-retry";
    retry.textContent = "Повторить загрузку";

    errWrap.appendChild(errText);
    errWrap.appendChild(retry);

    panel.appendChild(loading);
    panel.appendChild(list);
    panel.appendChild(empty);
    panel.appendChild(errWrap);

    wrap.appendChild(toggle);
    wrap.appendChild(panel);

    toggle.setAttribute(
      "aria-label",
      "Показать или скрыть комментарии к записи " + postId
    );

    return wrap;
  }

  function setCommentsPanelState(panel, state) {
    var loading = panel.querySelector(".tweet__comments-loading");
    var list = panel.querySelector(".tweet__comments-list");
    var empty = panel.querySelector(".tweet__comments-empty");
    var errWrap = panel.querySelector(".tweet__comments-error");
    if (loading) loading.hidden = state !== "loading";
    if (list) list.hidden = state !== "ready";
    if (empty) empty.hidden = state !== "empty";
    if (errWrap) errWrap.hidden = state !== "error";
  }

  function renderCommentsList(ul, comments) {
    ul.innerHTML = "";
    for (var i = 0; i < comments.length; i++) {
      var c = comments[i];
      var li = document.createElement("li");
      li.className = "tweet__comment";

      var head = document.createElement("div");
      head.className = "tweet__comment-head";

      var nameEl = document.createElement("span");
      nameEl.className = "tweet__comment-name";
      nameEl.textContent = c.name || "Комментарий";

      var emailEl = document.createElement("span");
      emailEl.className = "tweet__comment-email";
      emailEl.textContent = c.email || "";

      head.appendChild(nameEl);
      if (c.email) {
        head.appendChild(emailEl);
      }

      var body = document.createElement("p");
      body.className = "tweet__comment-body";
      body.textContent = c.body || "";

      li.appendChild(head);
      li.appendChild(body);
      ul.appendChild(li);
    }
  }

  async function fetchCommentsForPost(postId) {
    if (Object.prototype.hasOwnProperty.call(commentsByPostId, postId)) {
      return commentsByPostId[postId];
    }
    var url = API_BASE + "/posts/" + postId + "/comments";
    var data = await fetchJson(url);
    commentsByPostId[postId] = data;
    return data;
  }

  function updateToggleCount(toggle, n) {
    var countEl = toggle.querySelector(".tweet__comments-count");
    if (!countEl) return;
    if (typeof n === "number") {
      countEl.textContent = " · " + n;
      countEl.removeAttribute("hidden");
    }
  }

  async function loadAndShowComments(tweetEl) {
    var postId = Number(tweetEl.getAttribute("data-post-id"));
    var panel = tweetEl.querySelector(".tweet__comments-panel");
    var toggle = tweetEl.querySelector(".tweet__comments-toggle");
    var list = tweetEl.querySelector(".tweet__comments-list");
    var errText = tweetEl.querySelector(".tweet__comments-error-text");
    if (!panel || !list) return;

    setCommentsPanelState(panel, "loading");

    try {
      var comments = await fetchCommentsForPost(postId);
      updateToggleCount(toggle, comments.length);
      if (comments.length === 0) {
        setCommentsPanelState(panel, "empty");
      } else {
        renderCommentsList(list, comments);
        setCommentsPanelState(panel, "ready");
      }
    } catch (e) {
      var msg = e && e.message ? e.message : "Ошибка сети";
      if (errText) errText.textContent = msg;
      setCommentsPanelState(panel, "error");
    }
  }

  function setToggleOpen(tweetEl, open) {
    var toggle = tweetEl.querySelector(".tweet__comments-toggle");
    var panel = tweetEl.querySelector(".tweet__comments-panel");
    var label = tweetEl.querySelector(".tweet__comments-label");
    if (!toggle || !panel) return;
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    panel.hidden = !open;
    if (label) {
      label.textContent = open ? "Скрыть комментарии" : "Показать комментарии";
    }
    if (open) {
      tweetEl.classList.add("tweet--comments-open");
    } else {
      tweetEl.classList.remove("tweet--comments-open");
    }
  }

  function onTweetListClick(e) {
    var retry = e.target.closest(".tweet__comments-retry");
    if (retry) {
      e.preventDefault();
      var tweetForRetry = retry.closest(".tweet");
      if (tweetForRetry) {
        delete commentsByPostId[Number(tweetForRetry.getAttribute("data-post-id"))];
        loadAndShowComments(tweetForRetry);
      }
      return;
    }

    var toggle = e.target.closest(".tweet__comments-toggle");
    if (!toggle) return;

    var tweetEl = toggle.closest(".tweet");
    if (!tweetEl) return;

    var panel = tweetEl.querySelector(".tweet__comments-panel");
    var isOpen = toggle.getAttribute("aria-expanded") === "true";

    if (isOpen) {
      setToggleOpen(tweetEl, false);
      return;
    }

    setToggleOpen(tweetEl, true);

    var postId = Number(tweetEl.getAttribute("data-post-id"));
    var list = tweetEl.querySelector(".tweet__comments-list");

    if (Object.prototype.hasOwnProperty.call(commentsByPostId, postId)) {
      var cached = commentsByPostId[postId];
      updateToggleCount(toggle, cached.length);
      if (cached.length === 0) {
        setCommentsPanelState(panel, "empty");
      } else {
        renderCommentsList(list, cached);
        setCommentsPanelState(panel, "ready");
      }
      return;
    }

    loadAndShowComments(tweetEl);
  }

  function actionButton(label, count, svgNode) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tweet__action";
    btn.setAttribute("aria-label", label + " (недоступно)");
    btn.appendChild(svgNode);
    var span = document.createElement("span");
    span.textContent = String(count);
    btn.appendChild(span);
    return btn;
  }

  function svgFromPath(d, size) {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("width", String(size || 18));
    svg.setAttribute("height", String(size || 18));
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    var path = document.createElementNS(ns, "path");
    path.setAttribute("d", d);
    svg.appendChild(path);
    return svg;
  }

  function repostIcon() {
    return svgFromPath(
      "M17 1l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3",
      18
    );
  }

  function likeIcon() {
    return svgFromPath(
      "M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z",
      18
    );
  }

  function buildUserMap(users) {
    var map = {};
    for (var i = 0; i < users.length; i++) {
      var u = users[i];
      map[u.id] = u;
    }
    return map;
  }

  async function fetchJson(url) {
    var res = await fetch(url);
    if (!res.ok) {
      throw new Error("HTTP " + res.status + " для " + url);
    }
    return res.json();
  }

  async function loadFeed() {
    var root = $("[data-app]");
    var list = $("[data-tweet-list]", root);
    var errMsg = $("[data-error-message]", root);

    showState(root, "loading");

    try {
      var postsUrl = API_BASE + "/posts";
      var usersUrl = API_BASE + "/users";
      var results = await Promise.all([fetchJson(postsUrl), fetchJson(usersUrl)]);
      var posts = results[0];
      var users = results[1];
      var userById = buildUserMap(users);

      commentsByPostId = {};

      var slice = posts.slice(0, POSTS_LIMIT);
      list.innerHTML = "";

      for (var j = 0; j < slice.length; j++) {
        var post = slice[j];
        var user = userById[post.userId];
        list.appendChild(createTweetElement(post, user));
      }

      showState(root, "content");
    } catch (e) {
      var message = e && e.message ? e.message : "Неизвестная ошибка";
      if (errMsg) errMsg.textContent = message;
      showState(root, "error");
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    var retry = $("[data-retry]");
    if (retry) {
      retry.addEventListener("click", function () {
        loadFeed();
      });
    }

    var tweetList = $("[data-tweet-list]");
    if (tweetList) {
      tweetList.addEventListener("click", onTweetListClick);
    }

    loadFeed();
  });
})();
