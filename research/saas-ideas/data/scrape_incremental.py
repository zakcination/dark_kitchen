#!/usr/bin/env python3
"""Incrementally scrape a public TG channel back to a known last-seen post id."""
import json, os, re, ssl, sys, time, urllib.request
from bs4 import BeautifulSoup

CA = "/root/.ccr/ca-bundle.crt"
ctx = ssl.create_default_context(cafile=CA)
proxy = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy")
handlers = [urllib.request.HTTPSHandler(context=ctx)]
if proxy:
    handlers.append(urllib.request.ProxyHandler({"https": proxy, "http": proxy}))
opener = urllib.request.build_opener(*handlers)
opener.addheaders = [("User-Agent", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36")]


def fetch(channel, before=None):
    url = f"https://t.me/s/{channel}"
    if before:
        url += f"?before={before}"
    for attempt in range(5):
        try:
            with opener.open(url, timeout=30) as r:
                return r.read().decode("utf-8")
        except Exception as e:
            print(f"  retry {attempt+1} before={before}: {e}", file=sys.stderr)
            time.sleep(2 ** (attempt + 1))
    return ""


def parse(html):
    soup = BeautifulSoup(html, "lxml")
    out = []
    for m in soup.select("div.tgme_widget_message"):
        mm = re.search(r"/(\d+)$", m.get("data-post", ""))
        if not mm:
            continue
        t = m.select_one("time[datetime]")
        body = m.select_one(".tgme_widget_message_text")
        text = ""
        if body:
            for br in body.find_all("br"):
                br.replace_with("\n")
            text = body.get_text("\n", strip=False).strip()
        views = m.select_one(".tgme_widget_message_views")
        out.append({
            "id": int(mm.group(1)),
            "date": t["datetime"] if t else None,
            "views": views.get_text(strip=True) if views else None,
            "text": text,
        })
    return out


def scrape_since(channel, last_id, max_pages=60):
    """Walk back from newest until we reach last_id."""
    found, before, pages = {}, None, 0
    while pages < max_pages:
        html = fetch(channel, before)
        if not html:
            break
        posts = parse(html)
        if not posts:
            break
        for p in posts:
            if p["id"] > last_id:
                found[p["id"]] = p
        mn = min(p["id"] for p in posts)
        pages += 1
        print(f"  page {pages}: ids {mn}..{max(p['id'] for p in posts)}, new so far {len(found)}")
        if mn <= last_id:
            break
        before = mn
        time.sleep(0.5)
    return sorted(found.values(), key=lambda p: p["id"])


if __name__ == "__main__":
    channel, last_id, out = sys.argv[1], int(sys.argv[2]), sys.argv[3]
    print(f"=== {channel}: scraping posts newer than id {last_id} ===")
    new = scrape_since(channel, last_id)
    json.dump(new, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    if new:
        print(f"saved {len(new)} new posts ({new[0]['date'][:10]} .. {new[-1]['date'][:10]}) -> {out}")
    else:
        print("no new posts")
