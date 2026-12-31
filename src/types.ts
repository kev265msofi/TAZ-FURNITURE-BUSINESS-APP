import type { Timestamp } from 'firebase/firestore';

export type NavSection =
  | 'overview'
  | 'orders'
  | 'workshop'
  | 'inventory'
  | 'deliveries'
  | 'financials'
  | 'reports'
  | 'settings';

export type CurrencyCode = 'USD' | 'GBP' | 'EUR' | 'ZAR' | 'ZMW' | 'KES' | 'NGN';

export type UserRole = 'admin' | 'sales' | 'workshop' | 'delivery';

export type InventoryCategory =
  | 'timber'
  | 'upholstery'
  | 'hardware'
  | 'finishing'
  | 'finished_goods';

export type OrderCategory =
  | 'dining'
  | 'seating'
  | 'storage'
  | 'bedroom'
  | 'office'
  | 'custom';

export type PaymentStatus = 'unpaid' | 'partial' | 'paid';

export type OrderStage =
  | 'quote'
  | 'queued'
  | 'milling'
  | 'assembly'
  | 'finishing'
  | 'ready'
  | 'dispatched'
  | 'delivered'
  | 'cancelled';

export type CostLogType = 'material' | 'labour' | 'other';

export type ExpenseCategory =
  | 'rent'
  | 'utilities'
  | 'salaries'
  | 'delivery_fuel'
  | 'tooling'
  | 'marketing'
  | 'other';

export type ImageKey = '' | 'table' | 'chair' | 'sideboard';

export const PRODUCT_IMAGES: Record<Exclude<ImageKey, ''>, string> = {
  table: '/src/assets/images/taz_dining_table_1798581148082.jpg',
  chair: '/src/assets/images/taz_lounge_chair_1798581147206.jpg',
  sideboard: '/src/assets/images/taz_walnut_sideboard_1798581147427.jpg',
};

export const HERO_WORKSHOP_IMAGE = '/src/assets/images/taz_workshop_hero_1798581147892.jpg';

export const ADMIN_EMAIL = 'kelvinkumbumsofi@gmail.com';
export const DEFAULT_WORKSPACE_ID = 'taz-main';

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const MONTH_PATTERN = /^[0-9]{4}-[0-9]{2}$/;
export const DATE_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

export const STAGE_LABELS: Record<OrderStage, string> = {
  quote: 'Quote',
  queued: 'Queued',
  milling: 'Cutting & Milling',
  assembly: 'Assembly',
  finishing: 'Finishing',
  ready: 'Ready for Delivery',
  dispatched: 'Dispatched',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export const WORKSHOP_STAGES: OrderStage[] = [
  'queued',
  'milling',
  'assembly',
  'finishing',
  'ready',
];

export const ORDER_CATEGORY_LABELS: Record<OrderCategory, string> = {
  dining: 'Dining',
  seating: 'Seating',
  storage: 'Storage',
  bedroom: 'Bedroom',
  office: 'Office',
  custom: 'Custom',
};

export const INVENTORY_CATEGORY_LABELS: Record<InventoryCategory, string> = {
  timber: 'Timber & Boards',
  upholstery: 'Upholstery & Fabric',
  hardware: 'Hardware & Brass',
  finishing: 'Oils & Finishes',
  finished_goods: 'Finished Stock',
};

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  rent: 'Workshop Rent',
  utilities: 'Power & Utilities',
  salaries: 'Base Salaries',
  delivery_fuel: 'Delivery & Fuel',
  tooling: 'Tools & Maintenance',
  marketing: 'Marketing & Showroom',
  other: 'Other Overhead',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: 'Unpaid',
  partial: 'Deposit Paid',
  paid: 'Paid in Full',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  sales: 'Sales',
  workshop: 'Workshop',
  delivery: 'Delivery',
};

export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  USD: '$',
  GBP: '£',
  EUR: '€',
  ZAR: 'R',
  ZMW: 'ZK ',
  KES: 'KSh ',
  NGN: '₦',
};

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  defaultWorkspaceId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Workspace {
  id: string;
  name: string;
  ownerId: string;
  currency: CurrencyCode;
  defaultLabourRate: number;
  monthlyOverhead: number;
  seeded: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface WorkspaceMember {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  active: boolean;
  addedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  category: InventoryCategory;
  unit: string;
  stockQty: number;
  reorderLevel: number;
  unitCost: number;
  supplier: string;
  location: string;
  imageKey: ImageKey;
  ownerId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  customerName: string;
  customerContact: string;
  deliveryAddress: string;
  itemName: string;
  category: OrderCategory;
  quantity: number;
  salePrice: number;
  depositPaid: number;
  paymentStatus: PaymentStatus;
  stage: OrderStage;
  assignedCraftsman: string;
  materialCost: number;
  labourHours: number;
  labourRate: number;
  labourCost: number;
  otherDirectCost: number;
  notes: string;
  dueDate: string;
  deliveryDate: string;
  driverName: string;
  vehicle: string;
  imageKey: ImageKey;
  orderMonth: string;
  ownerId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CostLogRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  logType: CostLogType;
  description: string;
  inventoryItemId: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
  workerName: string;
  loggedDate: string;
  ownerId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ExpenseRecord {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  expenseDate: string;
  expenseMonth: string;
  vendor: string;
  notes: string;
  ownerId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const FIELD_LIMITS = {
  workspaceName: 100,
  displayName: 120,
  email: 160,
  sku: 40,
  itemName: 140,
  unit: 30,
  supplier: 120,
  location: 80,
  orderNumber: 40,
  customerName: 120,
  customerContact: 120,
  deliveryAddress: 240,
  orderItemName: 160,
  craftsman: 100,
  notes: 1000,
  driverName: 100,
  vehicle: 80,
  logDescription: 180,
  expenseTitle: 140,
  vendor: 120,
  expenseNotes: 500,
} as const;
