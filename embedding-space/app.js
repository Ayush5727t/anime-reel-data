import { loadSpaceData } from "./js/data.js";
import { createSearchEngine } from "./js/search.js";
import { createSpaceScene } from "./js/scene.js";
import { renderResults, renderSelection } from "./js/ui.js";

function asRange(count) {
  return Array.from({ length: count }, (_, index) => index);
}

function debounce(fn, delay = 120) {
  let timer = null;
  return (...args) => {
    if (timer) window.clearTimeout(timer);
    timer = window.setTimeout(() => fn(...args), delay);
  };
}

async function main() {
  window.__spaceBooted = true;
  const searchInput = document.getElementById("searchInput");
  const clearSearch = document.getElementById("clearSearch");
  const resultsList = document.getElementById("resultsList");
  const detailsRoot = document.getElementById("detailsRoot");
  const statsText = document.getElementById("statsText");
  const tooltip = document.getElementById("tooltip");
  const canvas = document.getElementById("spaceCanvas");

  const dataset = await loadSpaceData("./data/space-data.json");
  const items = dataset.items;
  const searchEngine = createSearchEngine(items);
  const projectionMethod = dataset.meta?.projection?.method || "unknown";

  const state = {
    query: "",
    matches: [],
    filterActive: false,
    matchedSet: null,
    hoveredIndex: -1,
    selectedIndex: -1,
    neighborSet: null,
  };

  const scene = createSpaceScene({
    canvas,
    positions: dataset.positions,
    baseColors: dataset.baseColors,
    onHover(nextIndex) {
      if (state.hoveredIndex === nextIndex) return;
      state.hoveredIndex = nextIndex;
      
      if (nextIndex >= 0) {
        const item = items[nextIndex];
        const title = item.title || "Unknown Title";
        const genresText = Array.isArray(item.genres) && item.genres.length > 0 
            ? item.genres.join(", ") 
            : "";
            
        tooltip.innerHTML = `<h4>${title}</h4>${genresText ? `<p>${genresText}</p>` : ''}`;
        tooltip.classList.remove("hidden");
      } else {
        tooltip.classList.add("hidden");
      }
      
      syncVisualState();
    },
    onMouseMove(x, y) {
      if (!tooltip.classList.contains("hidden")) {
        const canvasRect = canvas.getBoundingClientRect();
        if (x >= canvasRect.left && x <= canvasRect.right && y >= canvasRect.top && y <= canvasRect.bottom) {
          tooltip.style.left = `${x}px`;
          tooltip.style.top = `${y}px`;
        } else {
          tooltip.classList.add("hidden");
        }
      }
    },
    onSelect(index) {
      if (index < 0) return;
      selectIndex(index, true);
    },
  });

  function updateStats() {
    const total = items.length;
    const visibleCount = state.filterActive
      ? (state.matchedSet ? state.matchedSet.size : 0)
      : total;
    statsText.textContent = `Points ${total} | Visible set ${visibleCount} | Projection ${projectionMethod.toUpperCase()}`;
  }

  function syncVisualState() {
    scene.updateVisualState({
      filterActive: state.filterActive,
      matched: state.matchedSet,
      neighbors: state.neighborSet,
      selectedIndex: state.selectedIndex,
      hoveredIndex: state.hoveredIndex,
    });
    updateStats();
  }

  function selectIndex(index, focus = false) {
    if (!Number.isInteger(index) || index < 0 || index >= items.length) return;
    state.selectedIndex = index;
    const item = items[index];
    const neighborSet = new Set();
    for (const neighbor of item._neighborRefs || []) {
      neighborSet.add(neighbor.index);
    }
    state.neighborSet = neighborSet;

    renderSelection(detailsRoot, item, (neighborIndex) => selectIndex(neighborIndex, true));
    renderResults(resultsList, state.matches.slice(0, 20), items, (resultIndex) => selectIndex(resultIndex, true), index);

    if (focus) {
      const focusGroup = [index, ...neighborSet].slice(0, 16);
      scene.focusIndices(focusGroup, false);
    }
    syncVisualState();
  }

  function applySearch(nextQuery) {
    state.query = nextQuery;
    const trimmed = nextQuery.trim();

    if (!trimmed) {
      state.filterActive = false;
      state.matches = asRange(Math.min(25, items.length)).map((refIndex) => ({ refIndex }));
      state.matchedSet = null;
      renderResults(resultsList, state.matches.slice(0, 20), items, (index) => selectIndex(index, true), state.selectedIndex);
      scene.focusIndices(asRange(items.length), false);
      syncVisualState();
      return;
    }

    const matches = searchEngine.query(trimmed, 140);
    state.matches = matches;
    state.filterActive = true;
    state.matchedSet = new Set(matches.map((match) => match.refIndex));
    renderResults(resultsList, matches.slice(0, 20), items, (index) => selectIndex(index, true), state.selectedIndex);

    const indicesToFocus = matches.slice(0, 60).map((match) => match.refIndex);
    if (indicesToFocus.length) {
      scene.focusIndices(indicesToFocus, false);
    }
    syncVisualState();
  }

  const debouncedSearch = debounce(applySearch, 130);
  searchInput.addEventListener("input", (event) => debouncedSearch(event.target.value || ""));
  clearSearch.addEventListener("click", () => {
    searchInput.value = "";
    applySearch("");
  });

  renderSelection(detailsRoot, null, () => {});
  state.matches = asRange(Math.min(25, items.length)).map((refIndex) => ({ refIndex }));
  renderResults(resultsList, state.matches.slice(0, 20), items, (index) => selectIndex(index, true), -1);
  scene.focusIndices(asRange(items.length), true);
  syncVisualState();
}

main().catch((error) => {
  console.error(error);
  const statsText = document.getElementById("statsText");
  if (statsText) {
    statsText.textContent = `Failed to initialize: ${error.message}`;
  }
});
