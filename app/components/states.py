"""
UI States: Empty, Loading, and Error States.
"""
import streamlit as st


def render_empty_state(message: str = "No data found matching the selected filter criteria.", suggestion: str = "Try adjusting your game or date filters."):
    """Renders formatted empty state message."""
    st.markdown(f"""
    <div style="background-color: #141A22; border: 1px dashed #222B35; border-radius: 6px; padding: 28px; text-align: center; margin: 20px 0;">
        <div style="color: #EEF1F5; font-size: 15px; font-weight: 600; margin-bottom: 6px;">{message}</div>
        <div style="color: #99A6B5; font-size: 13px;">{suggestion}</div>
    </div>
    """, unsafe_allow_html=True)


def render_error_state(error_message: str):
    """Renders clean error banner."""
    st.markdown(f"""
    <div class="alert-box">
        <strong>Database Communication Notice:</strong> {error_message}
    </div>
    """, unsafe_allow_html=True)
