"""
Page 6: Temporal & Time Analysis.
OLAP ROLLUP across Year -> Quarter -> Month, weekend vs weekday, and hourly activity profiles.
"""
import streamlit as st
import pandas as pd
import plotly.express as px
from esports_dwh.db import query_all
from esports_dwh.analytics.time_series import get_monthly_rollup, get_temporal_distribution, get_hourly_activity
from app.components.theme import apply_theme
from app.components.charts import get_base_layout, COLOR_SEQUENCE

apply_theme()

st.title("Temporal & Time Analysis")
st.markdown('<div class="page-subtitle">OLAP Hierarchical Roll-Up & Temporal Activity Profiles (dim_time)</div>', unsafe_allow_html=True)

# 1. Game Context Filter
games = query_all("SELECT game_key, game_name FROM dim_game ORDER BY game_key;")
game_dict = {"All Games": None}
for g in games:
    game_dict[g["game_name"]] = g["game_key"]

sel_game_name = st.selectbox("Select Game Context", list(game_dict.keys()), index=0)
sel_game_key = game_dict[sel_game_name]

# Tabs for Temporal Views
tab1, tab2, tab3 = st.tabs(["1. Monthly Hierarchical Roll-Up", "2. Weekend vs Weekday & Evening", "3. 24-Hour Activity Profile"])

with tab1:
    st.subheader("Hierarchical ROLLUP (Year &rarr; Quarter &rarr; Month)")
    st.markdown("Database-level <code>GROUP BY ROLLUP(year, quarter, month)</code> distinguishing subtotal levels.")
    
    rollup_rows = get_monthly_rollup(game_key=sel_game_key)
    if rollup_rows:
        df_rollup = pd.DataFrame(rollup_rows)[[
            "year", "quarter", "month", "aggregation_level",
            "distinct_matches", "player_performances", "avg_rating", "avg_kills"
        ]]
        st.dataframe(df_rollup, use_container_width=True, hide_index=True)

with tab2:
    st.subheader("Weekend vs Weekday & Evening Prime-Time Analysis")
    st.markdown("Analyzes match volume and combat rating between weekend broadcast days and weekday schedules.")
    
    dist_rows = get_temporal_distribution(game_key=sel_game_key)
    if dist_rows:
        df_dist = pd.DataFrame(dist_rows)
        df_dist["Day Category"] = df_dist["is_weekend"].apply(lambda w: "Weekend (Sat/Sun)" if w else "Weekday (Mon-Fri)")
        
        col_d1, col_d2 = st.columns([1, 1])
        with col_d1:
            st.dataframe(df_dist[["Day Category", "time_of_day", "total_matches", "total_performances", "avg_rating"]], use_container_width=True, hide_index=True)
        
        with col_d2:
            fig_bar = px.bar(
                df_dist,
                x="Day Category",
                y="total_matches",
                color="time_of_day",
                barmode="group",
                color_discrete_sequence=["#49C5BE", "#4A90E2"],
                labels={"total_matches": "Total Matches", "time_of_day": "Time Block"}
            )
            fig_bar.update_layout(get_base_layout())
            st.plotly_chart(fig_bar, use_container_width=True)

with tab3:
    st.subheader("24-Hour Match Scheduling Distribution (UTC)")
    hourly_rows = get_hourly_activity(game_key=sel_game_key)
    if hourly_rows:
        df_hourly = pd.DataFrame(hourly_rows)
        fig_hour = px.line(
            df_hourly,
            x="hour",
            y="match_count",
            markers=True,
            labels={"hour": "Hour of Day (UTC 0-23)", "match_count": "Matches Scheduled"},
            color_discrete_sequence=["#49C5BE"]
        )
        layout = get_base_layout()
        layout.update(xaxis=dict(tickmode="linear", tick0=0, dtick=2))
        fig_hour.update_layout(layout)
        st.plotly_chart(fig_hour, use_container_width=True)
