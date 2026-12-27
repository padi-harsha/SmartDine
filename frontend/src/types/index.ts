export type UserRole = 'admin' | 'manager' | 'kitchen' | 'waiter' | 'customer';

export type OrderStatus =
  | 'Pending'
  | 'Accepted'
  | 'Preparing'
  | 'Ready'
  | 'Served'
  | 'Completed'
  | 'Rejected'
  | 'Cancelled';

export type SpiceLevel = 'none' | 'mild' | 'medium' | 'hot' | 'extra_hot';

export interface RestaurantSettings {
  _id: string;
  restaurantName: string;
  tagline: string;
  description: string;
  address: string;
  phone: string;
  email: string;
  openingHours: string;
  currency: string;
  currencySymbol: string;
  taxRatePercent: number;
  serviceChargePercent: number;
  kitchenSoundEnabled: boolean;
  allowCashPayments: boolean;
  legalEntityName: string;
  legalNoticePendingOwnerReview: boolean;
  sampleMenuNoticeEnabled?: boolean;
  sampleMenuNoticeText?: string;
}

export interface Category {
  _id: string;
  name: string;
  slug: string;
  description: string;
  displayOrder: number;
  isActive: boolean;
}

export interface AddOnOption {
  name: string;
  price: number;
  isAvailable: boolean;
}

export interface CustomizationGroup {
  groupName: string;
  required: boolean;
  options: Array<{ name: string; priceDelta: number }>;
}

export interface MenuItem {
  _id: string;
  name: string;
  slug: string;
  categoryId: string;
  categoryName: string;
  description: string;
  price: number;
  imageUrl: string;
  imageAlt: string;
  isVeg: boolean;
  spiceLevel: SpiceLevel;
  portionSize: string;
  ingredients: string[];
  allergens: string[];
  customizationOptions: CustomizationGroup[];
  addOns: AddOnOption[];
  prepTimeMinutes: number;
  trackInventory?: boolean;
  stockCount?: number | null;
  isAvailable: boolean;
  isChefRecommended: boolean;
  isSampleData?: boolean;
  tags: string[];
  averageRating: number;
  ratingCount: number;
  orderCount: number;
}

export interface TableInfo {
  id?: string;
  _id?: string;
  tableNumber: number;
  label: string;
  zone: string;
  capacity: number;
  qrToken: string;
  isActive?: boolean;
  status?: 'available' | 'occupied' | 'reserved';
  assignedWaiterId?: string | null;
  assignedWaiterName?: string;
  qrUrl?: string;
  qrDataUrl?: string;
  activeSession?: {
    _id: string;
    sessionToken: string;
    status: string;
    startedAt: string;
  } | null;
}

export interface TableSessionInfo {
  id: string;
  sessionToken: string;
  status: 'active' | 'bill_requested' | 'closed';
  startedAt: string;
}

export interface PublicTableInfo {
  id: string;
  tableNumber: number;
  label: string;
  zone: string;
  capacity: number;
  status: 'available' | 'occupied' | 'reserved';
  isActive: boolean;
}

export interface OrderItem {
  menuItemId: string;
  name: string;
  imageUrl: string;
  quantity: number;
  unitPrice: number;
  addOns: Array<{ name: string; price: number }>;
  customizations?: Array<{ groupName: string; optionName: string; priceDelta: number }>;
  addOnTotal: number;
  lineTotal: number;
  specialInstructions: string;
}

export interface Order {
  _id: string;
  orderNumber: string;
  tableId: string;
  tableNumber: number;
  sessionId: string;
  orderAccessToken: string;
  customerName: string;
  customerPhone?: string;
  items: OrderItem[];
  subtotal: number;
  offerDiscount: number;
  appliedOfferTitle?: string;
  couponCode?: string;
  couponDiscount: number;
  taxAmount: number;
  serviceCharge: number;
  totalAmount: number;
  status: OrderStatus;
  statusReason?: string;
  estimatedPrepMinutes?: number | null;
  statusHistory: Array<{
    status: OrderStatus;
    note: string;
    actorRole?: string;
    timestamp: string;
  }>;
  paymentMethod: 'razorpay' | 'counter_cash' | 'counter_upi';
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded';
  createdAt: string;
  updatedAt: string;
}

export interface Offer {
  _id: string;
  title: string;
  description: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount?: number | null;
  startsAt: string;
  expiresAt: string;
  isActive: boolean;
}

export interface Coupon {
  _id: string;
  code: string;
  description: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount?: number | null;
  usageLimit?: number | null;
  usedCount: number;
  startsAt: string;
  expiresAt: string;
  isActive: boolean;
}

export interface Review {
  _id: string;
  orderId: string;
  menuItemId?: { _id: string; name: string; slug: string } | string | null;
  tableNumber: number;
  reviewerName: string;
  foodRating: number;
  restaurantRating: number;
  serviceRating: number;
  comment: string;
  isVerifiedOrder: boolean;
  isApproved: boolean;
  isModeratedHidden: boolean;
  createdAt: string;
}

export interface ServiceRequest {
  _id: string;
  tableId: string;
  tableNumber: number;
  type: 'waiter_call' | 'bill_request' | 'water_cutlery';
  note: string;
  status: 'open' | 'acknowledged' | 'resolved';
  createdAt: string;
}

export interface StaffUser {
  id?: string;
  _id?: string;
  name: string;
  email: string;
  role: UserRole;
  isActive?: boolean;
  lastLoginAt?: string;
}

export interface PaymentRecord {
  _id: string;
  orderId: string;
  orderNumber: string;
  method: 'razorpay' | 'counter_cash' | 'counter_upi';
  provider: 'razorpay' | 'counter';
  amount: number;
  currency: string;
  status: 'created' | 'pending' | 'paid' | 'failed' | 'refunded';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignatureVerified: boolean;
  receiptNumber: string;
  paidAt?: string;
  createdAt: string;
}

export interface AdminAnalytics {
  summary: {
    totalOrders: number;
    activeOrders: number;
    completedOrders: number;
    totalRevenue: number;
    averageOrderValue: number;
    activeTables: number;
    occupiedTables: number;
  };
  revenueSeries: Array<{ date: string; revenue: number; orders: number }>;
  statusBreakdown: Array<{ status: string; count: number }>;
  popularDishes: Array<{
    id: string;
    name: string;
    categoryName: string;
    orderCount: number;
    averageRating: number;
    price: number;
  }>;
}
