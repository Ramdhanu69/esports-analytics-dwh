"""
Reusable Metric Cards Component.
"""
from typing import Any
import streamlit as st


def render_metric_card(title: str, value: Any, subtext: str = "", col=None):
    """Renders formatted HTML metric card."""
    html = f"""
    <div class="metric-card">
        <div class="metric-card-title">{title}</div>
        <div class="metric-card-val">{value}</div>
        <div class="metric-card-sub">{subtext}</div>
    </div>
    """
    if col:
        col.markdown(html, unsafe_allow_html=True)
    else:
        st.markdown(html, unsafe_allow_html=True)
