"""
Page 7: Statistical Integrity & Anti-Cheat Review.
Integrity monitoring, alert feeds, review audit workflow (sp_review_alert), and anomaly inspection.
"""
import streamlit as st
import pandas as pd
from esports_dwh.db import query_all, query_one
from esports_dwh.analytics.alerts import get_alerts, get_alert_summary, review_alert
from app.components.theme import apply_theme
from app.components.metrics import render_metric_card
from app.components.states import render_empty_state

apply_theme()

st.title("Statistical Integrity & Anti-Cheat Feed")
st.markdown('<div class="page-subtitle">Real-Time Anomaly Detection & Audited Review Workflow</div>', unsafe_allow_html=True)

# 1. Summary Cards
summary = get_alert_summary()
col1, col2, col3, col4 = st.columns(4)

render_metric_card("Total Alerts Injected", f"{summary.get('total_alerts', 0):,}", "From active DB trigger", col1)
render_metric_card("Open (Unreviewed)", f"{summary.get('open_alerts', 0):,}", "Awaiting scouting audit", col2)
render_metric_card("Audited / Cleared", f"{summary.get('reviewed_alerts', 0):,}", "Stored in audit_log", col3)
render_metric_card("Flagged Players", f"{summary.get('flagged_players_count', 0)}", "&ge; 3 alerts in 10 matches", col4)

st.markdown("""
<div style="background-color: #141A22; border-left: 3px solid #D8A34F; padding: 12px 16px; border-radius: 4px; margin: 16px 0; color: #EEF1F5; font-size: 13px;">
    <strong>STATISTICAL SAFEGUARD NOTICE:</strong> Alerts represent objective deviations from competitive baselines (e.g. Headshot % &gt; 75% on &ge; 10 kills or Rating &gt; 2.20). They do not constitute a legal or platform accusation of cheating.
</div>
""", unsafe_allow_html=True)

tab_feed, tab_review, tab_audit = st.tabs(["1. Alert Feed & Evidence", "2. Local Admin Review Action", "3. System Audit Log"])

with tab_feed:
    col_f1, col_f2 = st.columns(2)
    with col_f1:
        status_filter = st.selectbox("Filter Status", ["All Alerts", "Unreviewed Only", "Reviewed Only"])
        reviewed_param = None
        if status_filter == "Unreviewed Only":
            reviewed_param = False
        elif status_filter == "Reviewed Only":
            reviewed_param = True

    with col_f2:
        severity_filter = st.selectbox("Severity Level", ["All Severities", "HIGH", "CRITICAL"])
        sev_param = None if severity_filter == "All Severities" else severity_filter

    alerts = get_alerts(reviewed=reviewed_param, severity=sev_param, limit=100)
    if alerts:
        df_a = pd.DataFrame(alerts)[[
            "alert_id", "gamer_tag", "game_name", "reason", "severity",
            "metric_value", "threshold_value", "match_ts", "reviewed", "reviewed_by", "notes"
        ]]
        st.dataframe(df_a, use_container_width=True, hide_index=True)
    else:
        render_empty_state("No alerts match the chosen filter.")

with tab_review:
    st.subheader("Audited Review Action (Local Admin Mode)")
    st.markdown("Audits an anomaly alert through the stored procedure <code>sp_review_alert()</code>, logging changes to <code>audit_log</code>.")

    # Fetch unreviewed alerts for picker
    open_alerts = get_alerts(reviewed=False, limit=50)
    if not open_alerts:
        st.success("All current alerts have been audited!")
    else:
        alert_options = {
            f"Alert #{a['alert_id']} — {a['gamer_tag']} ({a['game_name']}) : {a['reason']} [Value: {a['metric_value']} / Limit: {a['threshold_value']}]": a["alert_id"]
            for a in open_alerts
        }
        sel_alert_label = st.selectbox("Select Alert to Audit", list(alert_options.keys()))
        target_alert_id = alert_options[sel_alert_label]

        col_act1, col_act2 = st.columns(2)
        with col_act1:
            reviewer_name = st.text_input("Reviewer Identity", value="scout_admin_local")
        with col_act2:
            review_action = st.selectbox("Verdict", ["CONFIRMED", "DISMISSED", "ESCALATED"])

        review_notes = st.text_area("Audit Justification / Match Notes", value="Verified via match replay: abnormal flick speed and extreme precision consistent with anomalous input.")

        if st.button("Submit Audit Review Verdict"):
            try:
                res = review_alert(target_alert_id, reviewer_name, review_action, review_notes)
                st.success(f"Alert #{target_alert_id} successfully marked {review_action} by {reviewer_name}!")
                st.rerun()
            except Exception as e:
                st.error(f"Failed to submit audit review: {e}")

with tab_audit:
    st.subheader("Immutable Audit Log Entries")
    audit_sql = """
        SELECT
            audit_id,
            action,
            entity_type,
            entity_id,
            actor,
            details,
            created_at
        FROM audit_log
        ORDER BY created_at DESC
        LIMIT 50;
    """
    audit_rows = query_all(audit_sql)
    if audit_rows:
        df_audit = pd.DataFrame(audit_rows)
        st.dataframe(df_audit, use_container_width=True, hide_index=True)
    else:
        render_empty_state("No audit log entries recorded yet.")
