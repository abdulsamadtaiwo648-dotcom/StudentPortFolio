import uuid
from collections.abc import Iterator
from datetime import UTC, datetime
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.database import make_engine, make_session_factory
from app.models import ActionRecord, Base, MemoryRecord
from app.schemas import ActionOut, MemoryIn, MemoryOut, SearchOut
from app.search import matches

def create_app(settings: Settings | None = None) -> FastAPI:
    config = settings or get_settings()
    engine = make_engine(config.database_url)
    Base.metadata.create_all(engine)
    factory = make_session_factory(engine)

    app = FastAPI(title="MEMORA API", version="0.1.0")
    app.state.session_factory = factory

    def get_session() -> Iterator[Session]:
        session = factory()
        try:
            yield session
        finally:
            session.close()

    SessionDep = Annotated[Session, Depends(get_session)]

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.post("/v1/memories", status_code=status.HTTP_201_CREATED, response_model=MemoryOut)
    def create_memory(payload: MemoryIn, session: SessionDep) -> MemoryOut:
        memory_id = f"mem_{uuid.uuid4().hex}"
        record = MemoryRecord(
            id=memory_id,
            text=payload.text,
            category=payload.category,
            source=payload.source,
            entities="\n".join(payload.entities),
            created_at=payload.created_at.astimezone(UTC),
        )
        if payload.action is not None:
            due = payload.action.due_at.astimezone(UTC) if payload.action.due_at else None
            record.action = ActionRecord(
                id=f"act_{uuid.uuid4().hex}",
                title=payload.action.title,
                due_at=due,
                status="pending",
                hazard=payload.action.hazard,
            )
        session.add(record)
        session.commit()
        session.refresh(record)
        return _to_out(record)

    @app.get("/v1/memories", response_model=list[MemoryOut])
    def list_memories(
        session: SessionDep,
        limit: Annotated[int, Query(ge=1, le=200)] = 50,
    ) -> list[MemoryOut]:
        rows = session.scalars(
            select(MemoryRecord).order_by(MemoryRecord.created_at.desc()).limit(limit)
        ).all()
        return [_to_out(row) for row in rows]

    @app.get("/v1/memories/search", response_model=SearchOut)
    def search(
        session: SessionDep,
        q: Annotated[str, Query(min_length=1, max_length=200)],
    ) -> SearchOut:
        rows = session.scalars(select(MemoryRecord).order_by(MemoryRecord.created_at.desc())).all()
        hits = []
        for row in rows:
            action_title = row.action.title if row.action else ""
            haystack = " ".join([row.text, row.category, row.entities.replace("\n", " "), action_title])
            if matches(q, haystack):
                hits.append(_to_out(row))
        description = (
            f'Stored memories matching "{q.strip()}"' if hits else "No stored memory matches this search."
        )
        return SearchOut(query=q, description=description, results=hits[:50])

    @app.delete("/v1/memories/{memory_id}", status_code=status.HTTP_204_NO_CONTENT)
    def delete_memory(memory_id: str, session: SessionDep) -> Response:
        record = session.get(MemoryRecord, memory_id)
        if record is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Memory not found")
        session.delete(record)
        session.commit()
        return Response(status_code=status.HTTP_204_NO_CONTENT)

    return app


def _to_out(record: MemoryRecord) -> MemoryOut:
    action = None
    if record.action is not None:
        action = ActionOut(
            id=record.action.id,
            title=record.action.title,
            due_at=record.action.due_at,
            status=record.action.status,  # type: ignore[arg-type]
            hazard=record.action.hazard,
        )
    return MemoryOut(
        id=record.id,
        text=record.text,
        category=record.category,  # type: ignore[arg-type]
        source=record.source,  # type: ignore[arg-type]
        entities=[item for item in record.entities.split("\n") if item],
        created_at=record.created_at,
        action=action,
    )

