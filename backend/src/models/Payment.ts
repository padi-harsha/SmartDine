import mongoose, { Schema, type Document } from 'mongoose';

export interface IPayment extends Document {
  orderId: mongoose.Types.ObjectId;
  orderNumber: string;
  idempotencyKey?: string;
  method: 'razorpay' | 'counter_cash' | 'counter_upi';
  provider: 'razorpay' | 'counter';
  amount: number;
  currency: string;
  status: 'created' | 'pending' | 'paid' | 'failed' | 'refunded';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignatureVerified: boolean;
  failureReason?: string;
  recordedBy?: mongoose.Types.ObjectId | null;
  receiptNumber: string;
  paidAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    orderNumber: { type: String, required: true, index: true },
    idempotencyKey: { type: String, unique: true, sparse: true },
    method: {
      type: String,
      enum: ['razorpay', 'counter_cash', 'counter_upi'],
      required: true,
    },
    provider: {
      type: String,
      enum: ['razorpay', 'counter'],
      required: true,
    },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, default: 'INR', uppercase: true },
    status: {
      type: String,
      enum: ['created', 'pending', 'paid', 'failed', 'refunded'],
      default: 'created',
      index: true,
    },
    razorpayOrderId: { type: String, index: true, sparse: true },
    razorpayPaymentId: { type: String, index: true, sparse: true },
    razorpaySignatureVerified: { type: Boolean, default: false },
    failureReason: { type: String, default: '' },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    receiptNumber: { type: String, required: true, unique: true },
    paidAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const Payment = mongoose.model<IPayment>('Payment', paymentSchema);
