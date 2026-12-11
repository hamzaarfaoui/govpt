import csv
import io
from openpyxl import load_workbook

from app.services.property_import.header_normalizer import clean_text


def read_spreadsheet_bytes(content: bytes, delimiter: str = ",") -> list[dict[str, str]]:
    """Lit un fichier .xlsx / .xlsm ou .csv en détectant dynamiquement l'en-tête."""
    if content[:2] == b"PK":
        return _read_xlsx(content)
    return _read_csv(content, delimiter=delimiter)


def _read_xlsx(content: bytes) -> list[dict[str, str]]:
    wb = load_workbook(io.BytesIO(content), data_only=True)
    ws = wb["Modèle dimport"] if "Modèle dimport" in wb.sheetnames else wb.active

    header_row = 1
    for r in range(1, min(10, ws.max_row + 1)):
        row_vals = [clean_text(ws.cell(row=r, column=c).value) for c in range(1, ws.max_column + 1)]
        if any(row_vals):
            header_row = r
            break

    headers: dict[int, str] = {}
    for c in range(1, ws.max_column + 1):
        h = clean_text(ws.cell(row=header_row, column=c).value)
        if h:
            headers[c] = h

    rows: list[dict[str, str]] = []
    for r in range(header_row + 1, ws.max_row + 1):
        record: dict[str, str] = {}
        non_empty = False
        for c, h in headers.items():
            val = ws.cell(row=r, column=c).value
            s_val = "" if val is None else clean_text(val)
            if s_val:
                non_empty = True
            record[h] = s_val
        if non_empty:
            rows.append(record)
    return rows


def _read_csv(content: bytes, delimiter: str = ",") -> list[dict[str, str]]:
    text = content.decode("utf-8-sig", errors="replace")
    sep = delimiter
    if delimiter == ",":
        try:
            dialect = csv.Sniffer().sniff(text[:4096], delimiters=",;\t|")
            sep = dialect.delimiter
        except csv.Error:
            if ";" in text[:4096] and "," not in text[:4096]:
                sep = ";"

    reader = csv.DictReader(io.StringIO(text), delimiter=sep)
    rows: list[dict[str, str]] = []
    for raw in reader:
        record: dict[str, str] = {}
        non_empty = False
        for k, v in raw.items():
            hk = clean_text(k)
            if not hk:
                continue
            sv = clean_text(v)
            if sv:
                non_empty = True
            record[hk] = sv
        if non_empty:
            rows.append(record)
    return rows