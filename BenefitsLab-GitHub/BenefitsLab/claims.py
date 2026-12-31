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


@contextmanager
def database():
    db = sqlite3.connect(os.getenv("CLAIMS_DB", "demo.sqlite"))
    db.row_factory = sqlite3.Row
    try:
        with db:
            db.execute("""CREATE TABLE IF NOT EXISTS claims(
                id TEXT PRIMARY KEY, reference TEXT UNIQUE, payload TEXT, stage TEXT)""")
            db.execute("""CREATE TABLE IF NOT EXISTS events(
                id TEXT, stage TEXT, recorded TEXT DEFAULT CURRENT_TIMESTAMP)""")
            yield db
    finally:
        db.close()


def details(db, key):
    row = db.execute("SELECT * FROM claims WHERE id=?", (key,)).fetchone()
    if not row:
        raise HTTPException(404, "Unknown claim")
    data = Intake.model_validate_json(row["payload"])
    events = db.execute("SELECT stage, recorded FROM events WHERE id=? ORDER BY rowid", (key,))
    return dict(id=key, **data.model_dump(), stage=row["stage"],
                missing=sorted(set(required[data.category]) - data.documents),
                history=[dict(e) for e in events])


@app.post("/claims")
def create(data: Intake):
    key = str(uuid4())
    stage = "incomplete" if set(required[data.category]) - data.documents else "queued"
    with database() as db:
        inserted = db.execute("INSERT OR IGNORE INTO claims VALUES (?,?,?,?)",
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
        db.execute("BEGIN IMMEDIATE")
        current = details(db, key)
        stage = {"queued": "in_review", "in_review": "reviewed"}.get(current["stage"])
        if not stage:
            raise HTTPException(409, "Incomplete or already reviewed")
        db.execute("UPDATE claims SET stage=? WHERE id=?", (stage, key))
        db.execute("INSERT INTO events(id,stage) VALUES (?,?)", (key, stage))
        return details(db, key)
