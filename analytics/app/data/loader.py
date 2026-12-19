"""Reusable CSV loading helpers for analytics datasets."""

from __future__ import annotations

import logging
from pathlib import Path

import pandas as pd

LOGGER = logging.getLogger(__name__)


class DataLoadError(Exception):
    """Raised when a source CSV cannot be loaded."""


def load_csv(path: Path) -> pd.DataFrame:
    """Load a CSV while preserving identifier values as strings.

    Missing files and malformed CSVs are logged and surfaced as ``DataLoadError``;
    callers may continue processing other datasets.
    """
    path = Path(path)
    if not path.is_file():
        message = f"CSV file not found: {path}"
        LOGGER.error(message)
        raise DataLoadError(message)

    try:
        return pd.read_csv(
            path,
            dtype="string",
            keep_default_na=False,
            encoding="utf-8-sig",
            on_bad_lines="error",
        )
    except (OSError, UnicodeError, pd.errors.ParserError, pd.errors.EmptyDataError) as exc:
        message = f"Unable to read CSV {path}: {exc}"
        LOGGER.exception(message)
        raise DataLoadError(message) from exc


def load_directory(directory: Path) -> dict[str, pd.DataFrame]:
    """Load all CSVs in a directory, skipping files that cannot be read."""
    datasets: dict[str, pd.DataFrame] = {}
    for path in sorted(Path(directory).glob("*.csv")):
        try:
            datasets[path.stem] = load_csv(path)
        except DataLoadError:
            continue
    return datasets
