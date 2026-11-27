#!/usr/bin/env python3
"""Checks that the links on the website still lead somewhere.

Lab pages move, theses get new addresses, conference sites disappear. This script collects every
outside link the site shows (from cv-data.js, so from cv.tex, and from index.html, script.js,
note.html and 404.html), opens each one, and lists the ones that are gone. Pictures and other
files the CV points to inside this repository are checked too.

Only a clear "gone" counts as dead: the page answers 404 or 410, or its address no longer exists.
Many sites refuse automatic visitors (LinkedIn, X, Google Scholar, most journals) or are slow now
and then; those are listed as "could not be checked", never as dead. DOIs are checked with the DOI
registry itself, which always answers.

Run after tex2web.py (it reads cv-data.js):
    python3 cv/checklinks.py            lists dead links, always ends normally
    python3 cv/checklinks.py --strict   ends with an error if a link is dead
The GitHub Action runs it on every push (dead links show as warnings) and with --strict once a
week, so that GitHub sends an email when a link has died.
"""
import json
import re
import socket
import sys
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGES = ['index.html', 'script.js', 'note.html', '404.html']
# links that are not pages for visitors (services the page talks to, namespaces, the site itself)
SKIP = ('w3.org', 'schema.org', 'gc.zgo.at', 'goatcounter.com', 'sebjbauer.github.io', 'localhost', 'api.github.com',
        'search.google.com', '${')
# links known to be fine although they look dead to a script: add them here, e.g. 'https://example.org/page'
IGNORE = []
AGENT = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36'


def collect():
    """{url: where it was found}, and the local files the CV points to"""
    links, files = {}, {}
    src = (ROOT / 'cv-data.js').read_text(encoding='utf-8')
    data = json.loads(re.search(r'=\s*(\{.*\})\s*;?\s*$', src, re.S).group(1))

    def walk(node, where):
        if isinstance(node, dict):
            label = node.get('title') or node.get('where') or node.get('name') or where
            for key, value in node.items():
                if key == 'doi' and value:
                    links.setdefault(f'https://doi.org/{value}', f'cv.tex: {label}')
                elif key in ('image', 'webp') and value:
                    files.setdefault(value, f'cv.tex: {label}')
                else:
                    walk(value, f'cv.tex: {label}')
        elif isinstance(node, list):
            for item in node:
                walk(item, where)
        elif isinstance(node, str) and node.startswith('http'):
            links.setdefault(node, where)

    walk(data, 'cv.tex')
    for page in PAGES:
        text = (ROOT / page).read_text(encoding='utf-8')
        for url in re.findall(r'https?://[^\s"\'<>`\\)]+', text):
            links.setdefault(url.rstrip('.,;'), page)
    links = {u: w for u, w in links.items() if not any(s in u for s in SKIP) and u not in IGNORE}
    return links, files


def check(url):
    """'ok', 'dead: why' or 'unknown: why'"""
    doi = re.match(r'https?://doi\.org/(.+)', url)
    if doi:  # ask the DOI registry: journals themselves often turn scripts away
        url = 'https://doi.org/api/handles/' + urllib.parse.quote(doi.group(1))
    last = 'unknown: no answer'
    for attempt in range(2):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': AGENT, 'Accept': 'text/html,*/*', 'Accept-Language': 'en'})
            with urllib.request.urlopen(req, timeout=25) as r:
                if doi and json.load(r).get('responseCode') != 1:
                    return 'dead: this DOI is not registered'
                return 'ok'
        except urllib.error.HTTPError as e:
            if e.code in (404, 410):
                return f'dead: the page answers {e.code} (not found)'
            last = f'unknown: the site answers {e.code}'  # 403, 429, 5xx …: it is there, but won't talk to a script
            if e.code in (401, 403, 429, 999):
                return last
        except urllib.error.URLError as e:
            if isinstance(e.reason, socket.gaierror):
                last = 'dead: this address no longer exists'
            else:
                last = f'unknown: {e.reason}'
        except Exception as e:  # timeouts, broken connections
            last = f'unknown: {e}'
    return last


def main():
    strict = '--strict' in sys.argv
    links, files = collect()
    with ThreadPoolExecutor(8) as pool:
        results = dict(zip(links, pool.map(check, links)))
    dead = [(u, r[6:], links[u]) for u, r in results.items() if r.startswith('dead')]
    unknown = [(u, r[9:], links[u]) for u, r in results.items() if r.startswith('unknown')]
    dead += [(f, 'this file is not in the repository', w) for f, w in files.items() if not (ROOT / f).exists()]

    print(f'checklinks.py: {len(links)} links and {len(files)} files checked: '
          f'{len(links) + len(files) - len(dead) - len(unknown)} fine, {len(dead)} dead, {len(unknown)} could not be checked')
    for url, why, where in unknown:
        print(f'  could not be checked ({why}): {url}')
    for url, why, where in dead:
        print(f'::warning::Dead link in {where}: {url} ({why})')
    if dead and strict:
        print('::error::Some links on the website are dead (see the warnings above). Fix them in cv/cv.tex or the page they are in; '
              'if one is fine after all, add it to IGNORE in cv/checklinks.py.')
        sys.exit(1)


if __name__ == '__main__':
    try:
        main()
    except SystemExit:
        raise
    except Exception as e:  # no network, or cv-data.js missing: never in the way of the build
        print(f'checklinks.py: skipped ({e})', file=sys.stderr)
