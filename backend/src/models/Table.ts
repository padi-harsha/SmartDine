import mongoose, { Schema, type Document } from 'mongoose';

export type TableStatus = 'available' | 'occupied' | 'reserved';

export interface ITable extends Document {
  tableNumber: number;
  label: string;
  capacity: number;
  zone: string;
  qrToken: string;
  isActive: boolean;
  status: TableStatus;
  assignedWaiterId?: mongoose.Types.ObjectId | null;
  assignedWaiterName?: string;
  createdAt: Date;
  updatedAt: Date;
}

const tableSchema = new Schema<ITable>(
  {
    tableNumber: { type: Number, required: true, unique: true, min: 1 },
    label: { type: String, required: true, trim: true },
    capacity: { type: Number, required: true, min: 1, max: 24, default: 4 },
    zone: { type: String, required: true, trim: true, default: 'Main Dining' },
    qrToken: { type: String, required: true, unique: true, index: true },
    isActive: { type: Boolean, default: true, index: true },
    status: {
      type: String,
      enum: ['available', 'occupied', 'reserved'],
      default: 'available',
    },
    assignedWaiterId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    assignedWaiterName: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

export const Table = mongoose.model<ITable>('Table', tableSchema);
