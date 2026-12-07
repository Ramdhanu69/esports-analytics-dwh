"""
Database connectivity and query execution using psycopg.
"""
import contextlib
from typing import Any, Dict, Generator, List, Optional, Tuple
import psycopg
from psycopg.rows import dict_row
from backend.app.core.config import settings


@contextlib.contextmanager
def get_db_cursor(autocommit: bool = False) -> Generator[psycopg.Cursor, None, None]:
    """Provide a database connection and cursor context."""
    conn = psycopg.connect(settings.DATABASE_URL, autocommit=autocommit)
    try:
        with conn.cursor() as cur:
            yield cur
        if not autocommit:
            conn.commit()
    except Exception:
        if not autocommit:
            conn.rollback()
        raise
    finally:
        conn.close()


@contextlib.contextmanager
def get_dict_cursor(autocommit: bool = False) -> Generator[psycopg.Cursor, None, None]:
    """Provide a database cursor that returns rows as dicts."""
    conn = psycopg.connect(settings.DATABASE_URL, row_factory=dict_row, autocommit=autocommit)
    try:
        with conn.cursor() as cur:
            yield cur
        if not autocommit:
            conn.commit()
    except Exception:
        if not autocommit:
            conn.rollback()
        raise
    finally:
        conn.close()


def execute_query(sql: str, params: Optional[Tuple[Any, ...]] = None) -> List[Dict[str, Any]]:
    """Execute a parameterized read query and return list of dicts."""
    with get_dict_cursor(autocommit=True) as cur:
        cur.execute(sql, params or ())
        return cur.fetchall()


def execute_one(sql: str, params: Optional[Tuple[Any, ...]] = None) -> Optional[Dict[str, Any]]:
    """Execute a parameterized read query and return single dict row or None."""
    with get_dict_cursor(autocommit=True) as cur:
        cur.execute(sql, params or ())
        return cur.fetchone()


def execute_scalar(sql: str, params: Optional[Tuple[Any, ...]] = None) -> Any:
    """Execute a parameterized query returning a single scalar value."""
    with get_db_cursor(autocommit=True) as cur:
        cur.execute(sql, params or ())
        row = cur.fetchone()
        return row[0] if row else None


def execute_write(sql: str, params: Optional[Tuple[Any, ...]] = None) -> int:
    """Execute a write statement inside a transaction, returning rowcount."""
    with get_db_cursor(autocommit=False) as cur:
        cur.execute(sql, params or ())
        return cur.rowcount
