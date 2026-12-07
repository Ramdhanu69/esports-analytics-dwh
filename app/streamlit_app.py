"""
MATCH/INTEL — Main Streamlit Application Entrypoint.
Orchestrates multi-page navigation across all 8 premium analytical views using modern st.navigation.
"""
import streamlit as st
from app.components.theme import apply_theme

# Page Configuration
st.set_page_config(
    page_title="MATCH/INTEL — Esports Analytics Terminal",
    page_icon="⚡",
    layout="wide",
    initial_sidebar_state="expanded"
)

# Apply global styling tokens
apply_theme()

# Sidebar Header Branding
st.sidebar.markdown("""
<div style="padding: 10px 0 16px 0;">
    <div style="font-size: 20px; font-weight: 800; color: #EEF1F5; letter-spacing: -0.5px;">
        MATCH<span style="color: #49C5BE;">/</span>INTEL
    </div>
    <div style="font-size: 11px; color: #99A6B5; text-transform: uppercase; letter-spacing: 0.5px; margin-top: 2px;">
        Esports Data Warehouse Terminal
    </div>
</div>
""", unsafe_allow_html=True)

# Define all 8 pages using st.Page
p_overview = st.Page("pages/01_overview.py", title="Overview & Health", icon="📊", default=True)
p_leaderboard = st.Page("pages/02_leaderboard.py", title="Leaderboards", icon="🏆")
p_player = st.Page("pages/03_player_profile.py", title="Player Insights", icon="🎯")
p_teams = st.Page("pages/04_team_analysis.py", title="Team Comparison", icon="⚔️")
p_tourneys = st.Page("pages/05_tournament_explorer.py", title="Tournament Explorer", icon="🌐")
p_time = st.Page("pages/06_time_analysis.py", title="Time & Temporal", icon="⏳")
p_alerts = st.Page("pages/07_suspicious_activity.py", title="Integrity Alerts", icon="🛡️")
p_perf = st.Page("pages/08_db_performance.py", title="DB Performance", icon="⚡")

# Setup Navigation Menu
pg = st.navigation({
    "Analytics Core": [p_overview, p_leaderboard, p_player, p_teams, p_tourneys, p_time],
    "Integrity & Engine": [p_alerts, p_perf]
})

# Sidebar Footer
st.sidebar.markdown("---")
st.sidebar.markdown("""
<div style="font-size: 11px; color: #99A6B5;">
    <div><strong>Warehouse:</strong> PostgreSQL 18.6</div>
    <div><strong>Partitions:</strong> 24 Monthly Facts</div>
    <div><strong>Dataset:</strong> Synthetic (Seed 42)</div>
    <div style="margin-top: 6px;">
        <span class="badge-status">LOCAL DEMO</span>
    </div>
</div>
""", unsafe_allow_html=True)

# Run navigation
pg.run()
