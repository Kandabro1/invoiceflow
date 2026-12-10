import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../database/entities/user.entity';
import { toPublicUser, type PublicUser } from '../common/mappers/user.mapper';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async findMe(userId: number): Promise<PublicUser> {
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user) {
      // Ne devrait pas arriver (JWT valide), mais on ne laisse rien fuiter.
      throw new NotFoundException('Utilisateur introuvable.');
    }
    return toPublicUser(user);
  }

  async updateMe(userId: number, dto: UpdateUserDto): Promise<PublicUser> {
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('Utilisateur introuvable.');
    }

    // On n'assigne que les champs explicitement présents (pas de null écrasant
    // par accident). Champs optionnels du contrat uniquement.
    if (dto.companyName !== undefined)
      user.companyName = dto.companyName.trim();
    if (dto.legalForm !== undefined) user.legalForm = dto.legalForm;
    if (dto.niu !== undefined) user.niu = dto.niu;
    if (dto.rccm !== undefined) user.rccm = dto.rccm;
    if (dto.vatRegime !== undefined) user.vatRegime = dto.vatRegime;
    if (dto.defaultCurrency !== undefined)
      user.defaultCurrency = dto.defaultCurrency;
    if (dto.address !== undefined) user.address = dto.address;
    if (dto.city !== undefined) user.city = dto.city;
    if (dto.country !== undefined) user.country = dto.country;
    if (dto.phone !== undefined) user.phone = dto.phone;

    const saved = await this.users.save(user);
    return toPublicUser(saved);
  }
}
