"""
Analytics Service: Performance & EXPLAIN Helpers.
Executes EXPLAIN ANALYZE for benchmarking and diagnostic views.
"""
from typing import Dict, Any, List
import json
from esports_dwh.db import query_all, query_one


def explain_query(sql_query: str, params: tuple = (), use_test_db: bool = False) -> Dict[str, Any]:
    """Executes EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) and returns query plan dict."""
    explain_sql = f"EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) {sql_query}"
    res = query_one(explain_sql, params, use_test_db=use_test_db)
    if res and "QUERY PLAN" in res:
        plan_obj = res["QUERY PLAN"]
        if isinstance(plan_obj, list) and len(plan_obj) > 0:
            return plan_obj[0]
        elif isinstance(plan_obj, dict):
            return plan_obj
    return {}


def explain_query_text(sql_query: str, params: tuple = (), use_test_db: bool = False) -> List[str]:
    """Executes EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT) and returns list of lines."""
    explain_sql = f"EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT) {sql_query}"
    rows = query_all(explain_sql, params, use_test_db=use_test_db)
    return [row["QUERY PLAN"] for row in rows if "QUERY PLAN" in row]
