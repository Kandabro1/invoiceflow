import type { Client } from '../database/entities/client.entity';
import type { User } from '../database/entities/user.entity';
import type { PartySnapshot } from '../database/types/party-snapshot';
import { ClientType } from '../database/types/enums';

export interface ValidationDetail {
  field: string;
  message: string;
}

const isBlank = (value: string | null | undefined): boolean =>
  value === null || value === undefined || value.trim() === '';

export function issuerSnapshotOf(user: User): PartySnapshot {
  return {
    name: user.companyName,
    legalForm: user.legalForm ?? '',
    niu: user.niu ?? '',
    rccm: user.rccm ?? '',
    vatRegime: user.vatRegime ?? '',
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

export interface ReadinessInput {
  lineCount: number;
  dueDate: string;
  today: string;
  issuer: User;
  client: Client;
}

export function findMissing(input: ReadinessInput): ValidationDetail[] {
  const missing: ValidationDetail[] = [];
  if (input.lineCount === 0) {
    missing.push({
      field: 'lines',
      message: 'Au moins une ligne est requise.',
    });
  }
  if (input.dueDate < input.today) {
    missing.push({
      field: 'dueDate',
      message: "L'échéance ne peut pas être antérieure à aujourd'hui.",
    });
  }
  if (isBlank(input.issuer.companyName)) {
    missing.push({
      field: 'issuer.companyName',
      message: "Dénomination de l'émetteur requise.",
    });
  }
  if (isBlank(input.issuer.niu)) {
    missing.push({ field: 'issuer.niu', message: "NIU de l'émetteur requis." });
  }
  if (isBlank(input.issuer.rccm)) {
    missing.push({
      field: 'issuer.rccm',
      message: "RCCM de l'émetteur requis.",
    });
  }
  if (isBlank(input.issuer.vatRegime)) {
    missing.push({
      field: 'issuer.vatRegime',
      message: "Régime de TVA de l'émetteur requis.",
    });
  }
  if (isBlank(input.issuer.address)) {
    missing.push({
      field: 'issuer.address',
      message: "Adresse de l'émetteur requise.",
    });
  }
  if (isBlank(input.issuer.city)) {
    missing.push({
      field: 'issuer.city',
      message: "Ville de l'émetteur requise.",
    });
  }
  if (isBlank(input.issuer.country)) {
    missing.push({
      field: 'issuer.country',
      message: "Pays de l'émetteur requis.",
    });
  }
  if (isBlank(input.client.name)) {
    missing.push({ field: 'client.name', message: 'Nom du client requis.' });
  }
  if (isBlank(input.client.email)) {
    missing.push({ field: 'client.email', message: 'Email du client requis.' });
  }
  if (
    input.client.type === ClientType.ENTREPRISE &&
    isBlank(input.client.niu)
  ) {
    missing.push({
      field: 'client.niu',
      message: 'NIU du client requis (B2B).',
    });
  }
  return missing;
}
