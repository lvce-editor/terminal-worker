import type { Test } from '@lvce-editor/test-with-playwright'

export const name = 'viewlet.terminal-new-shortcut'

export const test: Test = async ({ expect, KeyBoard, Locator, Panel, Settings }) => {
  await Settings.update({ 'terminal.backend': 'mock' })
  await Panel.hide()
  const terminal = Locator('.XtermTerminal')
  const tabs = Locator('.TerminalTab')
  const input = terminal.locator('.xterm-helper-textarea')

  await KeyBoard.press('Control+Shift+Backquote')
  await expect(terminal).toBeVisible()
  await expect(input).toBeFocused()
  await expect(tabs).toHaveCount(1)

  await KeyBoard.press('Control+Shift+Backquote')
  await expect(tabs).toHaveCount(2)
  await expect(input).toBeFocused()

  await Panel.hide()
  await expect(terminal).toHaveCount(0)
  await KeyBoard.press('Control+Shift+Backquote')
  await expect(tabs).toHaveCount(3)
  await expect(input).toBeFocused()

  await Panel.open('Problems')
  await KeyBoard.press('Control+Shift+Backquote')
  await expect(tabs).toHaveCount(4)
  await expect(input).toBeFocused()
}
