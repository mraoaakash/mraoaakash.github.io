const publicationsList = document.getElementById("pubList");
const publicationsTags = document.getElementById("pubTags");
const publicationsSearchInput = document.getElementById("pubSearchInput");
const publicationsResetButton = document.getElementById("pubResetBtn");
const publicationsCount = document.getElementById("pubCount");
const citationNodes = new Map();

const OPENALEX_WORKS_URL = "https://api.openalex.org/works";
const OPENALEX_DOI_BATCH_SIZE = 50;

const publicationsState = {
  items: [],
  tags: [],
  activeTag: "all",
  query: ""
};

const toPlainText = (value) => {
  if (!value) {
    return "";
  }

  const parser = document.createElement("div");
  parser.innerHTML = String(value);
  return parser.textContent ? parser.textContent.trim() : "";
};

const isUsableLink = (link) => {
  if (!link || typeof link !== "string") {
    return false;
  }

  const trimmed = link.trim();
  return trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("mailto:");
};

const normalizeDoi = (value) => {
  if (!value || typeof value !== "string") {
    return "";
  }

  const trimmed = value.trim();
  const doi = trimmed
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, "")
    .replace(/^doi:/i, "")
    .trim();

  return doi ? doi.toLowerCase() : "";
};

const getDoiFromLink = (link) => {
  if (!link || typeof link !== "string") {
    return "";
  }

  const trimmed = link.trim();
  if (/^https?:\/\/(dx\.)?doi\.org\//i.test(trimmed) || /^doi:/i.test(trimmed)) {
    return normalizeDoi(trimmed);
  }

  return "";
};

const getPublicationDoi = (publication) => {
  const primaryDoi = getDoiFromLink(publication.link);
  if (primaryDoi) {
    return primaryDoi;
  }

  if (!Array.isArray(publication.buttons)) {
    return "";
  }

  const doiButton = publication.buttons.find((button) => button && getDoiFromLink(button.link));
  return doiButton ? getDoiFromLink(doiButton.link) : "";
};

const getPublicationButtons = (publication) => {
  const links = (publication.buttons ?? []).filter((button) => button && isUsableLink(button.link));
  const primary = isUsableLink(publication.link)
    ? publication.link
    : links.find(({ title }) => /^publisher(?: link)?$/i.test(title))?.link;
  const readTitle = publication.tags?.includes("preprint") ? "Read preprint" : "Read paper";
  const order = ["PDF", "CODE", "DATA"];
  const rank = (title) => {
    const index = order.indexOf((title ?? "").toUpperCase());
    return index === -1 ? order.length : index;
  };
  const resources = links.filter(({ link }) => link !== primary)
    .sort((left, right) => rank(left.title) - rank(right.title));
  return primary ? [{ title: readTitle, link: primary, primary: true }, ...resources] : resources;
};

const sortByPublicationDate = (left, right) =>
  (right.publication_date ?? "").localeCompare(left.publication_date ?? "");

const getFilteredPublications = () => {
  const terms = publicationsState.query.toLowerCase().split(/\s+/).filter(Boolean);
  return publicationsState.items.filter((publication) => {
    if (publicationsState.activeTag !== "all" && !publication.tags?.includes(publicationsState.activeTag)) {
      return false;
    }

    const searchableContent = [publication.title, toPlainText(publication.content), publication.publisher,
      publication.publication_date].join(" ").toLowerCase();
    return terms.every((term) => searchableContent.includes(term));
  }).sort(sortByPublicationDate);
};

const formatPublicationDate = (date = "") => {
  if (!/^\d{4}-\d{2}(?:-\d{2})?$/.test(date)) return date;
  const [year, month] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en", { month: "short", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(year, month - 1, 1)));
};

const setExternalLink = (anchor, url) => {
  anchor.href = url;
  anchor.target = "_blank";
  anchor.rel = "noopener noreferrer";
};

