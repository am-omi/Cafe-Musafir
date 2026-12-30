import { useEffect, useMemo, useState } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import {
  BarChart3, Bell, ChevronRight, ClipboardList, Download, LayoutDashboard,
  LogOut, Menu as MenuIcon, Minus, Plus, QrCode, Search, ShoppingBag,
  Table2, Trash2, UtensilsCrossed, WalletCards
} from 'lucide-react';
import { io } from 'socket.io-client';
import api from './api';
import './App.css';

const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin;

function formatMoney(value) {
  return `৳${Number(value || 0).toLocaleString('en-BD')}`;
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
      navigate('/admin');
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

function Protected({ children }) {
  return localStorage.getItem('cm_admin_token') ? children : <Navigate to="/admin/login" replace />;
}

function AdminLayout() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const logout = () => {
    localStorage.removeItem('cm_admin_token');
    navigate('/admin/login');
  };
  const links = [
    ['/admin', LayoutDashboard, 'Dashboard'],
    ['/admin/orders', ClipboardList, 'Orders'],
    ['/admin/tables', Table2, 'Tables & QR'],
    ['/admin/products', UtensilsCrossed, 'Menu'],
    ['/admin/review', QrCode, 'Review QR'],
    ['/admin/reports', BarChart3, 'Reports']
  ];
  return (
    <div className="admin-shell">
      <aside className={open ? 'sidebar sidebar--open' : 'sidebar'}>
        <Brand />
        <nav>
          {links.map(([path, Icon, label]) => (
            <Link key={path} to={path} onClick={() => setOpen(false)}>
              <Icon size={18} /> {label}
            </Link>
          ))}
        </nav>
        <button className="logout-button" onClick={logout}><LogOut size={18} /> Log out</button>
      </aside>
      <main className="admin-main">
        <header className="admin-topbar">
          <button className="mobile-menu" onClick={() => setOpen(!open)}><MenuIcon /></button>
          <div><small>Today</small><strong>{new Date().toLocaleDateString('en-BD', { weekday: 'short', month: 'short', day: 'numeric' })}</strong></div>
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
        {cards.map(([label, value, type]) => <article className={`metric-card metric-${type}`} key={label}><p>{label}</p><strong>{value}</strong></article>)}
      </div>
      <div className="status-grid">
        {[['Pending', data.stats.pending], ['Preparing', data.stats.preparing], ['Ready', data.stats.ready], ['Delivered', data.stats.delivered], ['Cancelled', data.stats.cancelled]].map(([label, value]) =>
          <div key={label}><span>{label}</span><strong>{value}</strong></div>)}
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
              <div key={owner._id}><div><strong>{owner.name}</strong><span>{formatMoney(owner.sales)}</span></div><p>Paid {formatMoney(owner.paid)} · Unpaid {formatMoney(owner.unpaid)}</p></div>
            ))}
          </div>
        </section>
      </div>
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
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const load = () => api.get('/admin/orders', { params: { search, status } }).then(({ data }) => setOrders(data)).catch(() => {});
  useEffect(() => { load(); }, [status]);
  useEffect(() => {
    const socket = io(socketUrl);
    socket.on('orders:new', (order) => setOrders((current) => [order, ...current]));
    socket.on('orders:update', (order) => setOrders((current) => current.map((item) => item._id === order._id ? order : item)));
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
      </div>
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
  useEffect(() => { api.get('/review').then(({ data }) => setUrl(data.url || '')).catch(() => {}); }, []);
  const save = async (event) => { event.preventDefault(); await api.put('/review', { url }); };
  return (
    <div className="page"><div className="page-heading"><div><p>Customer feedback</p><h1>Review QR</h1></div></div>
      <section className="panel review-panel"><div className="review-icon"><QrCode /></div><form onSubmit={save}><label>Review destination URL<input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." required /></label><button className="primary-button" type="submit">Save URL</button></form><button className="secondary-button" onClick={() => downloadPng('/review/qr', 'cafe-musafir-review-qr.png')}><Download size={17} /> Download PNG</button></section>
    </div>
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
        <Route path="/admin/login" element={<Login />} />
        <Route path="/admin/*" element={<Protected><AdminLayout /></Protected>} />
        <Route path="*" element={<Navigate to="/admin/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
