import mongoose, { Schema, type Document } from 'mongoose';

export interface IServiceRequest extends Document {
  tableId: mongoose.Types.ObjectId;
  tableNumber: number;
  sessionId: mongoose.Types.ObjectId;
  type: 'waiter_call' | 'bill_request' | 'water_cutlery';
  note: string;
  status: 'open' | 'acknowledged' | 'resolved';
  handledBy?: mongoose.Types.ObjectId | null;
  resolvedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const serviceRequestSchema = new Schema<IServiceRequest>(
  {
    tableId: { type: Schema.Types.ObjectId, ref: 'Table', required: true, index: true },
    tableNumber: { type: Number, required: true },
    sessionId: { type: Schema.Types.ObjectId, ref: 'TableSession', required: true, index: true },
    type: {
      type: String,
      enum: ['waiter_call', 'bill_request', 'water_cutlery'],
      required: true,
    },
    note: { type: String, default: '', maxlength: 240 },
    status: {
      type: String,
      enum: ['open', 'acknowledged', 'resolved'],
      default: 'open',
      index: true,
    },
    handledBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    resolvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const ServiceRequest = mongoose.model<IServiceRequest>(
  'ServiceRequest',
  serviceRequestSchema
);
