"""
Page 1: Overview & Warehouse Health.
Landing page providing high-level KPIs, 24-month match trend, game share, and top players.
"""
import streamlit as st
import pandas as pd
import plotly.express as px
from esports_dwh.db import query_all, query_one
from esports_dwh.analytics.leaderboards import get_leaderboard
from app.components.theme import apply_theme
from app.components.metrics import render_metric_card
from app.components.charts import get_base_layout, COLOR_SEQUENCE

apply_theme()

st.title("MATCH/INTEL — Esports Match Analytics")
st.markdown('<div class="page-subtitle">Enterprise Data Warehouse Overview & Platform Telemetry</div>', unsafe_allow_html=True)

# Synthetic disclaimer banner
st.markdown("""
<div style="background-color: #141A22; border: 1px solid #222B35; border-radius: 6px; padding: 12px 16px; margin-bottom: 20px; display: flex; align-items: center; justify-content: space-between;">
    <div>
        <span class="badge-synthetic">SYNTHETIC BENCHMARK DATASET</span>
        <span style="color: #99A6B5; font-size: 13px; margin-left: 12px;">Seed 42 &bull; 24-Month Partitioned Star Schema &bull; PostgreSQL 18.6</span>
    </div>
    <span class="badge-status">WAREHOUSE CONNECTED</span>
</div>
""", unsafe_allow_html=True)

# 1. KPI Cards Row
col1, col2, col3, col4, col5, col6 = st.columns(6)

match_count = query_one("SELECT COUNT(*) AS c FROM fact_match;")["c"]
perf_count = query_one("SELECT COUNT(*) AS c FROM fact_player_performance;")["c"]
player_count = query_one("SELECT COUNT(*) AS c FROM dim_player;")["c"]
team_count = query_one("SELECT COUNT(*) AS c FROM dim_team;")["c"]
tourney_count = query_one("SELECT COUNT(*) AS c FROM dim_tournament;")["c"]
alert_count = query_one("SELECT COUNT(*) AS c FROM suspicious_activity_log WHERE NOT reviewed;")["c"]

render_metric_card("Total Matches", f"{match_count:,}", "24 monthly partitions", col1)
render_metric_card("Performances", f"{perf_count:,}", "Exactly 10 per match", col2)
render_metric_card("Pro Players", f"{player_count:,}", "3 titles &bull; 6 tiers", col3)
render_metric_card("Esports Teams", f"{team_count:,}", "12 teams / game", col4)
render_metric_card("Tournaments", f"{tourney_count:,}", "S / A / B tiers", col5)
render_metric_card("Open Alerts", f"{alert_count:,}", "Active anti-cheat flags", col6)

st.markdown("---")

# 2. Charts Row: 24-Month Match Activity & Game Share
col_left, col_right = st.columns([2, 1])

with col_left:
    st.subheader("24-Month Competitive Match Volume (2024-11 to 2026-10)")
    timeline_sql = """
        SELECT
            TO_CHAR(full_date, 'YYYY-MM') AS month_str,
            COUNT(DISTINCT m.match_id) AS matches
        FROM fact_match m
        JOIN dim_time t USING (time_key)
        GROUP BY TO_CHAR(full_date, 'YYYY-MM')
        ORDER BY month_str;
    """
    timeline_rows = query_all(timeline_sql)
    df_timeline = pd.DataFrame(timeline_rows)
    
    fig_timeline = px.area(
        df_timeline,
        x="month_str",
        y="matches",
        labels={"month_str": "Month", "matches": "Matches Played"},
        color_discrete_sequence=["#49C5BE"]
    )
    layout = get_base_layout()
    layout.update(
        margin=dict(l=40, r=20, t=20, b=40),
        xaxis_tickangle=-45
    )
    fig_timeline.update_layout(layout)
    st.plotly_chart(fig_timeline, use_container_width=True)

with col_right:
    st.subheader("Match Share by Title")
    game_sql = """
        SELECT g.game_name, COUNT(*) AS matches
        FROM fact_match m
        JOIN dim_game g USING (game_key)
        GROUP BY g.game_name;
    """
    game_rows = query_all(game_sql)
    df_game = pd.DataFrame(game_rows)
    
    fig_donut = px.pie(
        df_game,
        names="game_name",
        values="matches",
        hole=0.55,
        color_discrete_sequence=COLOR_SEQUENCE
    )
    donut_layout = get_base_layout()
    donut_layout.update(
        margin=dict(l=20, r=20, t=20, b=20),
        showlegend=True,
        legend=dict(orientation="h", yanchor="bottom", y=-0.2, xanchor="center", x=0.5)
    )
    fig_donut.update_layout(donut_layout)
    st.plotly_chart(fig_donut, use_container_width=True)

# 3. Bottom Preview Tables
col_t1, col_t2 = st.columns(2)

with col_t1:
    st.subheader("Recent Tournaments")
    tourney_sql = """
        SELECT
            tournament_name,
            tier,
            region,
            start_date,
            prize_pool_inr
        FROM dim_tournament
        ORDER BY start_date DESC
        LIMIT 5;
    """
    tourneys = query_all(tourney_sql)
    st.dataframe(pd.DataFrame(tourneys), use_container_width=True, hide_index=True)

with col_t2:
    st.subheader("Global Leaderboard Preview (Top 5 Overall)")
    top_preview = get_leaderboard(top_n=5)
    df_top = pd.DataFrame(top_preview)[["rnk", "gamer_tag", "role", "country", "matches", "avg_rating", "win_pct"]]
    st.dataframe(df_top, use_container_width=True, hide_index=True)
