"""Records which room the desktop app's optimizer puts each cat in, for the web version's plan to beat."""
from mewgenics.utils.optimizer_settings import _default_room_priority_config
from save_parser import risk_percent
from room_optimizer import OptimizationParams, build_room_configs, optimize_room_distribution

# The one the desktop app uses with "More depth" on, its best.
PARAMS = {"max_risk": 10.0, "use_sa": True, "sa_chains": 1}


class Risks:
    """Stands in for the app's own cache of risks, which it fills in the background."""

    ready = True
    hater_key_map = lover_key_map = {}

    def __init__(self):
        self.memo = {}

    def get_risk(self, a, b):
        return risk_percent(a, b, self.memo)


def describe_layout(save, summaries):
    """The room of every cat in the house, by key."""
    configs = build_room_configs(_default_room_priority_config(), save.unlocked_house_rooms, summaries)
    result = optimize_room_distribution(save.cats, configs, OptimizationParams(**PARAMS), cache=Risks())
    return {cat.db_key: assignment.room.key for assignment in result.rooms for cat in assignment.cats}
