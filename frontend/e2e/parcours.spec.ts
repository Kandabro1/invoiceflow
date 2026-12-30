import { expect, test } from "@playwright/test";

const UNIQUE = Date.now();
const DEMO_EMAIL = `e2e.${UNIQUE}@example.test`;
const DEMO_PASSWORD = "Password123!";
const DEMO_COMPANY = `Studio Demo ${UNIQUE}`;

test.describe.serial("Parcours métier InvoiceFlow", () => {
  test("(a) inscription, profil entreprise et reconnexion", async ({
    page,
  }) => {
    await page.goto("/register");

    await page
      .getByLabel(/Nom de l'entreprise|Raison sociale/i)
      .fill(DEMO_COMPANY);
    await page.getByLabel(/e-?mail/i).fill(DEMO_EMAIL);
    await page
      .getByRole("textbox", { name: /Mot de passe/i })
      .fill(DEMO_PASSWORD);
    await page
      .getByRole("button", { name: /Créer mon compte/i })
      .click();

    await expect(page).toHaveURL(/\/dashboard/);

    await page.getByRole("link", { name: "Profil" }).click();
    await expect(page).toHaveURL(/\/profile/);

    await page.getByLabel(/Forme juridique/i).fill("EI");
    await page.getByLabel(/NIU/i).fill("M012345678901A");
    await page.getByLabel(/RCCM/i).fill("RC/DLA/2026/A/001");
    await page.getByLabel(/Régime/i).fill("Réel simplifié");
    await page.getByLabel(/Adresse/i).fill("Rue Joss");
    await page.getByLabel(/Ville/i).fill("Douala");
    await page.getByLabel(/Pays/i).fill("Cameroun");
    await page.getByLabel(/Téléphone/i).fill("+237600000000");

    await page.getByRole("button", { name: /Enregistrer/i }).click();
    await expect(
      page.getByText(/Profil entreprise enregistré|mis à jour/i),
    ).toBeVisible();

    await page
      .getByRole("button", { name: new RegExp(DEMO_COMPANY, "i") })
      .click();
    await page.getByRole("menuitem", { name: "Déconnexion" }).click();
    await expect(page).toHaveURL(/\/login/);

    await page.getByLabel(/e-?mail/i).fill(DEMO_EMAIL);
    await page
      .getByRole("textbox", { name: /Mot de passe/i })
      .fill(DEMO_PASSWORD);
    await page.getByRole("button", { name: /Se connecter/i }).click();

    await expect(page).toHaveURL(/\/(dashboard|profile)/);
  });

  test("(b) client, facture brouillon à 2 lignes, envoi et téléchargement PDF", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByLabel(/e-?mail/i).fill(DEMO_EMAIL);
    await page
      .getByRole("textbox", { name: /Mot de passe/i })
      .fill(DEMO_PASSWORD);
    await page.getByRole("button", { name: /Se connecter/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.getByRole("link", { name: "Clients", exact: true }).click();
    await page
      .getByRole("button", { name: /Nouveau client/i })
      .first()
      .click();
    const dialog = page.getByRole("dialog");
    await dialog
      .getByLabel(/Raison sociale|Nom complet/i)
      .fill("Client E2E SARL");
    await dialog.getByLabel(/e-?mail/i).fill("client.e2e@example.test");
    await dialog.getByLabel(/NIU/i).fill("M999999999999Z");
    await dialog.getByRole("button", { name: /Créer le client/i }).click();
    await expect(page.getByText("Client E2E SARL").first()).toBeVisible();

    await page.getByRole("link", { name: "Factures", exact: true }).click();
    await page
      .getByRole("link", { name: /Nouvelle facture/i })
      .first()
      .click();

    await page.getByLabel(/Client/i).selectOption({ label: "Client E2E SARL" });

    const descriptions = page.getByLabel(/Description/i);
    const quantities = page.getByLabel(/Quantité/i);
    const prices = page.getByLabel(/Prix unit\. HT/i);

    await descriptions.nth(0).fill("Prestation conseil");
    await quantities.nth(0).fill("2");
    await prices.nth(0).fill("50000.00");

    await page.getByRole("button", { name: /Ajouter une ligne/i }).click();
    await descriptions.nth(1).fill("Audit technique");
    await quantities.nth(1).fill("3");
    await prices.nth(1).fill("3333.33");

    await page.getByRole("button", { name: /Créer le brouillon/i }).click();
    await expect(page).toHaveURL(/\/invoices\/\d+\/edit/);

    await page.getByRole("link", { name: /Voir le détail/i }).click();
    await expect(page).toHaveURL(/\/invoices\/\d+$/);

    await page.getByRole("button", { name: /Envoyer la facture/i }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /Envoyer la facture/i })
      .click();

    await expect(page.getByText(/FAC-\d{4}-\d{2}-\d{3}/).first()).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /Télécharger PDF/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.pdf$/i);
  });

  test("(c) paiement partiel puis paiement final", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel(/e-?mail/i).fill(DEMO_EMAIL);
    await page
      .getByRole("textbox", { name: /Mot de passe/i })
      .fill(DEMO_PASSWORD);
    await page.getByRole("button", { name: /Se connecter/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.getByRole("link", { name: "Paiements", exact: true }).click();
    await page
      .getByRole("button", { name: /Nouveau paiement/i })
      .first()
      .click();
    let dialog = page.getByRole("dialog");
    await dialog
      .getByLabel(/Client/i)
      .selectOption({ label: "Client E2E SARL" });
    await dialog.getByLabel(/Montant du paiement/i).fill("50000.00");
    await dialog
      .getByRole("button", { name: /Répartir automatiquement/i })
      .click();
    await dialog
      .getByRole("button", { name: /Enregistrer le paiement/i })
      .click();
    await expect(dialog).toBeHidden();

    await page.getByRole("link", { name: "Factures", exact: true }).click();
    await page
      .getByRole("link", { name: /FAC-\d{4}-\d{2}-\d{3}/ })
      .first()
      .click();
    await expect(page.getByText(/Partiellement payée/i).first()).toBeVisible();

    await page.getByRole("link", { name: "Paiements", exact: true }).click();
    await page
      .getByRole("button", { name: /Nouveau paiement/i })
      .first()
      .click();
    dialog = page.getByRole("dialog");
    await dialog
      .getByLabel(/Client/i)
      .selectOption({ label: "Client E2E SARL" });
    await dialog.getByLabel(/Montant du paiement/i).fill("81174.99");
    await dialog
      .getByRole("button", { name: /Répartir automatiquement/i })
      .click();
    await dialog
      .getByRole("button", { name: /Enregistrer le paiement/i })
      .click();
    await expect(dialog).toBeHidden();

    await page.getByRole("link", { name: "Factures", exact: true }).click();
    await page
      .getByRole("link", { name: /FAC-\d{4}-\d{2}-\d{3}/ })
      .first()
      .click();
    await expect(page.getByText(/^Payée$/i).first()).toBeVisible();
  });
});