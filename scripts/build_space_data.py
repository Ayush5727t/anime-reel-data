#!/usr/bin/env python
"""Build browser-ready 3D embedding space data."""

from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
from sklearn.decomposition import PCA


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Build space-data.json from vectors and metadata.")
    parser.add_argument("--input-json", default="output.json", help="Metadata JSON file path.")
    parser.add_argument("--embeddings", default="embeddings.npy", help="Embeddings .npy file path.")
    parser.add_argument(
        "--output",
        default="embedding-space/data/space-data.json",
        help="Output JSON file path.",
    )
    parser.add_argument("--neighbors-k", type=int, default=12, help="Top-k nearest neighbors per item.")
    parser.add_argument("--umap-neighbors", type=int, default=30, help="UMAP n_neighbors.")
    parser.add_argument("--umap-min-dist", type=float, default=0.12, help="UMAP min_dist.")
    parser.add_argument("--random-state", type=int, default=42, help="Random seed for UMAP.")
    parser.add_argument(
        "--projection",
        choices=["pca", "umap"],
        default="umap",
        help="3D projection algorithm. Use 'umap' when umap import works in your environment.",
    )
    return parser.parse_args()


def clean_text(value: Any) -> str:
    if value is None:
        return ""
    return str(value).strip()


def clean_hashtags(value: Any) -> list[str]:
    if not isinstance(value, list):
        return []
    tags: list[str] = []
    seen: set[str] = set()
    for raw_tag in value:
        tag = clean_text(raw_tag)
        if not tag:
            continue
        lowered = tag.lower()
        if lowered in seen:
            continue
        seen.add(lowered)
        tags.append(tag)
    return tags


def clean_list(value: Any) -> list[str]:
    if isinstance(value, list):
        return [clean_text(v) for v in value if clean_text(v)]
    if isinstance(value, str):
        parts = [clean_text(v) for v in value.split(";")]
        return [v for v in parts if v]
    return []


def compute_neighbors(embeddings: np.ndarray, k: int) -> tuple[np.ndarray, np.ndarray]:
    n = embeddings.shape[0]
    k = max(1, min(k, n - 1))

    norms = np.linalg.norm(embeddings, axis=1, keepdims=True)
    norms = np.where(norms == 0.0, 1.0, norms)
    normalized = embeddings / norms

    similarity = normalized @ normalized.T
    np.fill_diagonal(similarity, -np.inf)

    candidate_idx = np.argpartition(-similarity, kth=k - 1, axis=1)[:, :k]
    candidate_scores = np.take_along_axis(similarity, candidate_idx, axis=1)
    sort_order = np.argsort(-candidate_scores, axis=1)

    neighbor_idx = np.take_along_axis(candidate_idx, sort_order, axis=1)
    neighbor_scores = np.take_along_axis(candidate_scores, sort_order, axis=1)
    return neighbor_idx, neighbor_scores


def scale_coordinates(coords: np.ndarray) -> tuple[np.ndarray, dict[str, list[float]]]:
    centered = coords - coords.mean(axis=0, keepdims=True)
    max_abs = float(np.max(np.abs(centered))) if centered.size else 1.0
    scale = 100.0 / max_abs if max_abs > 0.0 else 1.0
    scaled = centered * scale

    bounds = {
        "min": [float(v) for v in scaled.min(axis=0)],
        "max": [float(v) for v in scaled.max(axis=0)],
    }
    return scaled, bounds


def project_embeddings(embeddings: np.ndarray, args: argparse.Namespace) -> tuple[np.ndarray, dict[str, Any]]:
    if args.projection == "umap":
        from umap import UMAP  # Lazy import to avoid import-time lockups unless explicitly requested.

        reducer = UMAP(
            n_components=3,
            n_neighbors=args.umap_neighbors,
            min_dist=args.umap_min_dist,
            metric="cosine",
            random_state=args.random_state,
        )
        coords = reducer.fit_transform(embeddings)
        projection_meta = {
            "method": "umap",
            "n_components": 3,
            "n_neighbors": args.umap_neighbors,
            "min_dist": args.umap_min_dist,
            "metric": "cosine",
            "random_state": args.random_state,
        }
        return coords, projection_meta

    pca = PCA(n_components=3, random_state=args.random_state)
    coords = pca.fit_transform(embeddings)
    projection_meta = {
        "method": "pca",
        "n_components": 3,
        "explained_variance_ratio": [float(v) for v in pca.explained_variance_ratio_],
        "random_state": args.random_state,
    }
    return coords, projection_meta


