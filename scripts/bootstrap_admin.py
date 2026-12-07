"""
Admin bootstrap CLI script for MATCH/INTEL single-org deployment.
Provisions initial administrator account and optional testing role principals.
"""
import argparse
import json
import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from backend.app.core.db import execute_one, execute_scalar, execute_write
from backend.app.core.security import hash_password


def bootstrap_admin(username: str, password: str, email: str = None) -> str:
    """Create initial admin account with Argon2id password hash."""
    if len(password) < 8:
        raise ValueError("Password must be at least 8 characters long.")

    existing = execute_one(
        "SELECT user_id FROM app.user_account WHERE username = %s",
        (username.strip(),)
    )
    if existing:
        print(f"[BOOTSTRAP] User '{username}' already exists. Updating password...")
        hashed = hash_password(password)
        execute_write(
            "UPDATE app.user_account SET password_hash = %s, role = 'admin', is_active = TRUE, password_changed_at = now() WHERE user_id = %s",
            (hashed, existing["user_id"])
        )
        user_id = existing["user_id"]
    else:
        hashed = hash_password(password)
        user_id = execute_scalar(
            """
            INSERT INTO app.user_account (username, email, password_hash, role, is_active)
            VALUES (%s, %s, %s, 'admin', TRUE)
            RETURNING user_id
            """,
            (username.strip(), email.strip() if email else None, hashed)
        )
        print(f"[BOOTSTRAP] Administrator '{username}' created successfully.")

    # Audit log
    execute_write(
        """
        INSERT INTO app.audit_log (user_id, action, object_domain, object_id, result, metadata)
        VALUES (%s, 'BOOTSTRAP_ADMIN', 'app.user_account', %s, 'SUCCESS', %s::jsonb)
        """,
        (user_id, str(user_id), json.dumps({"username": username, "role": "admin"}))
    )
    return str(user_id)


def create_sample_roles(password: str = "DemoSecurePass2026!"):
    """Provision demo principals for test execution across all 4 RBAC roles."""
    roles = [
        ("admin_demo", "admin_demo@matchintel.local", "admin"),
        ("reviewer_demo", "reviewer_demo@matchintel.local", "reviewer"),
        ("analyst_demo", "analyst_demo@matchintel.local", "analyst"),
        ("viewer_demo", "viewer_demo@matchintel.local", "viewer")
    ]
    hashed = hash_password(password)
    for u, e, r in roles:
        existing = execute_one("SELECT user_id FROM app.user_account WHERE username = %s OR email = %s", (u, e))
        if existing:
            execute_write(
                "UPDATE app.user_account SET password_hash = %s, role = %s, is_active = TRUE WHERE user_id = %s",
                (hashed, r, existing["user_id"])
            )
            print(f"[BOOTSTRAP] Sample user '{u}' ({r}) updated.")
        else:
            execute_write(
                """
                INSERT INTO app.user_account (username, email, password_hash, role, is_active)
                VALUES (%s, %s, %s, %s, TRUE)
                """,
                (u, e, hashed, r)
            )
            print(f"[BOOTSTRAP] Sample user '{u}' ({r}) created.")


def main():
    parser = argparse.ArgumentParser(description="Bootstrap MATCH/INTEL admin account")
    parser.add_argument("--username", default="admin", help="Admin username")
    parser.add_argument("--password", required=True, help="Admin password (min 8 chars)")
    parser.add_argument("--email", default="admin@matchintel.local", help="Admin email")
    parser.add_argument("--sample-users", action="store_true", help="Also create demo users for all 4 roles with a publicly known password. Local use only.")

    args = parser.parse_args()
    bootstrap_admin(args.username, args.password, args.email)

    if args.sample_users:
        create_sample_roles()


if __name__ == "__main__":
    main()
