from pathlib import Path
from fastapi import FastAPI
from fastapi.responses import FileResponse
from claims import app as claims
from policy import app as policy

app = FastAPI(title="Benefits Lab")
app.mount("/desk", claims)
app.mount("/lens", policy)


@app.get("/")
def demo():
    return FileResponse(Path(__file__).with_name("index.html"))
