# Project Documentation

This document expands on the project purpose, dataflow, and the JSON schema produced for the browser viewer.

1) Purpose
---------------
The repository builds a browser-ready 3D embedding space that visualizes anime metadata items positioned from high-dimensional embeddings. The viewer includes neighbor links computed from embedding cosine similarity.

2) Dataflow
---------------
- Source CSV / metadata: `anilist_seasonal_20260508.csv` (or any metadata source converted to `output.json`).
- Preprocessing: run cleaning and conversion steps (see `cleaning.py`) to produce `output.json` — an array of metadata objects aligned with the embeddings.
- Embeddings: `embeddings.npy` should be a 2D NumPy array where row `i` corresponds to metadata item `i` in `output.json`.
- Build: `scripts/build_space_data.py` reads `output.json` and `embeddings.npy`, projects vectors to 3D (UMAP or PCA), computes top-k neighbors, scales coordinates, and writes `embedding-space/data/space-data.json`.

3) `space-data.json` schema
---------------
Top-level object:

- `meta` (object): metadata about the payload
  - `item_count` (int): number of items
  - `embedding_dim` (int): original embedding dimension
  - `generated_at_utc` (string, ISO-8601): generation timestamp
  - `projection` (object): details about projection algorithm and parameters (e.g., method, n_neighbors, min_dist, random_state, explained_variance_ratio)
  - `neighbors_k` (int): the top-k neighbors that were computed per item
  - `bounds` (object): scaled coordinate bounds with `min` and `max` arrays for x,y,z

- `items` (array): list of item objects with the following fields per item:
  - `id` (string): item identifier (from `anime_id` or `id` in source metadata)
  - `x`, `y`, `z` (number): 3D coordinates after projection and scaling
  - `title` (string): display title
  - `english_title` (string)
  - `japanese_title` (string)
  - `user_preferred_title` (string)
  - `synopsis` (string)
  - `url` / `site_url` (string): reference URL
  - `genres` (array[string])
  - `source` (string)
  - `status` (string)
  - `type` (string): media type (e.g., TV, movie)
  - `season` (string)
  - `season_year` (number or null)
  - `episodes` (number or null)
  - `duration` (string or null)
  - `mean_score` (number or null)
  - `popularity` (number or null)
  - `studios` (array[string])
  - `neighbors` (array[object]): list of neighbor objects, each with:
    - `id` (string): neighbor item id
    - `score` (number): similarity score (cosine)

Example (abridged) item:

```
{
  "id": "12345",
  "x": 12.34,
  "y": -5.67,
  "z": 0.12,
  "title": "Example Anime",
  "english_title": "Example Anime",
  "synopsis": "Short synopsis...",
  "genres": ["Action", "Adventure"],
  "neighbors": [{"id": "67890", "score": 0.92}, {"id": "54321", "score": 0.88}]
}
```

4) Reproducing the build
---------------
1. Make sure `output.json` and `embeddings.npy` are present and aligned.
2. Install the dependencies in `requirements.txt`.
3. Run `scripts/build_space_data.py`. Example:

```bash
python scripts/build_space_data.py --input-json output.json --embeddings embeddings.npy --output embedding-space/data/space-data.json
```

Optional flags:
- `--neighbors-k`: number of neighbors computed per item (default 12).
- `--projection`: `umap` or `pca` (default `umap` if UMAP is importable).

5) Viewer
---------------
Open `embedding-space/index.html` in a browser (or serve the `embedding-space` directory and visit it via `http://localhost:8000`). The viewer expects `embedding-space/data/space-data.json` in the relative `data/` path.

6) Extending or customizing
---------------
- To change projection parameters, call `scripts/build_space_data.py` with `--umap-neighbors`, `--umap-min-dist`, or `--projection`.
- To change neighbor computation, modify `compute_neighbors` inside `scripts/build_space_data.py`.
- To add more metadata fields to the viewer, update `scripts/build_space_data.py` to copy the desired source fields into the output item objects, and then update the viewer JavaScript to surface those fields.

7) Troubleshooting and tips
---------------
- Mismatched dimensions: ensure `len(output.json)` == `embeddings.npy.shape[0]`.
- UMAP memory usage can be high for large datasets; use PCA for a lightweight projection.

8) Contact and next steps
---------------
If you'd like, I can:
- Run the build with your current `output.json` and `embeddings.npy` locally (requires your environment).
- Add a small example dataset and a minimal automated build script.
