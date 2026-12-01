import {expect, test} from '@playwright/test';

test('serviços: falha de rede mostra "Tentar de novo" e, ao tentar, mostra os serviços', async ({page}) => {
  const rota = '**/rest/v1/servicos*';
  await page.route(rota, (r) => r.abort());
  await page.goto('/servicos');
  const tentar = page.getByRole('button', {name: 'Tentar de novo'});
  // O supabase-js tenta de novo a leitura que falha na rede (com espera); só depois o erro aparece.
  await expect(tentar).toBeVisible({timeout: 20_000});
  await expect(page.locator('[data-slot=skeleton]')).toHaveCount(0); // nunca esqueleto eterno

  await page.unroute(rota);
  await tentar.click();
  await expect(page.getByRole('heading', {name: 'Alongamento', level: 2, exact: true})).toBeVisible();
  await expect(page.getByText('Alongamento em gel')).toBeVisible();
  await expect(tentar).toBeHidden();
});
