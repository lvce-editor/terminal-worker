import type { Test } from '@lvce-editor/test-with-playwright'

export const name = 'viewlet.terminal-startup-error'

export const test: Test = async ({ Command, expect, FileSystem, Locator, Panel, Settings, Workspace }) => {
  const directory = await FileSystem.getTmpDir({ scheme: 'file' })
  await Workspace.setUri(directory)
  await Settings.update({ 'terminal.backend': 'real' })
  await Panel.open('Terminals')
  await expect(Locator('.XtermTerminal')).toBeVisible()
  await Command.execute('Terminals.addTerminal', `${directory}/missing-working-directory`)
  const terminal = Locator('.XtermTerminal')
  await expect(terminal).toBeVisible()
  await expect(terminal).toContainText('Create a new terminal to retry')
  await Panel.hide()
  await Panel.open('Terminals')
  await expect(terminal).toBeVisible()
  await expect(terminal).toContainText('Create a new terminal to retry')
  await expect(Locator('.TerminalTabs')).toBeVisible()
  await expect(Locator('.Viewlet.Error')).toHaveCount(0)
}
