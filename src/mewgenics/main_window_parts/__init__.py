"""Mixins that make up ``mewgenics.main_window.MainWindow``, one per responsibility.

menus           menu bar, settings/locations dialogs, startup dialogs, export
appearance      accessibility, roster display modes, zoom/font size, retranslation
layout          widget construction (sidebar, header, roster table, detail splitter)
roster          roster selection, room filters, header/count, bulk & per-cat toggles
tags            tag menus, tagging, tag filters, tag manager
fight_club      Fight Club layout and Suggest Party
views           lazy secondary-view construction, view switching, cross-view sync
navigation      back/forward history, jump to cat / pair
breeding_cache  background breeding-cache computation
save_loading    save loading, file watching, quick room refresh
session         UI-state persistence and window lifecycle events

Mixins hold methods only; all instance state is created in MainWindow.__init__.
"""
