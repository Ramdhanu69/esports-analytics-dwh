"""
Entities Generator: Dimensions (Time, Game, Map, Team, Player, Tournament).
"""
import datetime
from typing import List, Dict, Any, Tuple
import numpy as np
from faker import Faker

GAMES_DEF = [
    {"game_key": 1, "game_name": "Aether Strike", "genre": "Tactical Shooter", "publisher": "Vortex Interactive", "mode": "5v5"},
    {"game_key": 2, "game_name": "Neon Arena", "genre": "Arena Shooter", "publisher": "Pulse Entertainment", "mode": "5v5"},
    {"game_key": 3, "game_name": "Citadel Clash", "genre": "Team Strategy", "publisher": "Mythic Forge", "mode": "5v5"}
]

MAPS_DEF = [
    # Aether Strike maps
    {"map_key": 1, "map_name": "Haven", "game_key": 1, "map_type": "Three-Site"},
    {"map_key": 2, "map_name": "Ascent", "game_key": 1, "map_type": "Courtyard"},
    {"map_key": 3, "map_name": "Bind", "game_key": 1, "map_type": "Teleporter"},
    {"map_key": 4, "map_name": "Split", "game_key": 1, "map_type": "Vertical"},
    {"map_key": 5, "map_name": "Lotus", "game_key": 1, "map_type": "Rotational"},
    # Neon Arena maps
    {"map_key": 6, "map_name": "Cyberport", "game_key": 2, "map_type": "Symmetrical"},
    {"map_key": 7, "map_name": "NeonGrid", "game_key": 2, "map_type": "High-Speed"},
    {"map_key": 8, "map_name": "Skyward", "game_key": 2, "map_type": "Multi-Level"},
    {"map_key": 9, "map_name": "Overdrive", "game_key": 2, "map_type": "Chokepoint"},
    {"map_key": 10, "map_name": "PulseBay", "game_key": 2, "map_type": "Flank-Heavy"},
    # Citadel Clash maps
    {"map_key": 11, "map_name": "CitadelRuins", "game_key": 3, "map_type": "Three-Lane"},
    {"map_key": 12, "map_name": "IronKeep", "game_key": 3, "map_type": "Siege"},
    {"map_key": 13, "map_name": "MysticSpire", "game_key": 3, "map_type": "Elevated"},
    {"map_key": 14, "map_name": "StormForge", "game_key": 3, "map_type": "Two-Lane"},
    {"map_key": 15, "map_name": "VoidGate", "game_key": 3, "map_type": "Portal"}
]

REGIONS = ["North America", "Europe", "Asia", "South America", "Oceania"]
COUNTRIES = {
    "North America": ["USA", "Canada"],
    "Europe": ["Sweden", "Denmark", "Germany", "France", "UK", "Poland"],
    "Asia": ["South Korea", "Japan", "Singapore", "India"],
    "South America": ["Brazil", "Argentina", "Chile"],
    "Oceania": ["Australia", "New Zealand"]
}

ROLES = ["Duelist", "Support", "Sniper", "IGL"]


def generate_dim_time(start_date: datetime.date, end_date: datetime.date) -> List[Dict[str, Any]]:
    """Generate every hourly time key between start_date and end_date."""
    rows = []
    curr = datetime.datetime.combine(start_date, datetime.time(0, 0))
    end_dt = datetime.datetime.combine(end_date, datetime.time(23, 0))
    
    while curr <= end_dt:
        time_key = int(curr.strftime("%Y%m%d%H"))
        full_date = curr.date()
        hour = curr.hour
        day_name = curr.strftime("%A")
        week = int(curr.strftime("%U"))
        month = curr.month
        month_name = curr.strftime("%B")
        quarter = (month - 1) // 3 + 1
        year = curr.year
        is_weekend = curr.weekday() in [5, 6]  # Saturday, Sunday
        
        # Season based on month
        if month in [12, 1, 2]:
            season = "Winter"
        elif month in [3, 4, 5]:
            season = "Spring"
        elif month in [6, 7, 8]:
            season = "Summer"
        else:
            season = "Fall"
            
        rows.append({
            "time_key": time_key,
            "full_date": full_date.isoformat(),
            "hour": hour,
            "day_name": day_name,
            "week": week,
            "month": month,
            "month_name": month_name,
            "quarter": quarter,
            "year": year,
            "is_weekend": is_weekend,
            "season": season
        })
        curr += datetime.timedelta(hours=1)
        
    return rows


