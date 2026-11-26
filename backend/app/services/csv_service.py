import csv
import io
import re
from datetime import datetime

ALIASES = {
    "symbol": {"symbol", "pair", "instrument", "market", "ticker"},
    "direction": {"type", "direction", "side", "action", "buysell", "ordertype"},
    "lot_size": {"volume", "lots", "lot", "size", "qty", "quantity", "units"},
    "entry_price": {"price", "openprice", "entry", "entryprice", "open", "priceopen"},
    "exit_price": {"closeprice", "exit", "exitprice", "close", "closingprice"},
    "stop_loss": {"sl", "stoploss", "stop", "s", "stoprate"},
    "take_profit": {"tp", "takeprofit", "target", "t", "limitrate"},
    "open_time": {"opentime", "time", "date", "opendate", "datetime", "open"},
    "close_time": {"closetime", "closedate", "closingtime"},
    "pnl": {"profit", "pnl", "pl", "netprofit", "netpl", "grossprofit", "result"},
    "session": {"session"},
    "emotion": {"emotion", "mood", "feeling"},
}

DATE_FORMATS = (
    "%Y-%m-%d %H:%M:%S",
    "%Y-%m-%d %H:%M",
    "%Y-%m-%dT%H:%M:%S",
    "%Y-%m-%dT%H:%M",
    "%Y.%m.%d %H:%M:%S",
    "%Y.%m.%d %H:%M",
    "%Y.%m.%d",
    "%Y-%m-%d",
    "%d/%m/%Y %H:%M:%S",
    "%d/%m/%Y %H:%M",
    "%m/%d/%Y %H:%M:%S",
    "%m/%d/%Y %H:%M",
    "%d.%m.%Y %H:%M:%S",
    "%d.%m.%Y %H:%M",
)


def canonical_header(header: str) -> str | None:
    normalized = re.sub(r"[^a-z0-9]", "", (header or "").lower())
    for field, names in ALIASES.items():
        if normalized in names:
            return field
    return None


def parse_number(value: str | None) -> float | None:
    if value is None:
        return None
    text = str(value).strip().replace(" ", "")
    if text in {"", "-", "--", "nan", "None"}:
        return None
    negative = text.startswith("(") and text.endswith(")")
    text = text.strip("()")
    if text.count(",") and text.count("."):
        if text.rfind(",") > text.rfind("."):
            text = text.replace(".", "").replace(",", ".")
        else:
            text = text.replace(",", "")
    elif text.count(","):
        tail = text.split(",")[-1]
        text = text.replace(",", ".") if len(tail) <= 2 and "." not in text else text.replace(",", "")
    try:
        number = float(text)
    except ValueError:
        return None
    return -number if negative else number


def parse_datetime(value: str | None) -> datetime | None:
    if not value:
        return None
    text = str(value).strip()
    if not text:
        return None
    for fmt in DATE_FORMATS:
        try:
            return datetime.strptime(text, fmt)
        except ValueError:
            continue
    try:
        return datetime.fromisoformat(text)
    except ValueError:
        return None


def parse_direction(value: str | None) -> str | None:
    if not value:
        return None
    text = str(value).strip().lower()
    if "buy" in text or text in {"long", "b"}:
        return "long"
    if "sell" in text or text in {"short", "s"}:
        return "short"
    return None


def session_for(moment: datetime | None) -> str:
    if moment is None:
        return "london"
    hour = moment.hour
    if hour < 7:
        return "asian"
    if hour < 12:
        return "london"
    if hour < 17:
        return "newyork"
    return "sydney"


def parse_csv(content: bytes) -> dict:
    text = content.decode("utf-8-sig", errors="ignore")
    if not text.strip():
        raise ValueError("The uploaded file is empty")
    sample = text[:8192]
    try:
        dialect = csv.Sniffer().sniff(sample, delimiters=",;\t|")
    except csv.Error:
        dialect = csv.excel
    reader = csv.DictReader(io.StringIO(text), dialect=dialect)
    if not reader.fieldnames:
        raise ValueError("Could not detect CSV columns")
    mapping = {}
    for header in reader.fieldnames:
        field = canonical_header(header)
        if field and field not in mapping.values():
            mapping[header] = field
    if "symbol" not in mapping.values():
        raise ValueError("CSV must contain a symbol column")

    rows: list[dict] = []
    errors: list[str] = []
    skipped = 0
    for index, raw in enumerate(reader, start=2):
        record = {field: raw.get(header) for header, field in mapping.items()}
        symbol = (record.get("symbol") or "").strip().upper().split(".")[0]
        direction = parse_direction(record.get("direction"))
        entry = parse_number(record.get("entry_price"))
        if not symbol or direction is None or entry is None:
            skipped += 1
            if len(errors) < 8:
                errors.append(f"Row {index}: missing symbol, direction or entry price")
            continue
        exit_price = parse_number(record.get("exit_price"))
        opened_at = parse_datetime(record.get("open_time")) or datetime.utcnow()
        closed_at = parse_datetime(record.get("close_time"))
        lot_size = parse_number(record.get("lot_size")) or 0.1
        rows.append(
            {
                "symbol": symbol,
                "direction": direction,
                "entry_price": entry,
                "exit_price": exit_price,
                "stop_loss": parse_number(record.get("stop_loss")),
                "take_profit": parse_number(record.get("take_profit")),
                "lot_size": lot_size,
                "pnl": parse_number(record.get("pnl")),
                "opened_at": opened_at,
                "closed_at": closed_at,
                "session": (record.get("session") or session_for(opened_at)).strip().lower(),
                "emotion": (record.get("emotion") or "neutral").strip().lower(),
            }
        )
    return {"rows": rows, "skipped": skipped, "errors": errors, "detected_columns": mapping}
