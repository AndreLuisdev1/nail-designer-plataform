import {expect, type Page} from '@playwright/test';

export const SENHA = 'senha-de-teste-123';

/** E-mail que nunca repete: as contas criadas ficam no banco local entre as rodadas. */
export const emailNovo = () => `teste+${Date.now()}-${Math.random().toString(36).slice(2, 8)}@exemplo.com`;

/** Abre o agendamento de um serviço e escolhe o primeiro dia e horário livres, parando em "Seus dados". */
export async function irParaOsDados(page: Page, servico = 'gel') {
  await page.goto(`/agendar?servico=${servico}`);
  await page
    .locator(
      '[role=application] [role=button]:not([data-disabled]):not([data-unavailable]):not([data-outside-view])',
    )
    .first()
    .click();
  await page
    .getByRole('group', {name: /Horários livres em/})
    .getByRole('button')
    .first()
    .click();
  await page.getByRole('button', {name: 'Continuar'}).click();
  await expect(page.getByRole('heading', {name: 'Seus dados'})).toBeVisible();
}

/** Na etapa "Seus dados": cria a conta (aba "Primeira vez") e deixa o assistente na revisão. */
export async function cadastrarNaEtapa(
  page: Page,
  dados: {nome?: string; email?: string; celular?: string} = {},
) {
  await page.getByRole('textbox', {name: /^Nome/}).fill(dados.nome ?? 'Ana Souza');
  await page.getByRole('textbox', {name: /^E-mail/}).fill(dados.email ?? emailNovo());
  await page.getByRole('textbox', {name: /^Celular/}).fill(dados.celular ?? '(12) 99657-9458');
  await page.getByLabel(/^Senha/).fill(SENHA);
  await page.getByRole('checkbox', {name: /Li e aceito/}).check();
  await page.getByRole('button', {name: 'Criar conta e continuar'}).click();
  await expect(page.getByRole('heading', {name: 'Confira e confirme'})).toBeVisible();
}
