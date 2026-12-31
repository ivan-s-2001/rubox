"""Deterministic RU-Stress notation and human-review boundary.

Applies to Qwen3-TTS RU-Stress (and to optional Piper reference generation).
No model download, no dictionary or spelling inference at runtime.
"""
from __future__ import annotations
import re
import unicodedata

ACUTE = "\u0301"
VOWELS = "АЕЁИОУЫЭЮЯаеёиоуыэюя"
WORD = r"[А-Яа-яЁё]"
TOKEN = rf"{WORD}[{WORD[1:-1]}{ACUTE}]*"
# Exact game/context phrases only; do not infer the meaning of isolated homographs.
CONTEXT = (
    ("полевой атлас с картами", "полево́й а́тлас с картами"),
    ("дверной замок", "дверной замо́к"),
    ("замок с отведённой дужкой", "замо́к с отведённой дужкой"),
    ("мука для выпечки", "мука́ для выпечки"),
    ("вдали стоял замок", "вдали стоял за́мок"),
)
# Exact unambiguous wordforms, verified actual eSpeak/Piper stress differences.
WORDS = (
    ("электрощитовая", "электрощитова́я"),
    ("распломбировать", "распломбирова́ть"),
    ("премировать", "премирова́ть"),
)


def bare(s: str) -> str:
    return unicodedata.normalize("NFC", s.replace(ACUTE, ""))


def validate_marks(s: str) -> str:
    s = unicodedata.normalize("NFC", s)
    if "[[" in s or "]]" in s:
        raise ValueError("Raw phoneme injection is not permitted")
    for i, ch in enumerate(s):
        if ch == ACUTE and (i == 0 or s[i-1] not in VOWELS):
            raise ValueError("Combining acute must follow a Russian vowel")
    for token in re.findall(TOKEN, s):
        if token.count(ACUTE) > 1:
            raise ValueError("Multiple primary stresses in one Russian word")
    return s


def plus_to_acute(s: str) -> str:
    """Convert only an explicit RUAccent word token; never numeric plus."""
    s = unicodedata.normalize("NFC", s)
    # Whole Cyrillic token with one plus immediately before the vowel.
    pattern = rf"(?<![\w+{ACUTE}])({WORD}*)\+([{VOWELS}])({WORD}*)(?![\w+{ACUTE}])"
    def convert(m):
        left, vowel, right = m.groups()
        if not left and not right:
            return m.group()  # ambiguous isolated plus is not a stress tag
        return left + vowel + ACUTE + right
    return validate_marks(re.sub(pattern, convert, s))


def _case_restore(source: str, marked: str) -> str:
    """Restore source case and characters, allowing stress marks only."""
    src = bare(source)
    if bare(marked).casefold() != src.casefold():
        raise ValueError("Annotation changed wording or ё")
    out = []
    i = 0
    for ch in marked:
        if ch == ACUTE:
            out.append(ch)
        else:
            if i >= len(src):
                raise ValueError("Annotation changed length")
            out.append(src[i])
            i += 1
    if i != len(src):
        raise ValueError("Annotation changed length")
    return validate_marks("".join(out))


def reviewed_stress(text: str) -> str:
    """Only notation conversion and exact reviewed lexicon; preserves words."""
    out = plus_to_acute(text)
    for source, marked in (*CONTEXT, *WORDS):
        pattern = rf"(?<![\w{ACUTE}]){re.escape(source)}(?![\w{ACUTE}])"
        out = re.sub(pattern, lambda m: _case_restore(m.group(), marked), out, flags=re.I)
    return validate_marks(out)


def review_candidate(source: str, suggestion: str) -> dict:
    """RUAccent proposes marks offline; nothing is automatically committed.

    Even е→ё is a spelling/meaning change (все/всё, небо/нёбо), so flagged.
    Candidate is returned for operator review, never selected automatically.
    """
    original = reviewed_stress(source)
    try:
        candidate = plus_to_acute(suggestion)
        safe = _case_restore(original, candidate)
        return {"status": "review-stress", "original": original, "candidate": safe}
    except ValueError as err:
        return {"status": "review-wording", "original": original, "candidate": suggestion, "reason": str(err)}


def approved_override(source: str, marked: str, *, allow_yo: bool = False) -> str:
    """Apply an explicitly reviewed exact annotation; no drift accepted."""
    source = reviewed_stress(source)
    marked = plus_to_acute(marked)
    if allow_yo:
        original, new = bare(source), bare(marked)
        if len(original) != len(new) or any(a != b and (a, b) not in {("е", "ё"), ("Е", "Ё")} for a,b in zip(original,new)):
            raise ValueError("Approved override changed wording")
        return validate_marks(marked)
    return _case_restore(source, marked)
