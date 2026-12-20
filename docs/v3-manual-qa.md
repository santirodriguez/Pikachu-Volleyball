# v3 Manual AppImage QA

## Purpose

This is the reusable human acceptance checklist for current Linux candidates,
complementing automated `RELEASE_READY` evidence before merge/release decisions.
Historical v3 restart phases are provenance, not the current branch model.

Use the exact AppImage produced by the current release-candidate workflow. Do
not substitute an older Phase 6 artifact when the branch head has changed.

Record the tested commit SHA and AppImage SHA-256 before starting.

## Candidate identity

```text
commit_sha=
appimage_sha256=
appimage_filename=
linux_distribution=
desktop_environment=
session_type=wayland|x11|other
```

Verify the downloaded artifact first:

```bash
candidate="<exact-downloaded-candidate-filename>.AppImage"
sha256sum "$candidate"
chmod +x "$candidate"
"./$candidate"
```

## Required manual checks

### Startup and basic desktop behavior

- [ ] AppImage starts directly without extraction or special flags.
- [ ] Startup is subjectively fast and does not show an abnormal long delay.
- [ ] Main game window renders correctly at launch.
- [ ] Closing the window exits the process normally.
- [ ] Native Quit exits cleanly.
- [ ] No terminal/runtime error is observed during normal launch or exit.

### Gameplay

- [ ] Start and finish a normal match.
- [ ] Player movement, jump and Power Hit behave normally.
- [ ] Ball collision, scoring and win transition look unchanged from 2.1.
- [ ] Quick rematch works at the end of a match.
- [ ] The visible quick-rematch hint is present.
- [ ] Pause/resume works.
- [ ] Restart works.
- [ ] Practice/reset behavior works with `B`.

### Controls and persistence

- [ ] Player 1 default controls work.
- [ ] Player 2 default controls work.
- [ ] Remap at least one Player 1 control.
- [ ] Remap at least one Player 2 control.
- [ ] Conflict detection behaves correctly.
- [ ] Restore defaults works.
- [ ] Close and reopen the AppImage; remapped/default control state persists as expected.
- [ ] Focus loss does not leave a movement/action key stuck.

### Graphics and interface

- [ ] Both graphics modes render correctly.
- [ ] Light theme is visibly light.
- [ ] Dark theme is visibly dark.
- [ ] Theme persists after restart.
- [ ] Pause/menu keyboard navigation works.
- [ ] Pointer interaction works where expected.
- [ ] Modal dialogs and focus behavior look coherent.
- [ ] At 800×600, 1024×768, wide/maximized and available HiDPI scales, labels,
      controls, footer and dialogs fit without overlapping hit targets.
- [ ] Continue, Controls, About and long confirmations are readable in both themes.
- [ ] Tab/Shift+Tab stay inside the menu/dialog; Cancel restores the originating focus.
- [ ] Restart/Quit start on Cancel; holding a confirmation key does not accept.
- [ ] The pointer-openable menu trigger works without obscuring gameplay.
- [ ] Screen-reader focus, dialog labels and setting-status announcements are usable
      in the tested desktop session (record AT and session details).

### Audio

- [ ] BGM plays normally.
- [ ] Pause music mid-phrase and resume from the same position. Repeat with music off.
- [ ] Both Enter keys hit for P2 until explicitly reassigned.
- [ ] Open pause with Esc on first use and again after resuming with P.
      Hold Esc in a dialog or key capture. Only the top layer should close.
- [ ] Click Quit once, verify Cancel has focus, then press Escape to return.
- [ ] Switch to Japanese during a paused Linux match. Check flags, score and position.
- [ ] BGM Off mutes music.
- [ ] Turning BGM back On resumes from the preserved playback position rather than visibly restarting the track.
- [ ] Stereo SFX work.
- [ ] Mono SFX mode works.
- [ ] SFX Off works.
- [ ] Audio settings persist after restart.

### Locales

