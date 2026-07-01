#!/usr/bin/env python3
"""Scrape public Telegram channel t.me/s/your_pet_project back to a cutoff date."""
import json, os, re, ssl, sys, time, urllib.request
from bs4 import BeautifulSoup

CHANNEL = "your_pet_project"
CUTOFF = "2024-07-01"
OUT = os.path.join(os.path.dirname(__file__), "posts.json")
CA = "/root/.ccr/ca-bundle.crt"

ctx = ssl.create_default_context(cafile=CA)
proxy = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy")
handlers = [urllib.request.HTTPSHandler(context=ctx)]
if proxy:
    handlers.append(urllib.request.ProxyHandler({"https": proxy, "http": proxy}))
opener = urllib.request.build_opener(*handlers)
opener.addheaders = [("User-Agent", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36")]

def fetch(before=None):
    url = f"https://t.me/s/{CHANNEL}"
    if before:
        url += f"?before={before}"
    for attempt in range(4):
        try:
            with opener.open(url, timeout=30) as r:
                return r.read().decode("utf-8")
        except Exception as e:
            print(f"  retry {attempt+1} for before={before}: {e}", file=sys.stderr)
            time.sleep(2 ** (attempt + 1))
    raise RuntimeError(f"failed to fetch before={before}")

def parse(html):
    soup = BeautifulSoup(html, "lxml")
    posts = []
    for msg in soup.select("div.tgme_widget_message"):
        data_post = msg.get("data-post", "")
        m = re.search(r"/(\d+)$", data_post)
        if not m:
            continue
        pid = int(m.group(1))
        t = msg.select_one("time[datetime]")
        date = t["datetime"] if t else None
        body = msg.select_one(".tgme_widget_message_text")
        text = ""
        if body:
            for br in body.find_all("br"):
                br.replace_with("\n")
            text = body.get_text("\n", strip=False).strip()
        views_el = msg.select_one(".tgme_widget_message_views")
        views = views_el.get_text(strip=True) if views_el else None
        links = sorted({a["href"] for a in (body.find_all("a", href=True) if body else [])})
        fwd = msg.select_one(".tgme_widget_message_forwarded_from_name")
        posts.append({
            "id": pid,
            "date": date,
            "views": views,
            "forwarded_from": fwd.get_text(strip=True) if fwd else None,
            "links": links,
            "text": text,
        })
    return posts

all_posts = {}
before = None
pages = 0
while pages < 100:
    html = fetch(before)
    posts = parse(html)
    if not posts:
        print("no posts on page, stopping")
        break
    new = [p for p in posts if p["id"] not in all_posts]
    for p in posts:
        all_posts[p["id"]] = p
    min_id = min(p["id"] for p in posts)
    min_date = min(p["date"] for p in posts if p["date"])
    pages += 1
    print(f"page {pages}: ids {min_id}..{max(p['id'] for p in posts)}, oldest {min_date}, total {len(all_posts)}")
    if min_date < CUTOFF or min_id <= 1 or not new:
        break
    before = min_id
    time.sleep(0.7)

result = sorted(all_posts.values(), key=lambda p: p["id"])
result = [p for p in result if p["date"] and p["date"] >= CUTOFF]
with open(OUT, "w", encoding="utf-8") as f:
    json.dump(result, f, ensure_ascii=False, indent=1)
print(f"saved {len(result)} posts (since {CUTOFF}) to {OUT}")
