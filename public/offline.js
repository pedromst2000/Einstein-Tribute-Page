/*! Einstein Tribute Page | © 2026 Pedro Teixeira (@pedromst2000). All rights reserved. */
// Offline page (served by the service worker when there is no connection): texts in the
// visitor's language, an automatic check every few seconds, and the page reopens by
// itself as soon as the connection is back
(function () {
  var TEXTS = {
    en: {
      status: "Offline",
      title: "No connection to the universe",
      message:
        "The page could not open without internet. It will reopen by itself as soon as the connection is back.",
      tips: [
        "Check your Wi-Fi or mobile data",
        "Turn off airplane mode",
        "We reconnect automatically",
      ],
      retry: "Try again",
      checking: "Checking the connection…",
      next: "Next check in {s} s",
      still: "Still offline - trying again soon",
    },
    pt: {
      status: "Sem ligação",
      title: "Sem ligação ao universo",
      message:
        "A página não abriu sem internet. Volta a abrir sozinha assim que a ligação regressar.",
      tips: [
        "Verifica o Wi-Fi ou os dados móveis",
        "Desliga o modo de voo",
        "Voltamos a ligar automaticamente",
      ],
      retry: "Tentar novamente",
      checking: "A verificar a ligação…",
      next: "Nova verificação dentro de {s} s",
      still: "Ainda sem ligação - nova tentativa em breve",
    },
    es: {
      status: "Sin conexión",
      title: "Sin conexión con el universo",
      message:
        "La página no se abrió sin internet. Se volverá a abrir sola en cuanto vuelva la conexión.",
      tips: [
        "Revisa el wifi o los datos móviles",
        "Desactiva el modo avión",
        "Nos reconectamos automáticamente",
      ],
      retry: "Reintentar",
      checking: "Comprobando la conexión…",
      next: "Siguiente comprobación en {s} s",
      still: "Todavía sin conexión: reintentaremos pronto",
    },
    fr: {
      status: "Hors ligne",
      title: "Aucune connexion avec l’univers",
      message:
        "La page n’a pas pu s’ouvrir sans internet. Elle se rouvrira d’elle-même dès le retour de la connexion.",
      tips: [
        "Vérifiez le Wi-Fi ou les données mobiles",
        "Désactivez le mode avion",
        "Nous nous reconnectons automatiquement",
      ],
      retry: "Réessayer",
      checking: "Vérification de la connexion…",
      next: "Prochaine vérification dans {s} s",
      still: "Toujours hors ligne - nouvel essai bientôt",
    },
    de: {
      status: "Offline",
      title: "Keine Verbindung zum Universum",
      message:
        "Die Seite konnte ohne Internet nicht öffnen. Sie öffnet sich von selbst wieder, sobald die Verbindung zurück ist.",
      tips: [
        "Prüfe WLAN oder mobile Daten",
        "Schalte den Flugmodus aus",
        "Wir verbinden uns automatisch neu",
      ],
      retry: "Erneut versuchen",
      checking: "Verbindung wird geprüft…",
      next: "Nächste Prüfung in {s} s",
      still: "Immer noch offline - neuer Versuch gleich",
    },
    it: {
      status: "Offline",
      title: "Nessuna connessione con l’universo",
      message:
        "La pagina non si è aperta senza internet. Si riaprirà da sola appena torna la connessione.",
      tips: [
        "Controlla il Wi-Fi o i dati mobili",
        "Disattiva la modalità aereo",
        "Ci riconnettiamo automaticamente",
      ],
      retry: "Riprova",
      checking: "Verifica della connessione…",
      next: "Prossima verifica tra {s} s",
      still: "Ancora offline - nuovo tentativo a breve",
    },
  };

  var CHECK_EVERY = 10; // seconds between automatic checks

  // The page the visitor was on: the site sends them here as /offline.html?from=/pt/…;
  // the service worker serves this page at the original address itself
  var from = new URLSearchParams(location.search).get("from") || "";
  var returnTo =
    from.charAt(0) === "/" && from.charAt(1) !== "/" ? from : location.pathname;
  var fromPath = returnTo.split(/[/?#]/)[1];
  var fromBrowser = (navigator.language || "en").slice(0, 2);
  var lang = TEXTS[fromPath]
    ? fromPath
    : TEXTS[fromBrowser]
      ? fromBrowser
      : "en";
  var text = TEXTS[lang];
  var byId = function (id) {
    return document.getElementById(id);
  };

  document.documentElement.lang = lang;
  document.title = "Einstein Tribute Page | " + text.title;
  byId("status").textContent = text.status;
  byId("title").textContent = text.title;
  byId("message").textContent = text.message;
  byId("tip1").textContent = text.tips[0];
  byId("tip2").textContent = text.tips[1];
  byId("tip3").textContent = text.tips[2];
  byId("retry-label").textContent = text.retry;
  var countdown = byId("countdown");

  var reopen = function () {
    if (returnTo === location.pathname) location.reload();
    else location.replace(returnTo);
  };

  // A real check: the browser must say it is online (a "false" is always right) and the
  // site must answer (the "true" can be wrong: captive Wi-Fi, flaky data)
  var check = function () {
    countdown.textContent = text.checking;
    if (navigator.onLine === false) {
      countdown.textContent = text.still;
      remaining = CHECK_EVERY;
      return Promise.resolve();
    }
    return fetch("/version.json?ping=" + Date.now(), { cache: "no-store" })
      .then(function (response) {
        if (response.ok) reopen();
        else throw new Error("offline");
      })
      .catch(function () {
        countdown.textContent = text.still;
        remaining = CHECK_EVERY;
      });
  };

  var remaining = CHECK_EVERY;
  window.setInterval(function () {
    remaining -= 1;
    if (remaining <= 0) {
      remaining = CHECK_EVERY;
      check();
    } else {
      countdown.textContent = text.next.replace("{s}", remaining);
    }
  }, 1000);

  byId("retry").addEventListener("click", check);
  window.addEventListener("online", check);
})();