def generate_entities(rng: np.random.Generator, fake: Faker) -> Dict[str, Any]:
    """Generate games, maps, teams, players, tournaments deterministically."""
    # 1. Games & Maps
    games = list(GAMES_DEF)
    maps = list(MAPS_DEF)
    
    # 2. Teams (36 teams: 12 per game)
    teams = []
    team_names_pool = [
        "Apex Predator", "Vanguard Core", "Titan Vanguard", "Shadow Syndicate",
        "Solaris Legion", "Echo Gaming", "Quantum Velocity", "Frostbite Clan",
        "Crimson Valkyries", "Eclipse Esports", "Nebula Strike", "Cyber Wolves",
        "Ironclad United", "Obsidian Blades", "Hydra Syndicate", "Nova Phoenix",
        "Tempest Force", "Zenith Dynasty", "Aegis Warriors", "Starlight Orbit",
        "Phantom Recon", "Sentinel Protocol", "Alpha Legion", "Omega Battalion",
        "Thunderbolt Club", "Valkyrie Ascend", "Dragonborn Guild", "Infinite Pulse",
        "Hyperion Gaming", "Rogue Matrix", "Specter Fleet", "Valiant Knights",
        "Overclocked eSports", "Horizon Zero", "Apex Guardians", "Vortex Rivals"
    ]
    
    team_key = 1
    for game_idx, game in enumerate(games):
        for i in range(12):
            t_name = team_names_pool[(game_idx * 12) + i]
            reg = REGIONS[rng.choice(len(REGIONS))]
            country = rng.choice(COUNTRIES[reg])
            founded = int(rng.integers(2018, 2024))
            teams.append({
                "team_key": team_key,
                "team_name": t_name,
                "country": country,
                "region": reg,
                "founded_year": founded,
                "game_key": game["game_key"]
            })
            team_key += 1

    # 3. Tournaments (10 tournaments across 24-month period: 2024-11-01 to 2026-10-31)
    tournaments = [
        {"tournament_key": 1, "tournament_name": "Vortex Global Invitational 2024", "tier": "S", "prize_pool_inr": 20000000.00, "region": "Asia", "start_date": "2024-11-15", "end_date": "2024-12-15", "game_key": 1},
        {"tournament_key": 2, "tournament_name": "Neon Winter Masters 2025", "tier": "A", "prize_pool_inr": 10000000.00, "region": "Europe", "start_date": "2025-01-10", "end_date": "2025-02-10", "game_key": 2},
        {"tournament_key": 3, "tournament_name": "Citadel Open Championship 2025", "tier": "B", "prize_pool_inr": 5000000.00, "region": "North America", "start_date": "2025-03-01", "end_date": "2025-04-01", "game_key": 3},
        {"tournament_key": 4, "tournament_name": "Aether Spring Showdown 2025", "tier": "A", "prize_pool_inr": 12000000.00, "region": "Asia", "start_date": "2025-05-01", "end_date": "2025-06-05", "game_key": 1},
        {"tournament_key": 5, "tournament_name": "World Cyber Clash 2025", "tier": "S", "prize_pool_inr": 25000000.00, "region": "Europe", "start_date": "2025-07-01", "end_date": "2025-08-10", "game_key": 2},
        {"tournament_key": 6, "tournament_name": "Citadel Autumn Clash 2025", "tier": "A", "prize_pool_inr": 8000000.00, "region": "South America", "start_date": "2025-09-15", "end_date": "2025-10-20", "game_key": 3},
        {"tournament_key": 7, "tournament_name": "Apex Winter Invitational 2025", "tier": "S", "prize_pool_inr": 22000000.00, "region": "North America", "start_date": "2025-11-20", "end_date": "2025-12-28", "game_key": 1},
        {"tournament_key": 8, "tournament_name": "Neon Prime Series 2026", "tier": "A", "prize_pool_inr": 11000000.00, "region": "Asia", "start_date": "2026-02-01", "end_date": "2026-03-15", "game_key": 2},
        {"tournament_key": 9, "tournament_name": "Citadel Grand League 2026", "tier": "S", "prize_pool_inr": 24000000.00, "region": "Europe", "start_date": "2026-05-01", "end_date": "2026-06-15", "game_key": 3},
        {"tournament_key": 10, "tournament_name": "Aether World Finals 2026", "tier": "S", "prize_pool_inr": 25000000.00, "region": "Asia", "start_date": "2026-08-15", "end_date": "2026-10-25", "game_key": 1}
    ]

    # 4. Players (360 players: 10 per team)
    players = []
    player_key = 1
    for team in teams:
        t_key = team["team_key"]
        g_key = team["game_key"]
        for p_idx in range(10):
            tag = f"{team['team_name'].split()[0]}_{fake.unique.first_name()}"
            name = f"{fake.first_name()} {fake.last_name()}"
            country = team["country"] if rng.random() > 0.3 else rng.choice(COUNTRIES[team["region"]])
            age = int(rng.integers(18, 30))
            role = ROLES[p_idx % 4]
            join_dt = datetime.date(2024, 1, 1) + datetime.timedelta(days=int(rng.integers(0, 200)))
            
            # Initial latent skill (mean 0, std 1)
            latent_skill = float(rng.normal(0.0, 1.0))
            
            # Initial rank points centered around 1500 (Gold) with tier boundary dispersion
            init_points = int(np.clip(1500 + (latent_skill * 250), 900, 2400))
            
            players.append({
                "player_key": player_key,
                "gamer_tag": tag,
                "real_name": name,
                "country": country,
                "age": age,
                "role": role,
                "join_date": join_dt.isoformat(),
                "is_flagged": False,
                "initial_rank_points": init_points,
                "team_key": t_key,
                "game_key": g_key,
                "latent_skill": latent_skill,
                "is_active_roster": (p_idx < 5)  # First 5 active, next 5 reserve
            })
            player_key += 1

    return {
        "games": games,
        "maps": maps,
        "teams": teams,
        "tournaments": tournaments,
        "players": players
    }
