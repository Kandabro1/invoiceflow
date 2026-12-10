import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Client } from '../database/entities/client.entity';
import { CreateClientDto } from './dto/create-client.dto';
import { UpdateClientDto } from './dto/update-client.dto';
import { QueryClientsDto } from './dto/query-clients.dto';

@Injectable()
export class ClientsService {
  constructor(
    @InjectRepository(Client) private readonly clients: Repository<Client>,
  ) {}

  async create(userId: number, dto: CreateClientDto): Promise<Client> {
    const client = this.clients.create({
      ...dto,
      userId,
      isArchived: false,
    });
    return this.clients.save(client);
  }

  async findAll(
    userId: number,
    query: QueryClientsDto,
  ): Promise<{ items: Client[]; total: number; page: number; limit: number }> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const qb = this.clients
      .createQueryBuilder('c')
      .where('c.userId = :userId', { userId });

    const isArchived = query.archived ?? false;
    qb.andWhere('c.isArchived = :isArchived', { isArchived });

    if (query.q) {
      // Échappement des wildcards SQL (% et _)
      const escapedQ = query.q.replace(/[%_]/g, '\\$&');
      qb.andWhere(
        "(c.name LIKE :q ESCAPE '\\\\' OR c.email LIKE :q ESCAPE '\\\\' OR c.niu LIKE :q ESCAPE '\\\\')",
        { q: `%${escapedQ}%` },
      );
    }

    qb.orderBy('c.name', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    const [items, total] = await qb.getManyAndCount();

    return { items, total, page, limit };
  }

  async findOne(userId: number, id: number): Promise<Client> {
    const client = await this.clients.findOne({
      where: { id, userId },
    });
    if (!client) throw new NotFoundException('Client introuvable.');
    return client;
  }

  async update(
    userId: number,
    id: number,
    dto: UpdateClientDto,
  ): Promise<Client> {
    const client = await this.findOne(userId, id);

    // On caste le client en un type partiel pour l'assignation,
    // ce qui évite les erreurs "no-unsafe-assignment" de TypeScript.
    const target = client as unknown as Record<string, unknown>;

    if (dto.type !== undefined) target.type = dto.type;
    if (dto.name !== undefined) target.name = dto.name;
    if (dto.email !== undefined) target.email = dto.email;
    if (dto.niu !== undefined) target.niu = dto.niu;
    if (dto.address !== undefined) target.address = dto.address;
    if (dto.city !== undefined) target.city = dto.city;
    if (dto.country !== undefined) target.country = dto.country;
    if (dto.phone !== undefined) target.phone = dto.phone;

    return this.clients.save(client);
  }

  async archive(userId: number, id: number): Promise<Client> {
    const client = await this.findOne(userId, id);
    client.isArchived = true;
    return this.clients.save(client);
  }

  async unarchive(userId: number, id: number): Promise<Client> {
    const client = await this.findOne(userId, id);
    client.isArchived = false;
    return this.clients.save(client);
  }
}
