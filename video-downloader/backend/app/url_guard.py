import ipaddress
from urllib.parse import urlparse

BLOCKED_HOSTS = {
    "localhost",
    "localhost.localdomain",
    "127.0.0.1",
    "0.0.0.0",
    "::1",
    "metadata.google.internal",
    "metadata",
}


def _is_private_ip(host: str) -> bool:
    try:
        address = ipaddress.ip_address(host)
    except ValueError:
        return False
    return address.is_private or address.is_loopback or address.is_link_local or address.is_reserved


def validate_source_url(raw: str) -> str:
    candidate = (raw or "").strip()
    if not candidate:
        raise ValueError("Paste a link first")
    parsed = urlparse(candidate)
    if parsed.scheme not in {"http", "https"}:
        raise ValueError("Only http and https links are supported")
    host = (parsed.hostname or "").lower()
    if not host:
        raise ValueError("That link has no hostname")
    if host in BLOCKED_HOSTS:
        raise ValueError("Local addresses are not allowed")
    if host.endswith(".local") or host.endswith(".internal") or host.endswith(".localhost"):
        raise ValueError("Local addresses are not allowed")
    if _is_private_ip(host):
        raise ValueError("Private network addresses are not allowed")
    if len(candidate) > 2048:
        raise ValueError("That link is too long")
    return candidate
