"""
Bounded streaming CSV export router with formula injection defense for analyst+ users.
"""
import csv
import io
import json
from typing import Generator, Optional
from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import StreamingResponse
from backend.app.core.db import execute_write, get_dict_cursor
from backend.app.core.deps import UserPrincipal, require_role
from backend.app.core.errors import NotFoundError, ValidationError

router = APIRouter(prefix="", tags=["Analytics - Exports"])


def sanitize_csv_cell(value: any) -> str:
    """Defend against CSV / spreadsheet formula injection (=, +, -, @, tab, CR)."""
    if value is None:
        return ""
    s = str(value)
    if s and s[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + s
    return s


@router.get("/exports/{domain}")
def export_domain_csv(
    domain: str,
    request: Request,
    game_id: Optional[int] = Query(default=None),
    limit: int = Query(default=1000, ge=1, le=5000, description="Max rows to export (bounded)"),
    current_user: UserPrincipal = Depends(require_role("analyst")),
) -> StreamingResponse:
    request_id = getattr(request.state, "request_id", None)
    domain_clean = domain.lower().strip()

    if domain_clean == "leaderboard":
        sql = """
            SELECT player_key, gamer_tag AS handle, role, country,
                   matches AS total_matches, avg_rating, avg_kills, kpr, hs_pct, win_pct
            FROM mv_leaderboard
        """
        params = []
        if game_id:
            sql += " WHERE game_key = %s"
            params.append(game_id)
        sql += " ORDER BY avg_rating DESC LIMIT %s"
        params.append(limit)
    elif domain_clean == "matches":
        sql = """
            SELECT m.match_id, m.match_ts, g.game_name, mp.map_name, tr.tournament_name,
                   ta.team_name as team_a, tb.team_name as team_b, m.team1_score as team_a_score, m.team2_score as team_b_score,
                   tw.team_name as winning_team, m.duration_min
            FROM fact_match m
            JOIN dim_game g ON m.game_key = g.game_key
            JOIN dim_map mp ON m.map_key = mp.map_key
            JOIN dim_tournament tr ON m.tournament_key = tr.tournament_key
            JOIN dim_team ta ON m.team1_key = ta.team_key
            JOIN dim_team tb ON m.team2_key = tb.team_key
            LEFT JOIN dim_team tw ON m.winner_team_key = tw.team_key
        """
        params = []
        if game_id:
            sql += " WHERE m.game_key = %s"
            params.append(game_id)
        sql += " ORDER BY m.match_ts DESC LIMIT %s"
        params.append(limit)
    elif domain_clean == "alerts":
        sql = """
            SELECT a.alert_id, a.detected_at, g.game_name, p.gamer_tag as handle, a.reason_code,
                   a.hs_ratio, a.rating, a.reviewed, a.reviewed_at, a.review_note
            FROM suspicious_activity_log a
            JOIN dim_game g ON a.game_key = g.game_key
            JOIN dim_player p ON a.player_key = p.player_key
        """
        params = []
        if game_id:
            sql += " WHERE a.game_key = %s"
            params.append(game_id)
        sql += " ORDER BY a.detected_at DESC LIMIT %s"
        params.append(limit)
    else:
        raise NotFoundError(f"Unsupported export domain '{domain}'. Allowed: leaderboard, matches, alerts.")

    def stream_csv() -> Generator[str, None, None]:
        buffer = io.StringIO()
        writer = csv.writer(buffer)

        with get_dict_cursor(autocommit=True) as cur:
            cur.execute(sql, tuple(params))
            first = True
            for row in cur:
                if first:
                    writer.writerow(list(row.keys()))
                    buffer.seek(0)
                    yield buffer.read()
                    buffer.seek(0)
                    buffer.truncate(0)
                    first = False

                sanitized_values = [sanitize_csv_cell(v) for v in row.values()]
                writer.writerow(sanitized_values)
                buffer.seek(0)
                yield buffer.read()
                buffer.seek(0)
                buffer.truncate(0)

    # Record export audit log
    execute_write(
        """
        INSERT INTO app.audit_log (user_id, action, object_domain, object_id, result, request_id, metadata)
        VALUES (%s, 'EXPORT_CSV', %s, %s, 'SUCCESS', %s, %s::jsonb)
        """,
        (current_user.user_id, f"export.{domain_clean}", domain_clean, request_id, json.dumps({
            "limit": limit,
            "game_id": game_id
        }))
    )

    filename = f"matchintel_{domain_clean}_export.csv"
    headers = {
        "Content-Disposition": f"attachment; filename=\"{filename}\"",
        "Content-Type": "text/csv; charset=utf-8"
    }
    return StreamingResponse(stream_csv(), headers=headers, media_type="text/csv")
