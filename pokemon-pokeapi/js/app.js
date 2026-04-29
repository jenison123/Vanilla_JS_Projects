/**
 * PokeAPI Battle Lab: сравнение двух покемонов.
 */
(function () {
  "use strict";

  var API_BASE = "https://pokeapi.co/api/v2";
  var LIST_LIMIT = 151;
  var STAT_ORDER = ["hp", "attack", "defense", "special-attack", "special-defense", "speed"];
  var MAX_STAT = 255;

  var detailsByName = {};
  var pokemonIndex = {};
  var lastSelection = null;

  function $(selector, root) {
    return (root || document).querySelector(selector);
  }

  function capitalize(text) {
    var t = String(text || "");
    return t ? t[0].toUpperCase() + t.slice(1) : "";
  }

  function prettyName(raw) {
    return capitalize(String(raw || "").replace(/-/g, " "));
  }

  function fetchJson(url) {
    return fetch(url).then(function (res) {
      if (!res.ok) {
        throw new Error("HTTP " + res.status + " для " + url);
      }
      return res.json();
    });
  }

  function setVisibleState(name) {
    var states = ["idle", "loading", "error", "result"];
    for (var i = 0; i < states.length; i++) {
      var el = $('[data-state="' + states[i] + '"]');
      if (el) {
        el.classList.toggle("is-hidden", states[i] !== name);
      }
    }
  }

  function setError(message) {
    var target = $("[data-error-message]");
    if (target) {
      target.textContent = message || "Неизвестная ошибка";
    }
    setVisibleState("error");
  }

  function normalizeInputValue(value) {
    return String(value || "").trim().toLowerCase().replace(/\s+/g, "-");
  }

  function spriteUrl(details) {
    var art =
      details &&
      details.sprites &&
      details.sprites.other &&
      details.sprites.other["official-artwork"] &&
      details.sprites.other["official-artwork"].front_default;
    if (art) return art;
    return details && details.sprites ? details.sprites.front_default : "";
  }

  function parseDetails(raw) {
    var stats = {};
    var i;
    var statRows = raw.stats || [];
    for (i = 0; i < statRows.length; i++) {
      var row = statRows[i];
      if (row && row.stat && row.stat.name) {
        stats[row.stat.name] = row.base_stat;
      }
    }

    var abilities = (raw.abilities || []).map(function (item) {
      return prettyName(item.ability && item.ability.name);
    });

    var types = (raw.types || []).map(function (item) {
      return prettyName(item.type && item.type.name);
    });

    return {
      id: raw.id,
      name: prettyName(raw.name),
      canonicalName: raw.name,
      imageUrl: spriteUrl(raw),
      abilities: abilities,
      types: types,
      stats: stats
    };
  }

  function fillPokemonOptions(results) {
    var datalist = $("#pokemon-options");
    if (!datalist) return;
    datalist.innerHTML = "";

    for (var i = 0; i < results.length; i++) {
      var name = results[i].name;
      pokemonIndex[name] = true;
      var option = document.createElement("option");
      option.value = name;
      datalist.appendChild(option);
    }
  }

  function fetchPokemonDetails(nameOrId) {
    var key = String(nameOrId);
    if (Object.prototype.hasOwnProperty.call(detailsByName, key)) {
      return Promise.resolve(detailsByName[key]);
    }

    return fetchJson(API_BASE + "/pokemon/" + encodeURIComponent(key)).then(function (raw) {
      var normalized = parseDetails(raw);
      detailsByName[normalized.canonicalName] = normalized;
      detailsByName[String(normalized.id)] = normalized;
      return normalized;
    });
  }

  function createTypeChip(type) {
    return '<span class="type-chip">' + type + "</span>";
  }

  function renderFighterCard(slot, details) {
    var root = $('[data-slot="' + slot + '"]');
    if (!root) return;

    var typesMarkup = details.types.map(createTypeChip).join("");
    var abilitiesText = details.abilities.length ? details.abilities.join(", ") : "нет данных";
    var image = details.imageUrl
      ? '<img class="fighter-image" src="' + details.imageUrl + '" alt="' + details.name + '" width="120" height="120" />'
      : '<div class="fighter-image" aria-hidden="true">?</div>';

    root.innerHTML =
      '<div class="fighter-head">' +
      '<div class="fighter-image-wrap">' +
      image +
      "</div>" +
      "<div>" +
      '<h3 class="fighter-name">' +
      details.name +
      "</h3>" +
      '<p class="fighter-id">#' +
      details.id +
      "</p>" +
      '<ul class="fighter-list">' +
      "<li>" +
      '<span class="fighter-item-label">Типы</span>' +
      '<div class="type-chip-list">' +
      typesMarkup +
      "</div>" +
      "</li>" +
      "<li>" +
      '<span class="fighter-item-label">Способности</span>' +
      '<span class="fighter-item-value">' +
      abilitiesText +
      "</span>" +
      "</li>" +
      "</ul>" +
      "</div>" +
      "</div>";
  }

  function statValue(details, statName) {
    return Number(details.stats[statName] || 0);
  }

  function winnerLabel(a, b) {
    if (a === b) return "Ничья";
    return a > b ? "Преимущество: A" : "Преимущество: B";
  }

  function pct(value) {
    var safe = Math.max(0, Math.min(MAX_STAT, value));
    return (safe / MAX_STAT) * 100;
  }

  function renderStats(detailsA, detailsB) {
    var grid = $("[data-stats-grid]");
    if (!grid) return;
    grid.innerHTML = "";

    for (var i = 0; i < STAT_ORDER.length; i++) {
      var stat = STAT_ORDER[i];
      var a = statValue(detailsA, stat);
      var b = statValue(detailsB, stat);
      var row = document.createElement("div");
      row.className = "stat-row";

      row.innerHTML =
        '<div class="stat-row__head">' +
        '<span class="stat-row__name">' +
        prettyName(stat) +
        "</span>" +
        '<span class="stat-row__values">' +
        a +
        " : " +
        b +
        "</span>" +
        "</div>" +
        '<div class="stat-row__bars">' +
        '<div class="stat-bar stat-bar--a"><div class="stat-bar__fill" style="width:' +
        pct(a) +
        '%"></div></div>' +
        '<div class="stat-bar stat-bar--b"><div class="stat-bar__fill" style="width:' +
        pct(b) +
        '%"></div></div>' +
        "</div>" +
        '<div class="stat-row__winner">' +
        winnerLabel(a, b) +
        "</div>";

      grid.appendChild(row);
    }
  }

  function validateSelection(a, b) {
    if (!a || !b) return "Укажите обоих покемонов.";
    if (a === b) return "Выберите двух разных покемонов.";
    if (!pokemonIndex[a]) return "Покемон A не найден в доступном списке.";
    if (!pokemonIndex[b]) return "Покемон B не найден в доступном списке.";
    return "";
  }

  function compare(selectedA, selectedB) {
    lastSelection = { a: selectedA, b: selectedB };
    setVisibleState("loading");

    Promise.all([fetchPokemonDetails(selectedA), fetchPokemonDetails(selectedB)])
      .then(function (pair) {
        var a = pair[0];
        var b = pair[1];
        renderFighterCard("a", a);
        renderFighterCard("b", b);
        renderStats(a, b);
        setVisibleState("result");
      })
      .catch(function (e) {
        setError(e && e.message ? e.message : "Не удалось загрузить детали покемонов.");
      });
  }

  function bindEvents() {
    var form = $("[data-picker-form]");
    var retry = $("[data-retry]");
    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var inputA = $("#pokemon-a");
        var inputB = $("#pokemon-b");
        var a = normalizeInputValue(inputA && inputA.value);
        var b = normalizeInputValue(inputB && inputB.value);
        var validationError = validateSelection(a, b);
        if (validationError) {
          setError(validationError);
          return;
        }
        compare(a, b);
      });
    }

    if (retry) {
      retry.addEventListener("click", function () {
        if (lastSelection) {
          compare(lastSelection.a, lastSelection.b);
        } else {
          setVisibleState("idle");
        }
      });
    }
  }

  function init() {
    setVisibleState("loading");

    fetchJson(API_BASE + "/pokemon?limit=" + LIST_LIMIT + "&offset=0")
      .then(function (payload) {
        var results = Array.isArray(payload.results) ? payload.results : [];
        fillPokemonOptions(results);
        setVisibleState("idle");
      })
      .catch(function (e) {
        setError(e && e.message ? e.message : "Не удалось загрузить список покемонов.");
      });
  }

  document.addEventListener("DOMContentLoaded", function () {
    bindEvents();
    init();
  });
})();
