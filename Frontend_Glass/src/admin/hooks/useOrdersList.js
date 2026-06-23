import { useCallback, useEffect, useState } from "react";
import { fetchOrders } from "@/admin/api/ordersApi";

export default function useOrdersList({ page, limit, status, search }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await fetchOrders({ page, limit, status, search });
      setData(result);
    } catch (err) {
      setError(err.message);
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [page, limit, status, search]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, loading, error, reload };
}
