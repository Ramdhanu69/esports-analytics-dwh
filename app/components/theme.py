"""
Theme & Styling Tokens for MATCH/INTEL Streamlit Application.
Follows docs/08 design system: near-black canvas, charcoal surfaces, cyan accent, accessible contrast.
"""
import streamlit as st

CUSTOM_CSS = """
<style>
/* Base typography & palette */
:root {
    --bg-canvas: #0C0F14;
    --bg-surface: #141A22;
    --border-subtle: #222B35;
    --text-primary: #EEF1F5;
    --text-secondary: #99A6B5;
    --accent-teal: #49C5BE;
    --accent-amber: #D8A34F;
    --accent-red: #D56565;
}

/* Reduced motion support */
@media (prefers-reduced-motion: reduce) {
    * {
        animation-duration: 0.01ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.01ms !important;
    }
}

/* Global app container styles */
.stApp {
    background-color: var(--bg-canvas);
    color: var(--text-primary);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
}

/* Sidebar styling */
section[data-testid="stSidebar"] {
    background-color: var(--bg-surface);
    border-right: 1px solid var(--border-subtle);
}

/* Terminal badge */
.badge-synthetic {
    display: inline-block;
    padding: 3px 8px;
    background-color: rgba(216, 163, 79, 0.15);
    border: 1px solid var(--accent-amber);
    color: var(--accent-amber);
    font-size: 11px;
    font-weight: 600;
    border-radius: 4px;
    letter-spacing: 0.5px;
    text-transform: uppercase;
}

.badge-status {
    display: inline-block;
    padding: 3px 8px;
    background-color: rgba(73, 197, 190, 0.15);
    border: 1px solid var(--accent-teal);
    color: var(--accent-teal);
    font-size: 11px;
    font-weight: 600;
    border-radius: 4px;
}

/* Metric Card */
.metric-card {
    background-color: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: 6px;
    padding: 16px 20px;
    margin-bottom: 12px;
}
.metric-card-title {
    color: var(--text-secondary);
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    font-weight: 600;
    margin-bottom: 6px;
}
.metric-card-val {
    color: var(--text-primary);
    font-size: 26px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    line-height: 1.1;
}
.metric-card-sub {
    color: var(--text-secondary);
    font-size: 12px;
    margin-top: 4px;
}

/* Table styling override */
div[data-testid="stDataFrame"] {
    border: 1px solid var(--border-subtle);
    border-radius: 6px;
    background-color: var(--bg-surface);
}

/* Headings */
h1, h2, h3 {
    color: var(--text-primary) !important;
    font-weight: 600 !important;
    letter-spacing: -0.5px;
}

h1 {
    font-size: 28px !important;
    margin-bottom: 4px !important;
}

h2 {
    font-size: 20px !important;
    margin-top: 18px !important;
    margin-bottom: 10px !important;
}

h3 {
    font-size: 16px !important;
    margin-top: 12px !important;
}

/* Subtitle / microcopy */
.page-subtitle {
    color: var(--text-secondary);
    font-size: 14px;
    margin-bottom: 20px;
}

/* Warning alert box */
.alert-box {
    background-color: rgba(213, 101, 101, 0.12);
    border-left: 3px solid var(--accent-red);
    padding: 12px 16px;
    border-radius: 4px;
    margin: 12px 0;
    color: var(--text-primary);
    font-size: 13px;
}
</style>
"""


def apply_theme():
    """Injects custom CSS tokens into Streamlit head."""
    st.markdown(CUSTOM_CSS, unsafe_allow_html=True)
