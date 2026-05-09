Anime Reel Data
================

This repository contains tools, data, and a small browser viewer for a 3D embedding space built from anime metadata and vector embeddings.

Quick links
- Project files: [README.md](README.md)
- Documentation: [documentation.md](documentation.md)
- Browser viewer: embedding-space/index.html

Contents
- `anilist_seasonal_20260508.csv` — raw metadata CSV (source dataset).
- `output.json` — intermediate metadata JSON used as input for building the visualization data.
- `embeddings.npy` — NumPy array of vector embeddings aligned with `output.json`.
- `embedding-space/` — static browser assets that render the 3D space.
- `scripts/build_space_data.py` — script that projects embeddings and builds `embedding-space/data/space-data.json`.
- `cleaning.py` — data cleaning helper(s) used during preprocessing.

Quickstart

1. Install Python dependencies:

```bash
pip install -r requirements.txt
```

2. Build the browser-ready space data (reads `output.json` and `embeddings.npy`):

```bash
python scripts/build_space_data.py \
  --input-json output.json \
  --embeddings embeddings.npy \
  --output embedding-space/data/space-data.json
```

The script will run a 3D projection (UMAP by default if available, otherwise PCA), compute top-k neighbors for each item, scale coordinates into a viewable range, and write a JSON payload consumed by the browser viewer.

3. Serve the `embedding-space` directory locally and open the viewer in a browser:

```bash
cd embedding-space
python -m http.server 8000
# Then open http://localhost:8000 in a browser
```

Project structure and responsibilities

- `scripts/build_space_data.py` — Core build step; takes metadata and embeddings and outputs `space-data.json` (see `documentation.md` for schema).
- `embedding-space/` — Contains a small JavaScript viewer (static files). The data file expected by the viewer is `embedding-space/data/space-data.json`.
- `cleaning.py` — Utilities for preparing and sanitizing metadata before creating `output.json`.

Notes and troubleshooting
- If UMAP import fails, the build script falls back to PCA. To use UMAP install the `umap-learn` package in your environment.
- Ensure the row count in `output.json` matches the first dimension of `embeddings.npy`. The build script validates this and will raise an error if mismatched.
- Large embedding matrices may require more memory; consider running builds on a machine with sufficient RAM.

Development
- Linting and tests: none included by default — add as needed.
- To modify the viewer, edit files in `embedding-space/` (HTML, CSS, JS). The viewer reads `embedding-space/data/space-data.json` at runtime.

Contributing
- Open an issue or create a pull request. Keep changes focused and add tests where appropriate.

License
- No license is included. Add a LICENSE file if you intend to make the project public under a specific license.
