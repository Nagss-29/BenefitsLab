import os
import tempfile
import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient
from main import app
from policy import select
import httpx

client = TestClient(app)
path = "/desk/claims"
sample = dict(reference="DEMO-123", category="visit", rupees=400, documents=["invoice", "prescription"])


class LabTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        env = patch.dict(os.environ, DATABASE_URL="", CLAIMS_DB=temp.name+"/data.db", OLLAMA_MODEL="")
        env.start()
        self.addCleanup(env.stop)

    def create(self, **changes):
        return client.post(path, json=sample | changes)

    def test_retry(self):
        self.assertEqual(self.create().json(), self.create(documents=sample["documents"][::-1]).json())

    def test_conflict(self):
        self.create()
        self.assertEqual(self.create(rupees=500).status_code, 409)

    def test_validation(self):
        for bad in [dict(rupees=-1), dict(rupees=1.5), dict(name="extra"), dict(reference="abc")]:
            self.assertEqual(self.create(**bad).status_code, 422)

    def test_missing(self):
        res = self.create(category="hospital").json()
        self.assertEqual(res["missing"], ["discharge_summary"])
        self.assertEqual(client.post(path+"/"+res["id"]+"/advance").status_code, 409)

    def test_history(self):
        url = path+"/"+self.create().json()["id"]
        for step in ("in_review", "reviewed"):
            self.assertEqual(client.post(url+"/advance").json()["stage"], step)
        self.assertEqual(client.post(url+"/advance").status_code, 409)
        self.assertEqual(len(client.get(url).json()["history"]), 3)

    def test_unknown(self):
        self.assertEqual(client.get(path+"/none").status_code, 404)

    def test_retrieval(self):
        cases = {"How do I add my spouse?":"1.1", "When can parents enroll?":"1.2",
                 "What documents do I need for a clinic visit?":"2.1", "hospital stay":"2.2",
                 "What is the filing deadline?":"3.1", "Track status":"3.2",
                 "Where is my digital card?":"4.1", "How to fix a typo?":"4.2",
                 "Is dental surgery covered?":None, "parking permit":None}
        for q, expected in cases.items():
            with self.subTest(q=q):
                self.assertEqual(client.post("/lens/search",json={"question":q}).json()["section"],expected)

    def test_invalid_model_output(self):
        with patch.dict(os.environ, OLLAMA_MODEL="mock"), patch("policy.httpx.post") as post:
            post.return_value.json.return_value = {"response":"invented"}
            self.assertIsNone(select("test", ["1.1","1.2"]))
            post.return_value.json.return_value = {"response":"1.2"}
            self.assertEqual(select("test", ["1.1","1.2"]), "1.2")

    def test_offline(self):
        with patch.dict(os.environ, OLLAMA_MODEL="mock"), patch("policy.httpx.post",side_effect=httpx.ReadTimeout("offline")):
            self.assertIsNone(select("test", ["1.1","1.2"]))

    def test_routes(self):
        for url in ["/","/desk/docs","/lens/docs","/desk/openapi.json","/lens/openapi.json"]:
            self.assertEqual(client.get(url).status_code,200)

    def test_queue_and_completion(self):
        claim = self.create(documents=[]).json()
        url = path+"/"+claim["id"]+"/complete"
        self.assertEqual(client.post(url).json()["missing"], [])
        self.assertEqual(client.post(url).status_code, 409)
        self.assertEqual(self.create(documents=[]).json()["stage"], "queued")
        self.create(reference="DEMO-456")
        rows = client.get(path).json()
        self.assertEqual([r["reference"] for r in rows], ["DEMO-456","DEMO-123"])
        self.assertEqual(len(rows[1]["history"]), 2)
