# Benefits Lab

**ClaimDesk** checks sample expense documents and tracks a review. **PolicyLens** searches eight fictional benefit clauses and cites the matching section.

## Browser demo

Open docs/index.html directly or host the docs folder on GitHub Pages. The demo uses the exported TF-IDF vocabulary, weights and document vectors from policy.py. Claims are held in memory for the current tab. The browser version does not call FastAPI, SQLite or Ollama. Run the Python version below to explore the APIs, transaction history and optional local model.

## Python services

Two independent FastAPI projects share a demo page. Built around an invented handbook and synthetic references. No affiliation with an insurer. Local demonstration only. No login, encryption layer or production access controls. Never enter personal, medical or financial records.

## Windows PowerShell · Python 3.11 or 3.12
Open PowerShell in the extracted folder containing main.py.

    py -m venv .venv
    .\.venv\Scripts\python.exe -m pip install -r requirements.txt
    .\.venv\Scripts\python.exe -m unittest -v
    .\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000

Open http://127.0.0.1:8000 and stop with Ctrl+C. On macOS/Linux use python3 and .venv/bin/python instead. For a standalone API substitute claims:app or policy:app for main:app and open /docs.
Dependencies need internet for installation. The default demo works offline. Interactive API docs may require internet to load Swagger assets.

## Demo in two minutes
1. Record DEMO-101 twice. The same reference and input return the existing record. Change the amount and try again to see a conflict. Restore the amount and submit. Advance twice and inspect the history.
2. Change to DEMO-102 and hospital stay. Without a discharge summary the record cannot advance. Incomplete submissions are immutable in this demo. Submit corrected data under a fresh reference. To reset the local sample data, stop the server and remove demo.sqlite.
3. Search for a clinic visit, then dental surgery. The latter should abstain. Try "hospital invoice" for a query matching multiple sections.
4. Inspect /desk/docs and /lens/docs. The tests run against temporary databases.

## ClaimDesk
POST /desk/claims accepts reference, category, integer rupees and document labels. GET /desk/claims/{id} returns the record and audit trail. POST /desk/claims/{id}/advance records one review step. A unique SQLite constraint handles concurrent duplicate creates. The transaction writes both status and event. Advance is not idempotent, so avoid automatically retrying it. This checks document labels only and never authorizes payments.

## PolicyLens
POST /lens/search accepts {"question":"How do I add my spouse?"}. Eight handbook sections plus curated terms are indexed using normalized TF-IDF. Cosine similarity below 0.22 is filtered out. This hand-picked threshold is for the demo. Overlapping terms can produce irrelevant passages. The ten sample questions in test_lab.py are regression checks, not a general accuracy benchmark.

Optional: with Ollama already running locally, set $env:OLLAMA_MODEL to the name of a locally installed text model before starting the server. With multiple matches the service asks the model to select one of up to three IDs. It never renders model prose. Unknown IDs, errors and timeouts revert to lexical ranking. The unit tests mock this service. No model weights are included.

## Before an interview
Explain why changing a reference payload returns HTTP 409, where the SQL transaction starts, and why retrieval can miss paraphrases. Try adding an extra handbook section and test. For production, consider authenticated tenant isolation, audited document storage, a versioned handbook and evaluation on independent queries.
