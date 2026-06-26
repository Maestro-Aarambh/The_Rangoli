import { useCallback, useEffect, useState } from "react";
import { fetchOrderStats } from "@/admin/api/ordersApi";

export default function useOrderStats(range = "7d", month = "") {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await fetchOrderStats({
        range,
        month: range === "month" ? month : "",
      });
      setStats(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [range, month]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { stats, loading, error, reload };
}
