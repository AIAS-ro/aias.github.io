/**
 * AAIS website frontend.
 * No backend: this script fetches static YAML/JSON files from the server
 * and renders the page. Requires the site to be served over HTTP(S)
 * (fetch() does not work when opening index.html directly as a file://).
 */
(function () {
  "use strict";

  const STORAGE_KEY = "aais-lang";
  let translations = {};
  let siteConfig = {};
  let currentLang = "ro";

  async function fetchYaml(path) {
    const response = await fetch(path, { cache: "no-cache" });
    if (!response.ok) {
      throw new Error("Failed to fetch " + path + ": " + response.status);
    }
    const text = await response.text();
    return jsyaml.load(text);
  }

  function resolveKey(obj, dottedKey) {
    return dottedKey.split(".").reduce((acc, part) => {
      return acc && Object.prototype.hasOwnProperty.call(acc, part) ? acc[part] : undefined;
    }, obj);
  }

  function translate(key) {
    const value = resolveKey(translations[currentLang], key);
    if (value !== undefined) return value;
    const fallback = resolveKey(translations[siteConfig.default_language], key);
    return fallback !== undefined ? fallback : key;
  }

  function applyTranslations() {
    document.documentElement.lang = currentLang;
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      el.textContent = translate(el.getAttribute("data-i18n"));
    });
    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-lang") === currentLang);
    });
    renderTeam();
    renderNews();
    renderResearch();
  }

  function setLanguage(lang) {
    if (!translations[lang]) return;
    currentLang = lang;
    localStorage.setItem(STORAGE_KEY, lang);
    applyTranslations();
  }

  function initials(name) {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();
  }

  let teamMembers = [];
  let newsPosts = [];
  let researchPapers = [];
  let researchState = "loading";

  function renderTeam() {
    const container = document.getElementById("team-list");
    if (!container) return;
    container.innerHTML = "";
    teamMembers.forEach((member) => {
      const data = member[currentLang] || member[siteConfig.default_language] || {};
      const card = document.createElement("div");
      card.className = "team-card";

      const avatar = document.createElement("div");
      avatar.className = "avatar";
      const photoSrc = member.photo || (siteConfig.branding && siteConfig.branding.team_placeholder);
      if (photoSrc) {
        const img = document.createElement("img");
        img.src = photoSrc;
        img.alt = member.name;
        avatar.appendChild(img);
      } else {
        avatar.textContent = initials(member.name || "?");
      }

      const name = document.createElement("h3");
      name.textContent = member.name || "";

      const role = document.createElement("p");
      role.className = "role";
      role.textContent = data.role || "";

      const experience = document.createElement("p");
      experience.className = "experience";
      experience.textContent = data.experience || "";

      card.appendChild(avatar);
      card.appendChild(name);
      card.appendChild(role);
      card.appendChild(experience);
      container.appendChild(card);
    });
  }

  function renderNews() {
    const container = document.getElementById("news-list");
    if (!container) return;
    container.innerHTML = "";
    newsPosts.forEach((post) => {
      const data = post[currentLang] || post[siteConfig.default_language] || {};
      const card = document.createElement("div");
      card.className = "news-card";

      const date = document.createElement("div");
      date.className = "date";
      date.textContent = post.date || "";

      const title = document.createElement("h3");
      title.textContent = data.title || "";

      const summary = document.createElement("p");
      summary.textContent = data.summary || "";

      card.appendChild(date);
      card.appendChild(title);
      card.appendChild(summary);
      container.appendChild(card);
    });
  }

  function renderResearch() {
    const container = document.getElementById("research-list");
    const status = document.getElementById("research-status");
    if (!container || !status) return;

    container.innerHTML = "";
    status.textContent = researchState === "loaded" ? "" : translate("research." + researchState);
    researchPapers.forEach((paper) => {
      const card = document.createElement("article");
      card.className = "research-card";

      const date = document.createElement("div");
      date.className = "date";
      date.textContent = paper.date;

      const title = document.createElement("h3");
      const link = document.createElement("a");
      link.href = paper.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = paper.title;
      title.appendChild(link);

      const summary = document.createElement("p");
      summary.textContent = paper.summary;

      card.appendChild(date);
      card.appendChild(title);
      card.appendChild(summary);
      container.appendChild(card);
    });
  }

  async function loadResearch() {
    const searchTerms = [
      "society", "societal", "social", "impact", "trust", "trustworthy",
      "guardrail", "guardrails", "governance", "fairness", "ethic", "ethics",
      "ethical", "safety", "alignment", "responsible", "accountability",
      "privacy", "human-centered", "human-centred", "policy",
    ];
    const query = '(cat:cs.AI OR cat:cs.CY OR cat:cs.HC OR cat:cs.LG) AND (' +
      searchTerms.map((term) => "all:" + term).join(" OR ") + ")";
    const apiUrl = "https://export.arxiv.org/api/query?" + new URLSearchParams({
      search_query: query,
      sortBy: "submittedDate",
      sortOrder: "descending",
      max_results: "100",
    });
    const url = "https://api.allorigins.win/raw?url=" + encodeURIComponent(apiUrl);

    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error("Failed to fetch arXiv papers: " + response.status);

      const xml = new DOMParser().parseFromString(await response.text(), "application/xml");
      if (xml.querySelector("parsererror")) throw new Error("Invalid arXiv response");
      const entries = Array.from(xml.getElementsByTagName("entry"));
      researchPapers = entries
        .map((entry) => {
          const getText = (name) => {
            const element = entry.getElementsByTagName(name)[0];
            return element ? element.textContent.trim() : "";
          };
          const link = Array.from(entry.getElementsByTagName("link"))
            .find((element) => element.getAttribute("rel") === "alternate");
          const href = link ? link.getAttribute("href") : "";
          return {
            title: getText("title").replace(/\s+/g, " "),
            summary: getText("summary").replace(/\s+/g, " "),
            date: getText("published").slice(0, 10),
            url: /^https?:\/\/arxiv\.org\//i.test(href) ? href.replace(/^http:/i, "https:") : "",
          };
        })
        .filter((paper) => {
          const text = (paper.title + " " + paper.summary).toLowerCase();
          return paper.title && paper.url && searchTerms.some((term) => text.includes(term));
        })
        .slice(0, 8);
      researchState = researchPapers.length ? "loaded" : "empty";
    } catch (error) {
      console.error("Failed to load arXiv papers:", error);
      researchPapers = [];
      researchState = "error";
    }
    renderResearch();
  }

  async function loadTeam() {
    const index = await fetchYaml("team/index.yaml");
    const files = (index && index.members) || [];
    teamMembers = await Promise.all(
      files.map((file) => fetchYaml("team/" + file))
    );
  }

  async function loadNews() {
    const index = await fetchYaml("news/index.yaml");
    const files = (index && index.posts) || [];
    newsPosts = await Promise.all(
      files.map((file) => fetchYaml("news/" + file))
    );
    newsPosts.sort((a, b) => (a.date < b.date ? 1 : -1));
  }

  function setupBranding() {
    const branding = siteConfig.branding || {};
    const favicon = document.getElementById("favicon");
    if (favicon && branding.favicon) {
      favicon.href = branding.favicon;
    }
    const logo = document.getElementById("brand-logo");
    if (logo && branding.logo) {
      logo.src = branding.logo;
    }
  }

  function setupContact() {
    const email = siteConfig.contact && siteConfig.contact.email;
    const link = document.getElementById("contact-email");
    if (link && email) {
      link.textContent = email;
      link.href = "mailto:" + email;
    }
  }

  function setupLanguageSwitch() {
    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.addEventListener("click", () => setLanguage(btn.getAttribute("data-lang")));
    });
  }

  function detectInitialLanguage() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && translations[stored]) return stored;
    const browserLang = (navigator.language || "").slice(0, 2);
    if (translations[browserLang]) return browserLang;
    return siteConfig.default_language || "ro";
  }

  async function init() {
    [siteConfig, translations] = await Promise.all([
      fetchYaml("config/site.yaml"),
      fetchYaml("config/translations.yaml"),
    ]);

    await Promise.all([loadTeam(), loadNews()]);

    setupBranding();
    setupContact();
    setupLanguageSwitch();
    currentLang = detectInitialLanguage();
    applyTranslations();
    loadResearch();
  }

  document.addEventListener("DOMContentLoaded", () => {
    init().catch((err) => {
      console.error("Failed to initialize AAIS site:", err);
    });
  });
})();
