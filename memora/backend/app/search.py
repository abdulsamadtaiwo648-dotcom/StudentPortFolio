"""Keyword search over stored memories. It only returns records that exist; nothing is generated."""

import re

STOP_WORDS = frozenset(
    {
        "a", "an", "the", "i", "me", "my", "we", "you", "it", "is", "am", "are", "was", "were", "be", "did", "do",
        "what", "when", "who", "that", "this", "to", "of", "in", "on", "at", "for", "with", "and", "or", "about",
        "say", "said", "tell", "told", "someone", "something", "important", "information", "supposed", "have",
        "has", "had",
    }
)


def tokenize(query: str) -> list[str]:
    words = re.findall(r"[a-z0-9']+", query.lower())
    return [word for word in words if len(word) > 1 and word not in STOP_WORDS]


def matches(query: str, haystack: str) -> bool:
    """True when any meaningful query word appears in the haystack (case-insensitive)."""
    lowered = haystack.lower()
    return any(token in lowered for token in tokenize(query))
