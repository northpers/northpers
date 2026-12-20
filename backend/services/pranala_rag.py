#!/usr/bin/env python3
"""Pranala RAG engine for nPanel search.

Retrieves web context (Google Programmable Search when an API key is set,
otherwise Wikipedia), then asks the local Ollama model for a grounded answer.

Usage: python3 pranala_rag.py "query"
Output: JSON on stdout, never logs.
"""

import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

OLLAMA = os.environ.get("OLLAMA_HOST", "http://127.0.0.1:11434").rstrip("/")
MODEL = os.environ.get("NPANEL_OLLAMA_MODEL", "gemma3:1b")
USER_AGENT = "nPanel-Pranala/0.1"


def fetch_json(url, timeout=12):
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return json.loads(response.read().decode("utf-8", "replace"))


def strip_html(value):
    return re.sub(r"<[^>]+>", "", str(value or "")).strip()


def google_results(query):
    cx = (os.environ.get("NPANEL_GOOGLE_CSE_ID") or "").strip()
    key = (os.environ.get("NPANEL_GOOGLE_CSE_KEY") or os.environ.get("GOOGLE_API_KEY") or "").strip()
    if not cx or not key:
        return []
    params = {"key": key, "cx": cx, "q": query, "num": 4}
    try:
        data = fetch_json("https://www.googleapis.com/customsearch/v1?" + urllib.parse.urlencode(params))
    except Exception:
        return []
    return [
        {
            "title": item.get("title", ""),
            "snippet": item.get("snippet", ""),
            "url": item.get("link", ""),
            "source": "Google",
        }
        for item in (data.get("items") or [])
    ]


def wikipedia_results(query):
    topic = re.sub(r"^(apa itu|apa yang dimaksud dengan|what is|who is|siapa itu)\s+", "", query, flags=re.I).strip() or query
    base = "https://id.wikipedia.org/w/api.php"
    params = {"action": "query", "list": "search", "srsearch": topic, "srlimit": 3, "format": "json", "utf8": 1}
    try:
        data = fetch_json(base + "?" + urllib.parse.urlencode(params))
    except Exception:
        return []
    results = []
    for item in (data.get("query", {}).get("search") or []):
        title = item.get("title", "")
        if not title:
            continue
        extract = ""
        try:
            ex_params = {"action": "query", "prop": "extracts", "exintro": 1, "explaintext": 1, "titles": title, "format": "json", "utf8": 1}
            ex = fetch_json(base + "?" + urllib.parse.urlencode(ex_params))
            for page in ((ex.get("query") or {}).get("pages") or {}).values():
                extract = page.get("extract", "") or ""
                break
        except Exception:
            pass
        results.append({
            "title": title,
            "snippet": strip_html(item.get("snippet", "")) or extract[:220],
            "url": "https://id.wikipedia.org/wiki/" + urllib.parse.quote(title.replace(" ", "_")),
            "source": "Wikipedia",
            "context": extract[:600],
        })
    return results


def build_context(sources):
    parts = []
    for index, source in enumerate(sources[:3], 1):
        text = source.get("context") or source.get("snippet") or ""
        if not text:
            continue
        parts.append(f"[{index}] {source.get('title', '')} ({source.get('url', '')})\n{text}")
    return "\n\n".join(parts)[:800]


def ask_model(query, sources):
    context = build_context(sources)
    prompt = (
        "Kamu adalah Pranala, mesin penjelasan buatan Northpers yang berjalan di dalam nPanel. "
        "Jawab query pengguna dalam bahasa Indonesia dengan penjelasan yang lengkap, jelas, dan terstruktur, maksimal 4 paragraf pendek. "
        "Gunakan konteks di bawah sebagai dasar jawaban (grounding). Jika konteks tidak cukup, sebutkan bagian yang belum pasti. "
        "Jangan mengarang fakta. Jangan memakai heading markdown.\n\n"
        f"Query: {query}\n\nKonteks:\n{context or '(tidak ada konteks)'}"
    )
    payload = json.dumps({
        "model": MODEL,
        "prompt": prompt,
        "stream": False,
        "keep_alive": "30m",
        "options": {"num_predict": 120},
    }).encode("utf-8")
    request = urllib.request.Request(OLLAMA + "/api/generate", data=payload, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(request, timeout=90) as response:
        data = json.loads(response.read().decode("utf-8", "replace"))
    text = str(data.get("response", "")).strip()
    if text and data.get("done_reason") == "length":
        text += "..."
    return text


def main():
    started = time.time()
    query = " ".join(sys.argv[1:]).strip()
    if not query:
        try:
            query = str(json.loads(sys.stdin.read() or "{}").get("query", "")).strip()
        except Exception:
            query = ""
    if not query:
        print(json.dumps({"error": "query required"}))
        return 1

    sources = google_results(query) or wikipedia_results(query)
    answer = ""
    try:
        answer = ask_model(query, sources)
    except Exception:
        answer = ""

    payload = {
        "answer": {
            "source": "ollama" if answer else "",
            "model": MODEL,
            "text": answer,
            "durationMs": int((time.time() - started) * 1000),
        },
        "web": [{key: value for key, value in source.items() if key != "context"} for source in sources],
    }
    print(json.dumps(payload, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
