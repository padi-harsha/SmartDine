import mongoose, { Schema, type Document } from 'mongoose';

export type OrderStatus =
  | 'Pending'
  | 'Accepted'
  | 'Preparing'
  | 'Ready'
  | 'Served'
  | 'Completed'
  | 'Rejected'
  | 'Cancelled';

export type PaymentMethod = 'razorpay' | 'counter_cash' | 'counter_upi';
export type PaymentState = 'pending' | 'paid' | 'failed' | 'refunded';

export interface IOrderItemAddOn {
  name: string;
  price: number;
}

export interface IOrderItemCustomization {
  groupName: string;
  optionName: string;
  priceDelta: number;
}

export interface IOrderItem {
  menuItemId: mongoose.Types.ObjectId;
  name: string;
  imageUrl: string;
  quantity: number;
  unitPrice: number;
  addOns: IOrderItemAddOn[];
  customizations: IOrderItemCustomization[];
  addOnTotal: number;
  lineTotal: number;
  specialInstructions: string;
}

export interface IOrderStatusHistory {
  status: OrderStatus;
  note: string;
  updatedBy?: mongoose.Types.ObjectId | null;
  actorRole?: string;
  timestamp: Date;
}

export interface IOrder extends Document {
  orderNumber: string;
  idempotencyKey?: string;
  tableId: mongoose.Types.ObjectId;
  tableNumber: number;
  sessionId: mongoose.Types.ObjectId;
  sessionToken: string;
  orderAccessToken: string;
  customerName: string;
  customerPhone?: string;
  items: IOrderItem[];
  subtotal: number;
  offerDiscount: number;
  appliedOfferId?: mongoose.Types.ObjectId | null;
  appliedOfferTitle?: string;
  couponCode?: string;
  couponDiscount: number;
  taxAmount: number;
  serviceCharge: number;
  totalAmount: number;
  status: OrderStatus;
  statusReason?: string;
  estimatedPrepMinutes?: number | null;
  statusHistory: IOrderStatusHistory[];
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentState;
  acceptedAt?: Date | null;
  readyAt?: Date | null;
  completedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const orderItemSchema = new Schema<IOrderItem>(
  {
    menuItemId: { type: Schema.Types.ObjectId, ref: 'MenuItem', required: true },
    name: { type: String, required: true },
    imageUrl: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1, max: 50 },
    unitPrice: { type: Number, required: true, min: 0 },
    addOns: {
      type: [
        {
          name: { type: String, required: true },
          price: { type: Number, required: true, min: 0 },
        },
      ],
      default: [],
    },
    customizations: {
      type: [
        {
          groupName: { type: String, required: true },
          optionName: { type: String, required: true },
          priceDelta: { type: Number, required: true, default: 0 },
        },
      ],
      default: [],
    },
    addOnTotal: { type: Number, required: true, min: 0, default: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
    specialInstructions: { type: String, default: '', maxlength: 300 },
  },
  { _id: false }
);

const statusHistorySchema = new Schema<IOrderStatusHistory>(
  {
    status: {
      type: String,
      enum: ['Pending', 'Accepted', 'Preparing', 'Ready', 'Served', 'Completed', 'Rejected', 'Cancelled'],
      required: true,
    },
    note: { type: String, default: '' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    actorRole: { type: String, default: 'system' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const orderSchema = new Schema<IOrder>(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    idempotencyKey: { type: String, unique: true, sparse: true },
    tableId: { type: Schema.Types.ObjectId, ref: 'Table', required: true, index: true },
    tableNumber: { type: Number, required: true, index: true },
    sessionId: { type: Schema.Types.ObjectId, ref: 'TableSession', required: true, index: true },
    sessionToken: { type: String, required: true, index: true },
    orderAccessToken: { type: String, required: true, index: true },
    customerName: { type: String, trim: true, default: 'Table Guest', maxlength: 80 },
    customerPhone: { type: String, trim: true, maxlength: 20 },
    items: {
      type: [orderItemSchema],
      required: true,
      validate: [(v: IOrderItem[]) => v.length > 0, 'Order must contain at least one item'],
    },
    subtotal: { type: Number, required: true, min: 0 },
    offerDiscount: { type: Number, required: true, min: 0, default: 0 },
    appliedOfferId: { type: Schema.Types.ObjectId, ref: 'Offer', default: null },
    appliedOfferTitle: { type: String, default: '' },
    couponCode: { type: String, trim: true, uppercase: true },
    couponDiscount: { type: Number, required: true, min: 0, default: 0 },
    taxAmount: { type: Number, required: true, min: 0, default: 0 },
    serviceCharge: { type: Number, required: true, min: 0, default: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['Pending', 'Accepted', 'Preparing', 'Ready', 'Served', 'Completed', 'Rejected', 'Cancelled'],
      default: 'Pending',
      index: true,
    },
    statusReason: { type: String, default: '', maxlength: 300 },
    estimatedPrepMinutes: { type: Number, min: 1, max: 180, default: null },
    statusHistory: { type: [statusHistorySchema], default: [] },
    paymentMethod: {
      type: String,
      enum: ['razorpay', 'counter_cash', 'counter_upi'],
      default: 'counter_cash',
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded'],
      default: 'pending',
      index: true,
    },
    acceptedAt: { type: Date, default: null },
    readyAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

orderSchema.index({ createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });

export const Order = mongoose.model<IOrder>('Order', orderSchema);
