// ScamKavach tokeniser (JavaScript side).
//
// This MUST produce exactly the same tokens as ml/hinglish_tokenizer.py.
// The parity test (npm test) checks this on every string in server/model/parity.json.
//
// Rules, tried left to right at each position (first alternative that matches wins):
//   1. URL               -> "__url__"
//   2. phone-like number -> "__phone__"  (10+ digits, optional +, single spaces/dashes between
//                                        digits, uppercase X counts as a masked digit)
//   3. other number      -> "__num__"
//   4. word              -> lowercased run of Unicode letters + combining marks, any character
//                           repeated 3+ times collapsed to 2
//   5. everything else (punctuation, emoji) is skipped.
//
// Only explicit ASCII classes are used (no i flag, no \w, \b or \s), because those differ
// between JavaScript and Python. Unicode letters are matched with \p{L}\p{M} and the u flag.

const TLDS = [
  'com', 'in', 'net', 'org', 'ly', 'io', 'co', 'info', 'xyz', 'top', 'link', 'site',
  'online', 'app', 'example', 'gov', 'live', 'click', 'shop', 'biz', 'cc', 'club',
  'store', 'tk', 'ml', 'ga', 'cf', 'gq', 'icu', 'vip', 'ws', 'gl', 'gd', 'tech',
  'website', 'page', 'cloud', 'work',
];

// 'com' -> '[cC][oO][mM]' : case-insensitive without the i flag
const ci = (word) => [...word].map((c) => `[${c}${c.toUpperCase()}]`).join('');

const WS = String.raw`\t\n\v\f\r    -     　﻿`;
const PATH_CHAR = String.raw`[^${WS}<>"']`;
const PATH_END = String.raw`[^${WS}<>"'.,;:!?)\]]`;
const TLD_ALT = TLDS.map(ci).join('|');

const URL =
  String.raw`[Hh][Tt][Tt][Pp][Ss]?://${PATH_CHAR}*${PATH_END}` +
  String.raw`|[Ww][Ww][Ww]\.${PATH_CHAR}*${PATH_END}` +
  String.raw`|(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,}/(?:${PATH_CHAR}*${PATH_END})?` +
  String.raw`|(?:[A-Za-z0-9-]+\.)+(?:${TLD_ALT})(?![A-Za-z0-9-])`;
const PHONE = String.raw`\+?[0-9](?:[ -]?[0-9]|X){9,}`;
const NUM = String.raw`[0-9०-९]+(?:[.,][0-9०-९]+)*`;
const WORD = String.raw`[\p{L}\p{M}]+`;

const TOKEN_PATTERN = `(${URL})|(${PHONE})|(${NUM})|(${WORD})`;
const TOKEN_RE = new RegExp(TOKEN_PATTERN, 'gu');
const REPEAT_RE = /(.)\1{2,}/gu;

export const TOKENIZER_VERSION = 'hinglish-v1';

/**
 * @returns {{token: string, start: number, end: number}[]}
 *   start/end are JavaScript string indices into the original text, so the
 *   server can return the exact original link, number or word to highlight.
 */
export function tokenizeWithOffsets(text) {
  const out = [];
  for (const m of text.matchAll(TOKEN_RE)) {
    let token;
    if (m[1] !== undefined) token = '__url__';
    else if (m[2] !== undefined) token = '__phone__';
    else if (m[3] !== undefined) token = '__num__';
    else token = m[4].toLowerCase().replace(REPEAT_RE, '$1$1');
    out.push({ token, start: m.index, end: m.index + m[0].length });
  }
  return out;
}

export function tokenize(text) {
  return tokenizeWithOffsets(text).map((t) => t.token);
}
