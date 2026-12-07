import contextlib
from typing import Generator, Optional, Any, List, Dict
import psycopg
from psycopg.rows import dict_row
from esports_dwh.config import get_settings
from esports_dwh.logging_config import setup_logging

logger = setup_logging()


def get_db_connection(use_test_db: bool = False) -> psycopg.Connection:
    """Get a raw psycopg connection with dict_row factory."""
    settings = get_settings()
    if settings.database_url and not use_test_db:
        return psycopg.connect(settings.database_url, row_factory=dict_row)
    dbname = settings.db_test_name if use_test_db else settings.db_name
    conn = psycopg.connect(
        host=settings.db_host,
        port=settings.db_port,
        user=settings.db_user,
        password=settings.db_password,
        dbname=dbname,
        row_factory=dict_row
    )
    return conn


@contextlib.contextmanager
def get_db_cursor(use_test_db: bool = False, autocommit: bool = False) -> Generator[psycopg.Cursor, None, None]:
    """Context manager yielding a cursor with transactional boundary."""
    conn = get_db_connection(use_test_db=use_test_db)
    conn.autocommit = autocommit
    try:
        with conn.cursor() as cur:
            yield cur
        if not autocommit:
            conn.commit()
    except Exception as e:
        if not autocommit:
            conn.rollback()
        logger.error(f"Database error during transaction: {e}")
        raise
    finally:
        conn.close()


def query_all(query: str, params: Optional[tuple | dict] = None, use_test_db: bool = False) -> List[Dict[str, Any]]:
    """Execute query and fetch all rows."""
    with get_db_cursor(use_test_db=use_test_db, autocommit=True) as cur:
        cur.execute(query, params)
        return cur.fetchall()


def query_one(query: str, params: Optional[tuple | dict] = None, use_test_db: bool = False) -> Optional[Dict[str, Any]]:
    """Execute query and fetch one row."""
    with get_db_cursor(use_test_db=use_test_db, autocommit=True) as cur:
        cur.execute(query, params)
        return cur.fetchone()


def execute_sql(statement: str, params: Optional[tuple | dict] = None, use_test_db: bool = False) -> None:
    """Execute a single DML/DDL statement inside a transaction."""
    with get_db_cursor(use_test_db=use_test_db) as cur:
        cur.execute(statement, params)


execute_statement = execute_sql


def execute_script(sql_script: str, use_test_db: bool = False) -> None:
    """Execute raw multi-statement SQL script."""
    conn = get_db_connection(use_test_db=use_test_db)
    try:
        with conn.cursor() as cur:
            cur.execute(sql_script)
        conn.commit()
    except Exception as e:
        conn.rollback()
        raise e
    finally:
        conn.close()
