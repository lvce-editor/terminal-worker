import type { Test } from '@lvce-editor/test-with-playwright'

export const name = 'viewlet.terminal-split-tabs-disabled'

export const test: Test = async ({ Command, expect, Locator, Settings }) => {
  await Settings.update({ 'terminal.backend': 'mock', 'terminal.tabs.enabled': false })
  // eslint-disable-next-line e2e/prefer-typed-api -- pinned @lvce-editor/test-with-playwright does not type this fixture call
  await Command.execute('Layout.showPanel', 'Terminals')
  await Command.execute('Terminals.splitTerminal')
  await expect(Locator('.XtermTerminal')).toHaveCount(2)
  await expect(Locator('.TerminalTabs')).toHaveCount(0)
  await Command.execute('Terminals.addTerminal')
  await expect(Locator('.XtermTerminal')).toHaveCount(1)
  await expect(Locator('.TerminalTabs')).toHaveCount(0)
}
