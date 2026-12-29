import type { Client } from '../database/entities/client.entity';
import type { User } from '../database/entities/user.entity';
import { ClientType } from '../database/types/enums';
import { findMissing } from './send-readiness';
import type { ReadinessInput } from './send-readiness';

const issuer = {
  companyName: 'Démo SARL',
  niu: 'M000000000000A',
  rccm: 'RC/DEMO/2026/B/001',
  vatRegime: 'Régime normal',
  address: 'Quartier Démo',
  city: 'Maroua',
  country: 'Cameroun',
} as User;

const client = {
  type: ClientType.ENTREPRISE,
  name: 'Client Démo',
  email: 'client@example.test',
  niu: 'M000000000001B',
} as Client;

const ready: ReadinessInput = {
  lineCount: 1,
  dueDate: '2026-03-15',
  today: '2026-03-15',
  issuer,
  client,
};

const fields = (input: ReadinessInput): string[] =>
  findMissing(input).map((detail) => detail.field);

describe('findMissing (gardes SC1)', () => {
  it('accepte une facture complète, échéance le jour même', () => {
    expect(fields(ready)).toEqual([]);
  });

  it('exige au moins une ligne', () => {
    expect(fields({ ...ready, lineCount: 0 })).toEqual(['lines']);
  });

  it('refuse une échéance passée', () => {
    expect(fields({ ...ready, dueDate: '2026-03-14' })).toEqual(['dueDate']);
  });

  it.each([
    'companyName',
    'niu',
    'rccm',
    'vatRegime',
    'address',
    'city',
    'country',
  ])("exige %s chez l'émetteur", (key) => {
    const input = { ...ready, issuer: { ...issuer, [key]: ' ' } };
    expect(fields(input)).toEqual([`issuer.${key}`]);
  });

  it.each(['name', 'email', 'niu'])('exige %s chez le client', (key) => {
    const input = { ...ready, client: { ...client, [key]: null } };
    expect(fields(input)).toEqual([`client.${key}`]);
  });

  it("n'exige pas le NIU d'un particulier", () => {
    const person = {
      ...client,
      type: ClientType.PARTICULIER,
      niu: null,
    } as Client;
    expect(fields({ ...ready, client: person })).toEqual([]);
  });
});
