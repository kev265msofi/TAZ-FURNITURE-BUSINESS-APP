import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import {
  BarChart3,
  Boxes,
  FileText,
  Hammer,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Settings,
  ShoppingBag,
  Truck,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signOutUser,
} from './lib/firebase';
import {
  adjustInventoryQty,
  deleteExpense,
  deleteInventoryItem,
  deleteMember,
  deleteOrder,
  ensureUserAndWorkspace,
  logJobCostAndUpdateOrder,
  saveExpense,
  saveInventoryItem,
  saveMember,
  saveOrder,
  saveWorkspaceSettings,
  seedSampleWorkshopData,
  updateOrderFields,
  type CostLogInput,
  type ExpenseInput,
  type InventoryInput,
  type OrderInput,
} from './lib/firestoreOps';
import type {
  CostLogRecord,
  ExpenseRecord,
  InventoryItem,
  NavSection,
  OrderRecord,
  OrderStage,
  UserRole,
  Workspace,
  WorkspaceMember,
} from './types';
import { AuthScreen } from './components/AuthScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Button, SkeletonRows, TazLogoMark } from './components/ui/Primitives';
import { OverviewView } from './components/views/OverviewView';
import { OrdersView } from './components/views/OrdersView';
import { WorkshopView } from './components/views/WorkshopView';
import { InventoryView } from './components/views/InventoryView';
import { DeliveriesView } from './components/views/DeliveriesView';
import { FinancialsView } from './components/views/FinancialsView';
import { ReportsView } from './components/views/ReportsView';
import { SettingsView } from './components/views/SettingsView';

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'orders', label: 'Orders & Sales', icon: ShoppingBag },
  { id: 'workshop', label: 'Workshop', icon: Hammer },
  { id: 'inventory', label: 'Inventory', icon: Boxes },
  { id: 'deliveries', label: 'Deliveries', icon: Truck },
  { id: 'financials', label: 'Financials & P&L', icon: BarChart3 },
  { id: 'reports', label: 'Reports', icon: FileText },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const VIEW_TITLES: Record<NavSection, string> = {
  overview: 'Overview',
  orders: 'Orders & Sales',
  workshop: 'Workshop Floor',
  inventory: 'Inventory',
  deliveries: 'Delivery Schedule',
  financials: 'Financials & P&L',
  reports: 'Reports',
  settings: 'Settings',
};

function TazFurnitureApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [costLogs, setCostLogs] = useState<CostLogRecord[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [activeNav, setActiveNav] = useState<NavSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<OrderRecord | null>(null);
  const [costLogOrder, setCostLogOrder] = useState<OrderRecord | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  if (asyncError) {
    throw asyncError;
  }

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setAuthReady(true);
      if (u) {
        try {
          const wsId = await ensureUserAndWorkspace({
            uid: u.uid,
            email: u.email,
            displayName: u.displayName,
            photoURL: u.photoURL,
            emailVerified: u.emailVerified,
          });
          setWorkspaceId(wsId);
        } catch (err) {
          setAsyncError(err instanceof Error ? err : new Error(String(err)));
        }
      } else {
        setWorkspaceId(null);
        setWorkspace(null);
        setOrders([]);
        setInventory([]);
        setCostLogs([]);
        setExpenses([]);
        setMembers([]);
        setDataLoading(false);
      }
    });
    return unsub;
  }, []);

  const uid = user?.uid;

  useEffect(() => {
    if (!authReady || !uid || !workspaceId) return;
    setDataLoading(true);

    const unsubWs = onSnapshot(
      doc(db, 'workspaces', workspaceId),
      (snap) => {
        if (snap.exists()) {
          setWorkspace({ id: snap.id, ...(snap.data() as Omit<Workspace, 'id'>) });
        }
        setDataLoading(false);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, `workspaces/${workspaceId}`);
        } catch (wrapped) {
          setAsyncError(wrapped as Error);
        }
      }
    );

    const unsubOrders = onSnapshot(
      query(
        collection(db, `workspaces/${workspaceId}/orders`),
        orderBy('updatedAt', 'desc'),
        limit(120)
      ),
      (snap) => {
        setOrders(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) })));
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `workspaces/${workspaceId}/orders`);
        } catch (wrapped) {
          setAsyncError(wrapped as Error);
        }
      }
    );

    const unsubInventory = onSnapshot(
      query(
        collection(db, `workspaces/${workspaceId}/inventory`),
        orderBy('name', 'asc'),
        limit(150)
      ),
      (snap) => {
        setInventory(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InventoryItem, 'id'>) }))
        );
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `workspaces/${workspaceId}/inventory`);
        } catch (wrapped) {
          setAsyncError(wrapped as Error);
        }
      }
    );

    const unsubLogs = onSnapshot(
      query(
        collection(db, `workspaces/${workspaceId}/costLogs`),
        orderBy('loggedDate', 'desc'),
        limit(150)
      ),
      (snap) => {
        setCostLogs(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CostLogRecord, 'id'>) }))
        );
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `workspaces/${workspaceId}/costLogs`);
        } catch (wrapped) {
          setAsyncError(wrapped as Error);
        }
      }
    );

    const unsubExpenses = onSnapshot(
      query(
        collection(db, `workspaces/${workspaceId}/expenses`),
        orderBy('expenseDate', 'desc'),
        limit(150)
      ),
      (snap) => {
        setExpenses(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ExpenseRecord, 'id'>) }))
        );
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `workspaces/${workspaceId}/expenses`);
        } catch (wrapped) {
          setAsyncError(wrapped as Error);
        }
      }
    );

    const unsubMembers = onSnapshot(
      query(collection(db, `workspaces/${workspaceId}/members`), limit(50)),
      (snap) => {
        setMembers(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WorkspaceMember, 'id'>) }))
        );
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `workspaces/${workspaceId}/members`);
        } catch (wrapped) {
          setAsyncError(wrapped as Error);
        }
      }
    );

    return () => {
      unsubWs();
      unsubOrders();
      unsubInventory();
      unsubLogs();
      unsubExpenses();
      unsubMembers();
    };
  }, [authReady, uid, workspaceId]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F7F8] flex items-center justify-center">
        <div className="text-sm text-[#6B7280]">Loading Taz Furniture...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  const currency = workspace?.currency ?? 'USD';
  const defaultLabourRate = workspace?.defaultLabourRate ?? 28;
  const workspaceName = workspace?.name ?? 'Taz Furniture';

  const handleOpenNewOrder = () => {
    setEditingOrder(null);
    setActiveNav('orders');
    setOrderModalOpen(true);
  };

  const handleSaveOrder = async (input: OrderInput) => {
    if (!workspaceId) return;
    await saveOrder(workspaceId, user.uid, input);
    showToast(input.id ? 'Order updated' : 'Order created');
  };

  const handleDeleteOrder = async (orderId: string) => {
    if (!workspaceId) return;
    await deleteOrder(workspaceId, orderId);
    showToast('Order removed');
  };

  const handleAdvanceStage = async (order: OrderRecord, nextStage: OrderStage) => {
    if (!workspaceId) return;
    await updateOrderFields(workspaceId, order.id, { stage: nextStage });
    showToast(`${order.orderNumber} moved forward`);
  };

  const handleUpdateDelivery = async (orderId: string, fields: Partial<OrderRecord>) => {
    if (!workspaceId) return;
    await updateOrderFields(workspaceId, orderId, fields);
    showToast('Delivery schedule updated');
  };

  const handleSubmitCostLog = async (input: CostLogInput) => {
    if (!workspaceId) return;
    await logJobCostAndUpdateOrder(workspaceId, user.uid, input);
    showToast('Cost entry recorded');
  };

  const handleSaveInventory = async (input: InventoryInput) => {
    if (!workspaceId) return;
    await saveInventoryItem(workspaceId, user.uid, input);
    showToast(input.id ? 'Stock item updated' : 'Stock item added');
  };

  const handleAdjustQty = async (itemId: string, newQty: number) => {
    if (!workspaceId) return;
    await adjustInventoryQty(workspaceId, itemId, newQty);
  };

  const handleDeleteInventory = async (itemId: string) => {
    if (!workspaceId) return;
    await deleteInventoryItem(workspaceId, itemId);
    showToast('Stock item deleted');
  };

  const handleSaveExpense = async (input: ExpenseInput) => {
    if (!workspaceId) return;
    await saveExpense(workspaceId, user.uid, input);
    showToast('Expense recorded');
  };

  const handleDeleteExpense = async (expenseId: string) => {
    if (!workspaceId) return;
    await deleteExpense(workspaceId, expenseId);
    showToast('Expense deleted');
  };

  const handleSaveSettings = async (
    updates: Pick<Workspace, 'name' | 'currency' | 'defaultLabourRate' | 'monthlyOverhead'>
  ) => {
    if (!workspaceId) return;
    await saveWorkspaceSettings(workspaceId, updates);
    showToast('Workspace settings saved');
  };

  const handleSaveMember = async (
    member: { uid: string; email: string; displayName: string; role: UserRole; active: boolean },
    isUpdate: boolean
  ) => {
    if (!workspaceId) return;
    await saveMember(workspaceId, user.uid, member, isUpdate);
    showToast('Team access updated');
  };

  const handleDeleteMember = async (memberUid: string) => {
    if (!workspaceId) return;
    await deleteMember(workspaceId, memberUid);
    showToast('Member removed');
  };

  const handleSeedSample = async () => {
    if (!workspaceId || workspace?.seeded) return;
    setSeeding(true);
    try {
      await seedSampleWorkshopData(workspaceId, user.uid, workspace?.seeded ?? false);
      showToast('Sample workshop data loaded');
    } catch (err) {
      setAsyncError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setSeeding(false);
    }
  };

  const handleOpenCostLog = (order: OrderRecord) => {
    setCostLogOrder(order);
    setActiveNav('workshop');
  };

  const sidebarContent = (
    <div className="h-full flex flex-col bg-white border-r border-[#E5E7EB]">
      <div className="h-16 px-5 flex items-center justify-between border-b border-[#E5E7EB] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <TazLogoMark className="w-6 h-6 text-[#1E3A34] shrink-0" />
          <span className="font-display text-base font-semibold text-[#111827] truncate">
            {workspaceName}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1.5 text-[#6B7280] hover:text-[#111827]"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveNav(item.id);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#EFF5F3] text-[#1E3A34] font-medium'
                  : 'text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#E5E7EB] shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-medium text-[#111827] truncate">
              {user.displayName || 'Team Member'}
            </div>
            <div className="text-[11px] text-[#6B7280] truncate">{user.email}</div>
          </div>
          <button
            type="button"
            onClick={() => void signOutUser()}
            title="Sign out"
            className="p-1.5 text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] rounded-md cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F7F8] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] h-full z-10">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#E5E7EB] px-4 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-1.5 text-[#4B5563] hover:text-[#111827] rounded-md hover:bg-[#F3F4F6]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-lg font-semibold text-[#111827] truncate">
              {VIEW_TITLES[activeNav]}
            </h1>
          </div>

          <Button variant="primary" size="sm" onClick={handleOpenNewOrder}>
            <Plus className="w-3.5 h-3.5" />
            New Order
          </Button>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">
          {dataLoading ? (
            <div className="bg-white border border-[#E5E7EB] rounded-lg overflow-hidden">
              <SkeletonRows rows={6} />
            </div>
          ) : (
            <>
              {activeNav === 'overview' && (
                <OverviewView
                  currency={currency}
                  orders={orders}
                  inventory={inventory}
                  expenses={expenses}
                  seeded={workspace?.seeded ?? false}
                  seeding={seeding}
                  onSeedSampleData={handleSeedSample}
                  onNavigate={setActiveNav}
                  onNewOrder={handleOpenNewOrder}
                />
              )}
              {activeNav === 'orders' && (
                <OrdersView
                  currency={currency}
                  defaultLabourRate={defaultLabourRate}
                  orders={orders}
                  modalOpen={orderModalOpen}
                  editingOrder={editingOrder}
                  onOpenNew={() => {
                    setEditingOrder(null);
                    setOrderModalOpen(true);
                  }}
                  onOpenEdit={(o) => {
                    setEditingOrder(o);
                    setOrderModalOpen(true);
                  }}
                  onCloseModal={() => setOrderModalOpen(false)}
                  onSaveOrder={handleSaveOrder}
                  onDeleteOrder={handleDeleteOrder}
                  onOpenCostLog={handleOpenCostLog}
                />
              )}
              {activeNav === 'workshop' && (
                <WorkshopView
                  currency={currency}
                  defaultLabourRate={defaultLabourRate}
                  orders={orders}
                  inventory={inventory}
                  costLogs={costLogs}
                  costLogOrder={costLogOrder}
                  onOpenCostLog={(o) => setCostLogOrder(o)}
                  onCloseCostLog={() => setCostLogOrder(null)}
                  onAdvanceStage={handleAdvanceStage}
                  onSubmitCostLog={handleSubmitCostLog}
                />
              )}
              {activeNav === 'inventory' && (
                <InventoryView
                  currency={currency}
                  inventory={inventory}
                  onSaveItem={handleSaveInventory}
                  onAdjustQty={handleAdjustQty}
                  onDeleteItem={handleDeleteInventory}
                />
              )}
              {activeNav === 'deliveries' && (
                <DeliveriesView orders={orders} onUpdateDelivery={handleUpdateDelivery} />
              )}
              {activeNav === 'financials' && (
                <FinancialsView
                  currency={currency}
                  orders={orders}
                  expenses={expenses}
                  onSaveExpense={handleSaveExpense}
                  onDeleteExpense={handleDeleteExpense}
                />
              )}
              {activeNav === 'reports' && (
                <ReportsView
                  workspaceName={workspaceName}
                  currency={currency}
                  orders={orders}
                  inventory={inventory}
                  costLogs={costLogs}
                  expenses={expenses}
                />
              )}
              {activeNav === 'settings' && workspace && (
                <SettingsView
                  workspace={workspace}
                  members={members}
                  seeding={seeding}
                  onSaveSettings={handleSaveSettings}
                  onSeedSampleData={handleSeedSample}
                  onSaveMember={handleSaveMember}
                  onDeleteMember={handleDeleteMember}
                />
              )}
            </>
          )}
        </main>
      </div>

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 bg-[#111827] text-white text-xs font-medium px-4 py-2.5 rounded-md shadow-md no-print"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <TazFurnitureApp />
    </ErrorBoundary>
  );
}
