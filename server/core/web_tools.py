"""Web search and URL fetch tools using httpx."""
import html
import re
from html.parser import HTMLParser
from urllib.parse import unquote, urlparse
import httpx
from . import config

MAX_WEB_OUT = 8000


class _TextExtractor(HTMLParser):
    def __init__(self):
        super().__init__()
        self._skip = 0
        self._parts = []

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "noscript", "svg"):
            self._skip += 1
        elif tag in ("p", "div", "br", "li", "tr", "h1", "h2", "h3", "h4"):
            self._parts.append("\n")

    def handle_endtag(self, tag):
        if tag in ("script", "style", "noscript", "svg") and self._skip > 0:
            self._skip -= 1

    def handle_data(self, data):
        if self._skip == 0:
            text = data.strip()
            if text:
                self._parts.append(text + " ")

    def text(self):
        raw = "".join(self._parts)
        return re.sub(r"\n{3,}", "\n\n", html.unescape(raw)).strip()


def web_fetch(url: str) -> str:
    """Fetch a public HTTP/HTTPS URL and extract readable text."""
    parsed = urlparse(url.strip())
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        return "error: invalid URL; must start with http:// or https://"
    try:
        r = httpx.get(
            url.strip(),
            timeout=15,
            follow_redirects=True,
            headers={"User-Agent": "AgentSandbox/1.0"},
        )
        r.raise_for_status()
        ctype = r.headers.get("content-type", "")
        if "html" in ctype.lower():
            parser = _TextExtractor()
            parser.feed(r.text)
            body = parser.text()
        else:
            body = r.text
        return body[:MAX_WEB_OUT] if len(body) <= MAX_WEB_OUT else body[:MAX_WEB_OUT] + "\n...[truncated]"
    except Exception as e:
        return f"error fetching URL: {e}"


def web_search(query: str, max_results: int = 5) -> str:
    """Search the web via Tavily (if TAVILY_API_KEY is set) or DuckDuckGo HTML fallback."""
    q = query.strip()
    if not q:
        return "error: empty search query"
    limit = max(1, min(int(max_results or 5), 10))
    tavily_key = config.env("TAVILY_API_KEY")
    if tavily_key:
        try:
            r = httpx.post(
                "https://api.tavily.com/search",
                json={"api_key": tavily_key, "query": q, "max_results": limit},
                timeout=15,
            )
            r.raise_for_status()
            results = r.json().get("results", [])
            if not results:
                return "No search results found."
            lines = [f"- {item.get('title', '')}\n  {item.get('url', '')}\n  {item.get('content', '')}" for item in results]
            return "\n\n".join(lines)[:MAX_WEB_OUT]
        except Exception as e:
            return f"error searching Tavily: {e}"

    try:
        r = httpx.post(
            "https://html.duckduckgo.com/html/",
            data={"q": q},
            timeout=15,
            headers={"User-Agent": "Mozilla/5.0"},
        )
        r.raise_for_status()
        matches = re.findall(
            r'<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>(.*?)</a>',
            r.text,
            re.S,
        )
        if not matches:
            return "No search results found."
        out = []
        for href, raw_title in matches[:limit]:
            title = html.unescape(re.sub(r"<[^>]+>", "", raw_title)).strip()
            if "uddg=" in href:
                m = re.search(r"uddg=([^&]+)", href)
                if m:
                    href = unquote(m.group(1))
            out.append(f"- {title}\n  {href}")
        return "\n\n".join(out)[:MAX_WEB_OUT]
    except Exception as e:
        return f"error searching web: {e}"
