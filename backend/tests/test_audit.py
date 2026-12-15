"""Offline tests for the AuditX backend: no network access is needed."""
import pytest
from bs4 import BeautifulSoup
from fastapi import HTTPException
from fastapi.testclient import TestClient

import main

client = TestClient(main.app)


def addrinfo(ip):
    """Build a fake socket.getaddrinfo result for a single IP."""
    return lambda *args, **kwargs: [(0, 0, 0, "", (ip, 0))]


def soup(html):
    return BeautifulSoup(html, "html.parser")


class FakeResponse:
    def __init__(self, headers=None, status_code=200):
        self.headers = headers or {}
        self.status_code = status_code
        self.is_redirect = False


# ---------- SSRF protection ----------
@pytest.mark.parametrize("url", [
    "ftp://example.com",
    "file:///etc/passwd",
    "javascript:alert(1)",
    "http://",
])
def test_check_safe_rejects_bad_schemes(url):
    with pytest.raises(HTTPException) as err:
        main.check_safe(url)
    assert err.value.status_code == 400


def test_check_safe_rejects_unusual_ports():
    with pytest.raises(HTTPException) as err:
        main.check_safe("http://example.com:8080")
    assert "ports" in err.value.detail


@pytest.mark.parametrize("ip", [
    "127.0.0.1",        # loopback
    "10.0.0.5",         # private
    "192.168.1.10",     # private
    "169.254.169.254",  # cloud metadata address
    "::1",              # IPv6 loopback
])
def test_check_safe_blocks_private_addresses(monkeypatch, ip):
    monkeypatch.setattr(main.socket, "getaddrinfo", addrinfo(ip))
    with pytest.raises(HTTPException) as err:
        main.check_safe("https://internal.example")
    assert "private" in err.value.detail.lower()


def test_check_safe_allows_public_address(monkeypatch):
    monkeypatch.setattr(main.socket, "getaddrinfo", addrinfo("93.184.216.34"))
    main.check_safe("https://example.com")  # does not raise


def test_check_safe_blocks_if_any_resolved_address_is_private(monkeypatch):
    monkeypatch.setattr(main.socket, "getaddrinfo", lambda *a, **k: [
        (0, 0, 0, "", ("93.184.216.34", 0)),
        (0, 0, 0, "", ("10.0.0.1", 0)),
    ])
    with pytest.raises(HTTPException):
        main.check_safe("https://mixed.example")


# ---------- scoring ----------
def test_weights_add_up_to_100():
    assert sum(main.WEIGHTS.values()) == 100


def test_category_score_uses_points_and_ignores_untested():
    findings = [
        {"category": "seo", "status": "pass"},
        {"category": "seo", "status": "warning"},
        {"category": "seo", "status": "fail"},
        {"category": "seo", "status": "not_tested"},
        {"category": "security", "status": "pass"},
    ]
    assert main.category_score(findings, "seo") == 50     # (1 + 0.5 + 0) / 3
    assert main.category_score(findings, "security") == 100
    assert main.category_score(findings, "accessibility") is None


def test_overall_score_is_weighted():
    scores = {"seo": 100, "performance": 0, "accessibility": 100, "security": 100}
    assert main.overall_score(scores) == 70


def test_overall_score_skips_untested_categories():
    scores = {"seo": 80, "performance": None, "accessibility": 80, "security": 80}
    assert main.overall_score(scores) == 80
    assert main.overall_score({k: None for k in main.WEIGHTS}) is None


# ---------- checks ----------
GOOD_HTML = """
<html lang="en"><head>
<title>A perfectly reasonable page title</title>
<meta name="description" content="This description is long enough to land in the recommended range for search results.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="canonical" href="https://example.com/">
</head><body><h1>Hello</h1><img src="a.png" alt="A"><label for="q">Search</label><input id="q"></body></html>
"""


def statuses(findings):
    return {f["title"]: f["status"] for f in findings}


def test_seo_checks_pass_on_good_page(monkeypatch):
    monkeypatch.setattr(main, "file_exists", lambda base, path: True)
    result = statuses(main.seo_checks(soup(GOOD_HTML), "https://example.com"))
    assert set(result.values()) == {"pass"}


def test_seo_checks_flag_missing_basics(monkeypatch):
    monkeypatch.setattr(main, "file_exists", lambda base, path: False)
    result = statuses(main.seo_checks(soup("<html><body></body></html>"), "https://example.com"))
    assert result["Page title"] == "fail"
    assert result["Meta description"] == "fail"
    assert result["Main heading (H1)"] == "fail"
    assert result["robots.txt"] == "warning"


def test_seo_checks_report_not_tested_when_file_check_fails(monkeypatch):
    monkeypatch.setattr(main, "file_exists", lambda base, path: None)
    result = statuses(main.seo_checks(soup(GOOD_HTML), "https://example.com"))
    assert result["robots.txt"] == "not_tested"


