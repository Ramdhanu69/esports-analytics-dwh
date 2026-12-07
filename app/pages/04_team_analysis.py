"""
Page 4: Team Analysis & Head-to-Head Comparison.
Compares two teams, head-to-head records, and unfolded map win rate heatmaps.
"""
import streamlit as st
import pandas as pd
from esports_dwh.db import query_all, query_one
from esports_dwh.analytics.teams import compare_teams, get_teams_by_game
from app.components.theme import apply_theme
from app.components.metrics import render_metric_card
from app.components.charts import create_heatmap
from app.components.states import render_empty_state

apply_theme()

st.title("Team Comparison & Map Matrix")
st.markdown('<div class="page-subtitle">Head-to-Head Performance & Map Dominance Matrix (mv_team_map_winrate)</div>', unsafe_allow_html=True)

# 1. Game & Team Selection
games = query_all("SELECT game_key, game_name FROM dim_game ORDER BY game_key;")
game_dict = {g["game_name"]: g["game_key"] for g in games}

col_f1, col_f2, col_f3 = st.columns(3)
with col_f1:
    sel_game_name = st.selectbox("Select Game", list(game_dict.keys()), index=0)
    sel_game_key = game_dict[sel_game_name]

teams_in_game = get_teams_by_game(sel_game_key)
team_names = [t["team_name"] for t in teams_in_game]
team_dict = {t["team_name"]: t["team_key"] for t in teams_in_game}

with col_f2:
    sel_team_a = st.selectbox("Team A", team_names, index=0)
    team_a_key = team_dict[sel_team_a]

with col_f3:
    # Default Team B to second team if possible
    idx_b = 1 if len(team_names) > 1 else 0
    sel_team_b = st.selectbox("Team B", team_names, index=idx_b)
    team_b_key = team_dict[sel_team_b]

if team_a_key == team_b_key:
    st.warning("Please select two distinct teams for head-to-head comparison.")
else:
    # Compare Teams
    comp = compare_teams(team_a_key, team_b_key, sel_game_key)
    h2h = comp.get("head_to_head") or {}

    st.subheader(f"Head-to-Head Record: {sel_team_a} vs {sel_team_b}")
    col_m1, col_m2, col_m3, col_m4, col_m5 = st.columns(5)
    
    total_h2h = h2h.get("h2h_matches", 0)
    a_wins = h2h.get("team_a_wins", 0)
    b_wins = h2h.get("team_b_wins", 0)
    a_score = h2h.get("team_a_avg_score", 0.0) or 0.0
    b_score = h2h.get("team_b_avg_score", 0.0) or 0.0

    render_metric_card("Total Encounters", f"{total_h2h}", "Direct match count", col_m1)
    render_metric_card(f"{sel_team_a} Wins", f"{a_wins}", f"{round(100.0 * a_wins / max(total_h2h, 1), 1)}% win rate", col_m2)
    render_metric_card(f"{sel_team_b} Wins", f"{b_wins}", f"{round(100.0 * b_wins / max(total_h2h, 1), 1)}% win rate", col_m3)
    render_metric_card(f"{sel_team_a} Avg Score", f"{a_score}", "Rounds per match", col_m4)
    render_metric_card(f"{sel_team_b} Avg Score", f"{b_score}", "Rounds per match", col_m5)

    st.markdown("---")

    # Map Win Rate Comparison
    st.subheader("Map Win Rate Comparison Heatmap")
    maps_sql = "SELECT map_key, map_name FROM dim_map WHERE game_key = %s ORDER BY map_name;"
    maps = query_all(maps_sql, (sel_game_key,))
    map_names = [m["map_name"] for m in maps]

    map_rows = comp.get("map_comparison", [])
    
    # Build matrix for heatmap
    matrix_a = []
    matrix_b = []
    
    winrate_by_tm = {(r["team_key"], r["map_name"]): float(r["win_pct"]) for r in map_rows}
    
    z_matrix = [
        [winrate_by_tm.get((team_a_key, m_name), 0.0) for m_name in map_names],
        [winrate_by_tm.get((team_b_key, m_name), 0.0) for m_name in map_names]
    ]

    heatmap_fig = create_heatmap(
        x_labels=map_names,
        y_labels=[sel_team_a, sel_team_b],
        z_matrix=z_matrix,
        title=f"Map Win Rate (%) — {sel_game_name}"
    )
    st.plotly_chart(heatmap_fig, use_container_width=True)

    # Map comparison data table
    st.subheader("Detailed Map Breakdown")
    if map_rows:
        df_map = pd.DataFrame(map_rows)
        df_map["team_name"] = df_map["team_key"].map({team_a_key: sel_team_a, team_b_key: sel_team_b})
        df_map = df_map[["team_name", "map_name", "matches", "wins", "win_pct"]]
        st.dataframe(df_map, use_container_width=True, hide_index=True)
    else:
        render_empty_state("No map statistics found for selected teams.")