Open each supported locale and inspect gameplay plus the pause/menu surface:

- [ ] English.
- [ ] Español.
- [ ] Català.
- [ ] 한국어.
- [ ] 日本語.
- [ ] 中文.
- [ ] Localized text fits reasonably and no obvious missing-glyph boxes appear.
- [ ] Language change/navigation behaves as expected.
- [ ] Selected native language survives closing/reopening with a different system locale.

### External links and security-facing behavior

- [ ] On Linux, click each About link and compare its destination with Copy URL.
      Check keyboard navigation across both columns. With both desktop openers
      unavailable, verify localized feedback and resume the match.
- [ ] Expected About/external links open through the system browser.
- [ ] Unexpected navigation is not exposed through normal UI.
- [ ] No shell/terminal window is launched by normal link actions.

### Legacy 2.1 preference migration

Prefer a disposable copy of a real 2.1 profile if available. Do not risk the
only copy of a live profile.

- [ ] First native launch imports the expected legacy settings.
- [ ] Imported controls/settings match the old profile.
- [ ] Subsequent native launches use the native preference store and remain stable.
- [ ] Repeating the test does not corrupt the disposable legacy profile.

If a real legacy profile is not available, record that this item was covered by
the deterministic automated LevelDB migration fixture only.

## Companion Web / PWA checks

Use the same candidate's production Web build, served over localhost or HTTPS.
Record browser/version, viewport and actual browser zoom separately from native QA.

- [ ] All six locales load, open the menu and show the current update history.
- [ ] Keyboard and pointer navigation, modal cancellation and focus return work.
- [ ] Compact layout and actual 200% browser zoom keep every menu action reachable.
- [ ] Initial online load registers the service worker; a subsequent offline reload
      still starts the cached game and opens the menu.
- [ ] Install from a fresh profile, then reopen each locale offline. Open the
  pause menu and check the sunset, effects and music.
- [ ] With two tabs open, defer an update in one and accept it in the other.
  Only the accepting tab should reload. Verify that the first match survives.
- [ ] Menu-load failure/retry provides visible feedback and recovers pause/input.

## Result

```text
manual_appimage_qa=PASS|FAIL|PARTIAL
tested_commit_sha=
tested_appimage_sha256=
evidence_kind=user-device|browser|headless-ci
checks_not_run=
blocking_issues=
notes=
```

Record only checks actually performed. A user-reported smoke PASS without environment
details is valid bounded evidence, not a completed distro/session/audio/accessibility
matrix. Do not carry a previous candidate's PASS forward as an exact-head result.

A failure in any release-blocking item returns the workstream to a focused fix,
fresh candidate build and targeted retest.

Passing this checklist does not authorize a merge to `main`, tag creation,
GitHub Release publication or public distribution.

## Idle and resume checks

For a local comparison, launch with `PV_NATIVE_LOOP_STATS=1`. Normal exit
prints totals for simulation steps, successful presents and event waits to
stderr. These are application counters, not CPU or GPU measurements. Compare
two otherwise identical sessions with different pause lengths. Exclude the
menu open/close and window exposure frames.

- Leave a static pause menu untouched. A longer pause should add no steps or
  presents. Music can wake the loop to service audio. Check continuity across
  a full music loop, including mute and unmute.
- While paused, navigate with keys, pointer and assistive technology. Check
  hover, dialog focus, speed, sound and language changes without resuming.
  Quit while paused and confirm settings survive relaunch.
- Minimize during a rally. Expect continued play without presentation on
  Linux. Restore, resize and change display scale. Repeat while explicitly
  paused and check the menu remains paused and repaints correctly.
- At each speed, repeat pause and resume with keys held and after focus loss.
  Check for stuck input, delayed controls, extra steps or catch-up bursts.
- On Web, test a hidden initial load, tab switching, back/forward restoration,
  menu chunk failure and retry, restart, and visibility changes while paused.
  Verify a single running ticker after resume and a single first-frame mark.
