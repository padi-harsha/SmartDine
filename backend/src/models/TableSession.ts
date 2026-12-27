import mongoose, { Schema, type Document } from 'mongoose';

export type TableSessionStatus = 'active' | 'bill_requested' | 'closed';

export interface ITableSession extends Document {
  tableId: mongoose.Types.ObjectId;
  tableNumber: number;
  sessionToken: string;
  guestCount: number;
  status: TableSessionStatus;
  startedAt: Date;
  closedAt?: Date | null;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const tableSessionSchema = new Schema<ITableSession>(
  {
    tableId: { type: Schema.Types.ObjectId, ref: 'Table', required: true, index: true },
    tableNumber: { type: Number, required: true },
    sessionToken: { type: String, required: true, unique: true, index: true },
    guestCount: { type: Number, min: 1, max: 24, default: 2 },
    status: {
      type: String,
      enum: ['active', 'bill_requested', 'closed'],
      default: 'active',
      index: true,
    },
    startedAt: { type: Date, default: Date.now },
    closedAt: { type: Date, default: null },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 6 * 60 * 60 * 1000),
      index: true,
    },
  },
  { timestamps: true }
);

export const TableSession = mongoose.model<ITableSession>('TableSession', tableSessionSchema);
