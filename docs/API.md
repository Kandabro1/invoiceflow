# API InvoiceFlow (relevé sur le code, tâche C3)

Préfixe `/api`, JSON. Toutes les routes exigent `Authorization: Bearer <accessToken>`,
sauf `/health` et `/auth/*`. Montants et quantités : chaînes décimales.
Dates : `AAAA-MM-JJ`. Les valeurs des exemples sont fictives.

## Erreurs

```json
{ "statusCode": 422, "code": "PAYMENT_ALLOCATION_INVALID", "message": "La répartition du paiement est invalide.",
  "details": [{ "field": "allocations.0.amount", "message": "Le montant dépasse le solde (19250.00)." }] }
```

`code` n'existe que pour les erreurs métier. `details` accompagne la validation et les règles métier.
Statuts : 400 validation, 401, 404 (absent ou à un autre utilisateur), 409, 422, 429.
Un champ inconnu dans le corps donne 400.

Listes paginées (`clients`, `proformas`, `invoices`, `payments`) : `?page=1&limit=20`, `limit` 100 au plus,
réponse `{ items, total, page, limit }`.

Débit : 100 requêtes par minute et par route ; inscription 5, connexion 10, refresh 30 (réglables).

## Santé
| Route | Réponse |
|---|---|
| `GET /health` | `{ status, database, timestamp }` (200 même si la base est indisponible) |

## Authentification
| Route | Corps | Réponse |
|---|---|---|
| `POST /auth/register` | `{ email, password (8 à 128), companyName }` | 201 `{ accessToken, user }` + cookie ; 409 `EMAIL_ALREADY_USED` |
| `POST /auth/login` | `{ email, password }` | 200 `{ accessToken, user }` + cookie ; 401 `INVALID_CREDENTIALS` |
| `POST /auth/refresh` | cookie | 200 `{ accessToken }` + nouveau cookie ; 401 |
| `POST /auth/logout` | cookie | 204 |

Cookie `refresh_token` : HttpOnly, SameSite=Strict, Path=/api/auth, 7 jours, Secure (obligatoire en production).

## Utilisateur et taux
| Route | Réponse |
|---|---|
| `GET /users/me` | `User` |
| `PATCH /users/me` | `User`. Champs : companyName, legalForm, niu, rccm, vatRegime, defaultCurrency (`XAF`), address, city, country, phone |
| `GET /tax-rates` | `[{ id, code, rate: "19.25", isExempt }]` |

`User` : `{ id, email, companyName, legalForm, niu, rccm, vatRegime, defaultCurrency, address, city, country, phone }`

## Clients
| Route | Réponse |
|---|---|
| `GET /clients?q=&archived=false` | liste paginée (`q` : 100 caractères au plus) |
| `POST /clients` | 201 `Client` |
| `GET /clients/:id`, `PATCH /clients/:id` | `Client` |
| `POST /clients/:id/archive`, `/unarchive` | 201 `Client` |

```json
{ "type": "ENTREPRISE", "name": "Client Démo", "email": "client@example.test", "niu": "M000000000001B" }
```
`Client` : `{ id, userId, type, name, email, niu, address, city, country, phone, isArchived, createdAt }`

## Proformas
| Route | Réponse |
|---|---|
| `GET /proformas?status=&clientId=` | liste paginée |
| `POST /proformas` | 201 `Proforma` |
| `GET /proformas/:id` | `Proforma` |
| `PATCH /proformas/:id` | `Proforma` (brouillon, sinon 409) |
| `DELETE /proformas/:id` | 204 (brouillon) |
| `POST /proformas/:id/send` | 200 `{ proforma, warning }` ; email sans PDF |
| `POST /proformas/:id/accept`, `/refuse` | 200 `Proforma` (envoyée, sinon 409) |
| `POST /proformas/:id/convert` | 201 `Invoice` brouillon ; 422 `PROFORMA_NOT_ACCEPTED`, `PROFORMA_ALREADY_CONVERTED` |

Envoi incomplet : 422 `INVOICE_NOT_READY`.
`Proforma` : `{ id, reference, status, client, currency, issueDate, validUntil, notes, totalHt, totalVat, totalTtc, lines, invoiceId }`

## Factures
| Route | Réponse |
|---|---|
| `GET /invoices?status=&paymentStatus=&overdue=&clientId=` | liste paginée |
| `POST /invoices` | 201 `Invoice` |
| `GET /invoices/:id` | `Invoice` |
| `PATCH /invoices/:id` | `Invoice` (`lines` remplace toutes les lignes) |
| `DELETE /invoices/:id` | 204 (brouillon) |
| `POST /invoices/:id/lines` | 201 `Invoice` |
| `PATCH`, `DELETE /invoices/:id/lines/:lineId` | 200 `Invoice` |
| `POST /invoices/:id/send` | 200 `{ invoice, warning: null \| "EMAIL_FAILED" }` |
| `GET /invoices/:id/pdf` | `application/pdf` (envoyée, sinon 422 `INVOICE_NOT_READY`) |

Modifier une facture envoyée : 422 `INVOICE_LOCKED`.

```json
{ "clientId": 1, "dueDate": "2027-01-31",
  "lines": [{ "description": "Prestation", "quantity": "2.000", "unitPriceHt": "50000.00", "taxRateId": 1 }] }
```
`Invoice` : `{ id, number, status, client: { id, type, name, email, niu }, issuer, proformaId, currency,
issueDate, dueDate, sentAt, notes, totalHt, totalVat, totalTtc, lines, payment }`
`Line` : `{ id, position, description, quantity, unitPriceHt, taxRateId, appliedRate, totalHt, totalVat, totalTtc }`
`payment` : `null` (brouillon) ou `{ paidAmount, balance, status, isOverdue }`

## Paiements
| Route | Réponse |
|---|---|
| `GET /payments?clientId=` | liste paginée |
| `GET /payments/:id` | `Payment` |
| `POST /payments` | 201 `{ payment, invoices }` ; 422 `PAYMENT_ALLOCATION_INVALID` |

```json
{ "clientId": 1, "paymentDate": "2026-12-29", "amount": "50000.00", "method": "MOBILE_MONEY",
  "allocations": [{ "invoiceId": 1, "amount": "50000.00" }] }
```
`method` : `VIREMENT`, `ESPECES`, `MOBILE_MONEY`, `CHEQUE`, `AUTRE`.
`Payment` : `{ id, clientId, paymentDate, amount, method, allocations: [{ invoiceId, invoiceNumber, amount }] }`

## Tableau de bord
`GET /dashboard` : `{ revenueHtMonth, collectedMonth, outstandingTotal, overdueTotal, overdueCount,
overdueInvoices: [{ id, number, clientName, dueDate, balance }] }` (5 au plus).

## Écarts avec le contrat
- `Client` renvoie en plus `userId` et `createdAt`.
- `DELETE /proformas/:id` existe ; `POST /proformas/:id/send` renvoie `{ proforma, warning }`.
- Les erreurs 400, 401, 404 et 409 n'ont pas de `code`.
- `INVOICE_NOT_READY` sert aussi aux proformas.
- `issuer` contient en plus `vatRegime`.
- `PATCH /users/me` refuse (400) un champ non autorisé au lieu de l'ignorer.
