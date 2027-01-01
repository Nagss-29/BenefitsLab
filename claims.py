"""Local claims intake. No decisions about coverage or payouts."""
import os
import sqlite3
from contextlib import contextmanager
from typing import Literal
from uuid import uuid4

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, ConfigDict, Field

app = FastAPI(title="ClaimDesk")
required = {"visit": ["invoice", "prescription"], "hospital": ["invoice", "discharge_summary"]}


class Intake(BaseModel):
    model_config = ConfigDict(extra="forbid")
    reference: str = Field(pattern=r"^DEMO-[0-9]{3,8}$")
    category: Literal["visit", "hospital"]
    rupees: int = Field(strict=True, gt=0, le=10000000)
    documents: set[Literal["invoice", "prescription", "discharge_summary"]]


class Database:
    def __init__(self, raw, postgres):
        self.raw, self.postgres = raw, postgres

    def execute(self, sql, values=()):
        return self.raw.execute(sql.replace("?", "%s") if self.postgres else sql, values)


@contextmanager
def database():
    url = os.getenv("DATABASE_URL")
    if url:
        import psycopg
        from psycopg.rows import dict_row
        raw = psycopg.connect(url, row_factory=dict_row)
        sequence = "seq BIGSERIAL PRIMARY KEY,"
        timestamp = "TIMESTAMPTZ"
    else:
        raw = sqlite3.connect(os.getenv("CLAIMS_DB", "demo.sqlite"))
        raw.row_factory = sqlite3.Row
        sequence = ""
        timestamp = "TEXT"
    db = Database(raw, bool(url))
    try:
        with raw:
            db.execute("""CREATE TABLE IF NOT EXISTS claims(
                id TEXT PRIMARY KEY, reference TEXT UNIQUE, payload TEXT, stage TEXT)""")
            db.execute(f"""CREATE TABLE IF NOT EXISTS events(
                {sequence} id TEXT REFERENCES claims(id), stage TEXT,
                recorded {timestamp} DEFAULT CURRENT_TIMESTAMP)""")
            db.execute("CREATE INDEX IF NOT EXISTS events_claim ON events(id)")
            yield db
    finally:
        raw.close()


def details(db, key):
    row = db.execute("SELECT * FROM claims WHERE id=?", (key,)).fetchone()
    if not row:
        raise HTTPException(404, "Unknown claim")
    data = Intake.model_validate_json(row["payload"])
    if row["stage"] != "incomplete":
        data.documents.update(required[data.category])
    events = db.execute("SELECT stage, recorded FROM events WHERE id=? ORDER BY " + ("seq" if db.postgres else "rowid"), (key,))
    return dict(id=key, **data.model_dump(), stage=row["stage"],
                missing=sorted(set(required[data.category]) - data.documents),
                history=[dict(e) for e in events])


@app.post("/claims")
def create(data: Intake):
    key = str(uuid4())
    stage = "incomplete" if set(required[data.category]) - data.documents else "queued"
    with database() as db:
        inserted = db.execute("INSERT INTO claims VALUES (?,?,?,?) ON CONFLICT(reference) DO NOTHING",
                              (key, data.reference, data.model_dump_json(), stage))
        if not inserted.rowcount:
            prior = db.execute("SELECT * FROM claims WHERE reference=?", (data.reference,)).fetchone()
            if Intake.model_validate_json(prior["payload"]) != data:
                raise HTTPException(409, "Reference already used with other details")
            return details(db, prior["id"])
        db.execute("INSERT INTO events(id,stage) VALUES (?,?)", (key, stage))
        return details(db, key)


@app.get("/claims/{key}")
def read(key: str):
    with database() as db:
        return details(db, key)


@app.post("/claims/{key}/advance")
def advance(key: str):
    with database() as db:
        lock_claim(db, key)
        current = details(db, key)
        stage = {"queued": "in_review", "in_review": "reviewed"}.get(current["stage"])
        if not stage:
            raise HTTPException(409, "Incomplete or already reviewed")
        db.execute("UPDATE claims SET stage=? WHERE id=?", (stage, key))
        db.execute("INSERT INTO events(id,stage) VALUES (?,?)", (key, stage))
        return details(db, key)

def lock_claim(db, key):
    if db.postgres:
        db.execute("SELECT id FROM claims WHERE id=? FOR UPDATE", (key,))
    else:
        db.execute("BEGIN IMMEDIATE")


@app.get("/claims")
def queue():
    with database() as db:
        seq = "seq" if db.postgres else "rowid"
        rows = db.execute(f"""SELECT c.id FROM claims c JOIN events e ON c.id=e.id
                              GROUP BY c.id ORDER BY MIN(e.{seq}) DESC""").fetchall()
        return [details(db, row["id"]) for row in rows]


@app.post("/claims/{key}/complete")
def receive_documents(key: str):
    """Mark all outstanding sample documents received, retaining original intake for retries."""
    with database() as db:
        lock_claim(db, key)
        current = details(db, key)
        if current["stage"] != "incomplete":
            raise HTTPException(409, "No outstanding documents")
        db.execute("UPDATE claims SET stage='queued' WHERE id=?", (key,))
        db.execute("INSERT INTO events(id,stage) VALUES (?,?)", (key, "queued"))
        return details(db, key)
