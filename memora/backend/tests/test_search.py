from app.search import matches, tokenize


def test_tokenize_drops_stop_words():
    assert tokenize("What did I promise?") == ["promise"]


def test_matches_any_meaningful_word():
    assert matches("python decorators", "Decorators wrap functions")
    assert not matches("kubernetes", "Decorators wrap functions")


def test_empty_meaningful_query_matches_nothing():
    assert not matches("the a", "anything at all")
