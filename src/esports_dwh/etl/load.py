"""
ETL Loader: Loads dimensions, chronological partitioned facts, and JSONB events.
"""
import uuid
import datetime
from typing import List, Dict, Any, Tuple
from psycopg.types.json import Jsonb
from esports_dwh.db import get_db_cursor
from esports_dwh.logging_config import setup_logging

logger = setup_logging()


def to_bool(val: Any) -> bool:
    if isinstance(val, bool):
        return val
    return str(val).strip().lower() in ("true", "1", "t", "yes")


def load_dimensions(
    time_rows: List[Dict[str, Any]],
    games: List[Dict[str, Any]],
    maps: List[Dict[str, Any]],
    teams: List[Dict[str, Any]],
    players: List[Dict[str, Any]],
    tournaments: List[Dict[str, Any]],
    roster_rows: List[Dict[str, Any]],
    use_test_db: bool = False
) -> None:
    """Loads all six dimensions and roster history in strict dependency order."""
    logger.info("Loading dimensions into PostgreSQL warehouse...")
    with get_db_cursor(use_test_db=use_test_db) as cur:
        # 1. dim_time (chunked)
        time_tuples = [
            (int(r["time_key"]), r["full_date"], int(r["hour"]), r["day_name"],
             int(r["week"]), int(r["month"]), r["month_name"], int(r["quarter"]),
             int(r["year"]), to_bool(r["is_weekend"]), r["season"])
            for r in time_rows
        ]
        chunk_size = 2000
        for i in range(0, len(time_tuples), chunk_size):
            cur.executemany(
                """
                INSERT INTO dim_time (time_key, full_date, hour, day_name, week, month, month_name, quarter, year, is_weekend, season)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (time_key) DO NOTHING;
                """,
                time_tuples[i:i + chunk_size]
            )

        # 2. dim_game
        game_tuples = [(int(g["game_key"]), g["game_name"], g["genre"], g["publisher"], g["mode"]) for g in games]
        cur.executemany(
            """
            INSERT INTO dim_game (game_key, game_name, genre, publisher, mode)
            VALUES (%s, %s, %s, %s, %s)
            ON CONFLICT (game_key) DO UPDATE
                SET game_name=EXCLUDED.game_name, genre=EXCLUDED.genre, publisher=EXCLUDED.publisher, mode=EXCLUDED.mode;
            """,
            game_tuples
        )

        # 3. dim_map
        map_tuples = [(int(m["map_key"]), m["map_name"], int(m["game_key"]), m["map_type"]) for m in maps]
        cur.executemany(
            """
            INSERT INTO dim_map (map_key, map_name, game_key, map_type)
            VALUES (%s, %s, %s, %s)
            ON CONFLICT (game_key, map_name) DO UPDATE
                SET map_type=EXCLUDED.map_type;
            """,
            map_tuples
        )

        # 4. dim_team
        team_tuples = [(int(t["team_key"]), t["team_name"], t["country"], t["region"], int(t["founded_year"])) for t in teams]
        cur.executemany(
            """
            INSERT INTO dim_team (team_key, team_name, country, region, founded_year)
            VALUES (%s, %s, %s, %s, %s)
            ON CONFLICT (team_key) DO UPDATE
                SET team_name=EXCLUDED.team_name, country=EXCLUDED.country, region=EXCLUDED.region, founded_year=EXCLUDED.founded_year;
            """,
            team_tuples
        )

        # 5. dim_player
        player_tuples = [
            (int(p["player_key"]), p["gamer_tag"], p["real_name"], p["country"],
             int(p["age"]), p["role"], p["join_date"], to_bool(p.get("is_flagged", False)),
             int(p.get("initial_rank_points", 1500)))
            for p in players
        ]
        cur.executemany(
            """
            INSERT INTO dim_player (player_key, gamer_tag, real_name, country, age, role, join_date, is_flagged, initial_rank_points)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            ON CONFLICT (player_key) DO UPDATE
                SET gamer_tag=EXCLUDED.gamer_tag, real_name=EXCLUDED.real_name, country=EXCLUDED.country,
                    age=EXCLUDED.age, role=EXCLUDED.role, join_date=EXCLUDED.join_date;
            """,
            player_tuples
        )

        # 6. dim_tournament
        tourney_tuples = [
            (int(tr["tournament_key"]), tr["tournament_name"], tr["tier"],
             float(tr["prize_pool_inr"]), tr["region"], tr["start_date"], tr["end_date"])
            for tr in tournaments
        ]
        cur.executemany(
            """
            INSERT INTO dim_tournament (tournament_key, tournament_name, tier, prize_pool_inr, region, start_date, end_date)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            ON CONFLICT (tournament_key) DO UPDATE
                SET tournament_name=EXCLUDED.tournament_name, tier=EXCLUDED.tier,
                    prize_pool_inr=EXCLUDED.prize_pool_inr, region=EXCLUDED.region,
                    start_date=EXCLUDED.start_date, end_date=EXCLUDED.end_date;
            """,
            tourney_tuples
        )

        # 7. player_roster_history
        roster_tuples = [
            (int(r["player_key"]), int(r["game_key"]), int(r["team_key"]), r["valid_from"],
             r["valid_to"] if r.get("valid_to") else None)
            for r in roster_rows
        ]
        cur.executemany(
            """
            INSERT INTO player_roster_history (player_key, game_key, team_key, valid_from, valid_to)
            VALUES (%s, %s, %s, %s, %s)
            ON CONFLICT (player_key, game_key, valid_from) DO UPDATE
                SET team_key=EXCLUDED.team_key, valid_to=EXCLUDED.valid_to;
            """,
            roster_tuples
        )

    logger.info("All dimensions and roster history loaded successfully.")