const renderSelectedPapers = () => {
  const grid = document.getElementById("pubFeaturedGrid");
  const featured = publicationsState.items.filter((item) => item.featured_image && isUsableLink(item.link))
    .sort(sortByPublicationDate);
  if (!featured.length) return;

  featured.forEach((publication) => {
    const card = document.createElement("a");
    card.className = "pub-featured-card";
    setExternalLink(card, publication.link);
    const details = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = publication.title;
    const venue = document.createElement("p");
    venue.textContent = [publication.publisher, publication.publication_date?.slice(0, 4)].filter(Boolean).join(" · ");
    details.append(title, venue);

    const image = document.createElement("img");
    image.src = window.resolveSiteUrl(publication.featured_image);
    image.alt = "";
    card.append(details, image);
    grid.appendChild(card);
  });
  document.getElementById("pubFeatured").hidden = false;
};

const createAuthors = (publication) => {
  const authors = document.createElement("p");
  authors.className = "pub-item-authors";
  const name = /\b(Aakash (?:Madhav |M\. )?Rao)\b/gi;
  toPlainText(publication.content).split(name).forEach((part, index) => {
    if (index % 2 === 0) {
      authors.append(part);
      return;
    }
    const emphasized = document.createElement("strong");
    emphasized.textContent = part;
    authors.append(emphasized);
  });
  return authors;
};

const renderCitationCounts = () => {
  citationNodes.forEach((node, publication) => {
    const manual = Number.isInteger(publication.citation_count) ? publication.citation_count : 0;
    const openAlex = publication.openAlexCitationCount ?? 0;
    const count = Math.max(manual, openAlex);
    node.hidden = count <= 0;
    if (node.hidden) return;

    const sourceLabel = openAlex >= manual ? "OpenAlex" : "the site's manual count";
    node.title = `Citation count from ${sourceLabel}`;
    const value = document.createElement("strong");
    value.textContent = count.toLocaleString();
    const source = document.createElement("span");
    source.className = "pub-citation-source";
    source.textContent = ` from ${sourceLabel}`;
    node.replaceChildren("Cited by ", value, source);
  });
};

const createPublicationItem = (publication) => {
  const item = document.createElement("li");
  item.className = "pub-item";

  const title = document.createElement("h4");
  title.className = "pub-item-title";
  title.textContent = publication.title || "Untitled publication";

  const publisher = document.createElement("p");
  publisher.className = "pub-item-publisher";
  publisher.textContent = [publication.publisher, formatPublicationDate(publication.publication_date)]
    .filter(Boolean).join(" · ");

  const citation = document.createElement("span");
  citation.className = "pub-citation-count";
  citation.hidden = true;
  citationNodes.set(publication, citation);
  publisher.append(" ", citation);

  item.append(title, createAuthors(publication), publisher);

  const links = getPublicationButtons(publication);
  if (links.length) {
    const actions = document.createElement("div");
    actions.className = "pub-item-links";
    links.forEach(({ title, link, primary }) => {
      const action = document.createElement("a");
      action.className = primary ? "pub-link-btn pub-link-primary" : "pub-link-btn";
      setExternalLink(action, link);
      action.textContent = title || "Link";
      actions.appendChild(action);
    });
    item.appendChild(actions);
  }
  return item;
};

const renderPublicationList = () => {
  const publications = getFilteredPublications();
  const filtered = publicationsState.query.trim() || publicationsState.activeTag !== "all";
  const count = publications.length;
  publicationsCount.textContent = filtered
    ? `${count} of ${publicationsState.items.length} publications`
    : `${count} publication${count === 1 ? "" : "s"}`;
  publicationsResetButton.disabled = !filtered;
  citationNodes.clear();
  publicationsList.replaceChildren();

  if (!count) {
    const empty = document.createElement("p");
    empty.className = "pub-empty";
    empty.textContent = filtered ? "No publications match your search." : "No publications to show.";
    publicationsList.appendChild(empty);
    return;
  }

  const years = new Map();
  publications.forEach((publication) => {
    const year = publication.publication_date?.slice(0, 4) || "Undated";
    if (!years.has(year)) {
      const section = document.createElement("section");
      section.className = "pub-year-group";
      const heading = document.createElement("h3");
      heading.className = "pub-year";
      heading.textContent = year;
      const list = document.createElement("ul");
      list.className = "pub-list";
      section.append(heading, list);
      publicationsList.appendChild(section);
      years.set(year, list);
    }
    years.get(year).appendChild(createPublicationItem(publication));
  });
  renderCitationCounts();
};

