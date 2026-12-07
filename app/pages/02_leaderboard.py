"""
Page 2: Competitive Leaderboards.
Ranked player leaderboard backed by precomputed materialized view mv_leaderboard with dynamic filters.
"""
import streamlit as st
import pandas as pd
from esports_dwh.db import query_all, query_one
from esports_dwh.analytics.leaderboards import get_leaderboard
from app.components.theme import apply_theme
from app.components.states import render_empty_state

apply_theme()

st.title("Player Leaderboards")
st.markdown('<div class="page-subtitle">Ranked Pro Standings & Performance Index (mv_leaderboard)</div>', unsafe_allow_html=True)

# Filter Controls
col_f1, col_f2, col_f3, col_f4 = st.columns(4)

with col_f1:
    games = query_all("SELECT game_key, game_name FROM dim_game ORDER BY game_key;")
    game_options = {"All Games": None}
    for g in games:
        game_options[g["game_name"]] = g["game_key"]
    sel_game_name = st.selectbox("Select Game", list(game_options.keys()), index=0)
    sel_game_key = game_options[sel_game_name]

with col_f2:
    roles = ["All Roles", "Duelist", "Support", "Sniper", "IGL"]
    sel_role = st.selectbox("Player Role", roles)
    role_param = None if sel_role == "All Roles" else sel_role

with col_f3:
    min_matches = st.slider("Minimum Matches", min_value=10, max_value=200, value=50, step=10)

with col_f4:
    top_n = st.selectbox("Display Limit", [25, 50, 100], index=1)

# Fetch Leaderboard
rows = get_leaderboard(game_key=sel_game_key, role=role_param, min_matches=min_matches, top_n=top_n)

if not rows:
    render_empty_state("No players qualify under the selected filters.", "Lower the minimum match threshold or select All Games.")
else:
    df = pd.DataFrame(rows)
    df.rename(columns={
        "rnk": "Rank",
        "gamer_tag": "Gamer Tag",
        "role": "Role",
        "country": "Country",
        "matches": "Matches",
        "avg_rating": "Rating",
        "kpr": "Kills/Round",
        "hs_pct": "Headshot %",
        "win_pct": "Win %"
    }, inplace=True)

    # Reorder columns
    cols = ["Rank", "Gamer Tag", "Role", "Country", "Matches", "Rating", "Kills/Round", "Headshot %", "Win %"]
    st.dataframe(df[cols], use_container_width=True, hide_index=True)

    # Footnote & Materialized View Provenance
    st.markdown("""
    <div style="color: #99A6B5; font-size: 12px; margin-top: 10px;">
        &bull; <strong>Data Source:</strong> <code>mv_leaderboard</code> precomputed materialized view.<br>
        &bull; <strong>Sample Cutoff:</strong> Minimum 50 matches applied at view definition to eliminate low-sample variance.<br>
        &bull; <strong>Rank Grain:</strong> <code>RANK() OVER (PARTITION BY game_key ORDER BY avg_rating DESC)</code> on aggregated player stats.
    </div>
    """, unsafe_allow_html=True)
