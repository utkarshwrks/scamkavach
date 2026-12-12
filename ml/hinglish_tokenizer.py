"""
ScamKavach tokeniser (Python side).

This MUST produce exactly the same tokens as server/src/tokenizer.js.
Any change here needs the same change there, then retrain so parity.json
is regenerated, then `npm test` in server/.

Rules, tried left to right at each position (first alternative that matches wins):
  1. URL                -> "__url__"   (http(s)://..., www...., domain/path, or domain.tld for known TLDs)
  2. phone-like number  -> "__phone__" (10+ digits; may start with +, digits may be split by
                                        single spaces or dashes; an uppercase X counts as a masked digit,
                                        so 98XXXXXX10 is a phone)
  3. other number       -> "__num__"   (5,000  49.99  1,00,000  ५००)
  4. word               -> lowercased run of Unicode letters + combining marks, with any character
                           repeated 3+ times collapsed to 2 ("pleeeease" -> "pleease")
  5. anything else (punctuation, emoji, symbols) is skipped.

The pattern uses only explicit ASCII classes (no IGNORECASE flag, no \\w, no \\b, no \\s) so that
Python's `regex` module and JavaScript's RegExp with the `u` flag behave identically.
"""
import regex

# Bare domains with no path only count as links if the TLD is in this list,
# otherwise "ok.thanks" or "Mr.Sharma" would become URLs.
TLDS = [
    "com", "in", "net", "org", "ly", "io", "co", "info", "xyz", "top", "link", "site",
    "online", "app", "example", "gov", "live", "click", "shop", "biz", "cc", "club",
    "store", "tk", "ml", "ga", "cf", "gq", "icu", "vip", "ws", "gl", "gd", "tech",
    "website", "page", "cloud", "work",
]


def _ci(word):
    """'com' -> '[cC][oO][mM]' : case-insensitive without the i flag."""
    return "".join(f"[{c}{c.upper()}]" for c in word)


WS = r"\t\n\v\f\r    -     　﻿"
PATH_CHAR = r"[^" + WS + r"<>\"']"
PATH_END = r"[^" + WS + r"<>\"'.,;:!?)\]]"  # a link never ends on trailing punctuation
TLD_ALT = "|".join(_ci(t) for t in TLDS)

URL = (
    r"[Hh][Tt][Tt][Pp][Ss]?://" + PATH_CHAR + r"*" + PATH_END
    + r"|[Ww][Ww][Ww]\." + PATH_CHAR + r"*" + PATH_END
    + r"|(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,}/(?:" + PATH_CHAR + r"*" + PATH_END + r")?"
    + r"|(?:[A-Za-z0-9-]+\.)+(?:" + TLD_ALT + r")(?![A-Za-z0-9-])"
)
PHONE = r"\+?[0-9](?:[ -]?[0-9]|X){9,}"
NUM = r"[0-9०-९]+(?:[.,][0-9०-९]+)*"
WORD = r"[\p{L}\p{M}]+"

TOKEN_PATTERN = "(" + URL + ")|(" + PHONE + ")|(" + NUM + ")|(" + WORD + ")"
TOKEN_RE = regex.compile(TOKEN_PATTERN)
REPEAT_RE = regex.compile(r"(.)\1{2,}")

TOKENIZER_VERSION = "hinglish-v1"


def tokenize_with_offsets(text):
    """Returns a list of (token, start, end) using Python string indices."""
    out = []
    for m in TOKEN_RE.finditer(text):
        if m.group(1) is not None:
            tok = "__url__"
        elif m.group(2) is not None:
            tok = "__phone__"
        elif m.group(3) is not None:
            tok = "__num__"
        else:
            tok = REPEAT_RE.sub(r"\1\1", m.group(4).lower())
        out.append((tok, m.start(), m.end()))
    return out


def tokenize(text):
    return [t for t, _, _ in tokenize_with_offsets(text)]


if __name__ == "__main__":
    import sys
    for line in sys.argv[1:] or ["Aapka KYC expire!! Click sbi-kyc.example/verify ya call +91 98XXXXXX10, fee Rs 5,000 pleeeease"]:
        print(tokenize(line))
