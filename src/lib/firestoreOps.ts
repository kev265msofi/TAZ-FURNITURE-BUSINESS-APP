import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { addMonths, format, subMonths } from 'date-fns';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  ADMIN_EMAIL,
  DEFAULT_WORKSPACE_ID,
  FIELD_LIMITS,
  type CostLogType,
  type CurrencyCode,
  type ExpenseCategory,
  type ImageKey,
  type InventoryCategory,
  type InventoryItem,
  type OrderCategory,
  type OrderRecord,
  type OrderStage,
  type PaymentStatus,
  type UserRole,
  type Workspace,
} from '../types';

function clampStr(val: string | undefined | null, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

function safeNonNeg(val: number | undefined | null, max = 100000000): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, max);
}

function safePos(val: number | undefined | null, fallback = 1, max = 100000000): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(n, max);
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export async function ensureUserAndWorkspace(user: {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
}): Promise<string> {
  const isAdmin =
    user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();
  const targetWorkspaceId = isAdmin ? DEFAULT_WORKSPACE_ID : `ws-${user.uid.slice(0, 24)}`;

  const userRef = doc(db, 'users', user.uid);
  let resolvedWorkspaceId = targetWorkspaceId;

  try {
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        email: clampStr(user.email || `${user.uid}@local.invalid`, FIELD_LIMITS.email),
        displayName: clampStr(user.displayName || 'Taz Team Member', FIELD_LIMITS.displayName),
        photoURL: clampStr(user.photoURL || '', 500),
        defaultWorkspaceId: resolvedWorkspaceId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const data = userSnap.data();
      if (typeof data.defaultWorkspaceId === 'string' && data.defaultWorkspaceId) {
        resolvedWorkspaceId = data.defaultWorkspaceId;
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
  }

  const wsRef = doc(db, 'workspaces', resolvedWorkspaceId);
  try {
    const wsSnap = await getDoc(wsRef);
    if (!wsSnap.exists()) {
      await setDoc(wsRef, {
        name: 'Taz Furniture',
        ownerId: user.uid,
        currency: 'USD' as CurrencyCode,
        defaultLabourRate: 28,
        monthlyOverhead: 4800,
        seeded: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `workspaces/${resolvedWorkspaceId}`);
  }

  return resolvedWorkspaceId;
}

export interface OrderInput {
  id?: string;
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
  otherDirectCost: number;
  notes: string;
  dueDate: string;
  deliveryDate: string;
  driverName: string;
  vehicle: string;
  imageKey: ImageKey;
  orderMonth: string;
}

export async function saveOrder(
  workspaceId: string,
  ownerId: string,
  input: OrderInput
): Promise<string> {
  const id = input.id || generateId('ord');
  const path = `workspaces/${workspaceId}/orders/${id}`;
  const labourHours = safeNonNeg(input.labourHours, 100000);
  const labourRate = safeNonNeg(input.labourRate, 100000);
  const labourCost = Number((labourHours * labourRate).toFixed(2));
  const payload = {
    orderNumber: clampStr(input.orderNumber || `TZ-${Date.now().toString().slice(-4)}`, FIELD_LIMITS.orderNumber),
    customerName: clampStr(input.customerName, FIELD_LIMITS.customerName),
    customerContact: clampStr(input.customerContact, FIELD_LIMITS.customerContact),
    deliveryAddress: clampStr(input.deliveryAddress, FIELD_LIMITS.deliveryAddress),
    itemName: clampStr(input.itemName, FIELD_LIMITS.orderItemName),
    category: input.category,
    quantity: safePos(input.quantity, 1, 100000),
    salePrice: safeNonNeg(input.salePrice),
    depositPaid: safeNonNeg(input.depositPaid),
    paymentStatus: input.paymentStatus,
    stage: input.stage,
    assignedCraftsman: clampStr(input.assignedCraftsman, FIELD_LIMITS.craftsman),
    materialCost: safeNonNeg(input.materialCost),
    labourHours,
    labourRate,
    labourCost,
    otherDirectCost: safeNonNeg(input.otherDirectCost),
    notes: clampStr(input.notes, FIELD_LIMITS.notes),
    dueDate: clampStr(input.dueDate, 20),
    deliveryDate: clampStr(input.deliveryDate, 20),
    driverName: clampStr(input.driverName, FIELD_LIMITS.driverName),
    vehicle: clampStr(input.vehicle, FIELD_LIMITS.vehicle),
    imageKey: input.imageKey,
    orderMonth: /^\d{4}-\d{2}$/.test(input.orderMonth)
      ? input.orderMonth
      : format(new Date(), 'yyyy-MM'),
    updatedAt: serverTimestamp(),
  };

  try {
    if (input.id) {
      await updateDoc(doc(db, path), payload);
    } else {
      await setDoc(doc(db, path), {
        ...payload,
        ownerId,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, input.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function updateOrderFields(
  workspaceId: string,
  orderId: string,
  fields: Partial<OrderRecord>
): Promise<void> {
  const path = `workspaces/${workspaceId}/orders/${orderId}`;
  try {
    await updateDoc(doc(db, path), {
      ...fields,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteOrder(workspaceId: string, orderId: string): Promise<void> {
  const path = `workspaces/${workspaceId}/orders/${orderId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export interface CostLogInput {
  order: OrderRecord;
  logType: CostLogType;
  description: string;
  inventoryItem?: InventoryItem;
  quantity: number;
  unitCost: number;
  workerName: string;
  loggedDate: string;
  deductInventory: boolean;
}

export async function logJobCostAndUpdateOrder(
  workspaceId: string,
  ownerId: string,
  input: CostLogInput
): Promise<void> {
  const logId = generateId('log');
  const logRef = doc(db, `workspaces/${workspaceId}/costLogs/${logId}`);
  const orderRef = doc(db, `workspaces/${workspaceId}/orders/${input.order.id}`);

  const qty = safePos(input.quantity, 1, 1000000);
  const unitCost = safeNonNeg(input.unitCost, 10000000);
  const totalCost = Number((qty * unitCost).toFixed(2));

  const batch = writeBatch(db);
  batch.set(logRef, {
    orderId: input.order.id,
    orderNumber: input.order.orderNumber,
    logType: input.logType,
    description: clampStr(input.description, FIELD_LIMITS.logDescription),
    inventoryItemId: input.inventoryItem?.id ?? '',
    quantity: qty,
    unitCost,
    totalCost,
    workerName: clampStr(input.workerName, FIELD_LIMITS.craftsman),
    loggedDate: /^\d{4}-\d{2}-\d{2}$/.test(input.loggedDate)
      ? input.loggedDate
      : format(new Date(), 'yyyy-MM-dd'),
    ownerId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (input.logType === 'material') {
    batch.update(orderRef, {
      materialCost: Number(((input.order.materialCost || 0) + totalCost).toFixed(2)),
      updatedAt: serverTimestamp(),
    });
  } else if (input.logType === 'labour') {
    const newHours = Number(((input.order.labourHours || 0) + qty).toFixed(2));
    const newCost = Number(((input.order.labourCost || 0) + totalCost).toFixed(2));
    batch.update(orderRef, {
      labourHours: newHours,
      labourRate: unitCost > 0 ? unitCost : input.order.labourRate,
      labourCost: newCost,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(orderRef, {
      otherDirectCost: Number(((input.order.otherDirectCost || 0) + totalCost).toFixed(2)),
      updatedAt: serverTimestamp(),
    });
  }

  if (input.deductInventory && input.inventoryItem && input.logType === 'material') {
    const invRef = doc(db, `workspaces/${workspaceId}/inventory/${input.inventoryItem.id}`);
    const nextQty = Math.max(0, Number(((input.inventoryItem.stockQty || 0) - qty).toFixed(2)));
    batch.update(invRef, {
      stockQty: nextQty,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `workspaces/${workspaceId}/costLogs/${logId}`);
  }
}

export interface InventoryInput {
  id?: string;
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
}

export async function saveInventoryItem(
  workspaceId: string,
  ownerId: string,
  input: InventoryInput
): Promise<string> {
  const id = input.id || generateId('inv');
  const path = `workspaces/${workspaceId}/inventory/${id}`;
  const payload = {
    sku: clampStr(input.sku || `SKU-${Date.now().toString().slice(-4)}`, FIELD_LIMITS.sku),
    name: clampStr(input.name, FIELD_LIMITS.itemName),
    category: input.category,
    unit: clampStr(input.unit || 'pcs', FIELD_LIMITS.unit),
    stockQty: safeNonNeg(input.stockQty, 10000000),
    reorderLevel: safeNonNeg(input.reorderLevel, 10000000),
    unitCost: safeNonNeg(input.unitCost, 10000000),
    supplier: clampStr(input.supplier, FIELD_LIMITS.supplier),
    location: clampStr(input.location, FIELD_LIMITS.location),
    imageKey: input.imageKey,
    updatedAt: serverTimestamp(),
  };

  try {
    if (input.id) {
      await updateDoc(doc(db, path), payload);
    } else {
      await setDoc(doc(db, path), {
        ...payload,
        ownerId,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, input.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function adjustInventoryQty(
  workspaceId: string,
  itemId: string,
  newQty: number
): Promise<void> {
  const path = `workspaces/${workspaceId}/inventory/${itemId}`;
  try {
    await updateDoc(doc(db, path), {
      stockQty: safeNonNeg(newQty, 10000000),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteInventoryItem(workspaceId: string, itemId: string): Promise<void> {
  const path = `workspaces/${workspaceId}/inventory/${itemId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export interface ExpenseInput {
  id?: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  expenseDate: string;
  vendor: string;
  notes: string;
}

export async function saveExpense(
  workspaceId: string,
  ownerId: string,
  input: ExpenseInput
): Promise<string> {
  const id = input.id || generateId('exp');
  const path = `workspaces/${workspaceId}/expenses/${id}`;
  const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(input.expenseDate)
    ? input.expenseDate
    : format(new Date(), 'yyyy-MM-dd');
  const payload = {
    title: clampStr(input.title, FIELD_LIMITS.expenseTitle),
    category: input.category,
    amount: safePos(input.amount, 1, 100000000),
    expenseDate: dateStr,
    expenseMonth: dateStr.slice(0, 7),
    vendor: clampStr(input.vendor, FIELD_LIMITS.vendor),
    notes: clampStr(input.notes, FIELD_LIMITS.expenseNotes),
    updatedAt: serverTimestamp(),
  };

  try {
    if (input.id) {
      await updateDoc(doc(db, path), payload);
    } else {
      await setDoc(doc(db, path), {
        ...payload,
        ownerId,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, input.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteExpense(workspaceId: string, expenseId: string): Promise<void> {
  const path = `workspaces/${workspaceId}/expenses/${expenseId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveWorkspaceSettings(
  workspaceId: string,
  updates: Pick<Workspace, 'name' | 'currency' | 'defaultLabourRate' | 'monthlyOverhead'>
): Promise<void> {
  const path = `workspaces/${workspaceId}`;
  try {
    await updateDoc(doc(db, path), {
      name: clampStr(updates.name, FIELD_LIMITS.workspaceName) || 'Taz Furniture',
      currency: updates.currency,
      defaultLabourRate: safeNonNeg(updates.defaultLabourRate, 100000),
      monthlyOverhead: safeNonNeg(updates.monthlyOverhead, 100000000),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveMember(
  workspaceId: string,
  addedBy: string,
  member: { uid: string; email: string; displayName: string; role: UserRole; active: boolean },
  isUpdate: boolean
): Promise<void> {
  const cleanUid = member.uid.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  const path = `workspaces/${workspaceId}/members/${cleanUid}`;
  try {
    if (isUpdate) {
      await updateDoc(doc(db, path), {
        displayName: clampStr(member.displayName, FIELD_LIMITS.displayName),
        email: clampStr(member.email, FIELD_LIMITS.email),
        role: member.role,
        active: member.active,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, path), {
        uid: cleanUid,
        email: clampStr(member.email, FIELD_LIMITS.email),
        displayName: clampStr(member.displayName, FIELD_LIMITS.displayName),
        role: member.role,
        active: member.active,
        addedBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteMember(workspaceId: string, memberUid: string): Promise<void> {
  const path = `workspaces/${workspaceId}/members/${memberUid}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function seedSampleWorkshopData(
  workspaceId: string,
  ownerId: string,
  alreadySeeded: boolean
): Promise<void> {
  if (alreadySeeded) return;
  const now = new Date();
  const m0 = format(now, 'yyyy-MM');
  const m1 = format(subMonths(now, 1), 'yyyy-MM');
  const m2 = format(subMonths(now, 2), 'yyyy-MM');
  const d0 = format(now, 'yyyy-MM-dd');
  const dPlus3 = format(addMonths(now, 0).setDate(Math.min(28, now.getDate() + 3)), 'yyyy-MM-dd');
  const dPlus6 = format(addMonths(now, 0).setDate(Math.min(28, now.getDate() + 6)), 'yyyy-MM-dd');

  const batch = writeBatch(db);

  const inventorySamples = [
    {
      id: 'inv-walnut-slab',
      sku: 'TM-WAL-01',
      name: 'American Walnut Kiln-Dried Boards (50mm)',
      category: 'timber' as InventoryCategory,
      unit: 'bd ft',
      stockQty: 48,
      reorderLevel: 60,
      unitCost: 11.5,
      supplier: 'Highland Hardwoods',
      location: 'Rack A1',
      imageKey: '' as ImageKey,
    },
    {
      id: 'inv-white-oak',
      sku: 'TM-OAK-02',
      name: 'Quarter-Sawn White Oak Planks',
      category: 'timber' as InventoryCategory,
      unit: 'bd ft',
      stockQty: 145,
      reorderLevel: 50,
      unitCost: 8.2,
      supplier: 'Highland Hardwoods',
      location: 'Rack A3',
      imageKey: '' as ImageKey,
    },
    {
      id: 'inv-spruce-boucle',
      sku: 'UP-SPR-04',
      name: 'Forest Spruce Wool Bouclé Fabric',
      category: 'upholstery' as InventoryCategory,
      unit: 'm',
      stockQty: 14,
      reorderLevel: 20,
      unitCost: 42,
      supplier: 'Nordic Weave Studio',
      location: 'Shelf B2',
      imageKey: '' as ImageKey,
    },
    {
      id: 'inv-brass-keys',
      sku: 'HW-BRS-09',
      name: 'Machined Brass Butterfly Keys & Pulls',
      category: 'hardware' as InventoryCategory,
      unit: 'set',
      stockQty: 36,
      reorderLevel: 15,
      unitCost: 18.5,
      supplier: 'Foundry Hardware Co.',
      location: 'Bin C4',
      imageKey: '' as ImageKey,
    },
    {
      id: 'inv-hardwax-oil',
      sku: 'FN-OIL-03',
      name: 'Matte Hardwax Timber Oil (2.5L)',
      category: 'finishing' as InventoryCategory,
      unit: 'tin',
      stockQty: 6,
      reorderLevel: 8,
      unitCost: 68,
      supplier: 'Atelier Finishes',
      location: 'Cabinet D1',
      imageKey: '' as ImageKey,
    },
    {
      id: 'inv-fg-sideboard',
      sku: 'FG-SBD-101',
      name: 'Fluted Smoked Oak Sideboard (180cm)',
      category: 'finished_goods' as InventoryCategory,
      unit: 'unit',
      stockQty: 2,
      reorderLevel: 1,
      unitCost: 1120,
      supplier: 'Taz Workshop',
      location: 'Showroom Bay 2',
      imageKey: 'sideboard' as ImageKey,
    },
  ];

  for (const item of inventorySamples) {
    const { id, ...rest } = item;
    batch.set(doc(collection(db, `workspaces/${workspaceId}/inventory`), id), {
      ...rest,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const orderSamples = [
    {
      id: 'ord-tz-1041',
      orderNumber: 'TZ-1041',
      customerName: 'Elena & Marcus Reid',
      customerContact: '+1 (555) 204-8812',
      deliveryAddress: '412 Cedar Ridge Rd, Apt 3B',
      itemName: '8-Seater Solid Walnut Dining Table',
      category: 'dining' as OrderCategory,
      quantity: 1,
      salePrice: 4650,
      depositPaid: 2325,
      paymentStatus: 'partial' as PaymentStatus,
      stage: 'finishing' as OrderStage,
      assignedCraftsman: 'Samuel Phiri',
      materialCost: 1180,
      labourHours: 24,
      labourRate: 28,
      labourCost: 672,
      otherDirectCost: 95,
      notes: 'Butterfly brass inlay requested along center bookmatch seam.',
      dueDate: dPlus3,
      deliveryDate: dPlus6,
      driverName: 'Daniel Banda',
      vehicle: 'Isuzu NPR Box Van',
      imageKey: 'table' as ImageKey,
      orderMonth: m0,
    },
    {
      id: 'ord-tz-1042',
      orderNumber: 'TZ-1042',
      customerName: 'Kestrel Architects',
      customerContact: 'studio@kestrelarch.co',
      deliveryAddress: '88 Market Square, Suite 400',
      itemName: 'Oak & Spruce Bouclé Lounge Chairs (Pair)',
      category: 'seating' as OrderCategory,
      quantity: 2,
      salePrice: 3180,
      depositPaid: 3180,
      paymentStatus: 'paid' as PaymentStatus,
      stage: 'ready' as OrderStage,
      assignedCraftsman: 'Grace Mwamba',
      materialCost: 840,
      labourHours: 18,
      labourRate: 28,
      labourCost: 504,
      otherDirectCost: 60,
      notes: 'White-glove delivery to reception lobby before 11am.',
      dueDate: d0,
      deliveryDate: dPlus3,
      driverName: 'Daniel Banda',
      vehicle: 'Isuzu NPR Box Van',
      imageKey: 'chair' as ImageKey,
      orderMonth: m0,
    },
    {
      id: 'ord-tz-1043',
      orderNumber: 'TZ-1043',
      customerName: 'Hannah Osei',
      customerContact: '+1 (555) 782-1940',
      deliveryAddress: '19 Willowbrook Lane',
      itemName: 'Fluted Smoked Oak Sideboard (210cm)',
      category: 'storage' as OrderCategory,
      quantity: 1,
      salePrice: 3450,
      depositPaid: 1700,
      paymentStatus: 'partial' as PaymentStatus,
      stage: 'assembly' as OrderStage,
      assignedCraftsman: 'Peter Tembo',
      materialCost: 920,
      labourHours: 20,
      labourRate: 28,
      labourCost: 560,
      otherDirectCost: 75,
      notes: 'Concealed cable grommet in center bay.',
      dueDate: dPlus6,
      deliveryDate: '',
      driverName: '',
      vehicle: '',
      imageKey: 'sideboard' as ImageKey,
      orderMonth: m0,
    },
    {
      id: 'ord-tz-1044',
      orderNumber: 'TZ-1044',
      customerName: 'David & Nora Patel',
      customerContact: '+1 (555) 441-9033',
      deliveryAddress: '704 Alder Court',
      itemName: 'Custom Executive Desk in White Oak',
      category: 'office' as OrderCategory,
      quantity: 1,
      salePrice: 2680,
      depositPaid: 0,
      paymentStatus: 'unpaid' as PaymentStatus,
      stage: 'milling' as OrderStage,
      assignedCraftsman: 'Samuel Phiri',
      materialCost: 610,
      labourHours: 11,
      labourRate: 28,
      labourCost: 308,
      otherDirectCost: 40,
      notes: 'Soft-close walnut drawer tray on right side.',
      dueDate: dPlus6,
      deliveryDate: '',
      driverName: '',
      vehicle: '',
      imageKey: '' as ImageKey,
      orderMonth: m0,
    },
    {
      id: 'ord-tz-1045',
      orderNumber: 'TZ-1045',
      customerName: 'Harborview Bistro',
      customerContact: 'ops@harborviewbistro.com',
      deliveryAddress: '12 Wharf Promenade',
      itemName: 'Solid Walnut Cafe Table Set (x4)',
      category: 'dining' as OrderCategory,
      quantity: 4,
      salePrice: 5400,
      depositPaid: 2700,
      paymentStatus: 'partial' as PaymentStatus,
      stage: 'dispatched' as OrderStage,
      assignedCraftsman: 'Peter Tembo',
      materialCost: 1580,
      labourHours: 29,
      labourRate: 28,
      labourCost: 812,
      otherDirectCost: 140,
      notes: 'Commercial satin conversion varnish applied.',
      dueDate: d0,
      deliveryDate: d0,
      driverName: 'Joseph Lungu',
      vehicle: 'Sprinter Flatbed',
      imageKey: 'table' as ImageKey,
      orderMonth: m0,
    },
    {
      id: 'ord-tz-1038',
      orderNumber: 'TZ-1038',
      customerName: 'Claire Thornton',
      customerContact: '+1 (555) 619-2804',
      deliveryAddress: '205 Birch Terrace',
      itemName: 'Sculpted Walnut Dining Table',
      category: 'dining' as OrderCategory,
      quantity: 1,
      salePrice: 4400,
      depositPaid: 4400,
      paymentStatus: 'paid' as PaymentStatus,
      stage: 'delivered' as OrderStage,
      assignedCraftsman: 'Samuel Phiri',
      materialCost: 1090,
      labourHours: 22,
      labourRate: 28,
      labourCost: 616,
      otherDirectCost: 80,
      notes: 'Delivered and signed off by client.',
      dueDate: `${m1}-18`,
      deliveryDate: `${m1}-20`,
      driverName: 'Daniel Banda',
      vehicle: 'Isuzu NPR Box Van',
      imageKey: 'table' as ImageKey,
      orderMonth: m1,
    },
    {
      id: 'ord-tz-1035',
      orderNumber: 'TZ-1035',
      customerName: 'Northside Gallery',
      customerContact: 'curator@northside.org',
      deliveryAddress: '310 Elm Avenue',
      itemName: 'Gallery Sideboards & Reading Chairs',
      category: 'storage' as OrderCategory,
      quantity: 2,
      salePrice: 6850,
      depositPaid: 6850,
      paymentStatus: 'paid' as PaymentStatus,
      stage: 'delivered' as OrderStage,
      assignedCraftsman: 'Grace Mwamba',
      materialCost: 1920,
      labourHours: 36,
      labourRate: 28,
      labourCost: 1008,
      otherDirectCost: 165,
      notes: 'Installed on ground floor gallery wing.',
      dueDate: `${m1}-08`,
      deliveryDate: `${m1}-10`,
      driverName: 'Joseph Lungu',
      vehicle: 'Sprinter Flatbed',
      imageKey: 'sideboard' as ImageKey,
      orderMonth: m1,
    },
    {
      id: 'ord-tz-1029',
      orderNumber: 'TZ-1029',
      customerName: 'Oakmont Boutique Hotel',
      customerContact: 'purchasing@oakmonthotel.com',
      deliveryAddress: '55 Summit Drive',
      itemName: 'Lounge Armchairs (Batch of 4)',
      category: 'seating' as OrderCategory,
      quantity: 4,
      salePrice: 5900,
      depositPaid: 5900,
      paymentStatus: 'paid' as PaymentStatus,
      stage: 'delivered' as OrderStage,
      assignedCraftsman: 'Grace Mwamba',
      materialCost: 1640,
      labourHours: 32,
      labourRate: 28,
      labourCost: 896,
      otherDirectCost: 130,
      notes: 'Delivered to lobby lounge.',
      dueDate: `${m2}-21`,
      deliveryDate: `${m2}-23`,
      driverName: 'Daniel Banda',
      vehicle: 'Isuzu NPR Box Van',
      imageKey: 'chair' as ImageKey,
      orderMonth: m2,
    },
    {
      id: 'ord-tz-1046',
      orderNumber: 'TZ-1046',
      customerName: 'Owen & Priya Brooks',
      customerContact: '+1 (555) 318-9941',
      deliveryAddress: '92 Maplewood Terrace',
      itemName: 'King Platform Bed in Smoked Oak',
      category: 'bedroom' as OrderCategory,
      quantity: 1,
      salePrice: 3900,
      depositPaid: 0,
      paymentStatus: 'unpaid' as PaymentStatus,
      stage: 'quote' as OrderStage,
      assignedCraftsman: '',
      materialCost: 980,
      labourHours: 22,
      labourRate: 28,
      labourCost: 616,
      otherDirectCost: 70,
      notes: 'Awaiting headboard fabric sample approval.',
      dueDate: '',
      deliveryDate: '',
      driverName: '',
      vehicle: '',
      imageKey: '' as ImageKey,
      orderMonth: m0,
    },
  ];

  for (const ord of orderSamples) {
    const { id, ...rest } = ord;
    batch.set(doc(collection(db, `workspaces/${workspaceId}/orders`), id), {
      ...rest,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const expenseSamples = [
    {
      id: 'exp-rent-m0',
      title: 'Workshop & Showroom Lease',
      category: 'rent' as ExpenseCategory,
      amount: 2400,
      expenseDate: `${m0}-01`,
      expenseMonth: m0,
      vendor: 'Industrial Park Properties',
      notes: 'Monthly lease for production bay & showroom',
    },
    {
      id: 'exp-power-m0',
      title: 'Three-Phase Electricity & Dust Extraction',
      category: 'utilities' as ExpenseCategory,
      amount: 480,
      expenseDate: `${m0}-06`,
      expenseMonth: m0,
      vendor: 'Metro Power Grid',
      notes: 'Kiln & CNC power usage',
    },
    {
      id: 'exp-fuel-m0',
      title: 'Delivery Fleet Diesel & Straps',
      category: 'delivery_fuel' as ExpenseCategory,
      amount: 340,
      expenseDate: `${m0}-10`,
      expenseMonth: m0,
      vendor: 'FleetFuel Express',
      notes: 'Box van & flatbed routes',
    },
    {
      id: 'exp-rent-m1',
      title: 'Workshop & Showroom Lease',
      category: 'rent' as ExpenseCategory,
      amount: 2400,
      expenseDate: `${m1}-01`,
      expenseMonth: m1,
      vendor: 'Industrial Park Properties',
      notes: 'Prior month lease',
    },
    {
      id: 'exp-tooling-m1',
      title: 'Planer Blades & Festool Abrasives',
      category: 'tooling' as ExpenseCategory,
      amount: 620,
      expenseDate: `${m1}-14`,
      expenseMonth: m1,
      vendor: 'ProJoinery Supply',
      notes: 'Quarterly consumables restock',
    },
    {
      id: 'exp-rent-m2',
      title: 'Workshop & Showroom Lease',
      category: 'rent' as ExpenseCategory,
      amount: 2400,
      expenseDate: `${m2}-01`,
      expenseMonth: m2,
      vendor: 'Industrial Park Properties',
      notes: 'Two months ago lease',
    },
  ];

  for (const exp of expenseSamples) {
    const { id, ...rest } = exp;
    batch.set(doc(collection(db, `workspaces/${workspaceId}/expenses`), id), {
      ...rest,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  batch.update(doc(db, `workspaces/${workspaceId}`), {
    seeded: true,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `workspaces/${workspaceId}`);
  }
}
