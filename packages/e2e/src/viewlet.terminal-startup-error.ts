import type { Test } from '@lvce-editor/test-with-playwright'

export const name = 'viewlet.terminal-startup-error'

export const test: Test = async ({ Command, expect, FileSystem, Locator, Settings }) => {
  const directory = await FileSystem.getTmpDir({ scheme: 'file' })
  // eslint-disable-next-line e2e/prefer-typed-api -- pinned @lvce-editor/test-with-playwright does not type this fixture call
  await Command.execute('Workspace.setUri', directory)
  await Settings.update({ 'terminal.backend': 'real' })
  // eslint-disable-next-line e2e/prefer-typed-api -- pinned @lvce-editor/test-with-playwright does not type this fixture call
  await Command.execute('Layout.showPanel', 'Terminals')
  await expect(Locator('.XtermTerminal')).toBeVisible()
  await Command.execute('Terminals.addTerminal', `${directory}/missing-working-directory`)
  const terminal = Locator('.XtermTerminal')
  await expect(terminal).toBeVisible()
  await expect(terminal).toContainText('Create a new terminal to retry')
  // eslint-disable-next-line e2e/prefer-typed-api -- pinned @lvce-editor/test-with-playwright does not type this fixture call
  await Command.execute('Layout.hidePanel')
  // eslint-disable-next-line e2e/prefer-typed-api -- pinned @lvce-editor/test-with-playwright does not type this fixture call
  await Command.execute('Layout.showPanel', 'Terminals')
  await expect(terminal).toBeVisible()
  await expect(terminal).toContainText('Create a new terminal to retry')
  await expect(Locator('.TerminalTabs')).toBeVisible()
  await expect(Locator('.Viewlet.Error')).toHaveCount(0)
}
