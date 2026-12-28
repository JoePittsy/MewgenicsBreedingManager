"""RoomFilterModel: proxy model for filtering and multi-column sorting."""
from PySide6.QtCore import Qt, QSortFilterProxyModel

from save_parser import Cat
from mewgenics.constants import COL_ABIL, COL_MUTS
from mewgenics.utils.tags import _cat_tags
from mewgenics.utils.cat_analysis import _is_exceptional_breeder, _is_donation_candidate, _relations_summary
from mewgenics.utils.abilities import _mutation_display_name


class RoomFilterModel(QSortFilterProxyModel):
    def __init__(self):
        super().__init__()
        self._room = None
        self._name_filter = ""
        self._abilities_filter = ""
        self._mutations_filter = ""
        self._pinned_only = False
        self._tag_filter: set[str] = set()  # empty = show all
        self._sort_columns: list[tuple[int, Qt.SortOrder]] = []  # list of (column, order) for multi-column sort
        self._accessible_cat_keys: set[int] = set()
        self.setSortRole(Qt.UserRole)
        # Sorting: Qt calls lessThan n log n times. Rather than fetch and
        # compare cell values on every call, each row's sort key is built
        # once and comparisons are plain tuple compares. Keys are dropped
        # when the sort spec changes or the source model's sort_epoch moves
        # (data or focus change; the source bumps it before Qt re-sorts).
        self._single_sort_column = -1
        self._src = None
        self._keys: dict[int, tuple] = {}
        self._keys_epoch = None
        self._haystacks: dict[int, str] = {}
        self._haystack_epoch = None

    def set_room(self, key):
        self._room = key
        self.invalidate()

    def set_room_and_sort_columns(self, key, columns: list[tuple[int, Qt.SortOrder]]):
        """Change room filter and multi-column sort with a single re-filter/re-sort."""
        self._room = key
        self._sort_columns = columns
        self._keys = {}
        self.invalidate()

    def set_accessible_cats(self, keys: set[int]):
        self._accessible_cat_keys = set(keys or [])
        self.invalidate()

    def set_name_filter(self, text: str):
        self._name_filter = text.strip().lower()
        self.invalidate()

    def set_abilities_filter(self, text: str):
        self._abilities_filter = text.strip().lower()
        self.invalidate()

    def set_mutations_filter(self, text: str):
        self._mutations_filter = text.strip().lower()
        self.invalidate()

    def set_pinned_only(self, enabled: bool):
        self._pinned_only = enabled
        self.invalidate()

    @property
    def tag_filter(self) -> set[str]:
        return self._tag_filter

    def set_tag_filter(self, tag_ids: set[str]):
        self._tag_filter = tag_ids
        self.invalidate()

    def set_sort_columns(self, columns: list[tuple[int, Qt.SortOrder]]):
        """Set multi-column sort order. columns is a list of (column_index, order) tuples."""
        self._sort_columns = columns
        self._keys = {}
        self.invalidate()

    def sort(self, column: int, order: Qt.SortOrder):
        """Override sort to clear multi-column sort when user clicks a column header."""
        self._sort_columns = []
        self._single_sort_column = column
        self._keys = {}
        super().sort(column, order)

    def _matches_text_filter(self, cat: Cat) -> bool:
        if not self._name_filter:
            return True
        # The searchable text only changes with cat data, so build it once per
        # data epoch instead of on every keystroke for every row.
        epoch = getattr(self._src, "sort_epoch", None)
        if self._haystack_epoch != epoch:
            self._haystacks = {}
            self._haystack_epoch = epoch
        haystack = self._haystacks.get(id(cat))
        if haystack is None:
            haystack = self._haystacks[id(cat)] = self._search_text(cat)
        return self._name_filter in haystack

    @staticmethod
    def _search_text(cat: Cat) -> str:
        terms = [cat.name]
        terms.extend(cat.abilities)
        terms.extend(cat.passive_abilities)
        terms.extend(_mutation_display_name(p) for p in cat.passive_abilities)
        terms.extend(cat.disorders)
        terms.extend(_mutation_display_name(d) for d in cat.disorders)
        terms.extend(cat.mutations)
        terms.extend(_mutation_display_name(m) for m in cat.mutations)
        terms.extend(cat.defects)
        terms.extend(text for text, _ in getattr(cat, "mutation_chip_items", []))
        terms.extend(text for text, _ in getattr(cat, "defect_chip_items", []))
        terms.extend(other.name for other in cat.lovers)
        terms.extend(other.name for other in cat.haters)
        terms.append(_relations_summary(cat))

        return " ".join(
            str(term).lower()
            for term in terms
            if term
        )

    def _column_text(self, source_row: int, column: int) -> str:
        source_model = self.sourceModel()
        if source_model is None:
            return ""
        value = source_model.data(source_model.index(source_row, column), Qt.DisplayRole)
        return str(value or "").lower()

    def filterAcceptsRow(self, source_row, source_parent):
        cat = self.sourceModel().cat_at(source_row)
        if cat is None:
            return False
        if not self._matches_text_filter(cat):
            return False
        if self._pinned_only and not cat.is_pinned:
            return False
        if self._tag_filter:
            cat_tags = set(_cat_tags(cat))
            if not (cat_tags & self._tag_filter):
                return False
        if self._room == "__all__":
            return True
        if self._room is None:
            return cat.status != "Gone"
        if self._room == "__exceptional__":
            return cat.status != "Gone" and _is_exceptional_breeder(cat)
        if self._room == "__donation__":
            return cat.status != "Gone" and _is_donation_candidate(cat)
        if self._room == "__gone__":
            return cat.status == "Gone"
        if self._room == "__fight_club__":
            accessible_keys = getattr(self, "_accessible_cat_keys", set())
            if cat.status == "Gone" or cat.db_key not in accessible_keys:
                return False
            if cat.has_adventured:
                return False
            if self._abilities_filter and self._abilities_filter not in self._column_text(source_row, COL_ABIL):
                return False
            if self._mutations_filter and self._mutations_filter not in self._column_text(source_row, COL_MUTS):
                return False
            return True
        if self._room == "__adventure__":
            return cat.status == "Adventure"
        return cat.room == self._room

    def setSourceModel(self, model):
        super().setSourceModel(model)
        self._src = model
        self._keys = {}

    def lessThan(self, left_index, right_index):
        """Compare two rows for sorting, supporting multi-column sort."""
        src = self._src
        epoch = getattr(src, "sort_epoch", None)
        keys = self._keys
        if self._keys_epoch != epoch:
            keys = self._keys = {}
            self._keys_epoch = epoch
        lr = left_index.row()
        rr = right_index.row()
        kl = keys.get(lr)
        if kl is None:
            kl = keys[lr] = self._row_key(lr)
        kr = keys.get(rr)
        if kr is None:
            kr = keys[rr] = self._row_key(rr)
        try:
            return kl < kr
        except TypeError:  # mixed, incomparable values in one column
            return str(kl) < str(kr)

    # ── Sort keys ───────────────────────────────────────────────────────────
    # Each row's key is worked out once per sort spec and data epoch, and only
    # for rows Qt actually compares (rows passing the filter).

    @staticmethod
    def _invert_text(text: str) -> tuple:
        """A key that sorts strings in reverse: "abc" before "ab" before "a"."""
        return tuple(-ord(ch) for ch in text) + (1,)

    def _row_key(self, row: int):
        src = self._src
        if self._sort_columns:
            # Matches the original pairwise rule: numbers numerically, other
            # values as case-insensitive text (None/empty as ""); each column
            # in its own direction.
            parts = []
            for col, order in self._sort_columns:
                value = src.data(src.index(row, col), Qt.UserRole)
                if isinstance(value, bool):
                    value = int(value)
                descending = order == Qt.DescendingOrder
                if isinstance(value, (int, float)):
                    parts.append((0, -value if descending else value))
                else:
                    text = str(value).lower() if value else ""
                    parts.append((1, self._invert_text(text) if descending else text))
            return tuple(parts)
        # Header-click sort on the sort role; Qt applies the direction itself.
        col = self._single_sort_column if self._single_sort_column >= 0 else self.sortColumn()
        if col < 0:
            return (0, 0)
        value = src.data(src.index(row, col), self.sortRole())
        if value is None:
            return (0, 0)
        if isinstance(value, bool):
            value = int(value)
        if isinstance(value, (int, float)):
            return (1, value)
        return (2, str(value))
