import type { ValidationDetail } from '../common/errors/business.error';
import type { Client } from '../database/entities/client.entity';
import type { User } from '../database/entities/user.entity';
import { ClientType } from '../database/types/enums';
import type { PartySnapshot } from '../database/types/party-snapshot';

export interface ReadinessInput {
  lineCount: number;
  dueDate: string;
  today: string;
  issuer: User;
  client: Client;
}

const isBlank = (value: string | null): boolean => !value?.trim();

/** Gardes SC1 : retourne un détail par manque (liste vide = prête). */
export function findMissing(input: ReadinessInput): ValidationDetail[] {
  const { issuer, client } = input;
  const missing: ValidationDetail[] = [];
  const need = (failed: boolean, field: string, message: string): void => {
    if (failed) missing.push({ field, message });
  };

  need(input.lineCount === 0, 'lines', 'Ajoutez au moins une ligne.');
  need(
    input.dueDate < input.today,
    'dueDate',
    "L'échéance ne peut pas être passée.",
  );
  need(
    isBlank(issuer.companyName),
    'issuer.companyName',
    "Renseignez le nom de l'entreprise.",
  );
  need(isBlank(issuer.niu), 'issuer.niu', 'Renseignez votre NIU.');
  need(isBlank(issuer.rccm), 'issuer.rccm', 'Renseignez votre RCCM.');
  need(isBlank(issuer.address), 'issuer.address', 'Renseignez votre adresse.');
  need(isBlank(issuer.city), 'issuer.city', 'Renseignez votre ville.');
  need(isBlank(issuer.country), 'issuer.country', 'Renseignez votre pays.');
  need(isBlank(client.name), 'client.name', 'Renseignez le nom du client.');
  need(isBlank(client.email), 'client.email', "Renseignez l'email du client.");
  need(
    client.type === ClientType.ENTREPRISE && isBlank(client.niu),
    'client.niu',
    'Renseignez le NIU du client.',
  );
  return missing;
}

export function issuerSnapshotOf(user: User): PartySnapshot {
  return {
    name: user.companyName,
    legalForm: user.legalForm ?? '',
    niu: user.niu ?? '',
    rccm: user.rccm ?? '',
    address: user.address ?? '',
    city: user.city ?? '',
    country: user.country ?? '',
    email: user.email,
    phone: user.phone ?? '',
  };
}

export function clientSnapshotOf(client: Client): PartySnapshot {
  return {
    name: client.name,
    legalForm: '',
    niu: client.niu ?? '',
    rccm: '',
    address: client.address ?? '',
    city: client.city ?? '',
    country: client.country ?? '',
    email: client.email ?? '',
    phone: client.phone ?? '',
  };
}
