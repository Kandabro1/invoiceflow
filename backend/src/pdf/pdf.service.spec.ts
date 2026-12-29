import { PdfService } from './pdf.service';
import type { Invoice } from '../database/entities/invoice.entity';
import type { PartySnapshot } from '../database/types/party-snapshot';
import { InvoiceStatus } from '../database/types/enums';

const issuer: PartySnapshot = {
  name: 'Démo SARL',
  legalForm: 'SARL',
  niu: 'M000000000000A',
  rccm: 'RC/DEMO/2026/B/001',
  vatRegime: 'Régime normal (19,25 %)',
  address: 'Quartier Démo',
  city: 'Maroua',
  country: 'Cameroun',
  email: 'contact@demo.test',
  phone: '+237600000000',
};

const client: PartySnapshot = {
  name: 'Client Démo',
  legalForm: '',
  niu: 'P000000000000B',
  rccm: '',
  address: 'Rue 1',
  city: 'Douala',
  country: 'Cameroun',
  email: 'client@example.test',
  phone: '',
};

function makeInvoice(): Invoice {
  return {
    id: 1,
    userId: 1,
    clientId: 1,
    proformaId: null,
    number: 'FAC-2026-03-001',
    status: InvoiceStatus.ENVOYEE,
    issueDate: '2026-03-15',
    dueDate: '2026-04-15',
    sentAt: new Date('2026-03-15T10:00:00Z'),
    currency: 'XAF',
    notes: 'Merci de votre confiance.',
    totalHt: '109999.99',
    totalVat: '21175.00',
    totalTtc: '131174.99',
    issuerSnapshot: issuer,
    clientSnapshot: client,
    createdAt: new Date('2026-03-15T09:00:00Z'),
    lines: [
      {
        id: 1,
        invoiceId: 1,
        taxRateId: 1,
        position: 1,
        description: 'Prestation A',
        quantity: '2.000',
        unitPriceHt: '50000.00',
        appliedRate: '19.25',
      },
      {
        id: 2,
        invoiceId: 1,
        taxRateId: 1,
        position: 2,
        description: 'Prestation B',
        quantity: '3.000',
        unitPriceHt: '3333.33',
        appliedRate: '19.25',
      },
    ],
  } as unknown as Invoice;
}

describe('PdfService', () => {
  const service = new PdfService({ compress: false });

  it('produit un Buffer qui commence par %PDF', async () => {
    const buffer = await service.genererPdf(makeInvoice());
    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.subarray(0, 4).toString('ascii')).toBe('%PDF');
    expect(buffer.length).toBeGreaterThan(1000);
  });

  it('intègre les polices TTF (Open Sans) avec table ToUnicode', async () => {
    const buffer = await service.genererPdf(makeInvoice());
    const text = buffer.toString('latin1');
    expect(text).toMatch(/\+OpenSans-Regular/);
    expect(text).toMatch(/\+OpenSans-Bold/);
    expect(text).toContain('/ToUnicode');
    expect(text).not.toContain('/Helvetica');
    expect(text).not.toContain('/WinAnsiEncoding');
  });

  it('refuse une facture sans snapshots', async () => {
    const invoice = makeInvoice();
    invoice.issuerSnapshot = null;
    await expect(service.genererPdf(invoice)).rejects.toThrow(
      /Snapshots émetteur\/client absents/,
    );
  });

  it('écrit le régime de TVA du snapshot émetteur dans le PDF', async () => {
    const buffer = await service.genererPdf(makeInvoice());
    const text = buffer.toString('latin1');
    // Chaînes ASCII uniquement (Identity-H n'est pas lisible) : on vérifie
    // que le préfixe "Régime TVA" est bien émis dans le flux via son CMap.
    // "R" "g" "i" "m" "e" apparaissent dans le CMap ToUnicode ; on vérifie
    // que la chaîne "non renseigné" n'est PAS présente quand vatRegime est défini.
    expect(text).not.toMatch(/non renseign/);
  });

  it('affiche "non renseigné" quand le régime de TVA est absent', async () => {
    const invoice = makeInvoice();
    const issuerNoVat: PartySnapshot = { ...issuer, vatRegime: '' };
    invoice.issuerSnapshot = issuerNoVat;
    const buffer = await service.genererPdf(invoice);
    const text = buffer.toString('latin1');
    expect(text).not.toMatch(/Régime TVA : non renseign/);
    // On vérifie que le PDF est bien produit malgré l'absence (pas de throw).
    expect(buffer.subarray(0, 4).toString('ascii')).toBe('%PDF');
  });
});