def test_seo_checks_warn_on_multiple_h1(monkeypatch):
    monkeypatch.setattr(main, "file_exists", lambda base, path: True)
    html = GOOD_HTML.replace("<h1>Hello</h1>", "<h1>One</h1><h1>Two</h1>")
    assert statuses(main.seo_checks(soup(html), "https://example.com"))["Main heading (H1)"] == "warning"


def test_accessibility_checks_pass_on_good_page():
    result = statuses(main.accessibility_checks(soup(GOOD_HTML)))
    assert set(result.values()) == {"pass"}


def test_accessibility_checks_find_problems():
    html = '<html><body><img src="a.png"><input type="text"></body></html>'
    result = statuses(main.accessibility_checks(soup(html)))
    assert result["Page language"] == "fail"
    assert result["Image alt text"] == "fail"
    assert result["Form labels"] == "fail"
    assert result["Mobile viewport"] == "fail"


def test_accessibility_allows_empty_alt_and_wrapped_labels():
    html = ('<html lang="en"><head><meta name="viewport" content="x"></head><body>'
            '<img src="a.png" alt=""><label>Name <input type="text"></label>'
            '<input type="hidden" name="csrf"></body></html>')
    result = statuses(main.accessibility_checks(soup(html)))
    assert result["Image alt text"] == "pass"
    assert result["Form labels"] == "pass"


def test_security_checks_with_all_headers():
    res = FakeResponse({
        "strict-transport-security": "max-age=63072000",
        "content-security-policy": "default-src 'self'; frame-ancestors 'none'",
        "x-content-type-options": "nosniff",
        "referrer-policy": "no-referrer",
    })
    result = statuses(main.security_checks(res, soup("<html></html>"), "https://example.com"))
    assert set(result.values()) == {"pass"}


def test_security_checks_flag_http_and_missing_headers():
    result = statuses(main.security_checks(FakeResponse(), soup("<html></html>"), "http://example.com"))
    assert result["HTTPS"] == "fail"
    assert result["HSTS header"] == "warning"
    assert result["Clickjacking protection"] == "warning"
    assert "Mixed content" not in result  # only relevant for HTTPS pages


def test_security_checks_detect_mixed_content():
    page = soup('<html><script src="http://cdn.example/x.js"></script></html>')
    result = statuses(main.security_checks(FakeResponse(), page, "https://example.com"))
    assert result["Mixed content"] == "fail"


def test_finding_severity_is_none_when_passing():
    assert main.finding("seo", "t", "pass", "e", "f", "high")["severity"] == "none"
    assert main.finding("seo", "t", "fail", "e", "f", "high")["severity"] == "high"


# ---------- AI explanation (rule-based fallback) ----------
def test_explain_without_issues():
    out = main.explain("https://example.com", [main.finding("seo", "t", "pass", "e", "f")])
    assert out["source"] == "rules"
    assert "No issues" in out["text"]


def test_explain_without_api_key_lists_highest_severity_first(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    issues = [
        main.finding("seo", "Low one", "warning", "e", "fix low", "low"),
        main.finding("seo", "High one", "fail", "e", "fix high", "high"),
    ]
    out = main.explain("https://example.com", issues)
    assert out["source"] == "rules"
    assert out["text"].splitlines()[0].startswith("1. High one")


# ---------- API ----------
def test_health_endpoint():
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_audit_rejects_private_address(monkeypatch):
    monkeypatch.setattr(main.socket, "getaddrinfo", addrinfo("127.0.0.1"))
    res = client.post("/api/audits", json={"url": "http://localhost"})
    assert res.status_code == 400


def test_audit_validates_input():
    assert client.post("/api/audits", json={"url": ""}).status_code == 422
    assert client.post("/api/audits", json={}).status_code == 422


def test_full_audit_with_stubbed_network(monkeypatch):
    res = FakeResponse({"content-type": "text/html"})
    monkeypatch.setattr(main, "safe_get", lambda url: (res, GOOD_HTML.encode(), url))
    monkeypatch.setattr(main, "file_exists", lambda base, path: True)
    monkeypatch.setattr(main, "lighthouse", lambda url: (90, [main.finding(
        "performance", "Speed Index", "pass", "1.0 s", "none")]))
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)

    out = client.post("/api/audits", json={"url": "example.com"})
    assert out.status_code == 200
    data = out.json()
    assert data["url"] == "https://example.com"
    assert set(data["scores"]) == {"seo", "performance", "accessibility", "security"}
    assert data["scores"]["performance"] == 90
    assert 0 <= data["overall"] <= 100
    assert data["ai"]["source"] == "rules"


def test_audit_rejects_non_html(monkeypatch):
    res = FakeResponse({"content-type": "application/json"})
    monkeypatch.setattr(main, "safe_get", lambda url: (res, b"{}", url))
    assert client.post("/api/audits", json={"url": "https://example.com"}).status_code == 400


def test_audit_reports_upstream_errors(monkeypatch):
    res = FakeResponse({"content-type": "text/html"}, status_code=503)
    monkeypatch.setattr(main, "safe_get", lambda url: (res, b"", url))
    assert client.post("/api/audits", json={"url": "https://example.com"}).status_code == 502
