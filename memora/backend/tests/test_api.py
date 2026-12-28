MEMORY = {
    "text": "Remind me to spread the clothes in five minutes",
    "category": "Household",
    "source": "voice",
    "entities": ["in five minutes", "clothes"],
    "created_at": "2026-12-30T10:00:00+01:00",
    "action": {
        "title": "Spread the clothes",
        "due_at": "2026-12-30T09:05:00+00:00",
        "hazard": True,
    },
}


def test_health(client):
    assert client.get("/health").json() == {"status": "ok"}


def test_create_and_list_memory_with_action(client):
    created = client.post("/v1/memories", json=MEMORY)
    assert created.status_code == 201
    body = created.json()
    assert body["action"]["title"] == "Spread the clothes"
    assert body["action"]["status"] == "pending"
    assert body["action"]["hazard"] is True
    assert body["entities"] == ["in five minutes", "clothes"]

    listed = client.get("/v1/memories").json()
    assert [item["id"] for item in listed] == [body["id"]]


def test_note_without_action(client):
    payload = {**MEMORY, "text": "Python lists are mutable", "action": None, "category": "Note"}
    body = client.post("/v1/memories", json=payload).json()
    assert body["action"] is None


def test_rejects_naive_datetimes(client):
    payload = {**MEMORY, "created_at": "2026-12-30T10:00:00"}
    assert client.post("/v1/memories", json=payload).status_code == 422


def test_rejects_unknown_fields_and_categories(client):
    assert client.post("/v1/memories", json={**MEMORY, "owner": "x"}).status_code == 422
    assert client.post("/v1/memories", json={**MEMORY, "category": "Bogus"}).status_code == 422


def test_rejects_blank_and_oversized_text(client):
    assert client.post("/v1/memories", json={**MEMORY, "text": "   "}).status_code == 422
    assert client.post("/v1/memories", json={**MEMORY, "text": "x" * 2001}).status_code == 422


def test_search_returns_only_stored_matches(client):
    client.post("/v1/memories", json=MEMORY)
    hit = client.get("/v1/memories/search", params={"q": "clothes"}).json()
    assert len(hit["results"]) == 1
    miss = client.get("/v1/memories/search", params={"q": "kubernetes"}).json()
    assert miss["results"] == []
    assert "No stored memory" in miss["description"]


def test_search_rejects_empty_query(client):
    assert client.get("/v1/memories/search", params={"q": ""}).status_code == 422


def test_delete_memory_removes_its_action(client):
    body = client.post("/v1/memories", json=MEMORY).json()
    assert client.delete(f"/v1/memories/{body['id']}").status_code == 204
    assert client.get("/v1/memories").json() == []
    assert client.delete(f"/v1/memories/{body['id']}").status_code == 404
