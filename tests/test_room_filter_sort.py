"""The proxy sorts by precomputed ranks; check it orders rows exactly like the
original pairwise comparison did."""
import functools
import os
import random
import sys
import zipfile

import pytest

_proj_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(_proj_root, "src"))
sys.path.insert(0, _proj_root)
os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")

from PySide6.QtCore import Qt
from PySide6.QtWidgets import QApplication

from save_parser import parse_save
from mewgenics.constants import (
    COL_NAME, COL_AGE, COL_ROOM, COL_SUM, COL_AGG, COL_GEN_DEPTH, COL_STAT, STAT_COLS, COL_REL,
)
from mewgenics.models.cat_table_model import CatTableModel
from mewgenics.models.room_filter_model import RoomFilterModel


@pytest.fixture(scope="module")
def cats(tmp_path_factory):
    zip_path = os.path.join(_proj_root, "tools", "saves", "saves.zip")
    if not os.path.exists(zip_path):
        pytest.skip("sample saves not available")
    out = tmp_path_factory.mktemp("save") / "27cats.sav"
    with zipfile.ZipFile(zip_path) as zf:
        out.write_bytes(zf.read("27cats.sav"))
    return parse_save(str(out)).cats


@pytest.fixture
def models(cats):
    QApplication.instance() or QApplication([])
    src = CatTableModel()
    src.load(cats)
    proxy = RoomFilterModel()
    proxy.setSourceModel(src)
    proxy.set_room("__all__")
    return src, proxy


def _old_less_than(src, sort_columns, l, r):
    """The original RoomFilterModel.lessThan multi-column logic."""
    for col, order in sort_columns:
        lv = src.data(src.index(l, col), Qt.UserRole)
        rv = src.data(src.index(r, col), Qt.UserRole)
        lv = lv if lv is not None else ""
        rv = rv if rv is not None else ""
        if isinstance(lv, (int, float)) and isinstance(rv, (int, float)):
            if lv != rv:
                res = lv < rv
                return (not res) if order == Qt.DescendingOrder else res
        else:
            ls = str(lv).lower() if lv else ""
            rs = str(rv).lower() if rv else ""
            if ls != rs:
                res = ls < rs
                return (not res) if order == Qt.DescendingOrder else res
    return False


def _proxy_rows(proxy):
    return [proxy.mapToSource(proxy.index(i, 0)).row() for i in range(proxy.rowCount())]


def _expected(src, sort_columns, proxy_order):
    def cmp(a, b):
        if _old_less_than(src, sort_columns, a, b):
            return -1
        if _old_less_than(src, sort_columns, b, a):
            return 1
        return 0
    rows = sorted(range(src.rowCount()), key=functools.cmp_to_key(cmp))
    return rows if proxy_order == Qt.AscendingOrder else rows[::-1]


SPECS = [
    [(COL_SUM, Qt.DescendingOrder), (COL_NAME, Qt.AscendingOrder)],
    [(COL_ROOM, Qt.AscendingOrder), (COL_AGE, Qt.AscendingOrder), (COL_NAME, Qt.AscendingOrder)],
    [(COL_AGG, Qt.DescendingOrder), (COL_GEN_DEPTH, Qt.AscendingOrder), (COL_NAME, Qt.DescendingOrder)],
    [(STAT_COLS[0], Qt.AscendingOrder), (STAT_COLS[3], Qt.DescendingOrder), (COL_NAME, Qt.AscendingOrder)],
]


@pytest.mark.parametrize("spec", SPECS)
def test_multi_column_sort_matches_original(models, spec):
    src, proxy = models
    proxy.sort(COL_NAME, Qt.AscendingOrder)  # Qt's own sort state, as the table sets it
    proxy.set_sort_columns(spec)
    got = _proxy_rows(proxy)
    want = _expected(src, spec, Qt.AscendingOrder)
    # Rows tied on every key may legitimately sit in either order; compare keys.
    key = lambda r: [src.data(src.index(r, c), Qt.UserRole) for c, _ in spec]
    assert [key(r) for r in got] == [key(r) for r in want]


@pytest.mark.parametrize("col", [COL_NAME, COL_AGE, COL_SUM, COL_STAT, STAT_COLS[2], COL_AGG])
@pytest.mark.parametrize("order", [Qt.AscendingOrder, Qt.DescendingOrder])
def test_header_sort_orders_by_sort_role(models, col, order):
    src, proxy = models
    proxy.sort(col, order)
    vals = [src.data(src.index(r, col), Qt.UserRole) for r in _proxy_rows(proxy)]
    assert vals == sorted(vals, reverse=(order == Qt.DescendingOrder))


def test_resorts_after_data_change(models, cats):
    src, proxy = models
    proxy.sort(COL_NAME, Qt.AscendingOrder)
    first_row = _proxy_rows(proxy)[0]
    original = cats[first_row].name
    try:
        cats[first_row].name = "zzzz last"
        src.dataChanged.emit(src.index(first_row, COL_NAME), src.index(first_row, COL_NAME))
        assert _proxy_rows(proxy)[-1] == first_row
    finally:
        cats[first_row].name = original
        src.invalidate_cache()


def test_resorts_by_relation_after_focus_change(models, cats):
    src, proxy = models
    proxy.sort(COL_REL, Qt.DescendingOrder)
    src.set_focus_cat(cats[0])
    assert _proxy_rows(proxy)[0] == 0  # the focus cat is 100% related to itself
    src.set_focus_cat(cats[5])
    assert _proxy_rows(proxy)[0] == 5


def test_inverted_text_key_reverses_order_including_prefixes():
    words = ["", "a", "ab", "abc", "abd", "b", "ba", "zz", "Ω"]
    inv = RoomFilterModel._invert_text
    assert sorted(words, key=inv) == sorted(words, reverse=True)


def test_search_filter_sees_renamed_cat_after_data_change(models, cats):
    src, proxy = models
    proxy.set_name_filter("qqzz")
    assert proxy.rowCount() == 0
    original = cats[0].name
    try:
        cats[0].name = "Qqzz Example"
        src.invalidate_cache()
        proxy.invalidate()
        # Relatives' rows also match, because search covers parent/lover names.
        shown = [src.cat_at(proxy.mapToSource(proxy.index(r, 0)).row())
                 for r in range(proxy.rowCount())]
        assert cats[0] in shown
    finally:
        cats[0].name = original
        src.invalidate_cache()