def load_facts(
    batch_id: uuid.UUID,
    matches: List[Dict[str, Any]],
    performances: List[Dict[str, Any]],
    use_test_db: bool = False
) -> Tuple[int, int]:
    """
    Loads fact_match and fact_player_performance in chronological order.
    Triggers run on insert to calculate rating, rank points, and detect anomalies.
    """
    logger.info("Loading partitioned facts in chronological order...")
    
    # Sort matches strictly by (match_ts, match_id)
    sorted_matches = sorted(matches, key=lambda m: (m["match_ts"], int(m["match_id"])))
    
    # Index performances by match_id
    perf_by_match = {}
    for p in performances:
        perf_by_match.setdefault(int(p["match_id"]), []).append(p)

    match_tuples = [
        (int(m["match_id"]), m["match_ts"], int(m["time_key"]), int(m["tournament_key"]),
         int(m["game_key"]), int(m["map_key"]), int(m["team1_key"]), int(m["team2_key"]),
         int(m["winner_team_key"]), int(m["team1_score"]), int(m["team2_score"]),
         int(m["total_rounds"]), float(m["duration_min"]), m["stage"], batch_id)
        for m in sorted_matches
    ]

    with get_db_cursor(use_test_db=use_test_db) as cur:
        # 1. Bulk insert fact_match in chunks
        chunk_size = 1000
        for i in range(0, len(match_tuples), chunk_size):
            cur.executemany(
                """
                INSERT INTO fact_match (
                    match_id, match_ts, time_key, tournament_key, game_key, map_key,
                    team1_key, team2_key, winner_team_key, team1_score, team2_score,
                    total_rounds, duration_min, stage, load_batch_id
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (match_id, match_ts) DO NOTHING;
                """,
                match_tuples[i:i + chunk_size]
            )

        # 2. Insert performances in identical chronological match order
        # Triggers fire row-by-row on fact_player_performance
        perf_tuples = []
        for m in sorted_matches:
            m_id = int(m["match_id"])
            for p in perf_by_match.get(m_id, []):
                perf_tuples.append((
                    int(p["match_id"]), p["match_ts"], int(p["time_key"]), int(p["player_key"]),
                    int(p["team_key"]), int(p["game_key"]), int(p["map_key"]), int(p["tournament_key"]),
                    int(p["kills"]), int(p["deaths"]), int(p["assists"]), int(p["headshots"]),
                    int(p["damage"]), int(p["score"]), int(p["rounds_played"]), float(p["rating"]),
                    float(p["expected_win_prob"]), int(p["rank_points_delta"]), to_bool(p.get("is_mvp", False)),
                    p["result"], batch_id
                ))

        for i in range(0, len(perf_tuples), chunk_size):
            cur.executemany(
                """
                INSERT INTO fact_player_performance (
                    match_id, match_ts, time_key, player_key, team_key, game_key, map_key,
                    tournament_key, kills, deaths, assists, headshots, damage, score,
                    rounds_played, rating, expected_win_prob, rank_points_delta, is_mvp, result, load_batch_id
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (match_id, match_ts, player_key) DO NOTHING;
                """,
                perf_tuples[i:i + chunk_size]
            )

    logger.info(f"Loaded {len(match_tuples)} matches and {len(perf_tuples)} performances.")
    return len(match_tuples), len(perf_tuples)


def load_events(
    events: List[Dict[str, Any]],
    use_test_db: bool = False
) -> int:
    """Loads JSONB round-by-round events into match_events."""
    logger.info(f"Loading {len(events)} match events (JSONB)...")
    event_tuples = [(int(e["match_id"]), Jsonb(e["events"])) for e in events]
    
    with get_db_cursor(use_test_db=use_test_db) as cur:
        chunk_size = 500
        for i in range(0, len(event_tuples), chunk_size):
            cur.executemany(
                """
                INSERT INTO match_events (match_id, events)
                VALUES (%s, %s)
                ON CONFLICT (match_id) DO NOTHING;
                """,
                event_tuples[i:i + chunk_size]
            )
            
    logger.info("JSONB match events loaded.")
    return len(event_tuples)
