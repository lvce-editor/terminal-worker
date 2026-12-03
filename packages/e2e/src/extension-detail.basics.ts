import type { Test } from '@lvce-editor/test-with-playwright'

export const test: Test = async ({ expect, Locator, Main }) => {
  await Main.openUri('extension-detail://builtin.theme-ayu')
  const extensionDetail = Locator('.ExtensionDetail')
  await expect(extensionDetail).toBeVisible()
}
