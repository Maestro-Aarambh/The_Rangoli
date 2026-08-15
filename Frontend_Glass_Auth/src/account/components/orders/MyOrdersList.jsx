import MyOrderCard from "./MyOrderCard";

export default function MyOrdersList({ orders = [], loading, error, onSelect }) {
  if (loading) {
    return (
      <div className="space-y-3 animate-pulse">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-24 bg-surface border border-line" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <p className="text-sm text-red-600 bg-red-50 border border-red-100 px-3 py-2" role="alert">
        {error}
      </p>
    );
  }

  if (!orders.length) {
    return (
      <div className="theme-panel border border-line bg-surface px-4 py-8 text-center">
        <p className="text-sm text-muted">No orders in this view yet.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {orders.map((order) => (
        <MyOrderCard key={order.id} order={order} onSelect={onSelect} />
      ))}
    </div>
  );
}
