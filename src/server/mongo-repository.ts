import type { Collection, Db } from 'mongodb';
import type { IsoDate } from '@/domain/dates';
import type { MoveRecord } from '@/domain/types';
import { MoveNotFoundError, type MoveRepository, type Seeder } from './repository';

/** A move as stored: the record keyed by its id, plus a revision for safe concurrent writes. */
type MoveDoc = Omit<MoveRecord, 'id'> & { _id: string; rev: number };

const MAX_ATTEMPTS = 3;

function toRecord({ _id, rev: _rev, ...rest }: MoveDoc): MoveRecord {
  return { id: _id, ...rest };
}

function toDoc({ id, ...rest }: MoveRecord, rev: number): MoveDoc {
  return { _id: id, ...rest, rev };
}

export class MongoMoveRepository implements MoveRepository {
  readonly kind = 'mongodb';
  private readonly moves: Collection<MoveDoc>;
  private ready: Promise<void> | null = null;

  constructor(
    db: Db,
    private readonly options: { seeder?: Seeder; today?: () => IsoDate } = {},
  ) {
    this.moves = db.collection<MoveDoc>('moves');
  }

  /** Creates the index once and, for an empty database, loads the sample moves. */
  private init(): Promise<void> {
    this.ready ??= (async () => {
      await this.moves.createIndex({ client: 1 });
      const { seeder, today } = this.options;
      if (seeder && today && (await this.moves.estimatedDocumentCount()) === 0) {
        const docs = seeder(today()).map((m) => toDoc(m, 0));
        if (docs.length) await this.moves.insertMany(docs, { ordered: false }).catch(() => {});
      }
    })();
    return this.ready;
  }

  async list(client: string): Promise<MoveRecord[]> {
    await this.init();
    const docs = await this.moves.find({ client }).toArray();
    return docs.map(toRecord);
  }

  async get(id: string): Promise<MoveRecord | null> {
    await this.init();
    const doc = await this.moves.findOne({ _id: id });
    return doc ? toRecord(doc) : null;
  }

  async insert(move: MoveRecord): Promise<MoveRecord> {
    await this.init();
    await this.moves.insertOne(toDoc(move, 0));
    return move;
  }

  async update(id: string, change: (move: MoveRecord) => MoveRecord): Promise<MoveRecord> {
    await this.init();
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
      const doc = await this.moves.findOne({ _id: id });
      if (!doc) throw new MoveNotFoundError(id);
      const next = change(toRecord(doc));
      // Only write if nobody else changed the move since it was read.
      const { matchedCount } = await this.moves.replaceOne(
        { _id: id, rev: doc.rev },
        toDoc(next, doc.rev + 1),
      );
      if (matchedCount === 1) return next;
    }
    throw new Error(`Move ${id} is changing too often; try again.`);
  }
}