const fetchOpenAlexCitationCounts = async () => {
  const dois = Array.from(
    new Set(publicationsState.items.map(getPublicationDoi).filter(Boolean))
  );

  if (dois.length === 0) {
    return;
  }

  const citationCountsByDoi = new Map();

  for (let index = 0; index < dois.length; index += OPENALEX_DOI_BATCH_SIZE) {
    const doiBatch = dois.slice(index, index + OPENALEX_DOI_BATCH_SIZE);
    const params = new URLSearchParams({
      filter: `doi:${doiBatch.join("|")}`,
      select: "doi,cited_by_count",
      per_page: String(doiBatch.length)
    });

    const response = await fetch(`${OPENALEX_WORKS_URL}?${params.toString()}`, {
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error("Failed to fetch OpenAlex citation counts.");
    }

    const payload = await response.json();
    if (Array.isArray(payload.results)) {
      payload.results.forEach((work) => {
        const doi = normalizeDoi(work?.doi);
        const citationCount = Number(work?.cited_by_count);
        if (doi && Number.isInteger(citationCount) && citationCount >= 0) {
          citationCountsByDoi.set(doi, citationCount);
        }
      });
    }
  }

  publicationsState.items.forEach((publication) => {
    const doi = getPublicationDoi(publication);
    if (doi && citationCountsByDoi.has(doi)) {
      publication.openAlexCitationCount = citationCountsByDoi.get(doi);
    }
  });
};

const selectTag = (tag) => {
  publicationsState.activeTag = tag;
  publicationsTags.querySelectorAll("button").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.tag === tag));
  });
  renderPublicationList();
};

const renderTagFilters = () => {
  const tags = [{ id: "all", title: "All" }, ...publicationsState.tags];
  tags.forEach(({ id, title }) => {
    const button = document.createElement("button");
    button.className = "pub-tag-btn";
    button.type = "button";
    button.dataset.tag = id;
    button.textContent = title;
    button.setAttribute("aria-pressed", String(id === publicationsState.activeTag));
    button.addEventListener("click", () => selectTag(id));
    publicationsTags.appendChild(button);
  });
};

const attachSearchHandlers = () => {
  publicationsSearchInput.addEventListener("input", () => {
    publicationsState.query = publicationsSearchInput.value;
    renderPublicationList();
  });

  publicationsResetButton.addEventListener("click", () => {
    publicationsState.query = "";
    publicationsSearchInput.value = "";
    selectTag("all");
    publicationsSearchInput.focus();
  });
};

const initializePublicationsPage = async () => {
  if (!publicationsList) {
    return;
  }

  try {
    const [itemsResponse, tagsResponse] = await Promise.all([
      fetch(window.resolveSiteUrl("content/publications.json"), { cache: "no-store" }),
      fetch(window.resolveSiteUrl("content/publications_tags.json"), { cache: "no-store" })
    ]);

    if (!itemsResponse.ok || !tagsResponse.ok) {
      throw new Error("Failed to fetch publication data.");
    }

    const [items, tags] = await Promise.all([itemsResponse.json(), tagsResponse.json()]);
    publicationsState.items = Array.isArray(items) ? items : [];
    publicationsState.tags = Array.isArray(tags)
      ? tags.filter((tag) => tag.name !== "key_publications" && publicationsState.items.some((item) => item.tags?.includes(tag.name)))
        .map((tag) => ({ id: tag.name, title: tag.title || tag.name }))
      : [];

    renderSelectedPapers();
    renderTagFilters();
    renderPublicationList();
    attachSearchHandlers();

    fetchOpenAlexCitationCounts()
      .then(renderCitationCounts)
      .catch(() => {
        // Citation counts are optional; keep the publication list visible if OpenAlex is unavailable.
      });
  } catch {
    publicationsCount.textContent = "Unable to load publications right now.";
  }
};

initializePublicationsPage();
