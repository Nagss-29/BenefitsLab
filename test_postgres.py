"""Test only in a disposable development database. Creates and removes a private test schema."""
import os
import unittest
from uuid import uuid4
from unittest.mock import patch
from fastapi.testclient import TestClient
from main import app


@unittest.skipUnless(os.getenv("TEST_DATABASE_URL"), "Set TEST_DATABASE_URL for PostgreSQL")
class PostgresTest(unittest.TestCase):
    def test_claim_lifecycle(self):
        import psycopg
        schema = 'lab_' + uuid4().hex
        url = os.environ['TEST_DATABASE_URL']
        with psycopg.connect(url, autocommit=True) as db:
            db.execute(f'CREATE SCHEMA {schema}')
            try:
                with patch.dict(os.environ, DATABASE_URL=url, PGOPTIONS=f'-c search_path={schema}'):
                    c = TestClient(app)
                    payload = dict(category='visit', rupees=321, documents=[], reference='DEMO-100')
                    path = '/desk/claims'
                    row = c.post(path,json=payload).json()
                    ref = path+'/'+row['id']
                    self.assertEqual(c.post(path,json=payload).json(),row)
                    self.assertEqual(c.post(path,json=payload|dict(rupees=123)).status_code,409)
                    self.assertEqual(c.post(ref+'/advance').status_code,409)
                    self.assertEqual(c.post(ref+'/complete').json()['stage'],'queued')
                    for stage in ('in_review','reviewed'):
                        self.assertEqual(c.post(ref+'/advance').json()['stage'],stage)
                    self.assertEqual(len(c.get(path).json()[0]['history']),4)
            finally:
                db.execute(f'DROP SCHEMA {schema} CASCADE')
