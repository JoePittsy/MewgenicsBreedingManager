"""Breed Priority — profile management UI and logic.

Standalone functions for building and updating the profile selector bar,
serialising/deserialising profile state, and handling load/save/delete.
"""

from PySide6.QtWidgets import (
    QWidget, QHBoxLayout, QLabel, QCheckBox,
    QPushButton, QDialog, QMessageBox,
)

from mewgenics.theme import set_role
from mewgenics.utils.styling import _sec

from .delegates import _ConfirmDialog, _ProfileNameEdit


_NUM_PROFILES = 5


def build_profile_bar(
    parent,
    profile_name_text,
    profile_traits_only,
    on_name_changed,
    on_traits_only_changed,
    on_btn_clicked,
    on_load,
    on_save,
    on_delete,
) -> tuple:
    """Build the profile selector bar UI (one row above the score table).

    Args:
        parent: Parent QWidget.
        profile_name_text: Current profile name string.
        profile_traits_only: Whether "Only trait ratings" is checked.
        on_name_changed: Callback for name edit text changes.
        on_traits_only_changed: Callback for traits-only checkbox.
        on_btn_clicked: Callback(n) for profile slot button clicks.
        on_load/on_save/on_delete: Callbacks for action buttons.

    Returns:
        (bar_widget, widget_refs) — widget_refs is a dict with keys:
            name_edit, sel_arrow_lbl, sel_name_lbl, profile_btns,
            load_btn, save_btn, delete_btn, loaded_lbl, dirty_lbl,
            chk_traits_only
    """
    bar = QWidget()
    set_role(bar, "toolbar")
    hb = QHBoxLayout(bar)
    hb.setContentsMargins(14, 6, 14, 6)
    hb.setSpacing(6)

    hb.addWidget(_sec("Profile"))
    hb.addSpacing(4)

    # Slot buttons: the selected slot is checked (accent-soft ground from the
    # app stylesheet); empty slots are ghost buttons.
    profile_btns = {}
    for n in range(1, _NUM_PROFILES + 1):
        btn = QPushButton(str(n))
        btn.setCheckable(True)
        btn.setFixedWidth(34)
        btn.clicked.connect(lambda _=False, n=n: on_btn_clicked(n))
        profile_btns[n] = btn
        hb.addWidget(btn)
    hb.addSpacing(10)

    name_edit = _ProfileNameEdit()
    name_edit.setFixedWidth(190)
    name_edit.setPlaceholderText("Profile name…")
    name_edit.setText(profile_name_text)
    name_edit.textChanged.connect(on_name_changed)
    hb.addWidget(name_edit)

    # Shown when the selected slot differs from the loaded one: "then <name>"
    sel_arrow_lbl = QLabel("selected:")
    set_role(sel_arrow_lbl, "hint")
    sel_arrow_lbl.setVisible(False)
    hb.addWidget(sel_arrow_lbl)

    sel_name_lbl = QLabel()
    sel_name_lbl.setMaximumWidth(160)
    set_role(sel_name_lbl, "chip")
    sel_name_lbl.setVisible(False)
    hb.addWidget(sel_name_lbl)

    hb.addSpacing(10)

    load_btn = QPushButton("Load")
    load_btn.clicked.connect(on_load)
    hb.addWidget(load_btn)

    save_btn = QPushButton("Save")
    save_btn.clicked.connect(on_save)
    hb.addWidget(save_btn)

    delete_btn = QPushButton("Delete")
    set_role(delete_btn, "danger")
    delete_btn.setToolTip("Delete the selected profile slot, restoring it to empty")
    delete_btn.clicked.connect(on_delete)
    hb.addWidget(delete_btn)

    hb.addSpacing(12)

    chk_traits_only = QCheckBox("Only trait ratings")
    chk_traits_only.setChecked(profile_traits_only)
    chk_traits_only.setToolTip(
        "When checked, Save only stores trait desirability ratings into the profile\n"
        "and Load only restores those ratings — weights and other settings are untouched."
    )
    chk_traits_only.stateChanged.connect(on_traits_only_changed)
    hb.addWidget(chk_traits_only)

    hb.addSpacing(12)

    loaded_lbl = QLabel()
    set_role(loaded_lbl, "hint")
    loaded_lbl.setVisible(False)
    hb.addWidget(loaded_lbl)

    dirty_lbl = QLabel("Modified")
    set_role(dirty_lbl, "warn")
    dirty_lbl.setToolTip("Settings differ from the loaded profile")
    dirty_lbl.setVisible(False)
    hb.addWidget(dirty_lbl)

    hb.addStretch()

    widget_refs = {
        "name_edit": name_edit,
        "sel_arrow_lbl": sel_arrow_lbl,
        "sel_name_lbl": sel_name_lbl,
        "profile_btns": profile_btns,
        "load_btn": load_btn,
        "save_btn": save_btn,
        "delete_btn": delete_btn,
        "loaded_lbl": loaded_lbl,
        "dirty_lbl": dirty_lbl,
        "chk_traits_only": chk_traits_only,
    }
    return bar, widget_refs


