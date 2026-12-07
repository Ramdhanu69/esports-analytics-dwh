"""
Page 3: Player Insights & Scouting Profile.
Detailed profile with normalized radar chart, moving average trend, temporal as-of lookup, and match history.
"""
import datetime
import streamlit as st
import pandas as pd
from esports_dwh.db import query_all, query_one
from esports_dwh.analytics.players import get_player_profile, get_player_matches, get_player_rating_trend
from app.components.theme import apply_theme
from app.components.metrics import render_metric_card
from app.components.charts import create_radar_chart, create_trend_line
from app.components.states import render_empty_state

apply_theme()

st.title("Player Scouting Profile")
st.markdown('<div class="page-subtitle">Comprehensive Mechanical & Temporal Form Analysis</div>', unsafe_allow_html=True)

# 1. Player Selector
players_sql = "SELECT player_key, gamer_tag, role, country FROM dim_player ORDER BY gamer_tag;"
all_players = query_all(players_sql)
player_dict = {f"{p['gamer_tag']} ({p['role']}, {p['country']})": p["player_key"] for p in all_players}

col_sel1, col_sel2 = st.columns([2, 1])
with col_sel1:
    sel_label = st.selectbox("Search Player (Gamer Tag)", list(player_dict.keys()), index=0)
    sel_player_key = player_dict[sel_label]

with col_sel2:
    games = query_all("SELECT game_key, game_name FROM dim_game ORDER BY game_key;")
    game_dict = {g["game_name"]: g["game_key"] for g in games}
    sel_game_name = st.selectbox("Game Context", list(game_dict.keys()), index=0)
    sel_game_key = game_dict[sel_game_name]

# Fetch Player Profile
profile = get_player_profile(sel_player_key, game_key=sel_game_key)

if not profile:
    render_empty_state("Player profile could not be loaded.")
