import type { User } from '../../database/entities/user.entity';

export interface PublicUser {
  id: number;
  email: string;
  companyName: string;
  legalForm: string | null;
  niu: string | null;
  rccm: string | null;
  vatRegime: string | null;
  defaultCurrency: string;
  address: string | null;
  city: string | null;
  country: string | null;
  phone: string | null;
}

/**
 * Projection publique d'un User.
 * Garantit qu'aucun champ sensible (passwordHash) ne sort, même si l'entité
 * évolue. Toute nouvelle colonne doit être ajoutée ici explicitement.
 */
export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    companyName: user.companyName,
    legalForm: user.legalForm,
    niu: user.niu,
    rccm: user.rccm,
    vatRegime: user.vatRegime,
    defaultCurrency: user.defaultCurrency,
    address: user.address,
    city: user.city,
    country: user.country,
    phone: user.phone,
  };
}
