import { expect, test } from '@playwright/test';

test('sign-in fields are accessible and password entry is masked', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Sign in to The Lost & Found Project' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Email' })).toBeVisible();
  const password = page.getByLabel('Password', { exact: true });
  await expect(password).toHaveAttribute('type', 'password');
});

test('anonymous visitors are redirected away from the dashboard', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/i);
});

test('user-facing directory is unavailable', async ({ page }) => {
  await page.goto('/directory/suggest');
  await expect(page).toHaveURL('/resources');
});

test('protected ministry pages redirect anonymous visitors to sign-in', async ({ page }) => {
  for (const path of ['/profile', '/settings', '/prayer/my-requests', '/study-companion', '/admin']) {
    await page.goto(path);
    const current = new URL(page.url());
    expect(current.pathname).toBe('/login');
    expect(current.searchParams.get('next')).toBe(path);
  }
});

test('protected route preserves safe return destination with query string', async ({ page }) => {
  await page.goto('/dashboard?section=prayer');
  const current = new URL(page.url());
  expect(current.pathname).toBe('/login');
  expect(current.searchParams.get('next')).toBe('/dashboard?section=prayer');
  await expect(page.getByRole('link', { name: 'Create one' })).toHaveAttribute('href', '/signup?next=%2Fdashboard%3Fsection%3Dprayer');
});

test('unsafe external redirect destination is not forwarded to signup', async ({ page }) => {
  await page.goto('/login?next=%2F%2Fevil.example');
  await expect(page.getByRole('link', { name: 'Create one' })).toHaveAttribute('href', '/signup');
  await expect(page.getByRole('link', { name: 'Forgot password?' })).toHaveAttribute('href', '/forgot-password');
});

test('outreach artwork never leaks through anonymous entry points', async ({page, request}) => {
  await page.goto('/outreach/artwork');
  const location=new URL(page.url());
  expect(location.pathname).toBe('/login');
  expect(location.searchParams.get('next')).toBe('/outreach/artwork');
  const list=await request.get('/api/outreach/artwork');
  expect(list.status()).toBe(403);
  expect(await list.json()).toEqual({error:'unavailable'});
  const image=await request.get('/api/outreach/artwork/10000000-0000-4000-8000-000000000001?download=1');
  expect(image.status()).toBe(403);
  expect(image.headers()['cache-control']).toContain('no-store');
});
