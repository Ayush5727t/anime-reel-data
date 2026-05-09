function norm(value) {
  return String(value ?? "").toLowerCase().trim();
}

function tokenize(query) {
  return norm(query)
    .split(/\s+/)
    .filter(Boolean);
}

function buildSearchBlob(item) {
  const title = norm(item.title);
  const englishTitle = norm(item.english_title);
  const japaneseTitle = norm(item.japanese_title);
  const preferredTitle = norm(item.user_preferred_title);
  const synopsis = norm(item.synopsis);
  const genres = Array.isArray(item.genres) ? item.genres.map(norm).join(" ") : "";
  const studios = Array.isArray(item.studios) ? item.studios.map(norm).join(" ") : "";
  const status = norm(item.status);
  const season = `${norm(item.season)} ${norm(item.season_year)}`.trim();
  return { title, englishTitle, japaneseTitle, preferredTitle, synopsis, genres, studios, status, season };
}

export function createSearchEngine(items) {
  const index = items.map((item, i) => ({ refIndex: i, blob: buildSearchBlob(item) }));

  return {
    query(text, limit = 100) {
      const tokens = tokenize(text);
      if (!tokens.length) return [];

      const scored = [];
      for (const row of index) {
        let score = 0;
        let matched = 0;
        for (const token of tokens) {
          let tokenScore = 0;
          if (row.blob.title.includes(token)) tokenScore = Math.max(tokenScore, 4.0);
          if (row.blob.englishTitle.includes(token)) tokenScore = Math.max(tokenScore, 4.0);
          if (row.blob.preferredTitle.includes(token)) tokenScore = Math.max(tokenScore, 3.9);
          if (row.blob.japaneseTitle.includes(token)) tokenScore = Math.max(tokenScore, 3.4);
          if (row.blob.genres.includes(token)) tokenScore = Math.max(tokenScore, 2.4);
          if (row.blob.studios.includes(token)) tokenScore = Math.max(tokenScore, 2.1);
          if (row.blob.status.includes(token)) tokenScore = Math.max(tokenScore, 1.7);
          if (row.blob.season.includes(token)) tokenScore = Math.max(tokenScore, 1.7);
          if (row.blob.synopsis.includes(token)) tokenScore = Math.max(tokenScore, 1.8);
          if (tokenScore > 0) matched += 1;
          score += tokenScore;
        }
        if (matched > 0) {
          scored.push({ refIndex: row.refIndex, score: score * (matched / tokens.length) });
        }
      }

      scored.sort((a, b) => b.score - a.score);
      return scored.slice(0, limit);
    },
  };
}
