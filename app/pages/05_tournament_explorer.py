"""
Page 5: Tournament Explorer & 3-Level Drilldown.
Explores tournaments, stages, and drills down to individual matches and 10-player performance rosters.
"""
import streamlit as st
import pandas as pd
from esports_dwh.db import query_all, query_one
from esports_dwh.analytics.tournaments import get_tournaments, get_tournament_stages, get_tournament_matches, get_match_drilldown
from app.components.theme import apply_theme
from app.components.metrics import render_metric_card
from app.components.states import render_empty_state

apply_theme()

st.title("Tournament Explorer")
st.markdown('<div class="page-subtitle">Multi-Tier Tournament Breakdown & 3-Level Match Drilldown</div>', unsafe_allow_html=True)

# 1. Tier & Game Filter
col_f1, col_f2 = st.columns(2)
with col_f1:
    tiers = ["All Tiers", "S", "A", "B"]
    sel_tier = st.selectbox("Tournament Tier", tiers)
    tier_param = None if sel_tier == "All Tiers" else sel_tier

with col_f2:
    games = query_all("SELECT game_key, game_name FROM dim_game ORDER BY game_key;")
    game_dict = {"All Games": None}
    for g in games:
        game_dict[g["game_name"]] = g["game_key"]
    sel_game_name = st.selectbox("Game", list(game_dict.keys()))
    sel_game_key = game_dict[sel_game_name]

tourneys = get_tournaments(game_key=sel_game_key, tier=tier_param)

if not tourneys:
    render_empty_state("No tournaments found for selected criteria.")
else:
    tourney_dict = {f"{t['tournament_name']} ({t['tier']}-Tier &bull; {t['region']})": t["tournament_key"] for t in tourneys}
    sel_tourney_label = st.selectbox("Select Tournament to Explore", list(tourney_dict.keys()), index=0)
    sel_tourney_key = tourney_dict[sel_tourney_label]

    curr_tourney = next(t for t in tourneys if t["tournament_key"] == sel_tourney_key)

    # Tournament Header Cards
    col_t1, col_t2, col_t3, col_t4 = st.columns(4)
    render_metric_card("Tournament Tier", f"Tier {curr_tourney['tier']}", f"Region: {curr_tourney['region']}", col_t1)
    render_metric_card("Prize Pool", f"INR {curr_tourney['prize_pool_inr']:,.0f}", "Guaranteed purse", col_t2)
    render_metric_card("Total Matches", f"{curr_tourney['total_matches']:,}", "From fact_match grain", col_t3)
    render_metric_card("Dates", f"{curr_tourney['start_date']}", f"to {curr_tourney['end_date']}", col_t4)

    st.markdown("---")

    # 2. Stage Breakdown & Matches
    stages = get_tournament_stages(sel_tourney_key)
    stage_names = [s["stage"] for s in stages]
    
    col_s1, col_s2 = st.columns([1, 2])
    with col_s1:
        st.subheader("Tournament Stages")
        df_stages = pd.DataFrame(stages)[["stage", "match_count", "first_match", "last_match"]]
        st.dataframe(df_stages, use_container_width=True, hide_index=True)
        
        sel_stage = st.radio("Filter Stage for Matches", ["All Stages"] + stage_names)
        stage_param = None if sel_stage == "All Stages" else sel_stage

    with col_s2:
        st.subheader("Stage Matches")
        matches = get_tournament_matches(sel_tourney_key, stage=stage_param, limit=25)
        if matches:
            match_options = {
                f"M-{m['match_id']} | {m['stage']} | {m['team1_name']} ({m['team1_score']}) vs ({m['team2_score']}) {m['team2_name']} | {m['map_name']}": m["match_id"]
                for m in matches
            }
            sel_match_label = st.selectbox("Select Match to Inspect 10 Players", list(match_options.keys()))
            sel_match_id = match_options[sel_match_label]
        else:
            render_empty_state("No matches found in this stage.")
            sel_match_id = None

    # 3. Match Drilldown (10 Player Records)
    if sel_match_id:
        st.markdown("---")
        st.subheader(f"Match Drill-Down: Match ID #{sel_match_id}")
        
        drill = get_match_drilldown(sel_match_id)
        m_info = drill.get("match", {})
        players = drill.get("players", [])

        # Match meta pill
        st.markdown(f"""
        <div style="background-color: #141A22; border: 1px solid #222B35; border-radius: 6px; padding: 12px 16px; margin-bottom: 16px;">
            <span style="color: #49C5BE; font-weight: 700;">{m_info.get('game_name')}</span> &bull; 
            <strong>{m_info.get('tournament_name')}</strong> ({m_info.get('stage')}) &bull; 
            Map: <strong>{m_info.get('map_name')}</strong> &bull; 
            Winner: <span style="color: #50E3C2; font-weight: 700;">{m_info.get('winner_name')}</span> &bull; 
            Rounds: {m_info.get('team1_score')} - {m_info.get('team2_score')} ({m_info.get('duration_min')} min)
        </div>
        """, unsafe_allow_html=True)

        if players:
            df_p = pd.DataFrame(players)[[
                "gamer_tag", "team_name", "role", "kills", "deaths", "assists",
                "headshots", "damage", "score", "rating", "is_mvp", "result", "rank_points_delta"
            ]]
            st.dataframe(df_p, use_container_width=True, hide_index=True)
            st.caption(f"Showing all {len(players)} participating pro players for Match #{sel_match_id} with verified rating & MVP flags.")
