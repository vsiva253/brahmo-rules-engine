"""
One-shot loader: pushes supabase/schema.sql then seed.sql into the project DB.

Usage:  PGPASSWORD=... python backend/load_supabase.py
Tries the direct host first, then the regional session pooler (IPv4-friendly).
"""
import os
import sys

import psycopg

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = "zcwprgxecpgjwjajrsfw"
REGION = "ap-northeast-1"
PWD = os.environ["PGPASSWORD"]

CANDIDATES = [
    # (label, conninfo)
    ("direct",
     f"host=db.{REF}.supabase.co port=5432 dbname=postgres user=postgres "
     f"password={PWD} sslmode=require connect_timeout=10"),
    ("session-pooler",
     f"host=aws-0-{REGION}.pooler.supabase.com port=5432 dbname=postgres "
     f"user=postgres.{REF} password={PWD} sslmode=require connect_timeout=10"),
    ("transaction-pooler",
     f"host=aws-0-{REGION}.pooler.supabase.com port=6543 dbname=postgres "
     f"user=postgres.{REF} password={PWD} sslmode=require connect_timeout=10"),
]


def connect():
    last = None
    for label, conninfo in CANDIDATES:
        try:
            conn = psycopg.connect(conninfo, autocommit=True)
            print(f"[load] connected via {label}")
            return conn
        except Exception as e:  # noqa: BLE001
            print(f"[load] {label} failed: {str(e)[:120]}")
            last = e
    raise SystemExit(f"[load] all connection methods failed: {last}")


def run_file(conn, path):
    with open(path, encoding="utf-8") as f:
        sql = f.read()
    with conn.cursor() as cur:
        cur.execute(sql)
    print(f"[load] ran {os.path.basename(path)}")


RESET_SQL = """
DROP TABLE IF EXISTS audit_log, edges, knowledge_nodes, users,
                     hierarchy_levels, organizations CASCADE;
"""


def main():
    conn = connect()
    with conn.cursor() as cur:        # idempotent: clean slate on every run
        cur.execute(RESET_SQL)
    print("[load] reset existing tables")
    run_file(conn, os.path.join(ROOT, "supabase", "schema.sql"))
    run_file(conn, os.path.join(ROOT, "supabase", "seed.sql"))
    with conn.cursor() as cur:
        for t in ("organizations", "hierarchy_levels", "users",
                  "knowledge_nodes", "edges"):
            cur.execute(f"SELECT COUNT(*) FROM {t}")
            print(f"  {t}: {cur.fetchone()[0]}")
    conn.close()
    print("[load] done")


if __name__ == "__main__":
    main()
