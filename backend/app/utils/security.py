import ipaddress
import re
import socket
from urllib.parse import urlparse
from fastapi import HTTPException, status


# Regex for safe usernames: 3-50 chars, alphanumeric, underscores, hyphens, dots
USERNAME_REGEX = re.compile(r"^[a-zA-Z0-9_.-]{3,50}$")


def validate_username(username: str) -> str:
    username = username.strip()
    if not USERNAME_REGEX.match(username):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username must be 3-50 characters long and contain only letters, numbers, underscores, dots, or hyphens."
        )
    return username


def validate_password_strength(password: str) -> str:
    if len(password) < 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 6 characters long."
        )
    if len(password) > 128:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password cannot exceed 128 characters."
        )
    return password


def validate_media_url(url_str: str) -> str:
    """
    Validates URL format and blocks Server-Side Request Forgery (SSRF)
    targeting internal/private IP addresses, loopback, or metadata services.
    """
    url_str = url_str.strip()
    if len(url_str) > 2048:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="URL length exceeds maximum limit of 2048 characters."
        )

    try:
        parsed = urlparse(url_str)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Malformed URL format."
        )

    if parsed.scheme not in ("http", "https"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid URL scheme. Only HTTP and HTTPS are permitted."
        )

    hostname = parsed.hostname
    if not hostname:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="URL must contain a valid hostname."
        )

    # Disallow known dangerous loopback / internal names
    lower_host = hostname.lower()
    if lower_host in ("localhost", "127.0.0.1", "0.0.0.0", "::1", "metadata.google.internal"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Access to internal / loopback addresses is blocked."
        )

    # Check if host is an IP address
    try:
        ip = ipaddress.ip_address(lower_host)
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_multicast:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Access to private or reserved IP ranges is prohibited."
            )
    except ValueError:
        # Not a raw IP (it's a domain name)
        pass

    return url_str


def sanitize_filename(filename: str) -> str:
    """Sanitizes filename and blocks null bytes and path traversal."""
    if not filename or "\x00" in filename:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid filename format.")

    # Normalize backslashes to forward slashes to prevent traversal across platforms
    normalized = filename.replace("\\", "/")
    parts = [p for p in normalized.split("/") if p and p not in (".", "..")]
    if not parts:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid filename.")

    clean = parts[-1].strip()
    if not clean or clean in (".", ".."):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid filename.")
    return clean