else:
    # Top KPI Strip
    col1, col2, col3, col4, col5, col6 = st.columns(6)
    
    # Career aggregations
    agg_sql = """
        SELECT
            COUNT(*) AS matches,
            ROUND(AVG(rating), 2) AS avg_rating,
            ROUND(SUM(kills)::NUMERIC / NULLIF(SUM(rounds_played), 0), 3) AS kpr,
            ROUND(100.0 * SUM(headshots) / NULLIF(SUM(kills), 0), 1) AS hs_pct,
            ROUND(100.0 * AVG((result = 'W')::INTEGER), 1) AS win_pct,
            ROUND(SUM(damage)::NUMERIC / NULLIF(SUM(rounds_played), 0), 1) AS adr
        FROM fact_player_performance
        WHERE player_key = %s AND game_key = %s;
    """
    agg = query_one(agg_sql, (sel_player_key, sel_game_key)) or {}

    tier_color = {
        "Radiant": "#50E3C2",
        "Immortal": "#D56565",
        "Diamond": "#4A90E2",
        "Platinum": "#49C5BE",
        "Gold": "#D8A34F",
        "Silver": "#99A6B5"
    }.get(profile.get("current_rank_tier"), "#EEF1F5")

    render_metric_card("Current Tier", profile.get("current_rank_tier", "Gold"), f"Rating: {profile.get('current_rank_points', 1500)} pts", col1)
    render_metric_card("Career Matches", f"{agg.get('matches', 0):,}", f"Team: {profile.get('team_name', 'Free Agent')}", col2)
    render_metric_card("Avg Rating", f"{agg.get('avg_rating', 0.0):.2f}", "Weighted combat impact", col3)
    render_metric_card("Kills / Round", f"{agg.get('kpr', 0.0):.3f}", "Benchmark: 0.700", col4)
    render_metric_card("Headshot %", f"{agg.get('hs_pct', 0.0):.1f}%", "Sniper baseline: 35%", col5)
    render_metric_card("Win Rate", f"{agg.get('win_pct', 0.0):.1f}%", f"ADR: {agg.get('adr', 0.0)}", col6)

    if profile.get("is_flagged"):
        st.markdown("""
        <div class="alert-box">
            <strong>STATISTICAL ANOMALY ACTIVE:</strong> This player has triggered &ge; 3 automated anti-cheat alerts within their last 10 matches.
        </div>
        """, unsafe_allow_html=True)

    st.markdown("---")

    # Visualizations Row: Radar Chart & 10-Match Moving Avg Trend
    col_c1, col_c2 = st.columns([1, 1])

    with col_c1:
        st.subheader("Normalized Performance Attributes")
        # Normalize attributes against typical pro distributions (0 - 100 scale)
        kpr = float(agg.get("kpr", 0.70) or 0.70)
        hs_pct = float(agg.get("hs_pct", 25.0) or 25.0)
        win_pct = float(agg.get("win_pct", 50.0) or 50.0)
        adr = float(agg.get("adr", 75.0) or 75.0)
        avg_r = float(agg.get("avg_rating", 0.85) or 0.85)

        norm_kpr = min(100.0, max(0.0, (kpr / 1.2) * 100))
        norm_hs = min(100.0, max(0.0, (hs_pct / 60.0) * 100))
        norm_win = min(100.0, max(0.0, win_pct))
        norm_adr = min(100.0, max(0.0, (adr / 150.0) * 100))
        norm_rating = min(100.0, max(0.0, (avg_r / 1.5) * 100))

        radar_fig = create_radar_chart(
            categories=["Combat (KPR)", "Precision (HS%)", "Impact (ADR)", "Team Win %", "Rating"],
            values=[norm_kpr, norm_hs, norm_adr, norm_win, norm_rating],
            title=f"Attributes: {profile['gamer_tag']} (0-100 Relative Scale)"
        )
        st.plotly_chart(radar_fig, use_container_width=True)

    with col_c2:
        st.subheader("10-Match Moving Form & Rating Trend")
        trend_rows = get_player_rating_trend(sel_player_key, sel_game_key, limit=30)
        if trend_rows:
            x_vals = [f"M-{r['match_id']}" for r in trend_rows]
            y_vals = [float(r["rating"]) for r in trend_rows]
            y_mv = [float(r["moving_avg_10"]) for r in trend_rows]
            trend_fig = create_trend_line(
                x_vals=x_vals,
                y_vals=y_vals,
                y_moving_avg=y_mv,
                title=f"{profile['gamer_tag']} — Last {len(trend_rows)} Matches"
            )
            st.plotly_chart(trend_fig, use_container_width=True)
        else:
            render_empty_state("No recent matches found for trend line.")

    st.markdown("---")

    # Temporal As-Of Lookup Section
    st.subheader("Temporal As-Of Rank Lookup (Point-in-Time SCD Type 2)")
    st.markdown("Query historical rank tier and points at any past date/time using <code>fn_player_rank_as_of()</code>.")
    
    col_asof1, col_asof2, col_asof3 = st.columns([1, 1, 2])
    with col_asof1:
        lookup_date = st.date_input("Lookup Date", value=datetime.date(2025, 6, 15))
    with col_asof2:
        lookup_time = st.time_input("Lookup Time (UTC)", value=datetime.time(12, 0))
    
    lookup_ts = datetime.datetime.combine(lookup_date, lookup_time)
    as_of_sql = "SELECT * FROM fn_player_rank_as_of(%s, %s, %s);"
    as_of_res = query_one(as_of_sql, (sel_player_key, sel_game_key, lookup_ts))

    with col_asof3:
        if as_of_res:
            st.markdown(f"""
            <div style="background-color: #141A22; border: 1px solid #222B35; border-radius: 6px; padding: 14px 18px;">
                <div style="color: #99A6B5; font-size: 11px; text-transform: uppercase;">Rank as of {lookup_ts.strftime('%Y-%m-%d %H:%M:%S UTC')}</div>
                <div style="color: #EEF1F5; font-size: 20px; font-weight: 700; margin-top: 4px;">
                    {as_of_res['rank_tier']} &bull; {as_of_res['rating_points']} Points
                </div>
                <div style="color: #99A6B5; font-size: 12px; margin-top: 4px;">
                    Valid interval: {as_of_res['valid_from']} &rarr; {as_of_res['valid_to'] or 'Present'}
                </div>
            </div>
            """, unsafe_allow_html=True)
        else:
            st.markdown("""
            <div style="background-color: #141A22; border: 1px solid #222B35; border-radius: 6px; padding: 14px 18px;">
                <div style="color: #99A6B5; font-size: 13px;">No rank history recorded prior to this date.</div>
            </div>
            """, unsafe_allow_html=True)

    # Recent Matches Table
    st.subheader("Recent Match Logs")
    matches = get_player_matches(sel_player_key, game_key=sel_game_key, limit=15)
    if matches:
        df_m = pd.DataFrame(matches)[[
            "match_id", "match_ts", "map_name", "tournament_name",
            "kills", "deaths", "assists", "headshots", "damage", "rating", "is_mvp", "result", "rank_points_delta"
        ]]
        st.dataframe(df_m, use_container_width=True, hide_index=True)
    else:
        render_empty_state("No match records found.")
