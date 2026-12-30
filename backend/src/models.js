import mongoose from 'mongoose';

const { Schema } = mongoose;

const ownerSchema = new Schema({
  name: { type: String, required: true, trim: true },
  code: { type: Number, required: true, min: 1, max: 3, unique: true },
  active: { type: Boolean, default: true }
}, { timestamps: true });

const adminSchema = new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, lowercase: true, trim: true, unique: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['super_admin'], default: 'super_admin' }
}, { timestamps: true });

const ownerAccountSchema = new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, lowercase: true, trim: true, unique: true },
  passwordHash: { type: String, required: true },
  owner: { type: Schema.Types.ObjectId, ref: 'Owner', required: true, unique: true },
  active: { type: Boolean, default: true }
}, { timestamps: true });

const tableSchema = new Schema({
  name: { type: String, required: true, trim: true },
  number: { type: String, required: true, trim: true, unique: true },
  active: { type: Boolean, default: true },
  qrIdentifier: { type: String, required: true, unique: true, index: true }
}, { timestamps: true });

const productSchema = new Schema({
  name: { type: String, required: true, trim: true },
  description: { type: String, default: '', trim: true },
  price: { type: Number, required: true, min: 0 },
  category: { type: String, required: true, trim: true },
  owner: { type: Schema.Types.ObjectId, ref: 'Owner', required: true, index: true },
  imageUrl: { type: String, default: '' },
  active: { type: Boolean, default: true }
}, { timestamps: true });

const orderItemSchema = new Schema({
  product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
  name: { type: String, required: true },
  price: { type: Number, required: true, min: 0 },
  quantity: { type: Number, required: true, min: 1 },
  owner: { type: Schema.Types.ObjectId, ref: 'Owner', required: true },
  ownerName: { type: String, required: true },
  subtotal: { type: Number, required: true, min: 0 }
}, { _id: false });

const ownerBreakdownSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: 'Owner', required: true },
  ownerName: { type: String, required: true },
  sales: { type: Number, required: true, min: 0 },
  paidAmount: { type: Number, default: 0, min: 0 },
  unpaidAmount: { type: Number, default: 0, min: 0 }
}, { _id: false });

const orderSchema = new Schema({
  tokenNumber: { type: String, required: true, unique: true, index: true },
  table: { type: Schema.Types.ObjectId, ref: 'Table', required: true, index: true },
  tableNumber: { type: String, required: true },
  items: { type: [orderItemSchema], required: true, validate: v => v.length > 0 },
  ownerBreakdown: { type: [ownerBreakdownSchema], default: [] },
  totalAmount: { type: Number, required: true, min: 0 },
  paidAmount: { type: Number, default: 0, min: 0 },
  remainingAmount: { type: Number, required: true, min: 0 },
  paymentStatus: { type: String, enum: ['paid', 'unpaid', 'partially_paid'], default: 'unpaid' },
  paymentMethod: { type: String, enum: ['cash', 'bkash', 'nagad', 'card', 'other'], default: 'cash' },
  paymentTimestamp: Date,
  status: { type: String, enum: ['pending', 'preparing', 'ready', 'delivered', 'cancelled'], default: 'pending', index: true },
  cancellationReason: { type: String, default: '' },
  customerReference: { type: String, required: true, unique: true, index: true },
  submittedBy: { type: String, default: 'customer' }
}, { timestamps: true });

const paymentSchema = new Schema({
  order: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
  amount: { type: Number, required: true, min: 0 },
  method: { type: String, enum: ['cash', 'bkash', 'nagad', 'card', 'other'], default: 'cash' },
  recordedBy: { type: String, default: 'admin' },
  note: { type: String, default: '' }
}, { timestamps: true });

const notificationSchema = new Schema({
  order: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
  type: { type: String, enum: ['preparing', 'ready', 'delivered', 'issue', 'custom', 'call_request'], required: true },
  message: { type: String, required: true },
  read: { type: Boolean, default: false }
}, { timestamps: true });

const reviewSchema = new Schema({
  url: { type: String, required: true },
  qrIdentifier: { type: String, required: true, unique: true, default: 'cafe-musafir-review' }
}, { timestamps: true });

const customerReviewSchema = new Schema({
  displayName: { type: String, trim: true, default: '', maxlength: 80 },
  rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
  comment: { type: String, trim: true, default: '', maxlength: 1000 },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' }
}, { timestamps: true });

customerReviewSchema.index({ status: 1, createdAt: -1 });

const counterSchema = new Schema({
  name: { type: String, required: true, unique: true },
  sequence: { type: Number, required: true, default: 0 }
});

export const Owner = mongoose.model('Owner', ownerSchema);
export const Admin = mongoose.model('Admin', adminSchema);
export const OwnerAccount = mongoose.model('OwnerAccount', ownerAccountSchema);
export const Table = mongoose.model('Table', tableSchema);
export const Product = mongoose.model('Product', productSchema);
export const Order = mongoose.model('Order', orderSchema);
export const Payment = mongoose.model('Payment', paymentSchema);
export const Notification = mongoose.model('Notification', notificationSchema);
export const ReviewSettings = mongoose.model('ReviewSettings', reviewSchema);
export const CustomerReview = mongoose.model('CustomerReview', customerReviewSchema);
export const Counter = mongoose.model('Counter', counterSchema);
