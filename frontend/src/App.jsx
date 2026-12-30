import { useEffect, useMemo, useRef, useState } from 'react';
import { BrowserRouter, Link, NavLink, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import {
  BarChart3, Bell, Check, ChevronRight, ClipboardList, Download, ExternalLink, FileDown,
  LayoutDashboard, LogOut, Menu as MenuIcon, Minus, Plus, QrCode, Search,
  RefreshCw, ShoppingBag, Star, Table2, Trash2, UtensilsCrossed, WalletCards, X
} from 'lucide-react';
import { io } from 'socket.io-client';
import api from './api';
import './App.css';

const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin;

function formatMoney(value) {
  return `৳${Number(value || 0).toLocaleString('en-BD')}`;
}

function ReviewStars({ rating }) {
  return (
    <div className="review-stars" aria-label={`${rating} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, index) => (
        <Star key={index} size={16} fill={index < rating ? 'currentColor' : 'none'} />
      ))}
    </div>
  );
}

async function downloadPng(endpoint, filename) {
  try {
    const { data } = await api.get(endpoint, { responseType: 'blob' });
    const objectUrl = URL.createObjectURL(data);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  } catch (error) {
    const status = error.response?.status;
    window.alert(status ? `PNG download failed (HTTP ${status}).` : 'PNG download failed. Check your connection and try again.');
  }
}

function pdfText(value) {
  return String(value ?? '').normalize('NFKD').replace(/[^\x20-\x7E]/g, '?').replaceAll('\\', '\\\\').replaceAll('(', '\\(').replaceAll(')', '\\)');
}

function downloadOwnerReportPdf(report) {
  const money = (value) => `BDT ${Number(value || 0).toFixed(2)}`;
  const lines = [
    'CAFE MUSAFIR | OWNER SALES REPORT',
    `Owner: ${report.owner.name} (code ${report.owner.code})`,
    `Period: ${new Date(report.from).toLocaleDateString('en-GB')} - ${new Date(report.to).toLocaleDateString('en-GB')}`,
    '',
    `Orders: ${report.summary.orders}    Sales: ${money(report.summary.sales)}`,
    `Collected: ${money(report.summary.paid)}    Outstanding: ${money(report.summary.unpaid)}`,
    '',
    'DAILY TOTALS',
    'DATE       ORDERS   SALES          COLLECTED      OUTSTANDING',
    ...report.daily.map((row) => `${row.date}   ${String(row.orders).padEnd(6)} ${money(row.sales).padEnd(14)} ${money(row.paid).padEnd(14)} ${money(row.unpaid)}`),
    '',
    'SALE RECORDS',
    'DATE       TOKEN       TABLE   STATUS       SALES          COLLECTED',
    '---------------------------------------------------------------------',
    ...report.orders.map((order) => {
      const date = new Date(order.createdAt).toLocaleDateString('en-CA');
      return `${date}   ${String(order.tokenNumber).padEnd(10).slice(0, 10)}  ${String(order.tableNumber).padEnd(5).slice(0, 5)} ${String(order.status).padEnd(12).slice(0, 12)} ${money(order.sales).padEnd(14)} ${money(order.paid)}`;
    })
  ];
  const pages = [];
  for (let index = 0; index < lines.length; index += 48) pages.push(lines.slice(index, index + 48));
  const objects = [null, '<< /Type /Catalog /Pages 2 0 R >>', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  const pageRefs = [];
  pages.forEach((pageLines, pageIndex) => {
    const pageId = objects.length;
    const contentId = pageId + 1;
    pageRefs.push(`${pageId} 0 R`);
    const commands = ['BT', '/F1 9 Tf', '42 750 Td', '13 TL'];
    pageLines.forEach((line, lineIndex) => {
      if (pageIndex > 0 && lineIndex === 0) commands.push(`(${pdfText('CAFE MUSAFIR | OWNER SALES REPORT (continued)')}) Tj`, 'T*');
      commands.push(`(${pdfText(line)}) Tj`, 'T*');
    });
    commands.push('ET');
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`);
    const stream = commands.join('\n');
    objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });
  objects[2] = `<< /Type /Pages /Kids [${pageRefs.join(' ')}] /Count ${pageRefs.length} >>`;
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let index = 1; index < objects.length; index += 1) {
    offsets[index] = pdf.length;
    pdf += `${index} 0 obj\n${objects[index]}\nendobj\n`;
  }
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let index = 1; index < objects.length; index += 1) pdf += `${String(offsets[index]).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  const url = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'cafe-musafir-owner-sales-last-30-days.pdf';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Brand({ compact = false }) {
  return (
    <div className={`brand ${compact ? 'brand--compact' : ''}`}>
      <span className="brand-mark"><UtensilsCrossed size={compact ? 19 : 24} /></span>
      <div>
        <strong>Café Musafir</strong>
        {!compact && <small>Table ordering</small>}
      </div>
    </div>
  );
}

function CustomerOrder() {
  const { qrIdentifier } = useParams();
  const [table, setTable] = useState(null);
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [order, setOrder] = useState(null);
  const [notification, setNotification] = useState('');

  useEffect(() => {
    api.get(`/menu/${qrIdentifier}`)
      .then(({ data }) => { setTable(data.table); setProducts(data.products); })
      .catch((e) => setError(e.response?.data?.error || 'Could not open this menu'))
      .finally(() => setLoading(false));
  }, [qrIdentifier]);

  useEffect(() => {
    if (!order?.customerReference) return;
    const socket = io(socketUrl);
    socket.emit('customer:join', order.customerReference);
    socket.on('customer:notification', (item) => setNotification(item.message));
    socket.on('order:update', (updated) => setOrder(updated));
    return () => socket.disconnect();
  }, [order?.customerReference]);

  const cartItems = useMemo(
    () => products.filter((product) => cart[product._id]).map((product) => ({
      product,
      quantity: cart[product._id]
    })),
    [products, cart]
  );
  const total = cartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  const changeQuantity = (product, delta) => {
    setCart((current) => {
      const next = (current[product._id] || 0) + delta;
      const copy = { ...current };
      if (next <= 0) delete copy[product._id];
      else copy[product._id] = Math.min(next, 99);
      return copy;
    });
  };

  const submitOrder = async () => {
    if (!cartItems.length) return;
    setLoading(true);
    try {
      const idempotencyKey = `cm-${cryptoRandom()}`;
      const { data } = await api.post('/orders', {
        qrIdentifier,
        idempotencyKey,
        items: cartItems.map(({ product, quantity }) => ({ product: product._id, quantity }))
      });
      setOrder(data);
      setCart({});
    } catch (e) {
      setError(e.response?.data?.error || 'Order could not be placed');
    } finally {
      setLoading(false);
    }
  };

  if (loading && !table && !order) return <div className="center-state"><Brand /><p>Loading menu…</p></div>;
  if (error && !order) return <div className="center-state"><Brand /><p className="error-text">{error}</p></div>;

  if (order) {
    return (
      <main className="customer-shell">
        {notification && <div className="customer-alert"><Bell size={20} />{notification}</div>}
        <div className="customer-card success-card">
          <Brand compact />
          <div className="success-mark">✓</div>
          <p className="eyebrow">Order confirmed</p>
          <h1>{order.tokenNumber}</h1>
          <p>Table {order.tableNumber} · Status: <strong>{order.status}</strong></p>
          <div className="token-summary">
            {order.items.map((item) => (
              <div key={item.product}><span>{item.name} × {item.quantity}</span><strong>{formatMoney(item.subtotal)}</strong></div>
            ))}
            <div className="token-total"><span>Total</span><strong>{formatMoney(order.totalAmount)}</strong></div>
          </div>
          <a className="primary-button" href={`${api.defaults.baseURL}/orders/${order.customerReference}/token.png`} download>
            <Download size={18} /> Download token PNG
          </a>
          <Link className="secondary-button order-review-link" to="/review">Share your feedback</Link>
        </div>
      </main>
    );
  }

  const categories = [...new Set(products.map((product) => product.category))];
  return (
    <main className="customer-shell">
      <header className="customer-header">
        <Brand />
        <div className="table-pill"><Table2 size={17} /> Table {table?.number}</div>
      </header>
      <section className="category-strip">
        {categories.map((category) => <a key={category} href={`#${category}`}>{category}</a>)}
      </section>
      <div className="menu-grid">
        {categories.map((category) => (
          <section className="category-section" id={category} key={category}>
            <h2>{category}</h2>
            <div className="product-grid">
              {products.filter((product) => product.category === category).map((product) => (
                <article className="product-card" key={product._id}>
                  {product.imageUrl ? (
                    <img src={product.imageUrl} alt={product.name} />
                  ) : (
                    <div className="product-placeholder"><UtensilsCrossed /></div>
                  )}
                  <div className="product-info">
                    <h3>{product.name}</h3>
                    {product.description && <p>{product.description}</p>}
                    <div className="product-bottom">
                      <strong>{formatMoney(product.price)}</strong>
                      {cart[product._id] ? (
                        <div className="quantity">
                          <button onClick={() => changeQuantity(product, -1)} aria-label="Decrease"><Minus size={15} /></button>
                          <span>{cart[product._id]}</span>
                          <button onClick={() => changeQuantity(product, 1)} aria-label="Increase"><Plus size={15} /></button>
                        </div>
                      ) : (
                        <button className="add-button" onClick={() => changeQuantity(product, 1)}>Add</button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>
      {cartItems.length > 0 && (
        <aside className="cart-bar">
          <div><ShoppingBag size={20} /><strong>{cartItems.reduce((sum, item) => sum + item.quantity, 0)} items</strong></div>
          <button onClick={submitOrder} disabled={loading}>
            Place order · {formatMoney(total)} <ChevronRight size={18} />
          </button>
        </aside>
      )}
    </main>
  );
}

function cryptoRandom() {
  return Array.from(globalThis.crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
}

function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const submit = async (event) => {
    event.preventDefault();
    setError('');
    try {
      const { data } = await api.post('/auth/login', { email, password });
      localStorage.setItem('cm_admin_token', data.token);
      localStorage.setItem('cm_admin_role', data.admin.role || 'super_admin');
      localStorage.setItem('cm_admin_name', data.admin.name);
      if (data.admin.ownerId) localStorage.setItem('cm_owner_id', data.admin.ownerId);
      else localStorage.removeItem('cm_owner_id');
      navigate(data.admin.role === 'owner' ? '/owner' : '/admin');
    } catch (e) {
      setError(e.response?.data?.error || 'Login failed');
    }
  };
  return (
    <main className="login-shell">
      <form className="login-card" onSubmit={submit}>
        <Brand />
        <p className="eyebrow">Management portal</p>
        <h1>Welcome back</h1>
        {error && <p className="error-box">{error}</p>}
        <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        <button className="primary-button" type="submit">Sign in</button>
      </form>
    </main>
  );
}

function Protected({ children, role = 'super_admin' }) {
  const token = localStorage.getItem('cm_admin_token');
  const currentRole = localStorage.getItem('cm_admin_role') || 'super_admin';
  if (!token) return <Navigate to="/admin/login" replace />;
  if (currentRole !== role) return <Navigate to={currentRole === 'owner' ? '/owner' : '/admin'} replace />;
  return children;
}

function AdminLayout() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const logout = () => {
    localStorage.removeItem('cm_admin_token');
    localStorage.removeItem('cm_admin_role');
    localStorage.removeItem('cm_admin_name');
    localStorage.removeItem('cm_owner_id');
    navigate('/admin/login');
  };
  const links = [
    ['/admin', LayoutDashboard, 'Dashboard'],
    ['/admin/orders', ClipboardList, 'Orders'],
    ['/admin/tables', Table2, 'Tables & QR'],
    ['/admin/products', UtensilsCrossed, 'Menu'],
    ['/admin/review', QrCode, 'Reviews & QR'],
    ['/admin/reports', BarChart3, 'Reports']
  ];
  return (
    <div className="admin-shell">
      <aside className={open ? 'sidebar sidebar--open' : 'sidebar'}>
        <Brand />
        <nav>
          {links.map(([path, Icon, label]) => (
            <NavLink key={path} to={path} end={path === '/admin'} onClick={() => setOpen(false)}>
              <Icon size={18} /> {label}
            </NavLink>
          ))}
        </nav>
        <button className="logout-button" onClick={logout}><LogOut size={18} /> Log out</button>
      </aside>
      <main className="admin-main">
        <header className="admin-topbar">
          <button className="mobile-menu" onClick={() => setOpen(!open)}><MenuIcon /></button>
          <div><small>{localStorage.getItem('cm_admin_name') || 'Administrator'}</small><strong>{new Date().toLocaleDateString('en-BD', { weekday: 'short', month: 'short', day: 'numeric' })}</strong></div>
          <Bell size={20} />
        </header>
        <Routes>
          <Route index element={<Dashboard />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="tables" element={<TablesPage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="review" element={<ReviewPage />} />
          <Route path="reports" element={<ReportsPage />} />
        </Routes>
      </main>
    </div>
  );
}

function Dashboard() {
  const [data, setData] = useState(null);
  const [orderDialog, setOrderDialog] = useState(null);
  useEffect(() => {
    api.get('/admin/dashboard').then(({ data }) => setData(data)).catch(() => {});
  }, []);
  if (!data) return <div className="page-loading">Loading dashboard…</div>;
  const cards = [
    ['Total sales', formatMoney(data.stats.totalSales), 'sales'],
    ['Paid', formatMoney(data.stats.paidAmount), 'paid'],
    ['Unpaid', formatMoney(data.stats.unpaidAmount), 'unpaid'],
    ['Total orders', data.stats.totalOrders, 'orders']
  ];
  return (
    <div className="page">
      <div className="page-heading"><div><p>Overview</p><h1>Good day, Musafir team</h1></div></div>
      <div className="metric-grid">
        {cards.map(([label, value, type]) => type === 'orders' ? (
          <button type="button" className={`metric-card metric-${type} metric-card-button`} key={label} onClick={() => setOrderDialog({ title: 'All orders', params: {} })}>
            <p>{label}</p><strong>{value}</strong>
          </button>
        ) : <article className={`metric-card metric-${type}`} key={label}><p>{label}</p><strong>{value}</strong></article>)}
      </div>
      <div className="status-grid">
        {[['Pending', data.stats.pending], ['Preparing', data.stats.preparing], ['Ready', data.stats.ready], ['Delivered', data.stats.delivered], ['Cancelled', data.stats.cancelled]].map(([label, value]) =>
          <button type="button" key={label} onClick={() => setOrderDialog({ title: `${label} orders`, params: { status: label.toLowerCase() } })}>
            <span>{label}</span><strong>{value}</strong>
          </button>)}
      </div>
      <div className="dashboard-grid">
        <section className="panel">
          <h2>Recent orders</h2>
          <OrderTable orders={data.recentOrders} compact />
        </section>
        <section className="panel">
          <h2>Owner-wise sales</h2>
          <div className="owner-list">
            {data.ownerSales.map((owner) => (
              <button className="owner-sales-button" type="button" key={owner._id} onClick={() => setOrderDialog({ title: `${owner.name} orders`, params: { owner: owner._id } })}>
                <div><strong>{owner.name}</strong><span>{formatMoney(owner.sales)}</span></div><p>Paid {formatMoney(owner.paid)} · Unpaid {formatMoney(owner.unpaid)}</p>
              </button>
            ))}
          </div>
        </section>
      </div>
      {orderDialog && <DashboardOrdersDialog dialog={orderDialog} onClose={() => setOrderDialog(null)} />}
    </div>
  );
}

function DashboardOrdersDialog({ dialog, onClose }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    const closeOnEscape = (event) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', closeOnEscape);
    api.get('/admin/orders', { params: dialog.params })
      .then(({ data }) => setOrders(data))
      .catch((e) => setError(e.response?.data?.error || 'Could not load orders.'))
      .finally(() => setLoading(false));
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [dialog, onClose]);

  return (
    <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="orders-dialog" role="dialog" aria-modal="true" aria-labelledby="dashboard-orders-title">
        <div className="orders-dialog-heading">
          <div><p>Order details</p><h2 id="dashboard-orders-title">{dialog.title}</h2></div>
          <button className="dialog-close" type="button" onClick={onClose} aria-label="Close orders dialog"><X size={20} /></button>
        </div>
        {loading ? <p className="page-loading">Loading orders…</p> : error ? <p className="error-box" role="alert">{error}</p> : <OrderTable orders={orders} />}
      </section>
    </div>
  );
}

function OrderTable({ orders, compact = false }) {
  if (!orders.length) return <p className="empty-state">No orders found.</p>;
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>Token</th><th>Table</th><th>Total</th><th>Status</th>{!compact && <th>Payment</th>}<th>Time</th></tr></thead>
        <tbody>{orders.map((order) => (
          <tr key={order._id}>
            <td><strong>{order.tokenNumber}</strong></td><td>{order.tableNumber}</td><td>{formatMoney(order.totalAmount)}</td>
            <td><span className={`status status-${order.status}`}>{order.status}</span></td>
            {!compact && <td>{formatMoney(order.paidAmount)} / {formatMoney(order.totalAmount)}</td>}
            <td>{new Date(order.createdAt).toLocaleTimeString('en-BD', { hour: '2-digit', minute: '2-digit' })}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [tables, setTables] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [table, setTable] = useState('');
  const [error, setError] = useState('');
  const load = async () => {
    try {
      const { data } = await api.get('/admin/orders', { params: { search, status, table } });
      setOrders(data);
      setError('');
    } catch (e) {
      setError(e.response?.data?.error || 'Could not load orders.');
    }
  };
  const loadRef = useRef(load);
  loadRef.current = load;
  useEffect(() => { load(); }, [status, table]);
  useEffect(() => {
    api.get('/tables')
      .then(({ data }) => setTables(data))
      .catch((e) => setError(e.response?.data?.error || 'Could not load table filters.'));
  }, []);
  useEffect(() => {
    const socket = io(socketUrl, { auth: { token: localStorage.getItem('cm_admin_token') } });
    socket.on('orders:new', () => loadRef.current());
    socket.on('orders:update', () => loadRef.current());
    return () => socket.disconnect();
  }, []);
  const updateStatus = async (order, nextStatus) => {
    const reason = nextStatus === 'cancelled' ? window.prompt('Cancellation reason') : undefined;
    if (nextStatus === 'cancelled' && !reason) return;
    await api.patch(`/admin/orders/${order._id}/status`, { status: nextStatus, reason });
  };
  const recordPayment = async (order) => {
    const amount = window.prompt('Payment amount', String(order.remainingAmount));
    if (!amount) return;
    await api.post(`/admin/orders/${order._id}/payment`, { amount: Number(amount), method: 'cash' });
  };
  const notify = async (order) => {
    const message = window.prompt('Customer notification');
    if (message) await api.post(`/admin/orders/${order._id}/notify`, { type: 'custom', message });
  };
  return (
    <div className="page">
      <div className="page-heading"><div><p>Operations</p><h1>Orders</h1></div></div>
      <div className="toolbar">
        <div className="search-box"><Search size={17} /><input value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} placeholder="Search token" /></div>
        <select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{['pending','preparing','ready','delivered','cancelled'].map((item) => <option key={item}>{item}</option>)}</select>
        <select aria-label="Filter by table number" value={table} onChange={(e) => setTable(e.target.value)}><option value="">All tables</option>{tables.map((item) => <option value={item.number} key={item._id}>Table {item.number}</option>)}</select>
      </div>
      {error && <p className="error-box" role="alert">{error}</p>}
      <div className="orders-list">
        {orders.map((order) => (
          <article className="order-card" key={order._id}>
            <div className="order-card-head"><div><strong>{order.tokenNumber}</strong><span>Table {order.tableNumber}</span></div><span className={`status status-${order.status}`}>{order.status}</span></div>
            <div className="order-items">{order.items.map((item) => <div key={item.product}><span>{item.name} × {item.quantity}</span><strong>{formatMoney(item.subtotal)}</strong></div>)}</div>
            <div className="order-card-foot"><strong>{formatMoney(order.totalAmount)}</strong><div>
              <button onClick={() => recordPayment(order)}><WalletCards size={15} /> Payment</button>
              <button onClick={() => notify(order)}><Bell size={15} /> Notify</button>
              <select value={order.status} onChange={(e) => updateStatus(order, e.target.value)}>{['pending','preparing','ready','delivered','cancelled'].map((item) => <option key={item}>{item}</option>)}</select>
            </div></div>
          </article>
        ))}
      </div>
    </div>
  );
}

function OwnerLayout() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const logout = () => {
    localStorage.removeItem('cm_admin_token');
    localStorage.removeItem('cm_admin_role');
    localStorage.removeItem('cm_admin_name');
    localStorage.removeItem('cm_owner_id');
    navigate('/admin/login');
  };

  return (
    <div className="admin-shell">
      <aside className={open ? 'sidebar sidebar--open' : 'sidebar'}>
        <Brand />
        <nav>
          <NavLink to="/owner" end onClick={() => setOpen(false)}><LayoutDashboard size={18} /> My dashboard</NavLink>
          <NavLink to="/owner/reports" onClick={() => setOpen(false)}><FileDown size={18} /> Sales report</NavLink>
        </nav>
        <button className="logout-button" onClick={logout}><LogOut size={18} /> Log out</button>
      </aside>
      <main className="admin-main">
        <header className="admin-topbar">
          <button className="mobile-menu" onClick={() => setOpen(!open)}><MenuIcon /></button>
          <div><small>Owner portal</small><strong>{localStorage.getItem('cm_admin_name') || 'Owner'}</strong></div>
        </header>
        <Routes>
          <Route index element={<OwnerDashboard />} />
          <Route path="reports" element={<OwnerReportsPage />} />
        </Routes>
      </main>
    </div>
  );
}

function OwnerDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    setRefreshing(true);
    try {
      const { data: dashboard } = await api.get('/owner/dashboard');
      setData(dashboard);
      setError('');
    } catch (e) {
      setError(e.response?.data?.error || 'Could not load your owner dashboard.');
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load();
    const interval = window.setInterval(load, 30_000);
    return () => window.clearInterval(interval);
  }, []);

  if (!data) return <div className="page">{error ? <p className="error-box" role="alert">{error}</p> : <p className="page-loading">Loading your dashboard…</p>}</div>;

  const counts = data.orderCounts || {};
  const activeOrders = (counts.pending || 0) + (counts.preparing || 0);
  const metrics = [
    ['Your sales', formatMoney(data.earnings.sales), 'sales'],
    ['Collected', formatMoney(data.earnings.paid), 'paid'],
    ['Unpaid', formatMoney(data.earnings.unpaid), 'unpaid'],
    ['Orders to prepare', activeOrders, 'orders']
  ];
  const statuses = ['pending', 'preparing', 'ready', 'delivered', 'cancelled'];

  return (
    <div className="page">
      <div className="page-heading owner-page-heading">
        <div><p>Owner dashboard · Owner {data.owner.code}</p><h1>Welcome, {data.owner.name}</h1></div>
        <button className="secondary-button" onClick={load} disabled={refreshing}><RefreshCw size={16} /> {refreshing ? 'Refreshing…' : 'Refresh'}</button>
      </div>
      {error && <p className="error-box" role="alert">{error}</p>}
      <div className="metric-grid">
        {metrics.map(([label, value, type]) => <article className={`metric-card metric-${type}`} key={label}><p>{label}</p><strong>{value}</strong></article>)}
      </div>
      <div className="status-grid owner-status-grid">
        {statuses.map((status) => <div key={status}><span>{status[0].toUpperCase() + status.slice(1)}</span><strong>{counts[status] || 0}</strong></div>)}
      </div>
      <section className="panel owner-orders-panel">
        <div className="owner-orders-heading"><div><h2>Orders for your menu items</h2><p>Only your items and earnings are shown.</p></div></div>
        {data.orders.length ? (
          <div className="owner-order-list">
            {data.orders.map((order) => (
              <article className="order-card" key={order.id}>
                <div className="order-card-head">
                  <div><strong>{order.tokenNumber}</strong><span>Table {order.tableNumber} · {new Date(order.createdAt).toLocaleString('en-BD')}</span></div>
                  <span className={`status status-${order.status}`}>{order.status}</span>
                </div>
                <div className="order-items">
                  {order.items.map((item, index) => <div key={`${item.name}-${index}`}><span>{item.name} × {item.quantity}</span><strong>{formatMoney(item.subtotal)}</strong></div>)}
                </div>
                <div className="owner-order-foot"><span>Payment: {order.paymentStatus.replace('_', ' ')}</span><strong>Your sales: {formatMoney(order.sales)}</strong></div>
              </article>
            ))}
          </div>
        ) : <p className="empty-state">No orders for your items yet.</p>}
      </section>
    </div>
  );
}

function OwnerReportsPage() {
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api.get('/owner/reports')
      .then(({ data }) => setReport(data))
      .catch((e) => setError(e.response?.data?.error || 'Could not load your sales report.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="page">
      <div className="page-heading owner-page-heading">
        <div><p>Owner portal</p><h1>Sales report</h1>
          {report && <span className="report-period">Last 30 days · {new Date(report.from).toLocaleDateString('en-BD')} – {new Date(report.to).toLocaleDateString('en-BD')}</span>}
        </div>
        {report && <button className="primary-button" onClick={() => downloadOwnerReportPdf(report)}><FileDown size={17} /> Download PDF</button>}
      </div>
      {error && <p className="error-box" role="alert">{error}</p>}
      {loading && <p className="page-loading">Loading your sales report…</p>}
      {!loading && report && <>
        <div className="metric-grid owner-report-metrics">
          <article className="metric-card"><p>Sales</p><strong>{formatMoney(report.summary.sales)}</strong></article>
          <article className="metric-card"><p>Collected</p><strong>{formatMoney(report.summary.paid)}</strong></article>
          <article className="metric-card"><p>Outstanding</p><strong>{formatMoney(report.summary.unpaid)}</strong></article>
          <article className="metric-card"><p>Orders</p><strong>{report.summary.orders}</strong></article>
        </div>
        <section className="panel owner-report-panel">
          <h2>Daily sales</h2>
          {report.daily.length ? <div className="table-wrap"><table>
            <thead><tr><th>Date</th><th>Orders</th><th>Sales</th><th>Collected</th><th>Outstanding</th></tr></thead>
            <tbody>{report.daily.map((row) => <tr key={row.date}><td>{new Date(`${row.date}T00:00:00`).toLocaleDateString('en-BD')}</td><td>{row.orders}</td><td>{formatMoney(row.sales)}</td><td>{formatMoney(row.paid)}</td><td>{formatMoney(row.unpaid)}</td></tr>)}</tbody>
          </table></div> : <p className="empty-state">No sales recorded in this period.</p>}
        </section>
        <section className="panel owner-report-panel">
          <h2>Sale records</h2>
          {report.orders.length ? <div className="table-wrap"><table>
            <thead><tr><th>Date and time</th><th>Token</th><th>Table</th><th>Status</th><th>Sales</th><th>Collected</th></tr></thead>
            <tbody>{report.orders.map((order) => <tr key={order.id}><td>{new Date(order.createdAt).toLocaleString('en-BD')}</td><td><strong>{order.tokenNumber}</strong></td><td>{order.tableNumber}</td><td><span className={`status status-${order.status}`}>{order.status}</span></td><td>{formatMoney(order.sales)}</td><td>{formatMoney(order.paid)}</td></tr>)}</tbody>
          </table></div> : <p className="empty-state">No sales recorded in this period.</p>}
        </section>
      </>}
    </div>
  );
}

function TablesPage() {
  const [tables, setTables] = useState([]);
  const [name, setName] = useState('');
  const [number, setNumber] = useState('');
  const [error, setError] = useState('');
  const load = () => api.get('/tables')
    .then(({ data }) => { setTables(data); setError(''); })
    .catch((e) => setError(e.response?.data?.error || 'Could not load tables'));
  useEffect(() => {
    load();
  }, []);
  const add = async (event) => {
    event.preventDefault();
    await api.post('/tables', { name, number });
    setName(''); setNumber(''); load();
  };
  const remove = async (table) => {
    if (!window.confirm(`Delete ${table.name}?`)) return;
    try { await api.delete(`/tables/${table._id}`); load(); } catch (e) { window.alert(e.response?.data?.error || 'Could not delete table'); }
  };
  return (
    <div className="page">
      <div className="page-heading"><div><p>Dining area</p><h1>Tables & QR codes</h1></div></div>
      <form className="inline-form" onSubmit={add}><input placeholder="Table name" value={name} onChange={(e) => setName(e.target.value)} required /><input placeholder="Number" value={number} onChange={(e) => setNumber(e.target.value)} required /><button className="primary-button" type="submit">Add table</button></form>
      {error && <p className="error-box">{error}</p>}
      <div className="card-grid">
        {tables.map((table) => (
          <article className="resource-card" key={table._id}>
            <div className="resource-icon"><QrCode /></div><div><h3>{table.name}</h3><p>{table.active ? 'Active' : 'Inactive'} · Table {table.number}</p></div>
            <div className="resource-actions">
              <button onClick={() => downloadPng(`/tables/${table._id}/qr`, `table-${table.number}-qr.png`)}>Download PNG</button>
              <button onClick={async () => { await api.post(`/tables/${table._id}/regenerate`); load(); }}>Regenerate</button>
              <button onClick={async () => { await api.patch(`/tables/${table._id}`, { active: !table.active, name: table.name, number: table.number }); load(); }}>{table.active ? 'Deactivate' : 'Activate'}</button>
              <button className="icon-danger" onClick={() => remove(table)}><Trash2 size={16} /></button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [owners, setOwners] = useState([]);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ name: '', description: '', price: '', category: '', owner: '', imageUrl: '', active: true });
  const load = async () => {
    try {
      const [productResult, ownerResult] = await Promise.all([api.get('/admin/products'), api.get('/owners')]);
      setProducts(productResult.data); setOwners(ownerResult.data); setError('');
      if (!form.owner && ownerResult.data[0]) setForm((current) => ({ ...current, owner: ownerResult.data[0]._id }));
    } catch (e) {
      setError(e.response?.data?.error || 'Could not load menu products');
    }
  };
  useEffect(() => {
    load();
  }, []);
  const save = async (event) => {
    event.preventDefault();
    await api.post('/products', form);
    setForm({ name: '', description: '', price: '', category: '', owner: owners[0]?._id || '', imageUrl: '', active: true });
    load();
  };
  return (
    <div className="page">
      <div className="page-heading"><div><p>Catalog</p><h1>Menu management</h1></div></div>
      <div className="management-grid">
        <form className="panel form-panel" onSubmit={save}>
          <h2>Add product</h2>
          <label>Name<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
          <label>Description<input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
          <div className="form-row"><label>Price<input type="number" min="0" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required /></label><label>Category<input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required /></label></div>
          <label>Owner<select value={form.owner} onChange={(e) => setForm({ ...form, owner: e.target.value })}>{owners.map((owner) => <option value={owner._id} key={owner._id}>{owner.name}</option>)}</select></label>
          <label>Image URL<input value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} /></label>
          <button className="primary-button" type="submit">Add to menu</button>
        </form>
        <section className="panel"><h2>Products</h2>{error && <p className="error-box">{error}</p>}<div className="product-admin-list">{products.map((product) => (
          <div key={product._id}><div><strong>{product.name}</strong><span>{formatMoney(product.price)} · {product.owner?.name}</span></div><button onClick={async () => { await api.patch(`/products/${product._id}`, { active: !product.active }); load(); }}>{product.active ? 'Deactivate' : 'Activate'}</button></div>
        ))}</div></section>
      </div>
    </div>
  );
}

function ReviewPage() {
  const [url, setUrl] = useState('');
  const [reviews, setReviews] = useState([]);
  const [status, setStatus] = useState('pending');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyReviewId, setBusyReviewId] = useState('');

  useEffect(() => {
    api.get('/review')
      .then(({ data }) => setUrl(data.url || ''))
      .catch((e) => setError(e.response?.data?.error || 'Could not load review settings.'));
  }, []);

  useEffect(() => {
    let active = true;
    api.get('/admin/reviews', { params: { status } })
      .then(({ data }) => { if (active) setReviews(data); })
      .catch((e) => { if (active) setError(e.response?.data?.error || 'Could not load customer reviews.'); });
    return () => { active = false; };
  }, [status]);

  const save = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    try {
      await api.put('/review', { url });
      setNotice('External review destination saved.');
    } catch (e) {
      setError(e.response?.data?.error || 'Could not save the review destination.');
    }
  };

  const moderate = async (review, nextStatus) => {
    setError('');
    setNotice('');
    setBusyReviewId(review._id);
    try {
      const { data } = await api.patch(`/admin/reviews/${review._id}/status`, { status: nextStatus });
      setReviews((current) => status === 'all'
        ? current.map((item) => item._id === review._id ? data : item)
        : current.filter((item) => item._id !== review._id));
      setNotice(`Review ${nextStatus === 'approved' ? 'approved' : nextStatus === 'rejected' ? 'hidden' : 'updated'}.`);
    } catch (e) {
      setError(e.response?.data?.error || 'Could not update the review.');
    } finally {
      setBusyReviewId('');
    }
  };

  return (
    <div className="page">
      <div className="page-heading"><div><p>Customer feedback</p><h1>Reviews & QR</h1></div></div>
      {error && <p className="error-box" role="alert">{error}</p>}
      {notice && <p className="success-notice" role="status">{notice}</p>}
      <section className="panel review-settings-panel">
        <div className="review-icon"><QrCode /></div>
        <div className="review-settings-content">
          <h2>Review links and QR codes</h2>
          <form onSubmit={save}>
            <label>External review destination<input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." required /></label>
            <button className="primary-button" type="submit">Save external link</button>
          </form>
          <div className="review-qr-actions">
            <button className="secondary-button" onClick={() => downloadPng('/review/qr', 'cafe-musafir-external-review-qr.png')}>
              <Download size={17} /> External review QR
            </button>
            <button className="secondary-button" onClick={() => downloadPng('/review/feedback-qr', 'cafe-musafir-feedback-qr.png')}>
              <Download size={17} /> In-app feedback QR
            </button>
          </div>
          <p className="review-hint">The in-app form is open to anyone with its QR. New feedback stays private until approved below.</p>
        </div>
      </section>

      <section className="panel review-moderation">
        <div className="review-moderation-heading">
          <div><h2>Customer reviews</h2><p>Only approved reviews appear on the public feedback page.</p></div>
          <div className="review-filter" aria-label="Filter customer reviews">
            {['pending', 'approved', 'rejected', 'all'].map((filter) => (
              <button key={filter} className={status === filter ? 'review-filter-active' : ''} onClick={() => setStatus(filter)} type="button">
                {filter[0].toUpperCase() + filter.slice(1)}
              </button>
            ))}
          </div>
        </div>
        {reviews.length ? (
          <div className="review-admin-list">
            {reviews.map((review) => (
              <article className="review-admin-item" key={review._id}>
                <div className="review-admin-item-head">
                  <div><strong>{review.displayName || 'Anonymous'}</strong><time>{new Date(review.createdAt).toLocaleDateString('en-BD')}</time></div>
                  <div className="review-admin-rating"><ReviewStars rating={review.rating} /><span className={`status status-${review.status}`}>{review.status}</span></div>
                </div>
                <p>{review.comment || 'Rating only'}</p>
                <div className="review-admin-actions">
                  {review.status !== 'approved' && <button className="review-approve" disabled={busyReviewId === review._id} onClick={() => moderate(review, 'approved')}><Check size={16} /> Approve</button>}
                  {review.status !== 'rejected' && <button className="review-reject" disabled={busyReviewId === review._id} onClick={() => moderate(review, 'rejected')}><X size={16} /> Reject</button>}
                </div>
              </article>
            ))}
          </div>
        ) : <p className="empty-state">No {status === 'all' ? '' : `${status} `}reviews yet.</p>}
      </section>
    </div>
  );
}

function PublicReviewPage() {
  const [rating, setRating] = useState(0);
  const [displayName, setDisplayName] = useState('');
  const [comment, setComment] = useState('');
  const [reviews, setReviews] = useState([]);
  const [externalUrl, setExternalUrl] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    let active = true;
    api.get('/reviews')
      .then(({ data }) => {
        if (active) {
          setReviews(data.reviews || []);
          setExternalUrl(data.externalUrl || '');
        }
      })
      .catch((e) => { if (active) setError(e.response?.data?.error || 'Could not load reviews.'); });
    return () => { active = false; };
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    if (!rating) {
      setError('Choose a star rating before submitting.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await api.post('/reviews', { rating, displayName, comment });
      setSubmitted(true);
      setRating(0);
      setDisplayName('');
      setComment('');
    } catch (e) {
      setError(e.response?.data?.error || 'Your review could not be submitted. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="public-review-shell">
      <header className="public-review-header"><Brand /></header>
      <div className="public-review-content">
        <section className="public-review-intro">
          <p className="eyebrow">Customer feedback</p>
          <h1>How was your visit?</h1>
          <p>Your feedback helps Café Musafir serve you better.</p>
        </section>
        <section className="panel public-review-form-panel">
          {submitted ? (
            <div className="review-thanks" role="status">
              <div className="success-mark">✓</div>
              <h2>Thank you for your feedback!</h2>
              <p>Your review has been received and will appear here after approval.</p>
              {externalUrl && <a className="secondary-button" href={externalUrl} target="_blank" rel="noreferrer"><ExternalLink size={17} /> Also review us externally</a>}
            </div>
          ) : (
            <form onSubmit={submit}>
              <fieldset className="review-rating-field">
                <legend>Your rating <span aria-hidden="true">*</span></legend>
                <div className="review-rating-picker" aria-label="Choose a rating">
                  {Array.from({ length: 5 }, (_, index) => {
                    const value = index + 1;
                    return (
                      <button key={value} type="button" aria-pressed={rating === value} aria-label={`${value} star${value === 1 ? '' : 's'}`} onClick={() => setRating(value)}>
                        <Star size={30} fill={index < rating ? 'currentColor' : 'none'} />
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              <label>Your name (optional)<input value={displayName} maxLength={80} onChange={(e) => setDisplayName(e.target.value)} placeholder="Anonymous" /></label>
              <label>Comment (optional)<textarea value={comment} maxLength={1000} rows={4} onChange={(e) => setComment(e.target.value)} placeholder="Tell us about your experience..." /></label>
              {error && <p className="error-box" role="alert">{error}</p>}
              <button className="primary-button" type="submit" disabled={loading || !rating}>{loading ? 'Submitting…' : 'Submit review'}</button>
            </form>
          )}
        </section>
        {externalUrl && !submitted && <a className="public-external-review" href={externalUrl} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Leave an external review instead</a>}
        <section className="public-approved-reviews">
          <h2>Guest reviews</h2>
          {reviews.length ? reviews.map((review) => (
            <article className="public-review-item" key={review._id}>
              <div className="public-review-item-head"><strong>{review.displayName || 'Anonymous'}</strong><ReviewStars rating={review.rating} /></div>
              <p>{review.comment || 'Shared a rating'}</p>
              <time>{new Date(review.createdAt).toLocaleDateString('en-BD')}</time>
            </article>
          )) : <p className="empty-state">No published reviews yet. You can be the first to share feedback.</p>}
        </section>
      </div>
    </main>
  );
}

function ReportsPage() {
  const [report, setReport] = useState(null);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [owners, setOwners] = useState([]);
  const [owner, setOwner] = useState('');
  const load = () => api.get('/admin/reports', { params: { from, to, owner } }).then(({ data }) => setReport(data)).catch(() => {});
  useEffect(() => { api.get('/owners').then(({ data }) => setOwners(data)).catch(() => {}); load(); }, []);
  const exportCsv = () => {
    if (!report) return;
    const rows = [['Date', 'Orders', 'Sales'], ...report.daily.map((row) => [row.date, row.orders, row.sales])];
    const csv = rows.map((row) => row.join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const link = document.createElement('a'); link.href = url; link.download = 'cafe-musafir-report.csv'; link.click(); URL.revokeObjectURL(url);
  };
  return (
    <div className="page"><div className="page-heading"><div><p>Analytics</p><h1>Reports</h1></div><button className="secondary-button" onClick={exportCsv}><Download size={17} /> Export CSV</button></div>
      <div className="toolbar"><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /><input type="date" value={to} onChange={(e) => setTo(e.target.value)} /><select value={owner} onChange={(e) => setOwner(e.target.value)}><option value="">All owners</option>{owners.map((item) => <option value={item._id} key={item._id}>{item.name}</option>)}</select><button className="primary-button" onClick={load}>Apply</button></div>
      {report && <>
        <div className="metric-grid"><article className="metric-card"><p>Sales</p><strong>{formatMoney(report.sales)}</strong></article><article className="metric-card"><p>Collected</p><strong>{formatMoney(report.paid)}</strong></article><article className="metric-card"><p>Outstanding</p><strong>{formatMoney(report.unpaid)}</strong></article><article className="metric-card"><p>Orders</p><strong>{report.orders}</strong></article></div>
        <section className="panel"><h2>Product performance</h2><div className="owner-list">{report.products.map((item) => <div key={item.name}><div><strong>{item.name}</strong><span>{formatMoney(item.sales)}</span></div><p>{item.quantity} items sold</p></div>)}</div></section>
      </>}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/order/:qrIdentifier" element={<CustomerOrder />} />
        <Route path="/review" element={<PublicReviewPage />} />
        <Route path="/admin/login" element={<Login />} />
        <Route path="/admin/*" element={<Protected><AdminLayout /></Protected>} />
        <Route path="/owner/*" element={<Protected role="owner"><OwnerLayout /></Protected>} />
        <Route path="*" element={<Navigate to="/admin/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