def main() -> None:
    args = parse_args()

    input_json_path = Path(args.input_json)
    embeddings_path = Path(args.embeddings)
    output_path = Path(args.output)

    items = json.loads(input_json_path.read_text(encoding="utf-8"))
    embeddings = np.load(embeddings_path)

    if not isinstance(items, list):
        raise ValueError("Input metadata JSON must be an array.")

    if embeddings.ndim != 2:
        raise ValueError("Embeddings must be a 2D matrix.")

    if len(items) != embeddings.shape[0]:
        raise ValueError(
            f"Item count {len(items)} does not match embeddings rows {embeddings.shape[0]}."
        )

    coordinates, projection_meta = project_embeddings(embeddings, args)
    coordinates, bounds = scale_coordinates(coordinates)

    neighbor_idx, neighbor_scores = compute_neighbors(embeddings, args.neighbors_k)

    output_items: list[dict[str, Any]] = []
    for i, raw_item in enumerate(items):
        item_id = clean_text(raw_item.get("anime_id") or raw_item.get("id")) if isinstance(raw_item, dict) else ""
        title = clean_text(raw_item.get("english_title") or raw_item.get("title")) if isinstance(raw_item, dict) else ""
        synopsis = clean_text(raw_item.get("synopsis")) if isinstance(raw_item, dict) else ""
        url = clean_text(raw_item.get("url")) if isinstance(raw_item, dict) else ""
        
        english_title = clean_text(raw_item.get("english_title")) if isinstance(raw_item, dict) else ""
        japanese_title = clean_text(raw_item.get("japanese_title")) if isinstance(raw_item, dict) else ""
        user_preferred_title = clean_text(raw_item.get("user_preferred_title")) if isinstance(raw_item, dict) else ""
        site_url = clean_text(raw_item.get("site_url")) if isinstance(raw_item, dict) else ""
        source = clean_text(raw_item.get("source")) if isinstance(raw_item, dict) else ""
        status = clean_text(raw_item.get("status")) if isinstance(raw_item, dict) else ""
        media_type = clean_text(raw_item.get("type")) if isinstance(raw_item, dict) else ""
        season = clean_text(raw_item.get("season")) if isinstance(raw_item, dict) else ""
        season_year = raw_item.get("season_year") if isinstance(raw_item, dict) else None
        episodes = raw_item.get("episodes") if isinstance(raw_item, dict) else None
        duration = raw_item.get("duration") if isinstance(raw_item, dict) else None
        mean_score = raw_item.get("mean_score") if isinstance(raw_item, dict) else None
        popularity = raw_item.get("popularity") if isinstance(raw_item, dict) else None
        studios = clean_list(raw_item.get("studios")) if isinstance(raw_item, dict) else []
        raw_genres = raw_item.get("genres") if isinstance(raw_item, dict) else ""
        genres = clean_list(raw_genres)

        neighbors = [
            {
                "id": clean_text(items[int(j)].get("anime_id") or items[int(j)].get("id")),
                "score": float(neighbor_scores[i, pos]),
            }
            for pos, j in enumerate(neighbor_idx[i])
        ]

        output_items.append(
            {
                "id": item_id,
                "x": float(coordinates[i, 0]),
                "y": float(coordinates[i, 1]),
                "z": float(coordinates[i, 2]),
                "title": title,
                "english_title": english_title,
                "japanese_title": japanese_title,
                "user_preferred_title": user_preferred_title,
                "synopsis": synopsis,
                "url": url or site_url,
                "site_url": site_url,
                "genres": genres,
                "source": source,
                "status": status,
                "type": media_type,
                "season": season,
                "season_year": season_year,
                "episodes": episodes,
                "duration": duration,
                "mean_score": mean_score,
                "popularity": popularity,
                "studios": studios,
                "neighbors": neighbors,
            }
        )

    payload = {
        "meta": {
            "item_count": len(output_items),
            "embedding_dim": int(embeddings.shape[1]),
            "generated_at_utc": datetime.now(timezone.utc).isoformat(),
            "projection": projection_meta,
            "neighbors_k": int(neighbor_idx.shape[1]),
            "bounds": bounds,
        },
        "items": output_items,
    }

    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
    print(f"Wrote {len(output_items)} items to {output_path}")


if __name__ == "__main__":
    main()
