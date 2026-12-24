// Both pages read the same publication metadata. Set "featured" to a positive
// rank in publications.json to choose and order the home-page shortlist.
(function () {
  "use strict";

  const scholarUrl = "https://scholar.google.com/citations?user=ndMi_z8AAAAJ";
  const groups = {
    Preprint: "preprint-container",
    Conference: "conference-container",
    Journal: "journal-container"
  };

  function yearOf(pub) {
    const match = pub.venue.match(/20\d{2}/);
    return match ? Number(match[0]) : 0;
  }

  function normalize(text) {
    return String(text || "").toLowerCase().trim();
  }

  function linkLabel(type, url) {
    const host = url.hostname.toLowerCase();
    if (host === "arxiv.org" || host.endsWith(".arxiv.org")) {
      return url.pathname.startsWith("/pdf/") ? "arXiv PDF" : "arXiv";
    }
    if (host === "openreview.net") {
      return url.pathname === "/pdf" ? "OpenReview PDF" : "OpenReview";
    }
    if (host === "doi.org") return "DOI";
    if (host === "proceedings.mlr.press") return /\.pdf$/i.test(url.pathname) ? "PMLR PDF" : "PMLR";
    if (host === "ieeexplore.ieee.org") return "IEEE Xplore";
    if (host === "dl.acm.org") return "ACM Digital Library";
    if (host === "github.com") return "Code";
    if (type.toLowerCase() === "pdf") return /\.pdf$/i.test(url.pathname) ? "PDF" : "Paper";
    if (type.toLowerCase() === "doi") return "DOI";
    return type.charAt(0).toUpperCase() + type.slice(1);
  }

  function createPublication(pub, featured) {
    const item = document.createElement("article");
    item.className = "publication-item";

    // Featured publications are under an h2. Full publications are grouped under h3 headings.
    const title = document.createElement(featured ? "h3" : "h4");
    title.className = "pub-title";
    title.textContent = pub.title;
    item.append(title);

    const authors = document.createElement("div");
    authors.className = "pub-authors";
    authors.textContent = pub.authors.join(", ");
    item.append(authors);

    const venue = document.createElement("div");
    venue.className = "pub-venue";
    const venueText = document.createElement("em");
    venueText.textContent = pub.venue;
    venue.append(venueText);
    if (pub.award) {
      const award = document.createElement("span");
      award.className = "pub-award";
      award.textContent = /^oral$/i.test(pub.award) ? "Oral Presentation" : pub.award;
      venue.append(award);
    }
    item.append(venue);

    const links = document.createElement("div");
    links.className = "pub-links";
    for (const [type, raw] of Object.entries(pub.links || {})) {
      if (typeof raw !== "string" || !raw.trim() || raw === "#") continue;
      let url;
      try {
        url = new URL(raw);
      } catch {
        continue;
      }
      if (!["http:", "https:"].includes(url.protocol)) continue;
      const a = document.createElement("a");
      const label = linkLabel(type, url);
      a.href = url.href;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = label;
      a.setAttribute("aria-label", label + ": " + pub.title + " (opens in a new tab)");
      links.append(a);
    }
    if (!links.children.length) {
      const unavailable = document.createElement("span");
      unavailable.className = "pub-unavailable";
      unavailable.textContent = "Link not yet available";
      links.append(unavailable);
    }
    item.append(links);
    return item;
  }

  function renderFeatured(pubs, container) {
    const status = document.getElementById("featured-status");
    const selected = pubs.filter(pub => Number(pub.featured) > 0)
      .sort((a, b) => Number(a.featured) - Number(b.featured)).slice(0, 8);
    container.replaceChildren(...selected.map(pub => createPublication(pub, true)));
    container.setAttribute("aria-busy", "false");
    if (selected.length) {
      status.hidden = true;
    } else {
      showFallback(status, "No selected publications are configured. ", true);
    }
  }

  function initPublicationFilters(pubs, sections) {
    const search = document.getElementById("pub-search");
    const year = document.getElementById("pub-year");
    const type = document.getElementById("pub-type");
    const clear = document.getElementById("pub-clear");
    const status = document.getElementById("publication-status");
    const filters = document.getElementById("publication-filters");
    for (const y of [...new Set(pubs.map(yearOf).filter(Boolean))].sort((a, b) => b - a)) {
      const option = document.createElement("option");
      option.value = String(y);
      option.textContent = String(y);
      year.append(option);
    }

    function render() {
      const terms = normalize(search.value).split(/\s+/).filter(Boolean);
      const matched = pubs.filter(pub => {
        const haystack = normalize([pub.title, pub.authors.join(" "), pub.venue, pub.topic, pub.award].join(" "));
        return (!year.value || String(yearOf(pub)) === year.value)
          && (!type.value || pub.topic === type.value)
          && terms.every(term => haystack.includes(term));
      });
      for (const [kind, id] of Object.entries(groups)) {
        const container = document.getElementById(id);
        const papers = matched.filter(pub => pub.topic === kind);
        container.replaceChildren(...papers.map(pub => createPublication(pub, false)));
        container.closest(".pub-group").hidden = papers.length === 0;
      }
      status.textContent = matched.length
        ? "Showing " + matched.length + " of " + pubs.length + " publications."
        : "No publications match these filters. Try clearing the filters.";
    }

    search.addEventListener("input", render);
    year.addEventListener("change", render);
    type.addEventListener("change", render);
    clear.addEventListener("click", () => {
      search.value = ""; year.value = ""; type.value = "";
      render();
      search.focus();
    });
    render();
    sections.setAttribute("aria-busy", "false");
    sections.hidden = false;
    filters.hidden = false;
  }

  function showFallback(status, prefix, featured) {
    status.replaceChildren(document.createTextNode(prefix));
    const a = document.createElement("a");
    a.href = featured ? "publications.html" : "publications.json";
    a.textContent = featured ? "Browse all publications" : "View publication data";
    const scholar = document.createElement("a");
    scholar.href = scholarUrl;
    scholar.textContent = "Google Scholar";
    status.append(a, document.createTextNode(" or visit "), scholar, document.createTextNode("."));
    status.hidden = false;
  }

  function initNews() {
    const list = document.getElementById("auto-news-list");
    if (!list) return;
    const items = Array.from(list.children);
    if (items.length <= 3) return;
    const details = document.createElement("details");
    details.className = "news-details";
    const summary = document.createElement("summary");
    summary.textContent = "Show " + (items.length - 3) + " more news items";
    const hiddenList = document.createElement("ul");
    hiddenList.className = "news-list";
    for (const item of items.slice(3)) hiddenList.append(item);
    details.append(summary, hiddenList);
    list.after(details);
  }

  async function init() {
    initNews();
    const featured = document.getElementById("featured-container");
    const sections = document.getElementById("publications-sections");
    if (!featured && !sections) return;
    if (featured) featured.setAttribute("aria-busy", "true");
    if (sections) sections.setAttribute("aria-busy", "true");
    try {
      const response = await fetch("publications.json", {cache: "no-cache"});
      if (!response.ok) throw new Error("Publication data could not be loaded");
      const data = await response.json();
      if (!Array.isArray(data.publications)) throw new Error("Invalid publication data");
      const pubs = data.publications.slice().sort((a, b) => yearOf(b) - yearOf(a));
      if (featured) renderFeatured(pubs, featured);
      if (sections) initPublicationFilters(pubs, sections);
    } catch (error) {
      console.error("Unable to load publications:", error);
      if (featured) {
        featured.setAttribute("aria-busy", "false");
        showFallback(document.getElementById("featured-status"), "Selected publications could not be loaded. ", true);
      }
      if (sections) {
        sections.setAttribute("aria-busy", "false");
        showFallback(document.getElementById("publication-status"), "The publication list could not be loaded. ", false);
      }
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
