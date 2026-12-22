import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService, Tx } from '../database/prisma.service';

const pad = (n: number, width: number) => n.toString().padStart(width, '0');
const yymm = (d = new Date()) =>
  `${d.getFullYear().toString().slice(2)}${pad(d.getMonth() + 1, 2)}`;

/** Human-readable, gap-tolerant sequential codes backed by the `counters` table. */
@Injectable()
export class CodeService {
  constructor(private readonly prisma: PrismaService) {}

  private async next(key: string, tx?: Tx): Promise<number> {
    const db = tx ?? this.prisma;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const row = await db.counter.upsert({
          where: { key },
          create: { key, value: 1 },
          update: { value: { increment: 1 } },
        });
        return row.value;
      } catch (e) {
        // Two first-ever inserts can race on the primary key; retry once the row exists.
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') continue;
        throw e;
      }
    }
    throw new Error(`Could not allocate a code for ${key}`);
  }

  async farmer(tx?: Tx) {
    return `AGH-FR-${pad(await this.next('farmer', tx), 6)}`;
  }
  async fpo(tx?: Tx) {
    return `AGH-FPO-${pad(await this.next('fpo', tx), 4)}`;
  }
  async request(tx?: Tx) {
    const p = yymm();
    return `REQ-${p}-${pad(await this.next(`request:${p}`, tx), 4)}`;
  }
  async assistance(tx?: Tx) {
    const p = yymm();
    return `AST-${p}-${pad(await this.next(`assistance:${p}`, tx), 4)}`;
  }
  async resourceType(prefix: string, tx?: Tx) {
    const clean =
      prefix
        .replace(/[^A-Z]/gi, '')
        .slice(0, 4)
        .toUpperCase() || 'RES';
    return `RT-${clean}-${pad(await this.next(`resource:${clean}`, tx), 3)}`;
  }
  async store(stateCode: string, tx?: Tx) {
    return `ST-${stateCode}-${pad(await this.next(`store:${stateCode}`, tx), 3)}`;
  }
  async lead(tx?: Tx) {
    const p = yymm();
    return `LD-${p}-${pad(await this.next(`lead:${p}`, tx), 4)}`;
  }
  async procurementLot(tx?: Tx) {
    const p = yymm();
    return `LOT-${p}-${pad(await this.next(`lot:${p}`, tx), 4)}`;
  }
  async batch(tx?: Tx) {
    const p = yymm();
    return `B${p}-${pad(await this.next(`batch:${p}`, tx), 2)}`;
  }
  async dsr(tx?: Tx) {
    const p = yymm();
    return `DSR-${p}-${pad(await this.next(`dsr:${p}`, tx), 4)}`;
  }
  async broadcast(tx?: Tx) {
    const p = yymm();
    return `BC-${p}-${pad(await this.next(`broadcast:${p}`, tx), 4)}`;
  }
}