def update_profile_bar(
    widget_refs,
    active,
    loaded,
    profiles,
    is_dirty,
):
    """Refresh profile button states, name preview, and status indicators.

    Args:
        widget_refs: Dict of widget references from build_profile_bar().
        active: Currently-selected profile slot number.
        loaded: Currently-loaded profile slot number.
        profiles: Dict of {slot_num: profile_data}.
        is_dirty: Whether current state differs from snapshot.
    """
    profile_btns = widget_refs["profile_btns"]
    for n, btn in profile_btns.items():
        sel   = (n == active)
        ld    = (n == loaded)
        has   = (n in profiles)
        btn.setChecked(sel)
        set_role(btn, "" if has or ld else "ghost")
        name = (profiles.get(n, {}) or {}).get("name", "") or ""
        state = "loaded" if ld else ("saved" if has else "empty")
        btn.setToolTip(f"Profile {n}" + (f": {name}" if name else "") + f" ({state})")
    # Name preview when active != loaded
    if active != loaded:
        sel_name = profiles.get(active, {}).get("name", "") or ""
        widget_refs["sel_name_lbl"].setText(sel_name or f"Profile {active}")
        widget_refs["sel_name_lbl"].setVisible(True)
        widget_refs["sel_arrow_lbl"].setVisible(True)
    else:
        widget_refs["sel_name_lbl"].setVisible(False)
        widget_refs["sel_arrow_lbl"].setVisible(False)
    if active != loaded:
        widget_refs["loaded_lbl"].setText(f"Profile {loaded} is loaded: Load or Save to sync")
        widget_refs["loaded_lbl"].setVisible(True)
    else:
        widget_refs["loaded_lbl"].setVisible(False)
    widget_refs["dirty_lbl"].setVisible(is_dirty)


def handle_profile_load(
    parent,
    active,
    profiles,
    profile_traits_only,
    is_dirty,
):
    """Show confirmation dialog for profile load.

    Returns:
        None if cancelled, or the profile data dict if confirmed.
    """
    n = active
    profile_data = profiles.get(n)
    if profile_data is None:
        QMessageBox.information(
            parent, "Empty profile",
            f"Profile {n} has no saved settings yet.\n\nUse Save to store current settings here.",
            QMessageBox.Ok,
        )
        return None
    _TD = "<b>trait desirability</b>"
    if profile_traits_only:
        msg = (f"Load profile {n}?<br><br>"
               f"Only {_TD} ratings will be loaded.<br>"
               f"Weights and other settings will not change.")
        if is_dirty:
            msg += "<br><br>Unsaved changes to the current profile will be lost."
    else:
        msg = f"Load Profile {n}?\n\nYour current settings will be replaced with those saved in Profile {n}."
        if is_dirty:
            msg += "\n\nUnsaved changes to the current profile will be lost."
    dlg = _ConfirmDialog("Load profile", msg, f"Load profile {n}", parent=parent)
    if dlg.exec() != QDialog.Accepted:
        return None
    return profile_data


def handle_profile_save(
    parent,
    active,
    profiles,
    profile_traits_only,
    ma_ratings,
    serialize_fn,
):
    """Show confirmation dialog for profile save.

    Returns:
        None if cancelled, or the snapshot dict to store.
    """
    n = active
    has_data = n in profiles
    if profile_traits_only and not has_data:
        QMessageBox.warning(
            parent, "Profile empty",
            f"Profile {n} has no saved settings yet.\n\n"
            f"\"Only trait ratings\" mode can only update an existing profile.\n\n"
            f"To proceed: uncheck \"Only trait ratings\", save a full profile to "
            f"slot {n}, then re-enable the option for future trait-only saves.",
            QMessageBox.Ok,
        )
        return None
    _TD = "<b>trait desirability</b>"
    if profile_traits_only:
        msg = (f"Save to profile {n}?<br><br>"
               f"Only {_TD} ratings will be updated.<br>"
               f"Weights and other settings will not be changed.")
    elif has_data:
        msg = f"Save to Profile {n}?\n\nThis will overwrite Profile {n} with your current settings."
    else:
        msg = f"Save to Profile {n}?\n\nProfile {n} is currently empty. Your settings will be saved here."
    dlg = _ConfirmDialog("Save profile", msg, f"Save to profile {n}", parent=parent)
    if dlg.exec() != QDialog.Accepted:
        return None
    if profile_traits_only:
        existing = dict(profiles.get(n, {}))
        existing["ma_ratings"] = dict(ma_ratings)
        return existing
    else:
        return serialize_fn()


def handle_profile_delete(parent, active, profiles):
    """Show confirmation dialog for profile delete.

    Returns:
        None if cancelled, or the slot number to delete.
    """
    n = active
    if n not in profiles:
        QMessageBox.information(
            parent, "Nothing to delete",
            f"Profile {n} is already empty — there is nothing to delete.",
            QMessageBox.Ok,
        )
        return None
    if len(profiles) <= 1:
        QMessageBox.warning(
            parent, "Cannot delete",
            "You cannot delete the only remaining saved profile.\n\n"
            "Save your settings to another slot first, then delete this one.",
            QMessageBox.Ok,
        )
        return None
    pname = profiles[n].get("name", "") or f"Profile {n}"
    dlg = _ConfirmDialog(
        "Delete profile",
        f"Delete Profile {n} (\"{pname}\")?\n\n"
        f"This will erase all settings saved in slot {n} and cannot be undone.",
        f"Delete profile {n}",
        parent=parent,
    )
    if dlg.exec() != QDialog.Accepted:
        return None
    return n
