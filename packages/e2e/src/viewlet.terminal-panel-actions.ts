import type { Test } from '@lvce-editor/test-with-playwright'

export const name = 'viewlet.terminal-panel-actions'

export const test: Test = async ({ Command, ComponentState, expect, KeyBoard, Locator, Settings }) => {
  let shellName = 'bash'
  if (navigator.userAgent.includes('Windows')) {
    shellName = 'powershell'
  } else if (navigator.userAgent.includes('Mac')) {
    shellName = 'zsh'
  }
  await Settings.update({
    'terminal.backend': 'mock',
  })

  const runCommand = async (command: string): Promise<void> => {
    for (const char of command) {
      await KeyBoard.press(char === ' ' ? 'Space' : char)
    }
    await KeyBoard.press('Enter')
  }

  // eslint-disable-next-line e2e/prefer-typed-api -- pinned @lvce-editor/test-with-playwright does not type this fixture call
  await Command.execute('Layout.showPanel', 'Problems')
  await Locator('.PanelTab[name="Terminals"]').click()
  const terminals = Locator('.XtermTerminal')
  await expect(terminals).toHaveCount(1)
  await expect(Locator('.TerminalTabs')).toHaveCount(1)
  await expect(terminals.locator('.xterm-helper-textarea')).toBeFocused()
  await runCommand('echo first-terminal')
  await expect(terminals).toContainText('first-terminal')

  await Locator('.TitleBarTopLevelEntry', { hasText: 'Terminal' }).click()
  await expect(Locator('#Menu-0')).toBeVisible()
  await Locator('#Menu-0 .MenuItem', { hasText: 'New Terminal' }).click()
  await expect(Locator('.TerminalTab')).toHaveCount(2)
  await expect(Locator('.TerminalTabLabel').nth(0)).toHaveText(shellName)
  await expect(Locator('.TerminalTabLabel').nth(1)).toHaveText(shellName)
  await expect(Locator('.TerminalTabIcon')).toHaveCount(2)
  await expect(terminals).toHaveCount(1)
  await expect(terminals.locator('.xterm-helper-textarea')).toBeFocused()

  await Locator('.Panel .IconButton[title="New Terminal"]').click()
  await expect(Locator('.TerminalTab')).toHaveCount(3)
  await expect(terminals).toHaveCount(1)
  await runCommand('echo left-terminal')
  await expect(terminals).toContainText('left-terminal')

  await Locator('.TerminalTab').nth(0).click()
  await expect(terminals).toContainText('first-terminal')
  await expect(terminals.locator('.xterm-helper-textarea')).toBeFocused()

  await Locator('.TerminalTab').nth(2).click()
  await expect(terminals).toContainText('left-terminal')
  await expect(terminals.locator('.xterm-helper-textarea')).toBeFocused()

  const thirdTerminalTab = Locator('.TerminalTab').nth(2)
  // Synthetic hover events do not activate CSS :hover; focus the keyboard-accessible action instead.
  const { uid: terminalsUid } = await ComponentState.getComponent('Terminals')
  await Command.execute('Viewlet.focusSelector', terminalsUid, '.TerminalTab:nth-child(3) .TerminalTabKill')
  const killThirdTerminal = thirdTerminalTab.locator('.TerminalTabKill')
  await expect(killThirdTerminal).toHaveCSS('opacity', '1')
  await killThirdTerminal.click()
  await expect(Locator('.TerminalTab')).toHaveCount(2)
  await expect(terminals.locator('.xterm-helper-textarea')).toBeFocused()
  await runCommand('echo previous-terminal')
  await expect(terminals).toContainText('previous-terminal')

  await Locator('.TerminalTab').nth(0).click()
  await expect(terminals).toContainText('first-terminal')
  await Locator('.TerminalTab').nth(1).click()
  await expect(terminals).toContainText('previous-terminal')

  await Locator('.Panel .IconButton[title="Split Terminal"]').click()
  await expect(terminals).toHaveCount(2)
  await runCommand('echo right-terminal')
  await expect(terminals.nth(1)).toContainText('right-terminal')

  await terminals.nth(0).click()
  await expect(terminals.nth(0).locator('.xterm-helper-textarea')).toBeFocused()
  await Locator('.Panel .IconButton[title="Kill Terminal"]').click()
  await expect(terminals).toHaveCount(1)
  await expect(terminals).toContainText('right-terminal')

  await Locator('.Panel .IconButton[title="Kill Terminal"]').click()
  await expect(terminals).toHaveCount(1)
  await expect(terminals).toContainText('first-terminal')
  await Locator('.Panel .IconButton[title="Kill Terminal"]').click()
  await expect(Locator('.Panel')).toHaveCount(0)
  await expect(terminals).toHaveCount(0)

  // eslint-disable-next-line e2e/prefer-typed-api -- pinned @lvce-editor/test-with-playwright does not type this fixture call
  await Command.execute('Layout.showPanel', 'Terminals')
  await expect(terminals).toHaveCount(1)
  await expect(terminals.locator('.xterm-helper-textarea')).toBeFocused()
  await runCommand('echo reopened-terminal')
  await expect(terminals).toContainText('reopened-terminal')
}
