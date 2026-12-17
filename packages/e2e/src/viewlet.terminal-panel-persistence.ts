import type { Test } from '@lvce-editor/test-with-playwright'

export const name = 'viewlet.terminal-panel-persistence'

export const test: Test = async ({ expect, KeyBoard, Locator, Panel, Settings }) => {
  await Settings.update({
    'terminal.backend': 'mock',
  })

  await Panel.open('Terminals')
  const terminal = Locator('.XtermTerminal')
  await expect(terminal).toBeVisible()
  await terminal.click()
  await expect(terminal.locator('.xterm-helper-textarea')).toBeFocused()

  for (const character of 'touch persistent-terminal.txt') {
    await KeyBoard.press(character === ' ' ? 'Space' : character)
  }
  await KeyBoard.press('Enter')
  await expect(terminal.locator('.xterm-rows')).toContainText('persistent-terminal.txt$')
  await KeyBoard.press('l')
  await KeyBoard.press('s')
  await KeyBoard.press('Enter')
  await expect(terminal).toContainText('persistent-terminal.txt')

  await Panel.hide()
  await expect(terminal).toHaveCount(0)

  await Panel.open('Terminals')
  const reopenedTerminal = Locator('.XtermTerminal')
  await expect(reopenedTerminal).toBeVisible()
  await reopenedTerminal.click()
  await expect(reopenedTerminal.locator('.xterm-helper-textarea')).toBeFocused()
  await expect(reopenedTerminal).toContainText('ls')
  await expect(reopenedTerminal).toContainText('persistent-terminal.txt')

  for (const character of 'exit') {
    await KeyBoard.press(character)
  }
  await KeyBoard.press('Enter')
  await expect(reopenedTerminal).toHaveCount(0)

  await Panel.hide()
  await Panel.open('Terminals')
  await expect(Locator('.XtermTerminal')).toBeVisible()
}
