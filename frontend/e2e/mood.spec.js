import { expect, test } from '@playwright/test'

test('demo listener picks a mood, hears the matching queue, and keeps a journal entry', async ({
  page
}) => {
  const pageErrors = []
  page.on('pageerror', (error) => pageErrors.push(error.message))

  await page.goto('/login')
  await page.getByRole('button', { name: /enter the demo room/i }).click()
  await expect(page).toHaveURL(/\/$/)

  await page.getByRole('button', { name: 'Happy', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Happy Room 1' })).toBeVisible()
  await expect(page.getByText('Happy set').first()).toBeVisible()

  await page.reload()
  await expect(page.locator('.journal-dominant')).toContainText('Happy')
  await expect(page.getByText('Happy Room 1').first()).toBeVisible()

  await page.getByRole('button', { name: 'Sad', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Sad Room 1' })).toBeVisible()
  await expect(page.locator('.journal-dominant')).toContainText('Happy')

  expect(pageErrors).toEqual([])
})
