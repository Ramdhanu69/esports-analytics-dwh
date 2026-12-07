"""
Database connectivity and query execution using psycopg.
"""
import atexit
import contextlib
import threading
from typing import Any, Dict, Generator, List, Optional, Tuple
import psycopg
from psycopg.rows import dict_row, tuple_row
from psycopg_pool import ConnectionPool
from ..core.config import settings


_pool: Optional[ConnectionPool] = None
_pool_lock = threading.Lock()


def _get_pool() -> ConnectionPool:
    """Open the pool on first use, so importing the app never needs a database."""
    global _pool
    with _pool_lock:
        if _pool is None:
            _pool = ConnectionPool(
                settings.DATABASE_URL,
                min_size=settings.DB_POOL_MIN_SIZE,
                max_size=settings.DB_POOL_MAX_SIZE,
                max_idle=60,
                timeout=15,
                check=ConnectionPool.check_connection,
                # prepare_threshold=None keeps this compatible with PgBouncer poolers (Neon, Supabase)
                kwargs={"autocommit": True, "prepare_threshold": None, "connect_timeout": 10},
                open=True,
            )
            atexit.register(_pool.close)
        return _pool


@contextlib.contextmanager
def _cursor(row_factory: Any, autocommit: bool) -> Generator[psycopg.Cursor, None, None]:
    with _get_pool().connection() as conn:
        transaction = contextlib.nullcontext() if autocommit else conn.transaction()
        with transaction, conn.cursor(row_factory=row_factory) as cur:
            yield cur


def get_db_cursor(autocommit: bool = False):
    """Cursor returning tuples. Commits on success and rolls back on error unless autocommit."""
    return _cursor(tuple_row, autocommit)


def get_dict_cursor(autocommit: bool = False):
    """Cursor returning dicts. Commits on success and rolls back on error unless autocommit."""
    return _cursor(dict_row, autocommit)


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
