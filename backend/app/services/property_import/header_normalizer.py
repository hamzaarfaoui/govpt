from difflib import SequenceMatcher
import re
import unicodedata
from typing import Any

CANONICAL_FIELDS: tuple[str, ...] = (
    "NUMÉRO DE DOSSIER",
    "PRÉNOM",
    "NOM",
    "TYPE",
    "ADRESSE DU PROPRIÉTAIRE",
    "VILLE DU PROPRIÉTAIRE",
    "CODE POSTAL DU PROPRIÉTAIRE",
    "ADRESSE DE L'IMMEUBLE",
    "MUNICIPALITÉ",
    "CODE POSTAL DE L'IMMEUBLE",
    "LOT (CADASTRE DU QUÉBEC)",
    "CIRCONSCRIPTION FONCIÈRE",
    "MODE D'ACQUISITION",
    "NUMÉRO D'ACQUISITION",
    "MATRICULE",
    "TAXES MUNICIPALES",
    "TAXES SCOLAIRES 1",
    "TAXES SCOLAIRES 2",
    "RÉFÉRENCE CSS",
    "PROVENANCE",
    "TYPE DE PROPRIÉTÉ",
    "NOTE",
    "CENTRE SCOLAIRE 1",
    "CENTRE SCOLAIRE 2",
)

# Champs numérotés : on exige le même numéro (1 vs 2) pour éviter toute confusion
NUMBERED_TARGETS: set[str] = {
    "TAXES SCOLAIRES 1",
    "TAXES SCOLAIRES 2",
    "CENTRE SCOLAIRE 1",
    "CENTRE SCOLAIRE 2",
}

DEFAULT_ALIASES: dict[str, str] = {
    "numero de dossier": "NUMÉRO DE DOSSIER",
    "no dossier": "NUMÉRO DE DOSSIER",
    "dossier": "NUMÉRO DE DOSSIER",
    "casenumber": "NUMÉRO DE DOSSIER",
    "prenom": "PRÉNOM",
    "first name": "PRÉNOM",
    "nom": "NOM",
    "last name": "NOM",
    "type": "TYPE",
    "type proprietaire": "TYPE",
    "adresse du proprietaire": "ADRESSE DU PROPRIÉTAIRE",
    "adresse proprietaire": "ADRESSE DU PROPRIÉTAIRE",
    "ville du proprietaire": "VILLE DU PROPRIÉTAIRE",
    "ville proprietaire": "VILLE DU PROPRIÉTAIRE",
    "code postal du proprietaire": "CODE POSTAL DU PROPRIÉTAIRE",
    "code postal proprietaire": "CODE POSTAL DU PROPRIÉTAIRE",
    "adresse de l immeuble": "ADRESSE DE L'IMMEUBLE",
    "adresse immeuble": "ADRESSE DE L'IMMEUBLE",
    "municipalite": "MUNICIPALITÉ",
    "ville": "MUNICIPALITÉ",
    "code postal de l immeuble": "CODE POSTAL DE L'IMMEUBLE",
    "code postal immeuble": "CODE POSTAL DE L'IMMEUBLE",
    "lot cadastre du quebec": "LOT (CADASTRE DU QUÉBEC)",
    "lot": "LOT (CADASTRE DU QUÉBEC)",
    "circonscription fonciere": "CIRCONSCRIPTION FONCIÈRE",
    "mode d acquisition": "MODE D'ACQUISITION",
    "numero d acquisition": "NUMÉRO D'ACQUISITION",
    "matricule": "MATRICULE",
    "taxes municipales": "TAXES MUNICIPALES",
    "taxes scolaires 1": "TAXES SCOLAIRES 1",
    "taxes scolaires 2": "TAXES SCOLAIRES 2",
    "reference css": "RÉFÉRENCE CSS",
    "provenance": "PROVENANCE",
    "type de propriete": "TYPE DE PROPRIÉTÉ",
    "note": "NOTE",
    "centre scolaire 1": "CENTRE SCOLAIRE 1",
    "centre scolaire 2": "CENTRE SCOLAIRE 2",
}


def clean_text(value: Any) -> str:
    if value is None:
        return ""
    s = str(value).replace("\n", " ").replace("\r", " ").replace("\u00a0", " ")
    return re.sub(r"\s+", " ", s).strip()


def normalize_key(value: Any) -> str:
    s = clean_text(value)
    s = unicodedata.normalize("NFKD", s)
    s = "".join(ch for ch in s if not unicodedata.combining(ch)).lower()
    s = re.sub(r"['’`´]", " ", s)
    s = re.sub(r"[^a-z0-9]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


class HeaderMapper:
    """Résout dynamiquement les colonnes d'un fichier vers les champs canoniques."""

    def __init__(self, custom_mapping: dict[str, str] | None = None):
        self.custom_map: dict[str, str] = {}
        for src, dst in (custom_mapping or {}).items():
            if normalize_key(src) and clean_text(dst):
                self.custom_map[normalize_key(src)] = clean_text(dst)

        self.known_map: dict[str, str] = {
            normalize_key(col): col for col in CANONICAL_FIELDS
        }
        for alias, target in DEFAULT_ALIASES.items():
            self.known_map[normalize_key(alias)] = target

        self._cache: dict[str, str | None] = {}

    @staticmethod
    def _digits(text: str) -> set[str]:
        return set(re.findall(r"\d+", text))

    def map_header(self, raw_header: str) -> str | None:
        key = normalize_key(raw_header)
        if not key:
            return None
        if key in self._cache:
            return self._cache[key]

        if key in self.custom_map:
            self._cache[key] = self.custom_map[key]
            return self.custom_map[key]

        if key in self.known_map:
            self._cache[key] = self.known_map[key]
            return self.known_map[key]

        # Recherche approchée contrôlée si l'en-tête a légèrement changé
        best_target: str | None = None
        best_score = 0.0
        second_score = 0.0
        key_digits = self._digits(key)

        for cand_key, target in self.known_map.items():
            if target in NUMBERED_TARGETS and key_digits != self._digits(cand_key):
                continue

            seq_ratio = SequenceMatcher(None, key, cand_key).ratio()
            t_a = set(key.split())
            t_b = set(cand_key.split())
            jaccard = len(t_a & t_b) / len(t_a | t_b) if (t_a and t_b) else 0.0
            score = max(seq_ratio, 0.85 * jaccard + 0.15 * seq_ratio)

            if score > best_score:
                second_score = best_score
                best_score = score
                best_target = target
            elif score > second_score:
                second_score = score

        if best_target and best_score >= 0.78 and (best_score - second_score) >= 0.04:
            self._cache[key] = best_target
            return best_target

        self._cache[key] = None
        return None

    def normalize_rows(self, raw_rows: list[dict[str, str]]) -> tuple[list[dict[str, str]], dict[str, str]]:
        detected_mapping: dict[str, str] = {}
        normalized_rows: list[dict[str, str]] = []

        for raw in raw_rows:
            row_out: dict[str, str] = {field: "" for field in CANONICAL_FIELDS}
            for src_col, val in raw.items():
                clean_col = clean_text(src_col)
                if not clean_col:
                    continue
                target = self.map_header(clean_col)
                if target:
                    detected_mapping[clean_col] = target
                    if val and not row_out[target]:
                        row_out[target] = val
                else:
                    # Conserve les colonnes supplémentaires éventuelles sans erreur
                    row_out[clean_col] = val
            normalized_rows.append(row_out)

        return normalized_rows, detected_mapping