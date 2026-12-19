"""The table model caches cell values; these check the cache never serves stale data."""
import os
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
from mewgenics.constants import COL_NAME, COL_PIN, COL_REL, COL_STAT, STAT_COLS
from mewgenics.models.cat_table_model import CatTableModel


@pytest.fixture(scope="module")
def cats(tmp_path_factory):
    zip_path = os.path.join(_proj_root, "tools", "saves", "saves.zip")
    if not os.path.exists(zip_path):
        pytest.skip("sample saves not available")
    out = tmp_path_factory.mktemp("save") / "21cats.sav"
    with zipfile.ZipFile(zip_path) as zf:
        out.write_bytes(zf.read("21cats.sav"))
    return parse_save(str(out)).cats


@pytest.fixture
def model(cats):
    QApplication.instance() or QApplication([])
    m = CatTableModel()
    m.load(cats)
    for cat in cats:
        cat.is_pinned = False
    return m


def _cell(model, row, col, role=Qt.DisplayRole):
    return model.data(model.index(row, col), role)


def test_repeat_reads_come_from_cache(model):
    first = _cell(model, 0, COL_NAME)
    assert model._cell_cache
    assert _cell(model, 0, COL_NAME) == first


def test_data_changed_clears_cache_for_other_columns(model, cats):
    assert _cell(model, 0, COL_PIN) == ""
    cats[0].is_pinned = True
    # Signal names only the pin cell; every cached value must still go.
    idx = model.index(0, COL_PIN)
    model.dataChanged.emit(idx, idx, [Qt.DisplayRole])
    assert _cell(model, 0, COL_PIN) == "\u25C6"


def test_invalidate_cache_after_silent_change(model, cats):
    assert _cell(model, 0, COL_PIN) == ""
    cats[0].is_pinned = True
    assert _cell(model, 0, COL_PIN) == ""  # cached until invalidated
    model.invalidate_cache()
    assert _cell(model, 0, COL_PIN) == "\u25C6"


def test_focus_change_keeps_cache_but_updates_focus_cells(model, cats):
    assert _cell(model, 1, COL_REL) == "—"
    model.set_focus_cat(cats[0])
    assert model._cell_cache, "focus change must not clear the cache"
    assert _cell(model, 0, COL_REL) == "100%"
    assert _cell(model, 1, COL_REL).endswith("%")
    model.set_focus_cat(None)
    assert _cell(model, 1, COL_REL) == "—"


def test_compat_colours_follow_focus(model, cats):
    row = 1
    plain = _cell(model, row, COL_STAT, Qt.BackgroundRole)
    model.set_focus_cat(cats[0])
    focused = _cell(model, row, COL_STAT, Qt.BackgroundRole)
    expected = model._compute_data(model.index(row, COL_STAT), Qt.BackgroundRole)
    assert focused.color() == expected.color()
    model.set_focus_cat(None)
    assert _cell(model, row, COL_STAT, Qt.BackgroundRole).color() == plain.color()


def test_total_stats_toggle_refreshes_stat_cells(model, cats):
    col = STAT_COLS[0]
    base = _cell(model, 0, col)
    model.set_show_total_stats(True)
    assert _cell(model, 0, col) == str(cats[0].total_stats["STR"])
    model.set_show_total_stats(False)
    assert _cell(model, 0, col) == base


def test_reload_clears_cache(model, cats):
    _cell(model, 0, COL_NAME)
    model.load(list(reversed(cats)))
    assert _cell(model, 0, COL_NAME, Qt.UserRole) == (cats[-1].name or "").lower()


def test_unhandled_roles_return_none(model):
    assert _cell(model, 0, COL_NAME, Qt.FontRole) is None
    assert _cell(model, 0, COL_NAME, Qt.SizeHintRole) is None


# ── Detail panel cache ──────────────────────────────────────────────────────

from mewgenics.panels.cat_detail import CatDetailPanel


@pytest.fixture
def panel(model):
    p = CatDetailPanel()
    p.set_generation_source(lambda: model.data_generation)
    return p


def _alive(cats):
    return [c for c in cats if c.status != "Gone"]


def test_panel_reuses_built_widget_for_same_cat(panel, cats):
    a, b = _alive(cats)[:2]
    panel.show_cats([a]); first = panel._content
    panel.show_cats([b]); assert panel._content is not first
    panel.show_cats([a]); assert panel._content is first


def test_panel_rebuilds_after_data_change(panel, model, cats):
    a = _alive(cats)[0]
    panel.show_cats([a]); first = panel._content
    model.invalidate_cache()
    panel.show_cats([a]); assert panel._content is not first


def test_panel_refresh_always_rebuilds(panel, cats):
    a = _alive(cats)[0]
    panel.show_cats([a]); first = panel._content
    panel.refresh(); assert panel._content is not first
    assert panel.current_cats == [a]


def test_deferred_selection_builds_only_last_cat(panel, cats, monkeypatch):
    built = []
    real = CatDetailPanel._build_single
    monkeypatch.setattr(CatDetailPanel, "_build_single", lambda self, c: (built.append(c), real(self, c)))
    alive = _alive(cats)[:4]
    for c in alive:
        panel.show_cats([c], defer=True)
    assert panel.current_cats == [alive[-1]] and built == []
    QApplication.processEvents()
    assert built == [alive[-1]]


def test_clearing_selection_cancels_pending_build(panel, cats, monkeypatch):
    built = []
    monkeypatch.setattr(CatDetailPanel, "_build_single", lambda self, c: built.append(c))
    panel.show_cats([_alive(cats)[0]], defer=True)
    panel.show_cats([])
    QApplication.processEvents()
    assert built == [] and panel.maximumHeight() == 0


def test_eviction_never_deletes_the_visible_panel(panel, cats):
    alive = _alive(cats)
    panel._CACHE_SIZE = 2
    for c in alive[:5]:
        panel.show_cats([c])
    visible = panel._content
    assert len(panel._built) == 2
    QApplication.processEvents()  # run any deleteLater
    assert visible.isVisibleTo(panel) or visible.parent() is not None
    visible.objectName()  # raises if the C++ widget was deleted
