# BenefitsLab

A sample benefits review desk built with React, TypeScript and FastAPI. Follow a fictional claim from intake through document checks and review. Search the eight-section sample handbook and export the filtered queue as CSV.

[Open the browser demo](https://benefits-lab-nagss29.splendidduck129.chatgpt.site/)

**Use synthetic data only.** A completed review records an administrative step. It never authorises a payment. The app has no production authentication. Keep the API on localhost.

## Try it in one minute

1. Open the public demo or open docs/index.html in a modern browser. The demo stores its own sample records in localStorage. It requires storage permission. It never sends your claims to an API.
2. Choose Missing docs and open DEMO-1046. Mark the outstanding sample documents received, start review and complete it.
3. Open Activity to inspect the history. In Policy library, search for “hospital stay” to find section 2.2.
4. Create a new clinic visit to see the document checklist. Export CSV downloads all records matching your filters.

## Run the full stack locally

The API version starts with an empty database. The React bundle is already built. From the folder containing main.py, in Windows PowerShell with Python 3.12 installed, run

    py -m venv .venv
    .\.venv\Scripts\python.exe -m pip install -r requirements.txt
    .\.venv\Scripts\python.exe -m unittest -v
    .\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000

On macOS or Linux use python3 for the first command and .venv/bin/python for the remaining commands. Visit http://127.0.0.1:8000 in your browser. API documentation is under /desk/docs and /lens/docs. Stop with Ctrl+C.

SQLite is the default. Set DATABASE_URL before launching to use an existing PostgreSQL database with table creation privileges. PowerShell example with placeholders

    $env:DATABASE_URL = "postgresql://USER:PASSWORD@localhost:5432/benefitslab"

Use a new development database. No SQLite data is copied automatically. Keep credentials out of source control. An optional OLLAMA_MODEL environment variable enables local reranking of handbook matches when Ollama is running. The browser version uses a precomputed TF-IDF index instead.

## Development

- ui/app.tsx contains the workspace, review, handbook and activity components. ui/data.ts switches between browser storage and REST calls. ui/app.css holds the responsive styles.
- In ui with Node 24 installed, run npm ci and then node build.mjs. This rebuilds both docs/index.html (standalone) and index.html (FastAPI). Commit both when editing the UI.
- claims.py validates input, tracks stage transitions and maintains history. Duplicate references with conflicting payloads return HTTP 409. The complete endpoint records receipt of outstanding sample documents. No files are uploaded.
- Run python -m unittest -v from the root. Set TEST_DATABASE_URL to a disposable PostgreSQL database to include the integration test. It creates and removes a temporary schema. The GitHub Actions workflow builds the UI and runs tests with PostgreSQL on pushes and pull requests.
- Optional browser check using the same Python environment. Run python -m pip install playwright, then python -m playwright install chromium and python browser_check.py. CHROME_PATH can point to an existing Chromium binary. The desktop test routes browser requests through FastAPI TestClient.
- Third-party notices for Inter, React and Lucide are in ui. The public demo and the local app have separate records. No Microsoft Power Platform connection is configured.
