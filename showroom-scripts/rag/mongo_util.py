"""
Shared MongoDB Atlas client options for Windows/Anaconda TLS stability.

Atlas + Anaconda often hit: SSL: TLSV1_ALERT_INTERNAL_ERROR on one shard during
topology discovery. Mitigations:
  - prefer stdlib ssl over pyOpenSSL
  - pin CA bundle via certifi
  - disable OCSP endpoint checks (frequent Windows hang/fail source)
  - slightly longer selection timeouts + retries
  - if a specific seed host fails TLS, rebuild the URI without that host
"""

from __future__ import annotations

import os
import re
from urllib.parse import parse_qsl, urlencode


def prefer_stdlib_ssl() -> None:
    try:
        import pymongo.ssl_support as ssl_support
        if getattr(ssl_support, "HAVE_PYSSL", False):
            ssl_support.HAVE_PYSSL = False
    except Exception:
        pass
    try:
        import certifi
        ca = certifi.where()
        os.environ.setdefault("SSL_CERT_FILE", ca)
        os.environ.setdefault("REQUESTS_CA_BUNDLE", ca)
    except ImportError:
        pass


def mongo_client_kwargs() -> dict:
    prefer_stdlib_ssl()
    insecure = os.environ.get("AQUA_MONGO_INSECURE_TLS", "").strip().lower() in (
        "1", "true", "yes",
    )
    opts: dict = {
        "serverSelectionTimeoutMS": 20000,
        "connectTimeoutMS": 20000,
        "socketTimeoutMS": 30000,
        "retryReads": True,
        "retryWrites": True,
    }
    if insecure:
        # Local-dev escape hatch when Anaconda OpenSSL cannot complete Atlas handshake.
        # Cannot combine with tlsDisableOCSPEndpointCheck (pymongo InvalidURI).
        opts["tlsAllowInvalidCertificates"] = True
    else:
        opts["tlsDisableOCSPEndpointCheck"] = True
    try:
        import certifi
        opts["tlsCAFile"] = certifi.where()
    except ImportError:
        pass
    return opts


def normalize_mongo_uri(uri: str | None = None) -> str:
    """Ensure TLS-related query flags that help Atlas on Windows."""
    raw = (uri or os.environ.get("MONGO_URI") or "").strip()
    if not raw:
        raise RuntimeError("MONGO_URI is not set")

    if "?" in raw:
        base, query = raw.split("?", 1)
    else:
        base, query = raw, ""

    params = dict(parse_qsl(query, keep_blank_values=True))
    if "tls" not in params and "ssl" not in params:
        params["tls"] = "true"
    params.setdefault("retryWrites", "true")
    params.setdefault("retryReads", "true")
    params.setdefault("readPreference", "primaryPreferred")

    insecure = os.environ.get("AQUA_MONGO_INSECURE_TLS", "").strip().lower() in (
        "1", "true", "yes",
    )
    # These two options are mutually exclusive in pymongo.
    params.pop("tlsDisableOCSPEndpointCheck", None)
    params.pop("tlsAllowInvalidCertificates", None)
    if insecure:
        params["tlsAllowInvalidCertificates"] = "true"
    else:
        params["tlsDisableOCSPEndpointCheck"] = "true"

    return f"{base}?{urlencode(params)}"


_HOST_FAIL_RE = re.compile(
    r"SSL handshake failed:\s*([^:\s]+):\d+",
    re.I,
)


def _split_mongo_authority(base: str) -> tuple[str, str, str] | None:
    """
    Split mongodb://[userinfo@]hosts[/db] into (prefix_with_userinfo, hosts, dbpath).
    """
    m = re.match(r"^(mongodb(?:\+srv)?://)([^/]+)(/.*)?$", base, re.I)
    if not m:
        return None
    scheme, authority, dbpath = m.group(1), m.group(2), (m.group(3) or "")
    if "@" in authority:
        userinfo, hosts = authority.rsplit("@", 1)
        prefix = f"{scheme}{userinfo}@"
    else:
        hosts = authority
        prefix = scheme
    return prefix, hosts, dbpath


def uri_without_host(uri: str, bad_host: str) -> str | None:
    """Remove one failing seed host from a non-SRV mongodb:// URI."""
    if uri.lower().startswith("mongodb+srv://"):
        return None
    if "?" in uri:
        base, query = uri.split("?", 1)
    else:
        base, query = uri, ""
    parts = _split_mongo_authority(base)
    if not parts:
        return None
    prefix, hosts, dbpath = parts
    host_list = [h.strip() for h in hosts.split(",") if h.strip()]
    kept = [h for h in host_list if bad_host not in h]
    if not kept or len(kept) == len(host_list):
        return None
    rebuilt = f"{prefix}{','.join(kept)}{dbpath}"
    return f"{rebuilt}?{query}" if query else rebuilt


def make_mongo_client(uri: str | None = None):
    from pymongo import MongoClient

    prefer_stdlib_ssl()
    current = normalize_mongo_uri(uri)
    kwargs = mongo_client_kwargs()
    last_err: Exception | None = None
    tried: set[str] = set()

    for _ in range(4):
        if current in tried:
            break
        tried.add(current)
        client = MongoClient(current, **kwargs)
        try:
            client.admin.command("ping")
            if len(tried) > 1:
                print(
                    f"[mongo_util] connected after dropping failing seed host(s); "
                    f"seeds left in URI={current.split('@')[-1].split('?')[0]}",
                    flush=True,
                )
            return client
        except Exception as exc:
            last_err = exc
            try:
                client.close()
            except Exception:
                pass
            msg = str(exc)
            m = _HOST_FAIL_RE.search(msg)
            if not m:
                break
            bad_host = m.group(1)
            nxt = uri_without_host(current, bad_host)
            if not nxt:
                break
            print(
                f"[mongo_util] TLS failed for {bad_host} — retrying without that seed",
                flush=True,
            )
            current = nxt

    # Last resort: talk to one reachable seed only (replica-set rediscovery
    # keeps retrying the broken primary host otherwise).
    if "?" in current:
        base, query = current.split("?", 1)
    else:
        base, query = current, ""
    parts = _split_mongo_authority(base)
    if parts:
        prefix, hosts, dbpath = parts
        direct_kwargs = dict(kwargs)
        direct_kwargs["directConnection"] = True
        for host in [h.strip() for h in hosts.split(",") if h.strip()]:
            trial = f"{prefix}{host}{dbpath}"
            trial = f"{trial}?{query}" if query else trial
            print(f"[mongo_util] trying directConnection to {host}", flush=True)
            client = MongoClient(trial, **direct_kwargs)
            try:
                client.admin.command("ping")
                print(f"[mongo_util] connected via directConnection ({host})", flush=True)
                return client
            except Exception as exc:
                last_err = exc
                try:
                    client.close()
                except Exception:
                    pass

    assert last_err is not None
    raise last_err
