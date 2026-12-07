"""
Shared Plotly Chart Templates & Helper Functions.
Follows dark restrained esports terminal theme.
"""
from typing import List, Dict, Any, Optional
import plotly.graph_objects as go
import plotly.express as px

# Shared colors
BG_CANVAS = "#0C0F14"
BG_SURFACE = "#141A22"
BORDER_SUBTLE = "#222B35"
TEXT_PRIMARY = "#EEF1F5"
TEXT_SECONDARY = "#99A6B5"
ACCENT_TEAL = "#49C5BE"
ACCENT_AMBER = "#D8A34F"
ACCENT_RED = "#D56565"
COLOR_SEQUENCE = ["#49C5BE", "#4A90E2", "#9013FE", "#D8A34F", "#50E3C2", "#B8E986"]


def get_base_layout() -> Dict[str, Any]:
    """Returns base layout dictionary for Plotly figures."""
    return dict(
        paper_bgcolor=BG_SURFACE,
        plot_bgcolor=BG_SURFACE,
        font=dict(
            family="-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif",
            color=TEXT_PRIMARY,
            size=12
        ),
        margin=dict(l=40, r=30, t=40, b=40),
        xaxis=dict(
            gridcolor=BORDER_SUBTLE,
            zerolinecolor=BORDER_SUBTLE,
            tickfont=dict(color=TEXT_SECONDARY),
            titlefont=dict(color=TEXT_PRIMARY)
        ),
        yaxis=dict(
            gridcolor=BORDER_SUBTLE,
            zerolinecolor=BORDER_SUBTLE,
            tickfont=dict(color=TEXT_SECONDARY),
            titlefont=dict(color=TEXT_PRIMARY)
        ),
        legend=dict(
            font=dict(color=TEXT_PRIMARY),
            bgcolor="rgba(0,0,0,0)",
            bordercolor=BORDER_SUBTLE
        )
    )


def create_radar_chart(
    categories: List[str],
    values: List[float],
    title: str = "Player Performance Metrics (Normalized)"
) -> go.Figure:
    """
    Creates normalized 5-axis radar chart (values on 0.0 - 1.0 or 0 - 100 scale).
    Never plots unscaled metrics on raw axes.
    """
    # Append first category to close the radar loop
    r_vals = values + [values[0]]
    theta_vals = categories + [categories[0]]

    fig = go.Figure()
    fig.add_trace(go.Scatterpolar(
        r=r_vals,
        theta=theta_vals,
        fill='toself',
        fillcolor='rgba(73, 197, 190, 0.25)',
        line=dict(color=ACCENT_TEAL, width=2),
        name="Normalized Profile"
    ))

    layout = get_base_layout()
    layout.update(
        polar=dict(
            bgcolor=BG_SURFACE,
            radialaxis=dict(
                visible=True,
                range=[0, 100],
                gridcolor=BORDER_SUBTLE,
                linecolor=BORDER_SUBTLE,
                tickfont=dict(color=TEXT_SECONDARY, size=9)
            ),
            angularaxis=dict(
                gridcolor=BORDER_SUBTLE,
                linecolor=BORDER_SUBTLE,
                tickfont=dict(color=TEXT_PRIMARY, size=11)
            )
        ),
        title=dict(text=title, font=dict(color=TEXT_PRIMARY, size=14)),
        showlegend=False
    )
    fig.update_layout(layout)
    return fig


def create_trend_line(
    x_vals: list,
    y_vals: list,
    y_moving_avg: Optional[list] = None,
    x_label: str = "Match",
    y_label: str = "Rating",
    title: str = "Rating Trend"
) -> go.Figure:
    """Creates match-by-match trend line with 10-match moving average."""
    fig = go.Figure()
    
    # Raw match rating
    fig.add_trace(go.Scatter(
        x=x_vals,
        y=y_vals,
        mode='lines+markers',
        name='Match Rating',
        line=dict(color='#4A90E2', width=1),
        marker=dict(size=4)
    ))

    # Moving average
    if y_moving_avg:
        fig.add_trace(go.Scatter(
            x=x_vals,
            y=y_moving_avg,
            mode='lines',
            name='10-Match Moving Avg',
            line=dict(color=ACCENT_TEAL, width=2.5)
        ))

    layout = get_base_layout()
    layout.update(
        title=dict(text=title, font=dict(color=TEXT_PRIMARY, size=14)),
        xaxis_title=x_label,
        yaxis_title=y_label
    )
    fig.update_layout(layout)
    return fig


def create_heatmap(
    x_labels: List[str],
    y_labels: List[str],
    z_matrix: List[List[float]],
    title: str = "Map Win Rate Heatmap (%)"
) -> go.Figure:
    """Creates 2D matrix heatmap with restrained cyan-to-dark colorscale."""
    fig = go.Figure(data=go.Heatmap(
        z=z_matrix,
        x=x_labels,
        y=y_labels,
        colorscale=[[0, "#141A22"], [0.5, "#1F4E5B"], [1.0, "#49C5BE"]],
        colorbar=dict(title="Win %", tickfont=dict(color=TEXT_SECONDARY)),
        text=[[f"{v:.1f}%" if v is not None else "-" for v in row] for row in z_matrix],
        texttemplate="%{text}",
        textfont=dict(color=TEXT_PRIMARY, size=11)
    ))
    layout = get_base_layout()
    layout.update(title=dict(text=title, font=dict(color=TEXT_PRIMARY, size=14)))
    fig.update_layout(layout)
    return fig
