function safeText(value, fallback = "Unknown") {
  const out = String(value ?? "").trim();
  return out || fallback;
}

function valueOrDash(value) {
  if (value === null || value === undefined) return "—";
  const out = String(value).trim();
  return out || "—";
}

function clearNode(node) {
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

export function renderResults(root, matches, items, onSelect, activeIndex = -1) {
  clearNode(root);
  if (!matches.length) {
    const empty = document.createElement("li");
    empty.className = "empty-state";
    empty.textContent = "No matches yet. Try anime titles, genres, or keywords.";
    root.appendChild(empty);
    return;
  }

  for (const match of matches) {
    const index = match.refIndex;
    const item = items[index];
    const li = document.createElement("li");
    const button = document.createElement("button");
    if (index === activeIndex) {
      button.style.borderColor = "rgba(118, 217, 255, 0.88)";
      button.style.background = "rgba(21, 40, 68, 0.86)";
    }
    button.type = "button";
    button.addEventListener("click", () => onSelect(index));
    const genres = Array.isArray(item.genres) && item.genres.length ? item.genres.slice(0, 3).join(", ") : "No genres";
    const status = safeText(item.status, "Unknown status");
    const season = [item.season, item.season_year].filter(Boolean).join(" ");
    const metaParts = [genres, status];
    if (season) metaParts.push(season);

    button.innerHTML =
      `<strong>${safeText(item.english_title || item.title)}</strong> ` +
      `<span class="result-meta">${metaParts.join(" • ")}</span>`;
    li.appendChild(button);
    root.appendChild(li);
  }
}

export function renderSelection(root, item, onNeighborSelect) {
  clearNode(root);
  if (!item) {
    root.className = "details-empty";
    root.textContent = "Select a point to inspect metadata.";
    return;
  }

  root.className = "";
  const title = document.createElement("h3");
  title.className = "detail-title";
  title.textContent = safeText(item.english_title || item.title);
  root.appendChild(title);

  const titleMeta = document.createElement("p");
  titleMeta.className = "detail-row";
  titleMeta.textContent = `Japanese: ${valueOrDash(item.japanese_title)}`;
  root.appendChild(titleMeta);

  const infoRow = document.createElement("p");
  infoRow.className = "detail-row";
  const seasonText = [valueOrDash(item.season), valueOrDash(item.season_year)].filter((v) => v !== "—").join(" ");
  infoRow.textContent =
    `Type: ${valueOrDash(item.type)} | Status: ${valueOrDash(item.status)} | Season: ${seasonText || "—"}`;
  root.appendChild(infoRow);

  const statsRow = document.createElement("p");
  statsRow.className = "detail-row";
  statsRow.textContent =
    `Episodes: ${valueOrDash(item.episodes)} | Duration: ${valueOrDash(item.duration)} min | Score: ${valueOrDash(item.mean_score)}`;
  root.appendChild(statsRow);

  const studios = Array.isArray(item.studios) ? item.studios.filter(Boolean) : [];
  const studiosRow = document.createElement("p");
  studiosRow.className = "detail-row";
  studiosRow.textContent = `Studios: ${studios.length ? studios.join(", ") : "—"}`;
  root.appendChild(studiosRow);

  const synopsis = document.createElement("p");
  synopsis.className = "detail-caption";
  synopsis.innerHTML = item.synopsis || "No synopsis available.";
  root.appendChild(synopsis);

  const tags = document.createElement("div");
  tags.className = "detail-tags";
  const genreList = Array.isArray(item.genres) ? item.genres : [];
  if (genreList.length) {
    genreList.slice(0, 12).forEach((tag) => {
      const chip = document.createElement("span");
      chip.textContent = tag;
      tags.appendChild(chip);
    });
  } else {
    const chip = document.createElement("span");
    chip.textContent = "none";
    tags.appendChild(chip);
  }
  root.appendChild(tags);

  const linkRow = document.createElement("p");
  linkRow.className = "detail-row";
  if (item.url) {
    const link = document.createElement("a");
    link.href = item.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Open link";
    linkRow.appendChild(link);
    root.appendChild(linkRow);
  }

  const neighborsHeading = document.createElement("p");
  neighborsHeading.className = "detail-row";
  neighborsHeading.textContent = "Nearest neighbors";
  root.appendChild(neighborsHeading);

  const neighborsList = document.createElement("ul");
  neighborsList.className = "neighbor-list";
  const neighbors = Array.isArray(item._neighborRefs) ? item._neighborRefs : [];
  if (!neighbors.length) {
    const li = document.createElement("li");
    li.className = "empty-state";
    li.textContent = "No neighbors available for this point.";
    neighborsList.appendChild(li);
  } else {
    neighbors.slice(0, 10).forEach((neighbor) => {
      const li = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.addEventListener("click", () => onNeighborSelect(neighbor.index));
      button.textContent = `Similarity ${(neighbor.score * 100).toFixed(1)}%`;
      li.appendChild(button);
      neighborsList.appendChild(li);
    });
  }
  root.appendChild(neighborsList);
}
